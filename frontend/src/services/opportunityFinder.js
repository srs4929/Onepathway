import { API_BASE_URL, cleanStudentData } from "./api";
export async function pathwayRequest(studentId, path = "", payload) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/opportunity-finder/students/${studentId}${path}`, {
      method: payload === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json" },
      ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
      signal: AbortSignal.timeout(180000),
    });
  } catch { throw new Error("OnePath could not be reached. Please retry."); }
  const data = cleanStudentData(await response.json().catch(() => null));
  if (!response.ok) throw new Error(typeof data?.detail === "string" ? data.detail : data?.detail?.message || "Opportunity Finder is unavailable. Please retry.");
  return data;
}
