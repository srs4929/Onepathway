const labels = {
  scenarios: "Scenarios", activities: "Activities", topics: "Topics",
  "work style": "Work style", "skills bonus": "Skills bonus",
  "experience bonus": "Experience bonus", "dislike adjustment": "Dislike penalty",
};

export default function ContributionBars({ direction }) {
  return <section className="finder-contributions">
    <h3>Matching signals</h3>
    <p>Contributions in alignment points. Bonuses and penalties are included; the final score is limited to 0-100 and rounded.</p>
    {Object.entries(direction.criteria).filter(([key, value]) =>
      labels[key] && (Object.hasOwn(direction.dimension_scores, key)
        ? direction.dimension_scores[key] !== null : value !== 0),
    ).map(([key, value]) => <div className={`contribution-row ${value < 0 ? "is-penalty" : ""}`} key={key}>
      <div><span>{labels[key]}</span><strong>{value > 0 ? "+" : ""}{value.toFixed(1)} points</strong></div>
      <div className="contribution-track" role="meter" aria-label={labels[key]} aria-valuemin={-100} aria-valuemax={100} aria-valuenow={value}>
        <span style={{ width: `${Math.abs(value)}%` }} />
      </div>
    </div>)}
    {Object.entries(direction.dimension_scores).filter(([, value]) => value === null).map(([key]) => <p key={key}>{labels[key]}: skipped - no answer provided.</p>)}
  </section>;
}
