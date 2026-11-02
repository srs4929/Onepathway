# OnePath: two Vercel projects

Preparation only. No Vercel project was created, no live database migration was applied, and nothing was pushed or deployed.

Import the same GitHub repository twice. Each project's Root Directory is independent; do not select the repository root or combine both apps in one project. No actual deployment domains or credentials have been assumed.

## Project settings

| Setting | Frontend project | Backend project |
| --- | --- | --- |
| Root Directory | `frontend` | `backend` |
| Framework Preset | Vite | FastAPI |
| Install | `npm ci` | Framework default; reads `pyproject.toml` |
| Build Command | `npm run build` | Framework default; no custom build needed |
| Output Directory | `dist` | Framework default; do not set `dist` |
| Development | `npm run dev` | `uvicorn main:app --reload` locally |
| Runtime | A Vite-compatible current Node version; Node 22 is suitable | Python 3.12 (`.python-version`) |
| Function settings | Not applicable | Fluid Compute enabled; `maxDuration: 300` in `vercel.json` |

Vercel discovers `main:app` explicitly through `backend/pyproject.toml`. That is the existing `main.py` re-export of `app/main.py`; all routers retain their existing paths. The backend serves `/`, `/docs`, `/openapi.json` and all existing `/api/...` endpoints. Do not add an `/api` prefix, custom ASGI wrapper, legacy `@vercel/python` builder, catch-all rewrite, or Uvicorn launch command to the hosted configuration.

The frontend uses hash routes, so no SPA rewrites or frontend `vercel.json` are needed. The backend configuration only sets the function duration and excludes developer environments, `.env` files, tests and migration SQL from its runtime bundle. Vercel prioritizes `pyproject.toml`, which explicitly lists the same six runtime requirements as `requirements.txt` and selects the entrypoint. Local pip commands continue using `requirements.txt`. A deployment test verifies the dependency lists match; update both together. No build-system dependency or app installation is needed.

## Environment variables

Set these in the appropriate Vercel project's Environment Variables settings, separately for Production and any Preview environments. Use the actual URLs assigned to your projects or your custom domains. Rebuild/redeploy after changes; `VITE_` values are compiled into the frontend.

| Project | Variable | Value and purpose |
| --- | --- | --- |
| Frontend | `VITE_API_BASE_URL` | Required on Vercel: actual backend HTTPS origin, without `/api`, a query, or a path. This is public. |
| Backend | `FRONTEND_URL` | Actual frontend HTTPS origin, without a path. Required unless explicit `FRONTEND_ORIGINS` is supplied. |
| Backend | `FRONTEND_ORIGINS` | Optional comma-separated additional exact HTTPS origins, e.g. a trusted stable preview domain. No wildcards or localhost entries on Vercel. |
| Backend | `SUPABASE_URL` | Existing Supabase project URL (existing `/rest/v1/` form also supported). |
| Backend | `SUPABASE_SERVICE_ROLE_KEY` | Existing backend-only service-role key. `SUPABASE_KEY` remains a legacy alternative; prefer one service-role setting. |
| Backend | `GEMINI_API_KEY` | Existing Gemini key for AI features. |
| Backend | `GROQ_API_KEY` | Existing Groq key for fallback/AI features. At least one configured provider with model access is needed for AI generation; use both for fallback. |
| Backend | `GEMINI_MODEL` | Optional; existing default `gemini-2.5-flash`. Verify your account's model access. |
| Backend | `GROQ_MODEL` | Optional; existing default `openai/gpt-oss-120b`. |
| Backend | `GROQ_FALLBACK_MODEL` | Optional; existing default `openai/gpt-oss-20b`. |
| Backend | `AI_TIMEOUT_SECONDS` | Optional; existing per-phase HTTP timeout default 18 seconds. |
| Backend | `AI_SEARCH_TIMEOUT_SECONDS` | Optional; existing grounded-search per-phase timeout default 40 seconds. |

Vercel supplies `VERCEL=1` itself; do not add that variable to local `.env`. In hosted mode, the backend does not read the developer `.env` and rejects absent/malformed CORS origins. All Supabase and AI settings stay in the backend project. Never prefix a credential with `VITE_` or add it to Git. Resource verification HMACs derive from the backend secret; keep the same intended credentials across instances and note that rotating that secret invalidates previous resource verification tokens.

Local development is unchanged: `backend/.env` is loaded locally, local CORS defaults permit Vite on port 5173 when no origins are configured, and a blank `VITE_API_BASE_URL` uses the development-only Vite proxy to FastAPI on port 8000. No localhost API fallback is compiled into the production client. Vercel frontend builds reject missing, loopback, non-HTTPS or path-suffixed API origins.

Choose/confirm both projects' real domain names, set their reciprocal environment variables, and redeploy as needed. Preview URLs are separate origins: allow only trusted exact previews or use a stable preview domain and a separate demo database. Do not allow every `*.vercel.app` origin. Existing browser sessions are scoped to the frontend origin, so custom domains and previews have separate localStorage/sessionStorage.

## Supabase readiness

No schema changes are required by the hosting configuration. The live schema was not changed or asserted to match the SQL in this checkout. Check the existing Supabase project before applying anything:

- `001_direction_finder.sql`: profile `finder_data` JSONB.
- `002_goal_builder.sql`: goals `direction_id`, `plan_data` and the transactional `onepath_save_goal` RPC. This function saves goals/milestones atomically and locks an existing goal row; it does not add optimistic version checks to stale full-plan updates.
- `004_opportunity_finder.sql`: private `opportunity_finder_state` table with service-role access. There is no migration 003 in this checkout; do not invent or run one.
- Existing `student_profiles`, `student_directions`, `student_experiments`, `goals` and `milestones` must have the columns used by their repositories. Startup does not auto-run migrations.

Before concurrent use, inspect the normalized-email uniqueness constraint/index and any existing duplicate groups. These are read-only checks, not migrations:

```sql
select indexname, indexdef from pg_indexes
where schemaname = 'public' and tablename = 'student_profiles';

select count(*) as duplicate_normalized_email_groups
from (
  select lower(btrim(email)) from public.student_profiles
  group by lower(btrim(email)) having count(*) > 1
) duplicate_groups;
```

Do not create a constraint or rewrite duplicate records blindly. Existing requests normalize email; the registration lock alone cannot enforce uniqueness across Vercel instances. Review the actual schema and data before a separate database change.

## Existing serverless limitations requiring attention

1. **Prototype identification remains unchanged.** Email and student UUIDs are not authentication. CORS is not authorization. For a controlled demonstration, use non-sensitive demo records and external access controls; do not expose unrestricted student records for production use. Vercel Deployment Protection on a separate backend can also block browser requests/preflights: verify a supported protection arrangement that allows intended frontend access without putting a protection-bypass secret into browser code. Proper student authentication/authorization is a separate prerequisite for public production use.
2. **Locks are process-local.** Registration (`registration_lock`), direction/experiment insertion (`write_lock`), goal/recovery writes (`GOAL_LOCK`) and Opportunity Finder (`LOCK`) only serialize work within one warm instance. They do not coordinate serverless instances. Duplicate generation/AI charges, duplicate registration without a DB constraint, read-modify-write lost updates, concurrent recovery decisions and opportunity-state insert races are possible. The database goal RPC is atomic, but does not solve every stale application read. Durable coordination/version checks/constraints require a separate reviewed database change. Setting one Uvicorn worker does not constrain Vercel's instance count.
3. **Caches are not durable locks or sessions.** `AIService.COOLDOWNS` is a best-effort 10-minute provider cooldown per instance, so cold/new instances may retry a limited provider. `get_store` and the catalog `lru_cache` only cache an instance's configuration/static catalog. Durable goals, directions, experiments, recommendations, saved pathways and recovery/activity history are stored in Supabase. Browser profile restoration and navigation/draft hints live in localStorage/sessionStorage and are not server authorization.
4. **No persistent local file dependency was found.** Runtime application code makes no local file writes or uploads. The catalog is Python data. Only local environment loading reads a developer `.env`; it is disabled on Vercel. Live resource validation uses outbound HTTPS/DNS and a short-lived thread pool, not local storage or a background daemon. Its work must complete within the request.
5. **AI time limits need monitoring.** `maxDuration` is 300 seconds. A plan may try Gemini, main Groq and fallback Groq sequentially (nominally 3 × 18 seconds), then grounded resource search (up to 3 × 40 seconds). Search verification can visit up to 10 candidate/cited URLs using 5 threads, with up to 4 HTTP exchanges at 6 seconds each. Validation may run for each provider attempt. HTTPX timeouts are network-phase inactivity limits, not a wall-clock deadline; DNS, lock waits, database calls and retries add time. This pipeline can exceed the function limit or the existing browser deadline (goals 240 seconds, pathways 180 seconds, directions 90 seconds, profiles 20 seconds). Provider order, fallback behavior, resource verification and timeout defaults have been preserved. Normal AI failures still use existing handled errors/resource fallbacks; a Vercel hard termination may return 504 instead. Before relying on high-latency requests, evaluate an overall request budget, a queued workflow or a larger supported plan duration. Do not just increase every timeout.
6. **Dependencies/bundle.** Runtime dependencies are HTTP-based and lightweight; no Supabase SDK, model SDK, local AI model or browser package is needed. Pydantic v2 is now explicit because schemas call v2 APIs. `pip check` passed locally. A fresh Python 3.12/manylinux wheel resolution produced 20 wheels, ~4.07 MiB compressed and ~12.31 MiB unpacked. This is a dependency-payload estimate, not a measured Vercel build artifact; inspect Vercel's first build output. Tests, venvs, migrations and developer `.env` are excluded from the function bundle. Test/debug dependencies must not be added to runtime requirements unnecessarily.

The Vercel docs currently describe a standard Python bundle limit of 500 MB and Fluid Compute durations of 300 seconds on Hobby, with larger Pro/Enterprise limits. No paid or beta capability is assumed here. Confirm your project's actual settings before launch.

## Verification and remaining live checks

Local verification covers the production entrypoint, every backend module import, representative ASGI routes and CORS; the backend regression suite exercises mocked database/AI boundaries. Linux wheels were resolved, not executed on a Linux Vercel instance. The live database integration test remains opt-in and was not used to mutate your Supabase project. Model quotas, live schema readiness, actual Vercel bundling and cross-project hosting are not proven until your controlled deployment.

Run local backend checks from the repository root:

```powershell
backend/venv/Scripts/python.exe -m unittest discover -s backend/tests -t backend -q
backend/venv/Scripts/python.exe -m pip check
```

The frontend production API test uses the reserved non-live fixture `https://api.example.test`. This is only a test origin, not a proposed environment value or real deployment URL. It intercepts browser requests and performs no live writes. From `frontend/`, run:

```powershell
$env:VERCEL = '1'
$env:VITE_API_BASE_URL = 'https://api.example.test'
$env:ONEPATH_TEST_API_ORIGIN = 'https://api.example.test'
npm run build
npx playwright test --config playwright.production.config.js
Remove-Item Env:VERCEL, Env:VITE_API_BASE_URL, Env:ONEPATH_TEST_API_ORIGIN
```

The normal development browser suite remains `npm run test:e2e`; its production-only test skips without the explicit fixture. No test origin is saved into `.env` or deployment configuration. Use your actual backend origin for a real frontend build.

After you choose to deploy, verify `/`, `/openapi.json`, catalog/options endpoints, an allowed-origin preflight and a rejected-origin preflight. Use a demo-only profile to test login, checklist persistence/reload, pathway save/dismiss and AI quota/failure handling. Check backend logs and total request durations. Environment changes require a new deployment; frontend API-base changes require a new build.

## References

- [Vercel FastAPI entrypoints and function configuration](https://vercel.com/docs/frameworks/backend/fastapi)
- [Python runtime, versions, dependencies and bundling](https://vercel.com/docs/functions/runtimes/python)
- [Function duration limits](https://vercel.com/docs/functions/configuring-functions/duration)
- [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite)
- [Separate projects in a monorepo](https://vercel.com/docs/monorepos)
## Exact files changed for deployment preparation

| Files | Purpose |
| --- | --- |
| `.gitignore`, `README.md`, `DEPLOYMENT.md` | Ignore local Vercel state and document the two-project setup and limitations. |
| `backend/.python-version`, `backend/pyproject.toml`, `backend/vercel.json` | Python 3.12, explicit `main:app`, runtime dependency metadata, duration and bundle exclusions. |
| `backend/requirements.txt`, `backend/.env.example`, `backend/app/core/config.py` | Explicit Pydantic v2, backend-only settings, exact hosted CORS origins, and local-only dotenv loading. |
| `backend/tests/unit/test_deployment.py` | Dependency-manifest consistency, backend-root startup, representative routes and CORS. |
| `frontend/.env.example`, `frontend/vite.config.js` | Production API-origin validation and retained development proxy. |
| `frontend/src/services/api.js`, `frontend/src/services/students.js`, `frontend/src/services/directions.js`, `frontend/src/services/goals.js`, `frontend/src/services/opportunityFinder.js` | One public API-base configuration shared by all four clients. |
| `frontend/playwright.production.config.js`, `frontend/tests/e2e/production-api.spec.js` | Test the built static frontend against an intercepted remote API origin. |
| `frontend/tests/e2e/progress.spec.js` | Align its mocked save response with the pre-existing backend automatic checklist-status behavior found during regression testing. |

The working tree also contains a separate edit removing the FastAPI description in `backend/app/main.py`. That edit was observed during inspection and left untouched; no application initialization or route changes were made for deployment preparation.