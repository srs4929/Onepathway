const BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
export async function pathwayRequest(studentId, path = "", payload) {
  let response;
  try {
    response = await fetch(`${BASE}/api/opportunity-finder/students/${studentId}${path}`, {
      method: payload === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json" },
      ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
      signal: AbortSignal.timeout(180000),
    });
  } catch { throw new Error("OnePath could not be reached. Please retry."); }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(typeof data?.detail === "string" ? data.detail : data?.detail?.message || "Opportunity Finder is unavailable. Please retry.");
  return data;
}
