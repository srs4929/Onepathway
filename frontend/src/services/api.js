// Public backend origin only. Local development uses Vite's /api proxy.
// Never put Supabase or AI credentials in VITE_ variables.
export const API_BASE_URL = import.meta.env.DEV
  ? ""
  : (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");
// Keep evidence references in structured fields, never in student-facing prose.
export function cleanStudentData(value) {
  if (typeof value === "string") {
    if (!/\be_[0-9a-f]{20}\b/i.test(value)) return value;
    return value
      .replace(/[([]\s*(?:`?\be_[0-9a-f]{20}\b`?\s*[,;]?\s*)+[)\]]/gi, "")
      .replace(/`?\be_[0-9a-f]{20}\b`?/gi, "")
      .replace(/[ \t]+([,.;:!?])/g, "$1")
      .replace(/[ \t]{2,}/g, " ")
      .trim();
  }
  if (Array.isArray(value)) return value.map(cleanStudentData);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [
      key,
      /(^|_)ids?$/.test(key) ? item : cleanStudentData(item),
    ]));
  }
  return value;
}