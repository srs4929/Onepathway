import { useState } from "react";
import EvidenceMap from "./EvidenceMap";
const labels = [
  "Understanding profile signals",
  "Connecting answers to possible directions",
  "Calculating alignment scores",
  "Ranking directions and checking evidence",
];
export default function MatchingExperience({ result, busy, error, onReveal }) {
  const [selected, setSelected] = useState("");
  const direction =
    result?.recommendations.find((row) => row.id === selected) ||
    result?.recommendations[0];
  return (
    <section className="matching-experience">
      <p className="discovery-overline">YOUR CONNECTIONS, MADE VISIBLE</p>
      <h2>
        {result
          ? "Here is how your answers connect."
          : "Connecting your discovery answers."}
      </h2>
      <p>
        {result
          ? "Every connection below uses your answers and an explicit catalog relationship."
          : "Your reviewed profile has been submitted. Server stages stay pending until their completion is confirmed."}
      </p>
      <ol className="matching-operations">
        {labels.map((label, index) => (
          <li
            key={label}
            className={
              result?.matching_stages[index]?.status === "complete"
                ? "is-complete"
                : ""
            }
          >
            <span>
              {result
                ? result.matching_stages[index]?.status === "complete"
                  ? "Done"
                  : "Skip"
                : index + 1}
            </span>
            <div>
              <strong>{label}</strong>
              <small>
                {result
                  ? result.matching_stages[index]?.status === "complete"
                    ? "Completed by the deterministic engine"
                    : "More evidence needed; not calculated"
                  : index === 0
                    ? "Reviewed answers submitted"
                    : "Waiting for server confirmation"}
              </small>
            </div>
          </li>
        ))}
      </ol>
      {busy && !result && (
        <p className="finder-notice" role="status">
          Matching is in progress. Optional AI insights may take longer; scoring
          remains deterministic.
        </p>
      )}
      {error && (
        <p className="finder-error" role="alert">
          {error}
        </p>
      )}
      {result && (
        <>
          <div className="matching-coverage">
            <strong>Evidence coverage</strong>
            <span>{result.evidence_coverage.label}</span>
            <p>
              {result.profile_sufficient
                ? "Enough evidence to offer ranked hypotheses. Coverage is separate from the match score."
                : "More discovery answers are needed: at least two core dimensions and three distinct signals. No Best Match has been invented."}
            </p>
          </div>
          {direction && (
            <>
              <label className="matching-direction-picker">
                Inspect a connection map
                <select
                  value={direction.id}
                  onChange={(event) => setSelected(event.target.value)}
                >
                  {result.recommendations.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name} ({row.heuristic_points.toFixed(1)}/100
                      alignment)
                    </option>
                  ))}
                </select>
              </label>
              <EvidenceMap direction={direction} />
            </>
          )}
          <button
            type="button"
            className="dash-primary-button"
            onClick={onReveal}
          >
            {result.profile_sufficient
              ? "Reveal my directions"
              : "See what would help next"}
          </button>
        </>
      )}
    </section>
  );
}
