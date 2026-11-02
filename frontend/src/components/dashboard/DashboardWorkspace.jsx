import { dashboardSections } from "../../data/dashboard";
import DashboardIcon from "./DashboardIcon";

export default function DashboardWorkspace({ selected, onSelect }) {
  return (
    <section className="dash-workspace" aria-labelledby="workspace-heading">
      <div className="dash-section-heading">
        <div>
          <h2 id="workspace-heading">Your exploration toolkit</h2>
          <p>Explore a direction, then build a goal that fits your life.</p>
        </div>
        <span className="dash-muted-label">5 connected stages</span>
      </div>
      <div className="dash-feature-list">
        {dashboardSections.map((section, index) => (
          <article
            className={`dash-feature-row ${selected === section.id ? "is-selected" : ""}`}
            id={`dash-section-${section.id}`}
            key={section.id}
            tabIndex={-1}
          >
            <button
              className="dash-feature-button"
              onClick={() =>
                onSelect(selected === section.id ? "overview" : section.id)
              }
              aria-expanded={selected === section.id}
              aria-controls={`dash-preview-${section.id}`}
            >
              <span className={`dash-feature-icon tone-${index}`}>
                <DashboardIcon name={section.icon} />
              </span>
              <span className="dash-feature-copy">
                <strong>{section.title}</strong>
                <span>{section.description}</span>
              </span>
              <span className="dash-coming-label">
                {["direction", "goal", "progress", "opportunity"].includes(section.id)
                  ? "Explore now"
                  : "Coming soon"}
              </span>
              <DashboardIcon name="chevron" size={16} />
            </button>
            {selected === section.id && (
              <p
                className="dash-feature-preview"
                id={`dash-preview-${section.id}`}
              >
                {section.preview}
              </p>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
