export default function EvidenceMap({ direction }) {
  const links = direction.evidence.filter((e) => e.relevance > 0);
  return (
    <div className="evidence-map">
      <div className="evidence-map-head">
        <span>Your answer</span>
        <span>Curated signal</span>
        <span>Domain / direction</span>
      </div>
      {links.map((link, index) => (
        <details
          className={`evidence-link relation-${String(link.relevance).replace(".", "")}`}
          key={`${link.field}-${link.matched_tag}-${index}`}
        >
          <summary>
            <span className="evidence-answer">{link.answer}</span>
            <span className="evidence-signal">
              {link.matched_tag}
              <small>{link.relation}</small>
            </span>
            <span className="evidence-target">
              <small>{direction.domain}</small>
              {direction.name}
            </span>
          </summary>
          <p>
            {link.criterion}: {link.relevance} relevance ? {link.priority}{" "}
            priority; contributes {link.points.toFixed(2)} weighted points. This
            link comes from the curated catalog, not an AI-generated connection.
          </p>
        </details>
      ))}
      {!links.length && <p>No supported connections are available yet.</p>}
    </div>
  );
}
