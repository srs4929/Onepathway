# OnePath - AI-Powered Career Clarity & Opportunity Navigator
Find your direction. Focus your efforts. 

## Overview
OnePath is an AI-powered platform designed to help individuals navigate career decisions with greater clarity and confidence. In a world full of career advice, skill recommendations, and endless opportunities, knowing which direction to follow can be just as challenging as finding the time to pursue it. Balancing career ambitions with academics, work, and personal responsibilities makes this journey even more difficult. OnePath aims to make career development more focused and manageable by helping individuals move from uncertainty to a clearer sense of direction, without losing sight of their available time and priorities.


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

- **Direction-Driven Goal Building:** Creates personalized roadmaps around a specific outcome, whether it comes from a suggested career direction, an existing career goal, or a personal ambition. The target is broken down into milestones and actionable tasks, with relevant learning resources.

- **Time-Aware Action Planning:** Structures learning tasks around available time, existing commitments, and target deadlines. If the planned workload exceeds available time, OnePath suggests adjustments to the goal or timeline instead of creating an unrealistic schedule.

- **Intelligent Progress & AI-Assisted Recovery:** Tracks progress against planned tasks and milestones. When progress falls behind, an AI-assisted check-in asks about the difficulties, such as losing interest, struggling with a task, or having less time than expected. Based on the response, OnePath suggests changes to the tasks or timeline to help make the goal manageable again, with all changes subject to user approval. 

- **Personalized Opportunity Discovery:**  Uses existing skills and learning progress on the platform to suggest relevant opportunities, such as open-source contributions, research projects, and collaborative work . This helps individuals apply their skills in practical settings instead of remaining stuck in a cycle of learning without hands-on experience.

By connecting these capabilities, OnePath helps individuals move beyond collecting advice and starting endless learning journeys. It gives them a clearer direction, a realistic plan, and a way to keep progressing while making the most of their available time.

## Technology Stack

- **Frontend:** React, Vite, Tailwind CSS
- **Backend:** Python 3.12, FastAPI
- **Database:** Supabase (PostgreSQL)
- **AI Integration:** Google Gemini API, Groq API
- **Deployment:** Vercel
  
## System Architecture
<img width="6734" height="3234" alt="Blank board (2)" src="https://github.com/user-attachments/assets/9bb0e0fd-4f9e-4053-9d04-65fe34d1f8dd" />

## How It Works

1. **Build a Profile:** Provide interests, activity preferences, skills, and previous experiences.
2. **Explore Career Directions:** Receive personalized career direction suggestions with explanations.
3. **Set a Goal:** Choose a suggested direction, an existing career goal, or a personal ambition.
4. **Generate a Roadmap:** Break the target into milestones and tasks with relevant learning resources.
5. **Track Progress:** Monitor completed tasks and milestones and receive AI-assisted recovery suggestions when progress falls behind.
6. **Explore Opportunities:** Discover practical pathways based on existing skills and learning progress.

## Project Structure

```text
OnePath/
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── storage/
│   │   ├── data/
│   │   └── styles/
│   └── tests/
│       ├── e2e/
│       └── helpers/
│
└── backend/
    ├── main.py
    ├── app/
    │   ├── api/
    │   │   └── routes/
    │   ├── schemas/
    │   ├── services/
    │   ├── repositories/
    │   └── core/
    ├── migrations/
    └── tests/
```
## Getting Started

### Prerequisites

- Python 3.12
- Node.js and npm
  
### Configuration

Create a `backend/.env` file using [`backend/.env.example`](backend/.env.example) as a template.

Configure the following environment variables:

```env
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
GEMINI_API_KEY=
GROQ_API_KEY=
```

### Run the Backend

From the repository root, run:

```powershell
python -m venv backend/venv
backend/venv/Scripts/python.exe -m pip install -r backend/requirements.txt
backend/venv/Scripts/python.exe -m uvicorn main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

### Run the Frontend

Open a second terminal and run:

```powershell
cd frontend
npm install
npm run dev
```
