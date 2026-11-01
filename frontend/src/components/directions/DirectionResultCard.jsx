import ContributionBars from "./ContributionBars";
import OnePathGuide from "../OnePathGuide";
import DashboardIcon from "../dashboard/DashboardIcon";

export default function DirectionResultCard({
  compared,
  onCompare,
  direction,
  best,
  saved,
  onSave,
  busy,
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
          <div
            className="finder-score-circle"
            role="meter"
            aria-label="Total profile alignment"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={direction.heuristic_points}
            style={{ "--alignment": `${direction.heuristic_points}%` }}
          >
            <div><strong>{direction.heuristic_points.toFixed(1)}</strong><span>/100</span></div>
          </div>
          <span>Profile alignment</span>
        </div>
      </div>
      <p className="result-coverage">
        Evidence: {direction.evidence_coverage.label}
        {direction.near_tie
          ? " - nearly equally promising with the top score"
          : ""}
      </p>
      <div className="finder-explanation-layout">
        <div className="finder-explanations">
          <section className="finder-explanation-card finder-personal-match">
            <div className="finder-explanation-heading"><span className="finder-explanation-icon" aria-hidden="true"><DashboardIcon name="leaf" size={22} /></span><h3>Why it matches you</h3></div>
            <p>{direction.why[0]}</p>
          </section>
          <section className="finder-explanation-card finder-field-overview">
            <div className="finder-explanation-heading"><span className="finder-explanation-icon" aria-hidden="true"><DashboardIcon name="direction" size={22} /></span><h3>What this direction involves</h3></div>
            <p>{direction.description}</p>
          </section>
        </div>
        <OnePathGuide message="Let's understand why this direction might interest you." />
      </div>
      <div className="finder-match-details">
        <ContributionBars direction={direction} />
      </div>
      <div className="finder-skills-grid">
        <section aria-label="Your existing skills and experience">
          <h3>Your existing skills and experience</h3>
          {direction.strengths.length ? <ul>{direction.strengths.map((strength) => <li key={strength}>{strength}</li>)}</ul>
            : <p>No matching skills or experience reported yet. You can still consider this direction.</p>}
        </section>
        <section aria-label="Skills to develop">
          <h3>Skills to develop</h3>
          {direction.skill_gaps.length ? <ul>{direction.skill_gaps.map((skill) => <li key={skill}>{skill}</li>)}</ul>
            : <p>No additional skill gaps identified from your reported skills.</p>}
        </section>
      </div>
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
    </article>
  );
}
