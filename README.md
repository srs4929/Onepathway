# OnePath - AI-Powered Career Clarity & Opportunity Navigator
Find your direction. Focus your efforts. 

## Overview
OnePath is an AI-powered platform designed to help individuals navigate career decisions with greater clarity and confidence. In a world full of career advice, skill recommendations, and endless opportunities, knowing which direction to follow can be just as challenging as finding the time to pursue it . Balancing career ambitions with academics, work, and personal responsibilities makes this journey even more difficult. OnePath aims to make career development more focused and manageable by helping individuals move from uncertainty to a clearer sense of direction, without losing sight of their available time and priorities.


## Problem Statement

Choosing a career direction is increasingly confusing. There is no shortage of career advice or learning resources. YouTube videos, Facebook groups, online communities, and professionals constantly recommend skills and career paths. But **what works for one person may not be right for another.** People are often left wondering which direction actually matches their interests, strengths, and abilities.

This uncertainty creates several challenges:

- **Constantly Changing Directions:** Someone starts learning a skill after following one recommendation, only to discover another that seems more valuable. They switch paths, leave previous learning unfinished, and get caught in a cycle of starting new things without making meaningful progress.

- **Unrealistic Learning Plans:** People often create ideal schedules without considering academic responsibilities, jobs, personal commitments, and limited available time. Eventually, they fall behind, lose motivation, and abandon their goals.

- **Unclear Skill Gaps:** When applying for jobs or internships, many struggle to identify which skills they already have, which requirements they lack, and what they should learn next.

- **Fragmented Career Journey:** Career exploration, skill development, goal planning, and opportunity discovery happen across different platforms, leaving individuals to connect everything on their own.

**The real problem is not the lack of advice or learning resources. It is the lack of a clear, personalized, and realistic path that connects where someone is now to where they want to be, while considering the time and resources they actually have.**


## Our Solution

OnePath transforms career development from a confusing cycle of scattered advice and unfinished learning into a structured, personalized journey. Instead of blindly following recommendations or creating unrealistic plans, individuals can make informed decisions based on their interests, abilities, goals, and actual available time.

OnePath brings five connected capabilities into one platform:

- **Profile-Based Direction Matching:** Instead of recommending popular or trending career paths based on a single interest, OnePath evaluates multiple dimensions of an individual's profile, including interests, activity preferences, real-life scenarios, existing skills, and previous experiences. Each factor provides a different perspective on career suitability, helping identify directions that better align with who someone is, what they enjoy doing, and what they can already bring to the table. Recommendations also include explanations grounded in the user's responses, so they can understand why a particular direction is suggested rather than blindly following another career recommendation.

- **Direction-Driven Goal Building:** Whether users choose a direction suggested by OnePath, follow a career they already want to pursue, or explore an alternative interest, they can turn it into an actionable roadmap. OnePath considers their desired outcome, available daily time, and target deadline to create milestones, tasks, and relevant learning resources. If the goal cannot realistically fit the available time, it suggests adjustments or alternative timelines instead of creating an overloaded plan.

- **Time-Aware Action Planning:** Build realistic learning plans around weekly availability, existing commitments, and deadlines. When a plan exceeds available time, identify the mismatch and adjust its scope or schedule.

- **Intelligent Progress & AI-Assisted Recovery:** Track completed tasks and milestones, identify potential delays, and receive suggestions to get back on track. Users remain in control of every change, with completed work preserved.

- **Personalized Opportunity Discovery:** Explore relevant participation pathways, including research support, collaborative projects, and open-source contributions, with guidance on preparation and the skills needed to pursue them.

By connecting these capabilities, OnePath helps individuals move beyond collecting advice and starting endless learning journeys. It gives them a clearer direction, a realistic plan, and a way to keep progressing while making the most of their available time.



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
