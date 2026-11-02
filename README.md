# OnePath

React + Vite + Tailwind frontend; FastAPI backend; existing Supabase `student_profiles` table.

Implemented: landing, separate registration and email login, example dashboard, student dashboard, browser restoration and logout. Direction Finder now includes a five-stage discovery journey, ranked scenarios, skill statuses, evidence-based matching, comparison, saved directions and beginner experiment launch. Goal Builder supports saved directions, new interests and independent goals, editable milestone plans, goal-specific resources, feasibility checks and saved workspaces. Progress Tracking & Recovery now shares saved goal data with Goal Workspace. Opportunity Finder offers AI-personalized participation pathways; it does not list verified active vacancies.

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

For two separate Vercel projects, use root directories `frontend` and `backend`. Set frontend `VITE_API_BASE_URL` to the actual backend HTTPS origin and backend `FRONTEND_URL` to the actual frontend HTTPS origin. See [DEPLOYMENT.md](DEPLOYMENT.md) for exact settings, variables, checks and existing serverless limitations. Supabase/AI credentials remain backend-only. This repository is prepared locally; nothing has been pushed or deployed.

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

Open **Discover Directions** on the dashboard, or use `/#example-directions` for an unsaved example. The five stages collect academic context, curiosity/activity/scenario choices, skill statuses, experience, and work preferences. Submitting the final discovery stage goes directly to matching. Direction Finder uses deterministic matching only, including its compatibility interpretation endpoint; no provider is called. Available time is collected only when starting an experiment.

Run `backend/migrations/001_direction_finder.sql` in Supabase SQL Editor if not already applied:

```sql
alter table public.student_profiles add column if not exists finder_data jsonb;
```

This is the only schema addition. Full answers (including ranked scenarios and skill statuses) and the latest results live in `finder_data`; saved directions and started experiment plans reuse `student_directions` and `student_experiments`. Existing profile fields and records remain intact. The migration was verified during implementation; no further migration is needed for the five-stage UX.

Scoring uses curated relationships in `app/knowledge/discovery.py` with the existing 15-domain, 30-direction, 60-path catalog. Topic/scenario/activity/work-style weights are 15/40/30/15, renormalized over answered dimensions. Skills and experience add at most 5 points each; dislikes subtract at most 15. Eligibility requires two core dimensions and three distinct signals. No domain quota is imposed. Scores are heuristic alignment, not probabilities. Evidence coverage is reported separately.

Direction Finder requires no AI keys. Existing provider settings remain in use for Goal Builder and Recovery. The deprecated `use_ai` request flag is accepted but ignored. Results reuse backend criteria for contribution bars and visual comparison, with strengths and experiments available on demand. No schema migration is required.

Relevant modules: backend `knowledge/`, `services/matching.py`, `services/ai.py`, `services/directions.py`, `schemas/directions.py`, `repositories/directions.py`, and `api/routes/directions.py`; frontend `pages/DirectionFinderPage.jsx`, `components/directions/`, `hooks/useDirectionFinder.js`, `services/directions.js`, and `styles/directions.css`.

Basic verification: run the frontend/backend commands above, complete the discovery stages, submit answers, reveal results, compare/save directions, and start an experiment with available time. Backend checks include the four profile types, arithmetic, eligibility, equal scenarios, skill statuses and Gemini/Groq fallback. A real Supabase smoke check verified saving, restoring and starting an experiment with a temporary profile, then removed its test records.

## Goal Builder

Open **Goals** in the dashboard (`/#goals`), or `/#example-goals` for a temporary example. Choose a saved direction or explore another direction/skill using selectable options. **Other** opens a custom direction input. Answer "What would you like to achieve?" by selecting an outcome option. Only **Other** opens a custom answer field. Then provide your skill level, weekly hours and target date. There is no separate generic result question or clarification-choice questionnaire; goals needing more detail receive inline guidance in the same input. Review/edit the generated plan; feasibility updates after edits. Overloaded plans can be explicitly saved as drafts.

Apply `backend/migrations/002_goal_builder.sql` in Supabase SQL Editor if not already applied. It adds nullable `goals.direction_id` and `goals.plan_data` and the `onepath_save_goal` transactional function. No new tables are created. Goal criteria/resource references are retained in the plan snapshot; milestone titles, effort, dates and completion status use the existing `milestones` rows. Completed milestones cannot be removed by a plan edit. This migration was applied and live persistence verified during implementation.

No new environment variables or dependencies are needed. Goal drafting reuses the existing Gemini/Groq service and quota cooldown, with a goal-specific output schema; normal goal generation requires a validated AI proposal. If Gemini and Groq both fail, the API returns `503` with code `ai_generation_failed`, without a plan, resource discovery or database writes. The UI shows a Retry action and keeps all entered answers. Clarification uses a separate `422` response; successfully generated but infeasible plans retain their feasibility feedback. The legacy explicit `use_ai=false` API mode remains available; it is never an automatic recovery path or offered by the normal UI. Python validates remaining effort against `weekly hours * remaining days / 7`, as well as cumulative work due by each milestone, date boundaries and observable criteria. The service never silently changes the requested deadline or scope. Estimates and skill-level multipliers remain editable planning assumptions.

Learning resources are discovered per goal through grounded Gemini/Google Search, using Gemini Google Search, then Groq browser search with its main and backup models. The search uses the student interests, goal, intended outcome, level and milestone tasks. Two cited pages are checked for reachable public HTTPS URLs and actual page titles before being displayed. No predefined resource catalog or generic fallback links are used. If discovery is unavailable, the goal plan remains usable and the resource section offers a retry. Students see the note "You can choose your own resources as well." without a custom-link input. Verified resource snapshots are saved in the existing goal plan JSON; no additional migration or environment variables are needed. Live planning was checked with Gemini and Groq; resource verification is covered with mocked provider citations and source pages.

New backend modules: `schemas/goals.py`, `services/goals.py`, `services/goal_feasibility.py`, `repositories/goals.py`, `api/routes/goals.py`, `knowledge/goal_templates.py` and `knowledge/goal_resources.py`. Frontend modules: `pages/GoalBuilderPage.jsx`, `components/goals/`, `hooks/useGoalBuilder.js`, `services/goals.js` and `styles/goals.css`. Existing dashboard navigation/widgets and the shared AI service were extended.

Goal Builder uses `GROQ_FALLBACK_MODEL` (default `openai/gpt-oss-20b`) after the main Groq model fails. Shared provider quota/access failures skip another model on the same provider. Search requests use `AI_SEARCH_TIMEOUT_SECONDS` (default `40`). Resource URLs must appear in provider search metadata and pass the existing page checks; a single working link is retained when a second cannot be checked. Learning links can be refreshed from the plan and saved workspace. Student-facing plan explanations use simple wording and explain the chosen skill level and time budget. Status, error and Retry messages appear next to the relevant action buttons.

Milestone actions are structured `tasks` with a stable ID, short title and independent `completed` flag. New AI plans must return task titles; the server assigns IDs and starts every task unchecked. Saved workspaces save checks immediately through the existing goal-save API; checks made in plan review are kept when Save Goal is chosen. Checklist changes automatically set milestone status: none checked means Pending, some checked means In Progress, and all checked means Completed. Unchecking reopens a completed milestone. The server reconciles checklists before saving and derives status from already-checked tasks when loading older goals. Inline checklist edits also update status when applied. Historical manual completion without checked tasks remains preserved until its checklist changes. Existing paragraph descriptions are converted into checklist items on read, using stable IDs without rewriting stored history until the next save. Task states stay inside `goals.plan_data`; the existing milestones table and transactional function are unchanged, so no migration is required.


## Progress Tracking & Recovery

Open the existing **Progress** item in dashboard navigation. It renders within the existing dashboard route; no navigation items or hash routes were added. Goal Workspace retains checklist editing, automatic milestone status updates and goal editing. Tracking reloads saved backend data on entry, browser refresh and window focus. Only navigation selection is kept in sessionStorage.

Tracking shows saved milestone progress, separate task counts, remaining milestone hours, expandable task lists, overdue/upcoming warnings and cumulative deadline/capacity checks. Overall progress is checked tasks divided by total tasks, with every task counted equally. Milestone completion does not add percentage credit. Remaining effort conservatively includes all estimated hours of every incomplete milestone; checking tasks never completes the milestone or infers equal task effort. This is the existing Goal Workspace feasibility rule. Newly recorded completion transitions receive UTC timestamps; historical completion dates are not invented.

No migration is needed. A read-only live Supabase inspection confirmed existing `goals.plan_data` and milestone columns. Difficulty, completion timestamps, proposal/context, rejection/approval and approved before/after plans persist in `goals.plan_data.recovery_data`, using the existing `onepath_save_goal` transaction. Normal workspace saves retain this metadata. Old goals lacking a plan remain readable and are not rewritten.

Endpoints under `/api/goals/students/{student_id}/{goal_id}/progress`:

- `GET` retrieves current progress, issues, difficulty and the latest valid saved suggestion.
- `POST /difficulty` records/updates one of five difficulties; custom descriptions are retained.
- `POST /suggestions` explicitly requests recovery, or reuses an unchanged saved suggestion.
- `POST /validate`, `/accept`, `/reject` take `suggestion_id`; validation/acceptance optionally take `proposed_plan`.

Existing `/api/goals/validate` and `/api/goals/save` remain the checklist/status/edit flow. Every recovery operation loads the goal with both student ID and goal ID. Identification remains prototype-only, not authentication.

Only **Get Recovery Suggestions** or its explicit **Retry** invokes AI. Recovery reuses `AIService`, with at most one Gemini request and one Groq request on failure; the extra Groq model retry used by Goal Builder is disabled for recovery. Existing model, timeout and cooldown environment settings apply. There is no template-plan fallback. Missing providers, malformed output and provider errors show the specified retry message without saving plan changes. Relevant goal/difficulty/workload data is sent; name, email and unrelated profile answers are excluded.

Python validates resource references, milestone/task identity, completed work, chronology, measurable criteria and cumulative capacity before acceptance. Infeasible proposals can be inspected and edited but cannot be accepted. Edits invalidate the displayed validation until explicitly checked again; acceptance always revalidates server-side. Completed milestones remain unchanged, and completed tasks stay in their original milestone. Recovery retains milestone identities; students can split difficult work into smaller subtasks. Fingerprints invalidate suggestions after goal/progress/difficulty changes, and suggestions also expire across a calendar-day change. Approved and rejected proposals are retained for history.

The MVP must run **one backend worker**: a shared process lock serializes recovery with workspace saves and rejects simultaneous recovery generation. Multiple workers or external concurrent writers need database-level version checks/locking before deployment. Live schema was inspected, but recovery writes and live AI generation have not been exercised against external services; regression tests use mocked persistence and provider responses. Example Progress offers an honest empty state and a link to example Goal Workspace, without fabricated progress or database writes.

New implementation files: `backend/app/schemas/progress.py`, `backend/app/services/progress.py`, `backend/app/api/routes/progress.py`, `frontend/src/components/dashboard/ProgressTracking.jsx`, `frontend/src/styles/progress.css`, `backend/tests/unit/test_progress.py`, `frontend/tests/e2e/progress.spec.js`. Integration updates are in backend router composition, goal persistence/routes and AI service, frontend dashboard composition/toolkit, shared goal request messages, and the existing journey browser test. Run commands remain those at the top of this README.


### Visual progress dashboard and recorded activity

Progress now uses a goal ring, four compact metrics, expandable milestone timeline, workload comparison bars, a 12-week calendar heatmap and weekly task bars. The existing Progress section and navigation are unchanged. Components live under `frontend/src/components/progress/`; `hooks/useProgressTracking.js` owns loading and recovery actions. Native SVG/CSS charts add no dependencies. Chart cells support date/count tooltips, tap selection and arrow-key exploration; weekly bars support focus and tap. Milestone checkboxes share the saved checklist and support direct check/uncheck; milestone structure and explicit completion stay in Goal Workspace.

Task transitions are recorded by `services/progress_activity.py` from the shared goal repository save. The existing Supabase transaction saves events together with the plan in `goals.plan_data.activity_data`; no schema migration is required. Events contain task/milestone IDs, UTC save timestamps and completed/reopened types. Unchanged saves, difficulty reports and recovery metadata writes do not create completion events. Existing completed tasks are never assigned invented completion dates. New unsaved checked tasks receive the time they are first saved, since no earlier timestamp is known.

The progress GET response includes `activity.days` and `activity.weeks`: twelve Monday-based calendar weeks through today, with future cells explicitly marked unavailable. Days and weeks use Asia/Dhaka consistently with the existing deadline engine. Each day's count is distinct completed tasks that day; same-day rechecks count once. Reopening a task retains historical completion activity. Weekly values sum the displayed daily counts and mark a partial current week. The fixed heatmap thresholds are 0, 1, 2-3, 4-5 and 6+; empty days remain neutral. No streak score, random values, backfilled dates or inferred trend is used.

Recovery is now a compact **Need a different approach?** panel. Reporting a difficulty only saves it; **Create my recovery plan** explicitly requests AI. Proposal cards show affected milestones, before/after work and deadlines, with shared validation and approval controls for the complete proposed plan. Detailed reasoning, cautions and the editable plan stay collapsed. The feasibility engine and provider routing are unchanged.

Activity regression tests cover transition recording, unchanged saves, reopening, same-day deduplication, missing history, UTC-to-local boundaries, weekly aggregation and repository persistence. The browser regression covers dashboard charts, keyboard controls, recovery approval and responsive overflow. Live external write/provider limitations and the single-worker requirement above still apply. JSON event history is suitable for this MVP; a long-running production service should move growing history into an indexed event table with database concurrency controls.


### Recovery visibility and manual control

The Progress dashboard uses one inherited font family and shared `--pd-text-*` tokens for captions (12px minimum), labels, body, headings and metrics. Charts, badges and mobile layouts use the same scale. A dark forest Recovery Assistance section includes a local SVG guide, a prominent **Create my recovery plan** button and a separate difficulty-report action. The top recovery shortcut focuses this section; a compact **Your next steps** section links to manual editing. The guide and generation feedback stay visible while an explicit recovery request is running. If no difficulty is saved, the primary action opens the report form; saving it does not generate a plan. Students click the primary action again to explicitly request AI.

Goal Workspace now has a single **Edit my plan** entry. The existing editor supports goal text, weekly hours and deadline, milestone descriptions/titles/hours/dates, up/down reordering, milestone add/remove, subtask add/edit/remove and explicit completed/reopened statuses. Edits (including status and checklist changes made inside the editor) stay local until **Save changes**; **Cancel changes** restores the saved version. Relevant edits call the existing Python validation endpoint, without calling AI. Completed milestones must be reopened and saved before they can be removed, preserving the database's existing completed-work guard. Progress-to-workspace navigation carries only a selected-goal hint in sessionStorage so the intended saved goal opens; progress and activity remain backend-owned. No backend calculation, schema, provider or persistence change was needed for this enhancement.


Progress milestone checkboxes now save through the existing goal-save API, reloading the latest plan before changing only the selected task and refreshing backend progress/activity afterward. Pending checks respond immediately and revert if saving fails. Checklist changes never complete a milestone or call AI. Dashboard body/checklist text is 16px, labels 14px and captions 13px through shared type tokens; checklist controls are 20px within larger click targets.


### Your learning plan workspace

The existing plan review/editor now presents **Your learning plan**: a goal overview, one Python-backed time comparison and an always-visible numbered journey. `components/goals/LearningPlanStep.jsx` owns a step's temporary inline draft; `GoalPlanEditor.jsx` composes the page, and `styles/learning-plan.css` supplies reusable desktop/mobile type tokens (32/24/22/19px headings, 16px body/tasks, 15px labels, 14px helpers). The identity-page optional-label rule is now scoped to its own page so it cannot shrink checklist text elsewhere.

**Edit goal details** opens fields in the overview. Each **Edit step** opens only that step's fields while all other steps stay visible. **Save details** and **Save step** stage edits in the current plan and trigger the existing Python feasibility check; their Cancel actions discard only the local draft. Task checks, status changes, reordering, additions and removals also remain unsaved in this editor. The footer's single **Save my plan** action persists the full reviewed plan through the existing API. The footer Cancel restores the saved plan (or returns a new draft to setup). The unsaved indicator compares the current plan with its saved version, so a successful feasibility check never labels unsaved changes as saved.

Actual task descriptions, task counts, measurable completion checks and attached learning links remain visible. Arrow controls provide accessible reordering. No milestone accordions, AI calls, new route, provider change, database migration or feasibility formula change were introduced. Plans that exceed capacity retain the existing explicit draft-save behavior. Browser regression coverage includes inline edit/cancel, page save/cancel, staged deletions/reordering, preserved completion flags, typography and mobile overflow.


### Step resources, independent outcomes and contextual guidance

Both the learning-plan editor and saved milestone view now use `components/goals/StepResources.jsx`. Each **Resources for this step** section shows the saved resource title, its available type, the first sentence of its saved usage explanation, and an explicit **Open resource** external link. The link opens in a new tab. Each section says students may use their own resources; no resource is mandatory and no custom URL storage was added. Empty sections explain that no resource is attached. Resource refresh/discovery still uses its existing explicit action and verified backend records.

**What you'll be able to do** replaces the old completion terminology at goal and step level. Students can edit outcomes separately from tasks. Beginner examples and prompts focus on independent explanations, practical work and deliverables. Python's shared observable-outcome validator now accepts describe-based capabilities and rejects common external-success formulations (for example creating a resume **and getting hired**). This rule is a transparent wording check, not exhaustive natural-language interpretation. AI planning and recovery instructions reinforce the same constraint. Stored outcomes are not automatically rewritten; an invalid outcome can be corrected manually before saving. Capacity formulas and provider fallback behavior are unchanged.

`components/OnePathGuide.jsx` reuses the existing Recovery Assistance illustration in compact editing panels. `data/planGuidance.js` contains short, deterministic tips for goal wording, tasks, outcomes, estimated hours and dates. Tips change on field focus; a deadline risk tip uses existing Python schedule feedback. The guide appears in an active goal or step editor, never as a chat interface or a floating prompt, and never changes/saves data or makes an AI call. Resource and guide styles live in their own scoped style modules. Browser regressions verify wording, resource type/external links, editable outcomes, focus-specific tips, preserved progress and the absence of automatic AI calls.


Overall progress is calculated once in `services/goal_progress.py` and returned to both Goal Workspace and Progress Tracking. Every task counts equally across all milestones: percentage = checked tasks / total tasks * 100. Explicit milestone completion adds no extra percentage credit. Percentages retain one decimal place so small steps are visible. Checking all tasks never marks a milestone completed. Unchecking a task reduces progress; reopening a milestone without changing its tasks does not change progress. Completion counts and remaining-hour calculations remain independent of this display percentage.

Direction result cards have exactly two explanation sections: **Why it matches you** uses deterministic templates grounded in the strongest positive evidence; **What this direction involves** reuses curated catalog path descriptions. Existing saved results receive refreshed descriptions on read without score changes or database writes. The shared OnePathGuide illustration sits beside the explanations. Match charts are always visible. Existing skills/experience and skills to develop use backend strengths and skill gaps, with honest empty states; result cards no longer suggest activities or experiments.



Verified opportunity catalog, synchronization scripts, provider configuration, API routes and UI have been removed. No Supabase tables or records were deleted. If a live import job was scheduled outside this application, disable that job separately.


## Personalized Opportunity Finder

Open **Opportunities** in the existing dashboard. The initial screen reuses Goal Builder's `OnePathGuide` avatar and offers **Find my opportunities**. Generation is explicit; the guide stays visible with contextual loading, error and results messages. Repeated clicks are blocked. Cached results load on entry, refresh and window focus without invoking AI. The example workspace explains the feature without fabricated recommendations or database writes.

Results group participation activities into **Ready now** and **A small step away**. Cards explain the contribution, relevance and first move; expanded details show evidence, existing capabilities, preparation, entry routes and possible gains. Empty capability/preparation sections and empty groups are omitted. These are pathways, not verified vacancies: there are no application links or Apply actions. Opportunity Finder does not generate or rank using participation hours, deadlines, duration or commitments; time planning belongs to Goal Builder.

The backend retrieves saved discovery answers, directions and current goal inputs with the student ID. Evidence IDs are stable hashes of field/value pairs, checked against actual context before results are accepted. Interests, academic context, saved directions and goals never prove capabilities. Goal Builder levels remain topic-specific. Python checks exact prerequisite/capability references, readiness, distinct missing skills and a maximum of two preparation skills totaling twelve hours. The supplied generation prompt uses the existing Gemini/Groq `AIService` and configured fallback model. Provider or validation failures return an honest retryable error without template recommendations or profile/goal changes. Zero or one result is allowed when evidence cannot support more; successful empty results are cached too.

A context/prompt fingerprint invalidates previous recommendations when discovery answers, directions, current goal context, skill levels or instructions change. Saved snapshots survive generation. Exact-title and conservative activity/text similarity checks filter duplicate or dismissed pathways; dismissed activity descriptions are also supplied to AI. These lexical checks cannot guarantee detection of every semantic paraphrase. State changes are serialized by a process lock; run one backend worker.

**Turn into a goal** transfers the selected activity, first move, relevant preparation and available profile evidence in a student-scoped sessionStorage draft. A level is carried over only when the pathway cites the corresponding goal's evidence. The existing Goal Builder opens for review before generating or saving. The handoff creates no goal automatically.

Database prerequisite: review/apply `backend/migrations/004_opportunity_finder.sql` in Supabase SQL Editor if it has not already been applied. It adds only `opportunity_finder_state`, keyed by the existing student UUID, with private JSON state for generated, saved and dismissed pathways. RLS denies browser roles access; the backend uses its existing service-role key. Existing profile, goals and opportunities tables are unchanged. The avatar/refinement update requires **no additional migration**. Read-only live schema inspection still returns HTTP 401, so migration application and live persistence remain unverified. No live database records were changed.

Endpoints under `/api/opportunity-finder/students/{student_id}`: `GET` reads latest cached results; `POST /generate` explicitly generates when context changes or all previous activities were dismissed; `GET /saved` retrieves saves; `GET /{pathway_id}` retrieves details; `POST /{pathway_id}/save` and `/dismiss` record choices. Every database query follows the existing student ownership convention. Email/UUID identification remains prototype-only, not authentication; the repository's deployment restrictions still apply.

Implementation files: backend `schemas/opportunity_finder.py`, `repositories/opportunity_finder.py`, `services/opportunity_finder.py`, `api/routes/opportunity_finder.py`, router composition and migration 004; frontend `pages/OpportunityFinderPage.jsx`, `components/opportunities/PathwayCard.jsx`, `hooks/useOpportunityFinder.js`, `services/opportunityFinder.js`, `styles/opportunity-finder.css`, dashboard wiring and Goal Builder draft handoff. The existing `components/OnePathGuide.jsx` is reused without a separate character. No dependencies or environment variables were added.

Run backend/Vite using the commands at the top of this README. Verification commands: `venv/Scripts/python.exe -m unittest discover -s tests` from `backend`; `npm run build` and `npm run test:e2e` from `frontend`. Latest results: 81 backend tests passed, one opt-in live integration test skipped; all 18 browser tests passed; production build passed. Tests cover five profile contexts, updated goal levels, stable evidence, readiness/prerequisites, provider fallback, cache reuse, save/dismiss actions, renamed duplicates, avatar states, repeated clicks, mobile rendering and a preparation/evidence-aware goal draft. Persistence checks use mocked storage/APIs. Lint remains blocked by the existing ESLint preset configuration reported earlier.

## Landing page

The landing page uses a field-notes visual identity with an original SVG branching-path illustration (`components/ExplorationMap.jsx`), browser-local interest notes, an evolving-direction story and a connected four-feature timeline. `data/journey.js` supplies current feature descriptions to both landing and profile pages. Landing styles are scoped under `op-` classes in `styles/landing.css`. Registration, login and example routes are unchanged; Explore OnePath scrolls to the journey without resetting the scroll position. The AIgnite navbar badge is retained. Interest selections are illustrative and are never saved or used to generate recommendations. Motion respects reduced-motion settings; no dependencies or backend changes are needed for this redesign.

Run `npm run test:e2e -- landing.spec.js journey.spec.js` from `frontend/` to check layouts at 320, 390, 900 and 1440 pixels, keyboard interaction, reduced motion, browser errors, landing CTAs, navigation, and existing profile/example flows. Responsive screenshots are emitted under the ignored `frontend/test-results/` directory.
### Student-facing evidence references

Opportunity Finder keeps evidence IDs in stored validation data, never in public explanation text. Its list, saved-list and detail responses strip accidental ID citations and omit `evidence_ids`/`brings_ids`. Existing saved prose is cleaned on read without rewriting records or generating new recommendations. Prompt instructions also keep IDs out of future prose. All four frontend API clients use the shared `cleanStudentData` safeguard for nested text, including errors, goals, recovery and pathway-to-goal handoffs. Operational IDs remain intact for save/update actions; strings without evidence citations are unchanged, preserving resource metadata and input whitespace. Regression checks cover public endpoints, saved pathways, nested text, handoffs and preserved identifiers.