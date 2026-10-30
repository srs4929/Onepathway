import { useState } from "react";
import Journey from "../components/Journey";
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
      <aside className="identity-aside">
        <span className="eyebrow">YOUR PATH STARTS WITH YOU</span>
        <h1>
          A starting point.
          <br />
          <em>Not a final answer.</em>
        </h1>
        <p>
          One profile to bring your interests, experiments and next steps
          together as you grow.
        </p>
        <Journey compact />
        <a className="text-link" href="#example">
          Just looking? Explore the example →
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
        <h2>{registering ? "Let’s get to know you." : "Welcome back."}</h2>
        <p>
          {registering
            ? "Create your student profile to begin."
            : "Use the email you registered with to continue."}
        </p>
        <div className="prototype-note">
          <strong>Hackathon prototype</strong>
          <p>
            Email-only login is identification, not secure authentication.
            Anyone who knows your email could access your profile. Use a
            non-sensitive demo email and don’t share sensitive information.
          </p>
        </div>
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
                  {[1, 2, 3, 4, 5, 6].map((year) => (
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
