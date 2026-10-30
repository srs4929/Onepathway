const BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
export async function directionRequest(path, payload) {
  let response;
  try {
    response = await fetch(`${BASE}/api/directions${path}`, {
      method: payload === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json" },
      ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
      signal: AbortSignal.timeout(90000),
    });
  } catch {
    throw new Error(
      "Direction Finder could not be reached. Please try again; your answers remain on this screen.",
    );
  }
  const data = await response.json().catch(() => null);
  if (!response.ok)
    throw new Error(
      typeof data?.detail === "string"
        ? data.detail
        : response.status === 422
          ? "Please check your answers, tag lengths and weekly hours (0 to 40)."
          : "Student storage is temporarily unavailable. Please retry.",
    );
  return data;
}
