import { useState } from "react";
import {
  clearSession,
  loadSession,
  saveSession,
} from "../storage/studentSession";

export function useStudentSession(navigate) {
  const [profile, setProfile] = useState(loadSession);
  const [notice, setNotice] = useState("");

  function identified(student, registered) {
    const saved = saveSession(student);
    setProfile(student);
    setNotice(
      saved
        ? registered
          ? "Your profile is ready. Welcome to OnePath!"
          : "You’re back in your OnePath journey."
        : "Your profile is loaded for this visit. Browser storage is unavailable, so you’ll need to log in again after refreshing.",
    );
    navigate("dashboard");
  }
  function logout() {
    clearSession();
    setProfile(null);
    setNotice("");
    navigate("landing");
  }
  return { profile, notice, identified, logout };
}
