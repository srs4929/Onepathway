const labels = [
  "Understanding profile signals",
  "Connecting answers to possible directions",
  "Calculating alignment scores",
  "Ranking directions and checking evidence",
];
export default function MatchingExperience({ result, busy, error, onReveal }) {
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
          ? "Your answers have been matched to the curated directions."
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
          Matching your answers to the curated directions.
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
