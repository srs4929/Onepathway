import EvidenceMap from "./EvidenceMap";
import ExperimentCard from "./ExperimentCard";

function List({ title, items, empty }) {
  return (
    <section>
      <h4>{title}</h4>
      {items.length ? (
        <ul>
          {items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      ) : (
        <p>{empty}</p>
      )}
    </section>
  );
}
export default function DirectionResultCard({
  compared,
  onCompare,
  direction,
  best,
  saved,
  onSave,
  onStart,
  busy,
  experiments,
}) {
  return (
    <article className={`finder-result-card ${best ? "finder-best" : ""}`}>
      <div className="finder-result-heading">
        <div>
          <span className="finder-domain">{direction.domain}</span>
          <h2>{direction.name}</h2>
        </div>
        <div className="finder-match-label">
          {best && (
            <strong>
              Best Match{direction.provisional ? " (provisional)" : ""}
            </strong>
          )}
          <span>
            {direction.heuristic_points.toFixed(1)}/100 profile alignment
          </span>
        </div>
      </div>
      <div
        className="result-score-bar"
        aria-label={`${direction.heuristic_points} out of 100 profile alignment`}
      >
        <span style={{ width: `${direction.heuristic_points}%` }} />
      </div>
      <p className="result-coverage">
        Evidence: {direction.evidence_coverage.label}
        {direction.near_tie
          ? " - nearly equally promising with the top score"
          : ""}
      </p>
      <p className="finder-rank-reason">{direction.rank_reason}</p>
      {direction.provisional && (
        <p className="finder-provisional">
          Provisional: your interest in this work still needs testing.
        </p>
      )}
      <div className="finder-why">
        <h3>Why this matches you</h3>
        <ul>
          {direction.why.map((why, index) => (
            <li key={index}>{why}</li>
          ))}
        </ul>
        <h4>How that connects to the work</h4>
        {direction.reasoning.map((text, index) => (
          <p key={index}>{text}</p>
        ))}
      </div>
      {direction.ai_explanation && (
        <aside className="finder-ai-insight">
          <strong>AI insight - separate from your heuristic score</strong>
          <p>{direction.ai_explanation}</p>
          <small>
            Based on:{" "}
            {direction.ai_evidence_quotes
              .map((quote) => `"${quote}"`)
              .join("; ")}
          </small>
        </aside>
      )}
      <div className="finder-card-actions">
        <button
          type="button"
          className="finder-save-button"
          onClick={() => onSave(direction)}
          disabled={busy || saved}
        >
          {saved ? "Saved to your directions" : "Save direction"}
        </button>
        <button
          className="finder-small-button"
          type="button"
          aria-pressed={compared}
          onClick={onCompare}
        >
          {compared ? "Remove from comparison" : "Compare direction"}
        </button>
        <span>You can save more than one.</span>
      </div>
      <details className="finder-reasoning">
        <summary>Evidence, score breakdown & trade-offs</summary>
        <EvidenceMap direction={direction} />
        <div className="finder-detail-grid">
          <section>
            <h4>Normalized core dimensions</h4>
            {Object.entries(direction.dimension_scores).map(([name, value]) => (
              <p key={name}>
                {name}:{" "}
                {value === null
                  ? "Unanswered (weight redistributed)"
                  : `${value.toFixed(1)}/100 at ${Math.round((direction.effective_weights[name] || 0) * 100)}% effective weight`}
              </p>
            ))}
            <p>
              Base score {direction.base_score.toFixed(2)} + skills{" "}
              {direction.adjustments.skills_bonus} + experience{" "}
              {direction.adjustments.experience_bonus} - dislikes{" "}
              {direction.adjustments.dislike_penalty}. Final score is clamped to
              0-100.
            </p>
          </section>
          <section>
            <h4>Supporting answers</h4>
            {direction.evidence.length ? (
              direction.evidence.map((e, index) => (
                <p key={index}>
                  <strong>{e.field.replaceAll("_", " ")}:</strong> "{e.answer}"
                  to {e.matched_tag} (+{e.points})
                </p>
              ))
            ) : (
              <p>No direct answer evidence yet.</p>
            )}
            <h4>Heuristic breakdown</h4>
            <dl className="finder-score-breakdown">
              {Object.entries(direction.criteria).map(([key, value]) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>
          <div>
            <List
              title="Existing strengths"
              items={direction.strengths}
              empty="Not reported yet. You can still explore this direction."
            />
            <List
              title="Skills to develop"
              items={direction.skill_gaps}
              empty="Keep testing and developing your skills."
            />
          </div>
          <List
            title="Challenges & potential mismatches"
            items={direction.challenges}
          />
          <List
            title="What remains uncertain"
            items={direction.uncertainties}
          />
          <List title="Practical constraints" items={direction.constraints} />
        </div>
      </details>
      <details className="finder-paths">
        <summary>
          Explore {direction.paths.length} paths & beginner experiments
        </summary>
        {direction.paths.map((path) => (
          <section className="finder-path" key={path.id}>
            <h3>{path.name}</h3>
            <p>{path.description}</p>
            <p>
              <strong>Useful skills:</strong> {path.skills.join(", ")}.
            </p>
            <p>
              <strong>Prerequisites:</strong> {path.prerequisites.join(" ")}
            </p>
            <p>
              <strong>Learning path:</strong> {path.learning_path.join(" -> ")}
            </p>
            {path.experiments.map((experiment) => (
              <ExperimentCard
                key={experiment.id}
                experiment={experiment}
                onStart={(e, hours) => onStart(direction, e, hours)}
                busy={busy}
                started={experiments.some(
                  (row) => row.plan?.id === experiment.id,
                )}
              />
            ))}
          </section>
        ))}
      </details>
    </article>
  );
}
