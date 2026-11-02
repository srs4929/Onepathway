import { API_BASE_URL, cleanStudentData } from "./api";
export async function goalRequest(path, payload) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/goals${path}`, {
      method: payload === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json" },
      ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
      signal: AbortSignal.timeout(240000),
    });
  } catch {
    throw new Error(
      "OnePath could not be reached. Your current plan is still on this screen; please retry.",
    );
  }
  const data = cleanStudentData(await response.json().catch(() => null));
  if (!response.ok) {
    const detail = data?.detail;
    const failure = new Error(
      typeof detail === "string" ? detail : detail?.message ||
      (response.status === 422 ? "Check the goal description, skill level, hours, dates and milestone fields." : "Goal Builder is temporarily unavailable. Please retry."),
    );
    failure.code = detail?.code;
    failure.status = response.status;
    failure.detail = detail;
    throw failure;
  }
  return data;
}
