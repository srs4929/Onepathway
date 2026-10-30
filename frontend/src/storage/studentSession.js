export const SESSION_KEY = "onepath.student";
export const STUDENT_ID_KEY = "onepath.studentId";
export function loadSession(storage) {
  try {
    storage ??= window.localStorage;
    const profile = JSON.parse(storage.getItem(SESSION_KEY));
    if (
      profile &&
      typeof profile.id === "string" &&
      typeof profile.full_name === "string" &&
      typeof profile.email === "string" &&
      storage.getItem(STUDENT_ID_KEY) === profile.id
    )
      return profile;
  } catch {
    /* Corrupted cache must never prevent exploration. */
  }
  return null;
}
export function saveSession(profile, storage) {
  try {
    storage ??= window.localStorage;
    storage.setItem(STUDENT_ID_KEY, profile.id);
    storage.setItem(SESSION_KEY, JSON.stringify(profile));
    return true;
  } catch {
    clearSession(storage);
    return false;
  }
}
export function clearSession(storage) {
  try {
    storage ??= window.localStorage;
    storage.removeItem(STUDENT_ID_KEY);
    storage.removeItem(SESSION_KEY);
  } catch {
    /* The in-memory session still ends if storage is blocked. */
  }
}
