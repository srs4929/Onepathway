# OnePath frontend

React + Vite + Tailwind. See the [root README](../README.md) for setup, backend configuration, testing and prototype limitations.

Run `npm install` and `npm run dev` from this directory. Run `npm run build` for a production build and `npm run test:e2e` for the browser suite (requires locally installed Chrome).

`src/App.jsx` composes pages and shared layout. Keep reusable UI in `components/`, route views in `pages/`, stateful browser logic in `hooks/`, FastAPI requests in `services/`, localStorage access in `storage/`, static content in `data/`, and global/shared/page-specific CSS in `styles/`. Browser tests live in `tests/e2e/`, with shared fixtures in `tests/helpers/`.

Supabase access and secrets belong exclusively in the backend.

API routing: `npm run dev` always uses the local Vite `/api` proxy to `http://127.0.0.1:8000`. Production builds use `VITE_API_BASE_URL`, set to the deployed backend HTTPS origin. You can keep that deployed origin in your environment while testing locally.
