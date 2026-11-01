import ContributionBars from "./ContributionBars";
export default function DirectionComparison({ directions }) {
  if (!directions.length) return null;
  return <section className="direction-comparison">
    <h2>Compare your possibilities</h2>
    <p>{directions.length < 2 ? "Choose another direction to compare." : "Try an experiment to learn which kind of work you enjoy."}</p>
    <div className="finder-comparison-grid">{directions.map((direction) => <article key={direction.id}>
      <span className="finder-domain">{direction.domain}</span>
      <h3>{direction.name}</h3>
      <strong>{direction.heuristic_points.toFixed(1)}/100 alignment</strong>
      <div className="result-score-bar"><span style={{width: `${direction.heuristic_points}%`}} /></div>
      <p>{direction.why[0]}</p>
      <p>Evidence: {direction.evidence_coverage.label}</p>
      <ContributionBars direction={direction} />
    </article>)}</div>
  </section>;
}
