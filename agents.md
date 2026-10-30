# OnePath — Project Instructions

## 1. Project Overview

OnePath is a continuous direction-discovery and growth platform for university students.

It helps students:
- Discover possible academic and career directions based on their interests, skills and experiences.
- Test interests through practical experiments before committing.
- Create achievable goals and measurable milestones.
- Evaluate opportunities against existing commitments and available time.
- Track progress, recover from setbacks and adapt when interests change.

**Core philosophy:** Students do not need to choose only one direction or figure out their entire future immediately. OnePath helps them explore possibilities, understand trade-offs and make informed decisions as they grow.

The five features must work as one connected student journey, not as separate AI tools.

## 2. Agreed Features

### Feature 1: Direction Finder

Collect student interests, skills, experiences, preferences, aspirations, uncertainties and available time.

Recommend 2–3 plausible directions with:
- Reasons based on the student's answers.
- Relevant skills and interests.
- Potential trade-offs.
- Uncertainties.
- Suggested practical experiments.

Students may explore multiple directions. Never force a single career choice.

### Feature 2: Try Before You Commit

Allow students to select a direction and complete a practical experiment.

Each experiment should have:
- Objective.
- Instructions.
- Estimated duration.
- Concrete deliverable.
- Evidence submission.
- Reflection questions.

Evidence should support different disciplines, not only programming.

### Feature 3: Goal Builder

Allow students to define a desired outcome, available weekly hours and target deadline.

Generate:
- Goal description.
- Milestones.
- Estimated effort.
- Completion criteria.
- Deadlines.

Use deterministic calculations to check feasibility against available capacity. Suggest adjustments when goals are unrealistic.

### Feature 4: Opportunity & Commitment Manager

Allow students to evaluate courses, internships, bootcamps, competitions, research projects and extracurricular activities.

Consider:
- Available time.
- Existing commitments.
- Relevance to current goals.
- Exploration value.
- Skill overlap.
- Opportunity cost.

Possible recommendations:
- Accept.
- Accept with adjustment.
- Defer.
- Decline.

The student always makes the final decision. Do not automatically reject opportunities simply because they involve exploring another direction.

#### Skill-Based Opportunity Recommendations

OnePath should recommend relevant practical opportunities based on the student's interests, current skills, experience, academic level, goals and availability.

Opportunity types include:
- Internships.
- Research assistant positions.
- Competitions and hackathons.
- Volunteer and project-based work.
- Open-source contributions.
- Relevant workshops and courses.

For each recommendation, explain:
- Why it matches the student's profile.
- Required skills and eligibility.
- Skills the student could gain.
- Expected time commitment and duration.
- Skills or preparation needed before applying.

Evaluate recommendations against the student's existing goals, commitments and available time. Do not automatically recommend accepting every relevant opportunity.

**MVP implementation:**
- Start with a curated dataset of opportunities, including realistic sample opportunities.
- Use transparent skill-based matching and eligibility checks.
- Explain why each opportunity is recommended.
- Do not imply that sample opportunities are currently open or accepting applications.
- Live opportunity discovery can be added later.

### Feature 5: Progress & Recovery

Track milestone completion, evidence, reflections, difficulties and changes in interests.

Support:
- Overdue milestone detection.
- Remaining-capacity calculation.
- Revised deadlines.
- Reduced scope.
- Pausing or replacing goals.
- Preserving completed work and previous decisions.

Changing direction is not failure.

## 3. Technology Stack

- Frontend: React + Vite.
- Styling: Tailwind CSS.
- Backend: Python FastAPI.
- Database: Supabase PostgreSQL.
- AI: LLM API accessed only through FastAPI.
- Frontend deployment: Vercel.
- Backend deployment: Render.

Use the existing frontend and backend directories. Do not recreate the project unnecessarily.

## 4. Student Profile and Data Handling

For the hackathon MVP:
- Collect full name and email (required).
- University and academic year are optional.
- Do not implement passwords, Google OAuth or custom JWT authentication.
- Normalize email by trimming whitespace and converting it to lowercase.
- Use a unique UUID as the student ID.
- Check for an existing profile using the normalized email.
- If found, retrieve the existing profile without overwriting its information.
- If not found, create a new profile.
- Return the student ID to the frontend.
- Store the student ID in localStorage to restore the journey in the same browser.
- All student-specific records must reference the same student ID.

Email matching is prototype-only identification, NOT authentication. Anyone who knows an email could potentially retrieve its associated records. Never describe this mechanism as secure or use it for sensitive personal information. Do not expose unrestricted student-record retrieval publicly. Use proper authentication and authorization before production deployment.

## 5. Database

Use the existing Supabase project and database tables.

Expected core tables:
- student_profiles
- student_directions
- student_experiments
- goals
- milestones
- opportunities
- decision_history

Before changing the schema:
1. Inspect the existing database structure.
2. Reuse existing tables and columns.
3. Avoid destructive migrations.
4. Explain any required schema changes before applying them.

Keep database access in FastAPI, not React.

## 6. AI and Business Logic

Use AI for:
- Interpreting natural-language student answers.
- Explaining possible directions.
- Adapting practical experiments.
- Suggesting milestones.
- Extracting opportunity information.
- Interpreting student reflections and difficulties.
- Explaining why an opportunity may match a student's profile.

Use deterministic Python logic for:
- Capacity and time calculations.
- Goal feasibility.
- Deadline validation.
- Skill-based opportunity matching using transparent rules.
- Opportunity eligibility and prerequisite checks.
- Opportunity trade-offs.
- Commitment conflicts.
- Progress tracking.
- State management and data validation.

AI must never override hard constraints. Validate AI outputs before using them in the application.

If the AI API fails, provide a usable fallback instead of crashing the application.

## 7. User Experience

The landing page must explain what OnePath does immediately.

**Headline:**

"You don't need your whole future figured out. You need a way to explore it."

**Description:**

"OnePath helps university students discover possible directions, test their interests through practical experiences, build achievable goals, evaluate opportunities against existing commitments, and adapt as they grow."

Show the five feature explanations on the landing page.

**Primary CTA:** "Discover my directions"

Requirements:
- Modern, polished, responsive interface.
- Clear navigation and consistent design.
- Self-explanatory for judges using the public link without assistance.
- No mandatory registration before judges can explore an example journey.
- Use clear loading, success, empty and error states.
- Avoid unnecessary animations and generic AI chatbot interfaces.
- Maintain one shared student profile and dashboard.

## 8. Development Rules

- Prioritize a functional, deployable hackathon MVP.
- Keep code simple, readable and modular.
- Avoid unnecessary dependencies and abstractions.
- Do not introduce features outside the agreed scope.
- Reuse existing code where possible.
- Inspect files before modifying them.
- Do not overwrite working implementations without checking them.
- Never put API keys or Supabase secret keys in frontend code.
- Use environment variables for secrets.
- Maintain `.env.example` and `.gitignore`.
- Do not hardcode credentials.
- Add basic validation and error handling.
- Test each feature before starting the next.
- Keep explanations and terminal instructions concise.
- Do not print entire files in responses unless requested.
- Do not claim a feature works without testing it.

## 9. Implementation Priority

Build incrementally in this order:

1. Inspect existing project and complete initial setup.
2. Connect FastAPI to Supabase.
3. Implement student profile creation and retrieval.
4. Implement landing page and student dashboard.
5. Implement Direction Finder.
6. Implement Try Before You Commit.
7. Implement Goal Builder.
8. Implement Opportunity & Commitment Manager, including skill-based opportunity recommendations.
9. Implement Progress & Recovery.
10. Connect the complete journey, test and deploy.

Build one working vertical slice at a time.

Do not implement all features in one large operation.

## 10. Current Project Status

The project currently has:
- `frontend/` — React + Vite application created.
- `backend/` — Python virtual environment and FastAPI setup completed.
- Supabase project and database tables created by the developer.

The next task is to inspect the existing code and database configuration, connect FastAPI to Supabase, and implement the initial student profile creation/retrieval flow.

Do not assume a task is complete until the implementation and relevant tests have been checked.
## 11. Modular Structure

- Maintain the module boundaries documented in the root README.
- Keep frontend `App.jsx` for page/layout composition; use `pages/`, `components/`, `hooks/`, `services/`, `storage/`, `data/` and `styles/` for their respective responsibilities.
- Keep backend `main.py` as the entry point. Put HTTP routes in `app/api/routes/`, validation in `app/schemas/`, workflow rules in `app/services/`, Supabase access in `app/repositories/`, and configuration in `app/core/`.
- Keep backend tests under `backend/tests/` and frontend browser tests under `frontend/tests/e2e/`; shared browser helpers belong in `frontend/tests/helpers/`.
- Add to existing modules before creating abstractions. Extract modules when they have a clear responsibility; avoid oversized entry points, duplicate implementations and empty feature scaffolding.
- Update affected imports and documentation when reorganizing files, and rerun the relevant regression tests.
