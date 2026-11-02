// Public backend origin only. Local development uses Vite's /api proxy.
// Never put Supabase or AI credentials in VITE_ variables.
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "")
  .trim()
  .replace(/\/+$/, "");