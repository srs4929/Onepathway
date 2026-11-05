# OnePath frontend

React + Vite + Tailwind. See the [root README](../README.md) for setup, backend configuration, testing and prototype limitations.

Run `npm install` and `npm run dev` from this directory. Run `npm run build` for a production build and `npm run test:e2e` for the browser suite (requires locally installed Chrome).

`src/App.jsx` composes pages and shared layout. Keep reusable UI in `components/`, route views in `pages/`, stateful browser logic in `hooks/`, FastAPI requests in `services/`, localStorage access in `storage/`, static content in `data/`, and global/shared/page-specific CSS in `styles/`. Browser tests live in `tests/e2e/`, with shared fixtures in `tests/helpers/`.

Supabase access and secrets belong exclusively in the backend.

API routing: `npm run dev` always uses the local Vite `/api` proxy to `http://127.0.0.1:8000`. Production builds use `VITE_API_BASE_URL`, set to the deployed backend HTTPS origin. You can keep that deployed origin in your environment while testing locally.

Recovery shows a supportive response, practical actions, a short explanation, checked before/after changes and progress reassurance directly on the page. The full proposed plan is visible below the actions. There are no dropdowns or expandable sections in recovery; detailed calculation reports are replaced by a simple statement supported by Python validation.

Lost interest asks whether the activities or the goal itself have changed. Students keeping the goal provide a preferred topic/activity before AI generation. Students reconsidering the goal get links to direction exploration and Goal Workspace without an AI rewrite. Vague custom difficulties request clarification. Priorities still require confirmation of known weekly availability. Draft edits need a check and explicit acceptance; completed work remains protected.
