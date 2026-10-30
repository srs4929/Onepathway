import { useState } from "react";
import MatchingExperience from "../components/directions/MatchingExperience";
import DirectionComparison from "../components/directions/DirectionComparison";
import { useDirectionFinder } from "../hooks/useDirectionFinder";
import DirectionProfileForm from "../components/directions/DirectionProfileForm";
import DirectionResultCard from "../components/directions/DirectionResultCard";

export default function DirectionFinderPage({ profile: student, isExample }) {
  const [compare, setCompare] = useState([]);
  const finder = useDirectionFinder(isExample ? null : student.id);
  return (
    <div className="direction-finder">
      <header className="finder-page-heading">
        <p className="dash-kicker">DIRECTION FINDER</p>
        <h1>Explore what could fit you.</h1>
        <p>
          Start with curiosity. Discover possibilities across academic
          backgrounds, then test them in practice.
        </p>
      </header>
      <ol className="finder-steps" aria-label="Direction Finder steps">
        {["Your profile", "Matching", "Your directions"].map(
          (label, index) => (
            <li
              key={label}
              aria-current={
                finder.step === ["profile", "matching", "results"][index]
                  ? "step"
                  : undefined
              }
            >
              <span>{index + 1}</span>
              {label}
            </li>
          ),
        )}
      </ol>
      {finder.loading && (
        <p role="status" className="finder-notice">
          Restoring your saved journey...
        </p>
      )}
      {finder.error && (
        <div className="finder-error" role="alert">
          {finder.error}
        </div>
      )}
      {finder.message && (
        <div className="finder-notice" role="status">
          {finder.message}
        </div>
      )}
      {finder.busy && (
        <p className="finder-notice" role="status">
          {finder.busy === "recommend"
            ? "Matching your answers, then checking for optional AI insights. Results still work without AI quota."
            : "Saving your journey..."}
        </p>
      )}
      {finder.step === "profile" && !finder.loading && (
        <>
          <label className="finder-ai-choice">
            <input
              type="checkbox"
              checked={finder.useAI}
              onChange={(event) => finder.setUseAI(event.target.checked)}
              disabled={Boolean(finder.busy)}
            />
            <span>
              Use AI insights when available
              <small>
                Only your exploration answers are sent, not your name or email.
                Rule-based results remain available without AI.
              </small>
            </span>
          </label>
          <DirectionProfileForm
            discovery={finder.discovery}
            profile={finder.profile}
            onChange={finder.change}
            onSubmit={finder.submit}
            busy={Boolean(finder.busy)}
          />
        </>
      )}
      {finder.step === "matching" && (
        <>
          <MatchingExperience
            result={finder.result}
            busy={Boolean(finder.busy)}
            error={finder.error}
            onReveal={() => finder.setStep("results")}
          />
          {finder.error && (
            <button
              className="finder-small-button"
              onClick={() => finder.setStep("profile")}
            >
              Edit answers and retry
            </button>
          )}
        </>
      )}
      {finder.step === "results" && finder.result && (
        <>
          <div className="finder-results-top">
            <div>
              <h2>
                {finder.result.best_match_id
                  ? "Your Best Match & other possibilities"
                  : "A few provisional places to explore"}
              </h2>
              <p>
                Several paths can fit. Treat each result as a hypothesis to
                test.
              </p>
            </div>
            <button
              className="finder-small-button"
              onClick={() => finder.setStep("profile")}
            >
              Update profile
            </button>
          </div>
          <div className="finder-result-status">
            <strong>{finder.result.ai_status.mode}</strong>
            <span>{finder.result.ai_status.detail}</span>
          </div>
          <p
            className={
              finder.result.persistence.status === "error"
                ? "finder-error"
                : "finder-persistence"
            }
          >
            {finder.result.persistence.message}
          </p>
          {(!finder.result.profile_sufficient ||
            finder.result.follow_up_questions.length > 0) && (
            <aside className="finder-followups">
              <h3>
                {finder.result.profile_sufficient
                  ? "Useful questions to explore next"
                  : "These results are provisional. A little more context would help."}
              </h3>
              <ul>
                {finder.result.follow_up_questions.map((question) => (
                  <li key={question}>{question}</li>
                ))}
              </ul>
              <button
                className="finder-text-button"
                onClick={() => finder.setStep("profile")}
              >
                Add to my answers
              </button>
            </aside>
          )}
          <details className="finder-score-notice">
            <summary>How the heuristic works</summary>
            <p>{finder.result.score_notice}</p>
          </details>
          <DirectionComparison
            directions={finder.result.recommendations.filter((direction) =>
              compare.includes(direction.id),
            )}
          />
          <div className="finder-results">
            {finder.result.recommendations.map((direction) => (
              <DirectionResultCard
                key={direction.id}
                compared={compare.includes(direction.id)}
                onCompare={() =>
                  setCompare((previous) =>
                    previous.includes(direction.id)
                      ? previous.filter((id) => id !== direction.id)
                      : previous.length < 2
                        ? [...previous, direction.id]
                        : [previous[1], direction.id],
                  )
                }
                direction={direction}
                best={direction.id === finder.result.best_match_id}
                saved={finder.saved.some(
                  (row) => row.direction_key === direction.id,
                )}
                onSave={finder.save}
                onStart={finder.start}
                busy={Boolean(finder.busy)}
                experiments={finder.experiments}
              />
            ))}
          </div>
        </>
      )}
      {finder.saved.length > 0 && (
        <section className="finder-saved">
          <h2>Saved directions</h2>
          <p>These possibilities can coexist.</p>
          <div>
            {finder.saved.map((row) => (
              <span className="finder-saved-tag" key={row.id}>
                {row.domain} / {row.name}
              </span>
            ))}
          </div>
        </section>
      )}
      {finder.experiments.length > 0 && (
        <section className="finder-started">
          <h2>Your started experiments</h2>
          {finder.experiments.map((row) => (
            <details key={row.id} open>
              <summary>
                {row.title} / {row.status.replaceAll("_", " ")}
              </summary>
              {row.plan ? (
                <>
                  <p>{row.plan.time_note}</p>
                  <ol>
                    {row.plan.instructions.map((instruction, index) => (
                      <li key={index}>{instruction}</li>
                    ))}
                  </ol>
                  <p>
                    <strong>Deliverable:</strong> {row.plan.deliverable}
                  </p>
                  <p>
                    <strong>Reflect afterwards:</strong>{" "}
                    {row.plan.reflection_questions.join(" ")}
                  </p>
                </>
              ) : (
                <p>Experiment plan is not available for this older record.</p>
              )}
            </details>
          ))}
        </section>
      )}
    </div>
  );
}
