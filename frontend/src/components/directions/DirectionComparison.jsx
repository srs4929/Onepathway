export default function DirectionComparison({ directions }) {
  if (directions.length < 2) return null;
  return (
    <section className="direction-comparison">
      <h2>Compare your possibilities</h2>
      <p>
        Differences are clues for an experiment, not reasons to rule a direction
        out.
      </p>
      <div className="comparison-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Alignment & evidence</th>
              {directions.map((d) => (
                <th scope="col" key={d.id}>
                  {d.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[
              "Final score",
              "Evidence coverage",
              "topics",
              "scenarios",
              "activities",
              "work style",
              "Skills bonus",
              "Experience bonus",
              "Dislike penalty",
            ].map((label) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {directions.map((direction) => (
                  <td key={direction.id}>
                    {label === "Final score"
                      ? direction.heuristic_points.toFixed(1)
                      : label === "Evidence coverage"
                        ? direction.evidence_coverage.label
                        : label === "Skills bonus"
                          ? `+${direction.adjustments.skills_bonus}`
                          : label === "Experience bonus"
                            ? `+${direction.adjustments.experience_bonus}`
                            : label === "Dislike penalty"
                              ? `-${direction.adjustments.dislike_penalty}`
                              : direction.dimension_scores[label] === null
                                ? "Unanswered"
                                : direction.dimension_scores[label]?.toFixed(1)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
