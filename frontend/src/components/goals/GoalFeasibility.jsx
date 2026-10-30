export default function GoalFeasibility({ result: r, dirty }) {
  const work = r.remaining_estimated_hours,
    available = r.available_capacity;
  const spare = available - work;
  return (
    <section
      className={`goal-feasibility ${r.status === "Not feasible" ? "is-overloaded" : ""}`}
      aria-label="Time and feasibility check"
      aria-busy={dirty || undefined}
    >
      <h2>Does this fit your week?</h2>
      {!dirty && <>
      <strong>
        {r.status === "Feasible"
            ? "You have enough time"
            : r.status === "Feasible with adjustments"
              ? "Your plan is a little tight"
              : "Let's adjust this plan"}
      </strong>
      <p>
        {r.status === "Feasible"
          ? "Your plan leaves room for unexpected commitments."
          : r.status === "Feasible with adjustments"
            ? "Your plan may be a little tight. Try a smaller task or give yourself more time."
            : "Some tasks or dates need changing before this plan will fit your time."}
      </p>
      <dl className="goal-time-grid">
        <div>
          <dt>Time the steps may take</dt>
          <dd>{work} hours</dd>
        </div>
        <div>
          <dt>Time you have</dt>
          <dd>{available.toFixed(1)} hours</dd>
        </div>
        <div>
          <dt>{spare < 0 ? "Extra time needed" : "Spare time"}</dt>
          <dd>{Math.abs(spare).toFixed(1)} hours</dd>
        </div>
      </dl>
      <div
        className="goal-progress-track"
        role="meter"
        aria-label="Time needed compared with time available"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(
          100,
          available ? (work / available) * 100 : 100,
        )}
      >
        <span
          style={{
            width: `${Math.min(100, available ? (work / available) * 100 : 100)}%`,
          }}
        />
      </div>
      {!dirty && r.issues.length > 0 && (
        <ul>
          {r.issues.map((v) => (
            <li key={v}>{v}</li>
          ))}
        </ul>
      )}
      {!dirty && r.suggestions.length > 0 && (
        <ul>
          {r.suggestions.map((v) => (
            <li key={v}>{v}</li>
          ))}
        </ul>
      )}
      <details>
        <summary>See how we checked your plan</summary>
        <p>
          {r.weekly_hours} hours per week over {r.weeks_until_deadline} weeks
          gives {available.toFixed(1)} hours. Estimated time left: {work} hours.
        </p>
        {r.milestone_checks.map((c) => (
          <p key={c.id}>
            {c.title}: {c.cumulative_remaining_hours}h needed by its date;{" "}
            {c.capacity_by_deadline.toFixed(1)}h available.
          </p>
        ))}
        {r.notes.map((v) => (
          <p key={v}>{v}</p>
        ))}
      </details>
      </>}
    </section>
  );
}
