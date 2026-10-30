# OnePath

React + Vite + Tailwind frontend; FastAPI backend; existing Supabase `student_profiles` table.

Implemented: landing, separate registration and email login, example dashboard, student dashboard, browser restoration and logout. Direction Finder now includes a five-stage discovery journey, ranked scenarios, skill statuses, evidence-based matching, comparison, saved directions and beginner experiment launch. Goal Builder supports saved directions, new interests and independent goals, editable milestone plans, goal-specific resources, feasibility checks and saved workspaces. Opportunity and recovery features remain upcoming.

## Run locally (PowerShell)

From the repository root, install backend dependencies in the existing virtual environment:

```powershell
backend/venv/Scripts/python.exe -m pip install -r backend/requirements.txt
```

Keep your existing `backend/.env`. Required keys are documented in `backend/.env.example`. Both project URLs and URLs ending in `/rest/v1/` are accepted. The API maps `full_name` to the existing database `name` column. Direction Finder uses the additive `finder_data` migration described below.

Start the backend in terminal 1:

```powershell
backend/venv/Scripts/python.exe -m uvicorn main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

Start the frontend in terminal 2:

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Vite proxies `/api` to the backend. The example dashboard works without the backend; Direction Finder needs FastAPI for the curated catalog and deterministic matching, but example exploration does not write database records. Registration rejects duplicate normalized emails; login only retrieves existing profiles. Logout removes OnePath's cached profile and student ID, leaving unrelated browser storage intact.

## Checks

```powershell
cd backend
venv/Scripts/python.exe -m unittest discover -s tests -v
# Optional live database test: inserts a uniquely named demo row and removes it afterward.
$env:ONEPATH_LIVE_TEST='1'
venv/Scripts/python.exe -m unittest -v tests.integration.test_supabase.LiveSupabaseTests
Remove-Item Env:ONEPATH_LIVE_TEST
cd ../frontend
npm run build
npm run test:e2e
```

Browser tests use locally installed Google Chrome, start Vite on port 5173, and mock profile API responses to exercise UI behavior without creating real students. The separate opt-in backend integration test exercises real Supabase registration, duplicate rejection, login and missing-profile handling.

## Prototype limitations

Email matching is identification, NOT authentication. Anyone knowing an email can retrieve that profile. Use non-sensitive demo data only. Cached profiles are browser conveniences, never authorization. There is no endpoint for listing students or fetching arbitrary IDs. CORS is not an access-control mechanism.

Keep this API on loopback or behind external access controls for a controlled hackathon demonstration. Do not publish unrestricted profile endpoints or use this for sensitive student data. Proper authentication and authorization are required before public production use. No passwords, OAuth or JWT are implemented.

Registration is serialized within a single API process. Run one worker for this MVP. Multi-worker deployments require a verified database unique constraint on normalized email; this slice does not change schema or assume that constraint exists. Existing records are expected to have normalized emails.

For a future Vercel/Render deployment, configure `VITE_API_BASE_URL` to the externally protected backend origin and `FRONTEND_ORIGINS` to the exact frontend origin. Only the API base URL belongs in frontend environment variables; Supabase credentials remain backend-only. No deployment has been performed.

## Project structure and module boundaries

```text
backend/
  main.py                       # Stable Uvicorn entry point
  app/
    main.py                     # App, middleware and router composition
    core/config.py              # Backend environment configuration
    api/dependencies.py         # Dependency construction and test overrides
    api/routes/students.py      # HTTP endpoints
    schemas/students.py         # Request/response validation
    services/students.py        # Registration and login rules
    repositories/student_profiles.py  # Supabase access and database column mapping
  tests/
    unit/test_students.py       # Isolated API flow tests with mocked persistence
    integration/test_supabase.py # Opt-in real database test
frontend/
  src/
    App.jsx                     # Route composition and page wiring
    components/                 # Reusable brand, journey and profile components
      layout/                   # Shared header and footer
    pages/                      # Landing, identification and dashboard views
    hooks/                      # Hash navigation and shared student session
    services/students.js        # FastAPI requests, never database access
    storage/studentSession.js   # Browser persistence
    data/                       # Journey descriptions and fictional example profile
    styles/                     # Global/shared and page-specific responsive styles
  tests/
    e2e/journey.spec.js          # Browser journey regression tests
    helpers/students.js         # Shared API mocks and form helpers
```

Keep entry points focused on wiring. Put page-specific UI in pages, reusable UI in components, browser side effects in hooks/services/storage, and static content in data. Keep page styles together with their responsive rules; use shared styles only for shared elements.

Backend routes validate HTTP input and call services. Services own student workflow rules; repositories own Supabase queries and database column mapping. Configuration and secrets stay in core. Add future features within these existing boundaries as working vertical slices; do not create placeholder modules for unimplemented features. Keep tests separate from application code and update imports and documentation when moving modules.

## Direction Finder

Open **Discover Directions** on the dashboard, or use `/#example-directions` for an unsaved example. The five stages collect academic context, curiosity/activity/scenario choices, skill statuses, experience, and work preferences. Submitting the final discovery stage goes directly to matching. AI adds optional explanations without changing your submitted answers or deterministic ranking. Available time is collected only when starting an experiment.

Run `backend/migrations/001_direction_finder.sql` in Supabase SQL Editor if not already applied:

```sql
alter table public.student_profiles add column if not exists finder_data jsonb;
```

This is the only schema addition. Full answers (including ranked scenarios and skill statuses) and the latest results live in `finder_data`; saved directions and started experiment plans reuse `student_directions` and `student_experiments`. Existing profile fields and records remain intact. The migration was verified during implementation; no further migration is needed for the five-stage UX.

Scoring uses curated relationships in `app/knowledge/discovery.py` with the existing 15-domain, 30-direction, 60-path catalog. Topic/scenario/activity/work-style weights are 15/40/30/15, renormalized over answered dimensions. Skills and experience add at most 5 points each; dislikes subtract at most 15. Eligibility requires two core dimensions and three distinct signals. No domain quota is imposed. Scores are heuristic alignment, not probabilities. Evidence coverage is reported separately.

Backend variables: existing `GEMINI_API_KEY` and `GROQ_API_KEY`; optional `GEMINI_MODEL` (default `gemini-2.5-flash`), `GROQ_MODEL` (default `openai/gpt-oss-120b`), and `AI_TIMEOUT_SECONDS` (default `18`). Both providers use one schema and task instructions. Quota/access failures trigger a ten-minute process-local cooldown. If both fail or AI is disabled, complete rule-based matching and explanations remain available. Tests cover provider failures; live Gemini and Groq goal-plan responses have been validated.

Relevant modules: backend `knowledge/`, `services/matching.py`, `services/ai.py`, `services/directions.py`, `schemas/directions.py`, `repositories/directions.py`, and `api/routes/directions.py`; frontend `pages/DirectionFinderPage.jsx`, `components/directions/`, `hooks/useDirectionFinder.js`, `services/directions.js`, and `styles/directions.css`.

Basic verification: run the frontend/backend commands above, complete the discovery stages with AI unchecked, submit answers, reveal results, compare/save directions, and start an experiment with available time. Backend checks include the four profile types, arithmetic, eligibility, equal scenarios, skill statuses and Gemini/Groq fallback. A real Supabase smoke check verified saving, restoring and starting an experiment with a temporary profile, then removed its test records.

## Goal Builder

Open **Goals** in the dashboard (`/#goals`), or `/#example-goals` for a temporary example. Choose a saved direction or explore another direction/skill using selectable options. **Other** opens a custom direction input. Answer "What would you like to achieve?" by selecting an outcome option. Only **Other** opens a custom answer field. Then provide your skill level, weekly hours and target date. There is no separate generic result question or clarification-choice questionnaire; goals needing more detail receive inline guidance in the same input. Review/edit the generated plan; feasibility updates after edits. Overloaded plans can be explicitly saved as drafts.

Apply `backend/migrations/002_goal_builder.sql` in Supabase SQL Editor if not already applied. It adds nullable `goals.direction_id` and `goals.plan_data` and the `onepath_save_goal` transactional function. No new tables are created. Goal criteria/resource references are retained in the plan snapshot; milestone titles, effort, dates and completion status use the existing `milestones` rows. Completed milestones cannot be removed by a plan edit. This migration was applied and live persistence verified during implementation.

No new environment variables or dependencies are needed. Goal drafting reuses the existing Gemini/Groq service and quota cooldown, with a goal-specific output schema; normal goal generation requires a validated AI proposal. If Gemini and Groq both fail, the API returns `503` with code `ai_generation_failed`, without a plan, resource discovery or database writes. The UI shows a Retry action and keeps all entered answers. Clarification uses a separate `422` response; successfully generated but infeasible plans retain their feasibility feedback. The legacy explicit `use_ai=false` API mode remains available; it is never an automatic recovery path or offered by the normal UI. Python validates remaining effort against `weekly hours * remaining days / 7`, as well as cumulative work due by each milestone, date boundaries and observable criteria. The service never silently changes the requested deadline or scope. Estimates and skill-level multipliers remain editable planning assumptions.

Learning resources are discovered per goal through grounded Gemini/Google Search, using Gemini Google Search, then Groq browser search with its main and backup models. The search uses the student interests, goal, intended outcome, level and milestone tasks. Two cited pages are checked for reachable public HTTPS URLs and actual page titles before being displayed. No predefined resource catalog or generic fallback links are used. If discovery is unavailable, the goal plan remains usable and the resource section offers a retry. Students see the note "You can choose your own resources as well." without a custom-link input. Verified resource snapshots are saved in the existing goal plan JSON; no additional migration or environment variables are needed. Live planning was checked with Gemini and Groq; resource verification is covered with mocked provider citations and source pages.

New backend modules: `schemas/goals.py`, `services/goals.py`, `services/goal_feasibility.py`, `repositories/goals.py`, `api/routes/goals.py`, `knowledge/goal_templates.py` and `knowledge/goal_resources.py`. Frontend modules: `pages/GoalBuilderPage.jsx`, `components/goals/`, `hooks/useGoalBuilder.js`, `services/goals.js` and `styles/goals.css`. Existing dashboard navigation/widgets and the shared AI service were extended.

Goal Builder uses `GROQ_FALLBACK_MODEL` (default `openai/gpt-oss-20b`) after the main Groq model fails. Shared provider quota/access failures skip another model on the same provider. Search requests use `AI_SEARCH_TIMEOUT_SECONDS` (default `40`). Resource URLs must appear in provider search metadata and pass the existing page checks; a single working link is retained when a second cannot be checked. Learning links can be refreshed from the plan and saved workspace. Student-facing plan explanations use simple wording and explain the chosen skill level and time budget. Status, error and Retry messages appear next to the relevant action buttons.

Milestone actions are structured `tasks` with a stable ID, short title and independent `completed` flag. New AI plans must return task titles; the server assigns IDs and starts every task unchecked. Saved workspaces save checks immediately through the existing goal-save API; checks made in plan review are kept when Save Goal is chosen. Task progress does not change milestone status: students still choose Completed explicitly. Existing paragraph descriptions are converted into checklist items on read, using stable IDs without rewriting stored history until the next save. Task states stay inside `goals.plan_data`; the existing milestones table and transactional function are unchanged, so no migration is required.
