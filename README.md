# OnePath: first vertical slice

React + Vite + Tailwind frontend; FastAPI backend; existing Supabase `student_profiles` table.

Implemented: landing, separate registration and email login, example dashboard, student dashboard, browser restoration and logout. The five planned journey features are described and marked upcoming, not implemented.

## Run locally (PowerShell)

From the repository root, install backend dependencies in the existing virtual environment:

```powershell
backend/venv/Scripts/python.exe -m pip install -r backend/requirements.txt
```

Keep your existing `backend/.env`. Required keys are documented in `backend/.env.example`. Both project URLs and URLs ending in `/rest/v1/` are accepted. The API maps `full_name` to the existing database `name` column; no schema migration was made.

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

Open http://localhost:5173. Vite proxies `/api` to the backend. Example mode works without the backend or database. Registration rejects duplicate normalized emails; login only retrieves existing profiles. Logout removes OnePath's cached profile and student ID, leaving unrelated browser storage intact.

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
