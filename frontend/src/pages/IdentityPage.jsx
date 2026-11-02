import { useState } from "react";
import PossibilityUniverse from "../components/PossibilityUniverse";
import { identifyStudent } from "../services/students";

export default function IdentityPage({ mode, onIdentified }) {
  const registering = mode === "register";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const values = Object.fromEntries(new FormData(event.currentTarget));
    values.email = values.email.trim().toLowerCase();
    try {
      const profile = await identifyStudent(mode, values);
      onIdentified(profile, registering);
    } catch (failure) {
      setError({ message: failure.message, status: failure.status });
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="identity-layout section-shell">
      <aside className="identity-aside" aria-label="A universe of possibilities">
        <PossibilityUniverse />
        <p className="identity-art-caption">
          Explore what interests you. Discover what you're capable of. Find a path that feels like yours.
        </p>
        <a className="identity-example-link" href="#example">
          Explore an example <span aria-hidden="true">↗</span>
        </a>
      </aside>
      <div className="form-card">
        <div className="form-tabs">
          <a href="#register" aria-current={registering ? "page" : undefined}>
            Register
          </a>
          <a href="#login" aria-current={!registering ? "page" : undefined}>
            Login
          </a>
        </div>
        <h1>{registering ? "Let’s get to know you." : "Welcome back."}</h1>
        <p>
          {registering
            ? "Create your student profile to begin."
            : "Use the email you registered with to continue."}
        </p>
        <form onSubmit={submit} aria-busy={busy}>
          {registering && (
            <label>
              Full name <span>(required)</span>
              <input
                name="full_name"
                autoComplete="name"
                required
                maxLength={150}
                pattern=".*\S.*"
                placeholder="Your full name"
                disabled={busy}
              />
            </label>
          )}
          <label>
            Email <span>(required)</span>
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              placeholder="you@example.com"
              disabled={busy}
            />
          </label>
          {registering && (
            <>
              <label>
                University <span>(optional)</span>
                <input
                  name="university"
                  autoComplete="organization"
                  maxLength={200}
                  placeholder="Your university"
                  disabled={busy}
                />
              </label>
              <label>
                Academic year <span>(optional)</span>
                <select name="academic_year" defaultValue="" disabled={busy}>
                  <option value="">Select your year</option>
                  {[1, 2, 3, 4].map((year) => (
                    <option key={year} value={year}>
                      Year {year}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {error && (
            <div className="error-message" role="alert">
              {error.message}
              {error.status === 409 && <a href="#login">Go to Login →</a>}
              {error.status === 404 && (
                <a href="#register">Create a profile →</a>
              )}
            </div>
          )}
          <button
            className="button primary form-submit"
            disabled={busy}
            type="submit"
          >
            {busy
              ? "Please wait…"
              : registering
                ? "Create my profile"
                : "Continue to dashboard"}{" "}
            <span aria-hidden="true">↗</span>
          </button>
        </form>
        <p className="form-switch">
          {registering ? "Already have a profile?" : "New to OnePath?"}{" "}
          <a href={registering ? "#login" : "#register"}>
            {registering ? "Log in" : "Register"}
          </a>
        </p>
      </div>
    </section>
  );
}
