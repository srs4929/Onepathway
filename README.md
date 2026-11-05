# OnePath

**Explore possibilities. Build a plan. Keep moving.**

OnePath (OnePathway) helps university students explore academic and career directions, turn their interests into achievable goals, and keep making progress. It brings direction discovery, practical planning, opportunity exploration, and recovery into one connected student journey.

**[Explore the live demo](https://onepathway-frontend.vercel.app/)**

Choose **Explore an example** to look around without registering.

## The problem

University students are often expected to choose a future before they have had a chance to explore it. Career advice, learning resources, and opportunities are scattered, goals feel vague, and a busy semester can make consistent progress difficult.

## Our solution

OnePath connects exploration with action: understand possible directions, choose something to work toward, follow a realistic plan, and adapt when life or interests change. Students can explore multiple possibilities without committing to one career.

## Key features

- **Profile-Based Direction Matching**: Compare possible directions using interests, activity preferences, scenarios, skills, and experience, with explanations grounded in your answers.
- **Direction-Driven Goal Building**: Turn a saved direction, a new interest, or an independent goal into an editable plan with milestones, tasks, and completion criteria.
- **Time-Aware Action Planning**: Check estimated work against weekly availability and deadlines, and adjust scope or dates when the plan does not fit.
- **Intelligent Progress & AI-Assisted Recovery**: Track completed tasks and milestones, spot schedule risks, and review recovery suggestions. Changes require your approval and preserve completed work.
- **Personalized Opportunity Discovery**: Explore participation pathways such as research support, collaborative projects, and open-source contributions, with preparation guidance. These are suggested activities, not verified open vacancies.

## How OnePath works

**Explore → Choose a Direction → Set a Goal → Follow a Plan → Track Progress → Adapt**

## Where AI adds value

AI helps draft personalized plans, suggest relevant participation pathways, and adapt unfinished work when a student struggles. Direction matching uses transparent rules; Python checks workload, deadlines, plan consistency, and completed-work protections. Direction scores reflect profile alignment and support exploration.

## Technology

- **Frontend:** React, Vite, Tailwind CSS
- **Backend & data:** Python 3.12, FastAPI, Supabase PostgreSQL
- **AI & hosting:** Google Gemini and Groq APIs; Vercel deployment configuration

## Getting started

Requires **Python 3.12**, **Node.js with npm**, and access to the existing OnePath Supabase database.

Create `backend/.env` using [backend/.env.example](backend/.env.example). Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and at least one AI provider key: `GEMINI_API_KEY` or `GROQ_API_KEY`. Keep all secret keys in the backend.

Apply any missing SQL files in [backend/migrations](backend/migrations/) in filename order. These are incremental migrations and assume the core OnePath tables already exist.

From the repository root, start the backend in PowerShell:

```powershell
python -m venv backend/venv
backend/venv/Scripts/python.exe -m pip install -r backend/requirements.txt
backend/venv/Scripts/python.exe -m uvicorn main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. Development automatically forwards API requests to the local backend. Production builds use `VITE_API_BASE_URL` for the deployed backend origin.

### Development layout

- `frontend/src/`: `App.jsx` composes pages; `pages/`, `components/`, `hooks/`, `services/`, `storage/`, `data/`, and `styles/` separate UI, browser behavior, and data responsibilities. Browser tests live in `frontend/tests/e2e/`, with shared helpers in `frontend/tests/helpers/`.
- `backend/`: `main.py` is the entry point; `app/api/routes/`, `schemas/`, `services/`, `repositories/`, and `core/` separate HTTP, validation, workflow rules, database access, and configuration. Backend tests live in `backend/tests/`.

Prototype email identification is not authentication. Use non-sensitive demo data; production use requires proper authentication and authorization.

## Buildathon

Submitted to **Ostad Presents YUNet AIgnite Buildathon 2026**.
