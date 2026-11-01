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
            ? "Matching your answers to possible directions."
            : "Saving your journey..."}
        </p>
      )}
      {finder.step === "profile" && !finder.loading && (
        <>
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
                  : "Add a little more to discover your directions"}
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
          <p
            className={
              finder.result.persistence.status === "error"
                ? "finder-error"
                : "finder-persistence"
            }
          >
            {finder.result.persistence.message}
          </p>
          {!finder.result.profile_sufficient && (
            <aside className="finder-followups">
              <h3>
                {finder.result.profile_sufficient
                  ? "Useful questions to explore next"
                  : "A little more context would help."}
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
            <summary>How does matching work?</summary>
            <p>We connect your interests, activities, scenarios and work preferences to a curated catalog. Skills and experience can add support; dislikes can reduce alignment. These are exploration clues, not predictions of career success.</p>
            {finder.result.profile_sufficient && <ul>{finder.result.follow_up_questions.map((question) => <li key={question}>{question}</li>)}</ul>}
          </details>
          <DirectionComparison
            directions={finder.result.recommendations.filter((direction) =>
              compare.includes(direction.id),
            )}
          />
          {finder.result.best_match_id && <h2 className="finder-section-title">Your strongest connection</h2>}
          <div className="finder-results">
            {finder.result.recommendations.map((direction, index) => (
              <div key={direction.id}>
              {index === 1 && <h2 className="finder-section-title">Other possible directions</h2>}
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
                busy={Boolean(finder.busy)}
              />
              </div>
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
