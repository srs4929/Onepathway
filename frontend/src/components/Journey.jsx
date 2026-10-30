import { features } from "../data/journey";

export default function Journey({ compact = false }) {
  return (
    <div className={compact ? "journey compact" : "journey"}>
      {features.map(([number, title, subtitle]) => (
        <div className="journey-step" key={number}>
          <span className="step-number">{number}</span>
          <div>
            <strong>{title}</strong>
            <p>{subtitle}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
