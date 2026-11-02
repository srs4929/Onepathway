import { dashboardSections } from "../../data/dashboard";
import DashboardIcon from "./DashboardIcon";

export default function DashboardWorkspace({ selected, onSelect }) {
  const features = dashboardSections.filter((section) => section.id !== "experiment");

  return (
    <section className="dash-discovery-panel" aria-labelledby="workspace-heading">
      <div className="dash-discovery-intro">
        <div className="dash-guide-avatar" aria-hidden="true">
          <svg viewBox="0 0 160 160" fill="none">
            <circle cx="80" cy="80" r="76" fill="#e5ecd9" />
            <ellipse cx="79" cy="145" rx="43" ry="7" fill="#cdd9bd" />
            <path d="M39 139v-18c0-23 17-38 40-38s40 15 40 38v18" fill="#42644e" />
            <path d="M69 84v14c0 12 21 12 21 0V84" fill="#dbab83" />
            <ellipse cx="79" cy="60" rx="29" ry="34" fill="#edc5a3" />
            <path d="M50 60c-8-30 9-45 30-45 25 0 36 21 28 48l-6-25c-18 10-31 0-31 0S62 53 50 60Z" fill="#344b3c" />
            <path d="M65 61h1m26 0h1" stroke="#344b3c" strokeWidth="5" strokeLinecap="round" />
            <path d="M70 75q9 9 18 0" stroke="#9e624c" strokeWidth="3" strokeLinecap="round" />
            <g className="dash-guide-wave">
              <path d="m108 112 18-24" stroke="#42644e" strokeWidth="19" strokeLinecap="round" />
              <path d="m127 86-5-16m6 8V58m6 20 5-18m0 22 9-12m-20 18c11 8 20 0 20-10" stroke="#edc5a3" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          </svg>
        </div>
        <div className="dash-guide-bubble">
          <span className="dash-kicker">A LITTLE GUIDANCE</span>
          <h2 id="workspace-heading">What can you do here?</h2>
          <p>Hi there! Pick a next step. You can explore, make a plan, or see how far you have come.</p>
        </div>
      </div>
      <div className="dash-discovery-options">
        {features.map((feature, index) => (
          <button
            className={`dash-discovery-option ${selected === feature.id ? "is-selected" : ""}`}
            id={`dash-section-${feature.id}`}
            key={feature.id}
            onClick={() => onSelect(feature.id)}
          >
            <span className={`dash-feature-icon tone-${index}`}>
              <DashboardIcon name={feature.icon} />
            </span>
            <span className="dash-feature-copy">
              <strong>{feature.title}</strong>
              <span>{feature.description}</span>
            </span>
            <DashboardIcon name="arrow" size={16} />
          </button>
        ))}
      </div>
    </section>
  );
}