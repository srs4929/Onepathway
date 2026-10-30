const BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
export async function goalRequest(path, payload) {
  let response;
  try {
    response = await fetch(`${BASE}/api/goals${path}`, {
      method: payload === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json" },
      ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
      signal: AbortSignal.timeout(240000),
    });
  } catch {
    throw new Error(
      "Goal Builder could not be reached. Your current plan is still on this screen; please retry.",
    );
  }
  const data = await response.json().catch(() => null);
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
