const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
export async function identifyStudent(mode, payload) {
  let response;
  try {
    response = await fetch(`${API_BASE}/api/students/${mode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new Error(
      "We could not reach OnePath. Check your connection and try again. The example journey is still available.",
    );
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      typeof data?.detail === "string"
        ? data.detail
        : response.status === 422
          ? "Please check your email and required fields."
          : "Student profiles are temporarily unavailable. Please try again.";
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  if (!data?.id || !data?.email || !data?.full_name)
    throw new Error(
      "We could not load your profile. Please try logging in again.",
    );
  return data;
}
