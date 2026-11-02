import Brand from "../Brand";
import { dashboardSections } from "../../data/dashboard";
import DashboardIcon from "./DashboardIcon";

export default function DashboardSidebar({
  profile,
  isExample,
  isOpen,
  activeSection,
  onNavigate,
  onClose,
  onLogout,
}) {
  return (
    <>
      {isOpen && (
        <button
          className="dash-menu-backdrop"
          aria-label="Close navigation"
          onClick={onClose}
        />
      )}
      <aside
        className={`dash-sidebar ${isOpen ? "is-open" : ""}`}
        id="dashboard-navigation"
        aria-label="Dashboard sidebar"
      >
        <div className="dash-sidebar-brand">
          <Brand />
          <button
            className="dash-icon-button dash-mobile-close"
            aria-label="Close menu"
            onClick={onClose}
          >
            <DashboardIcon name="close" />
          </button>
        </div>
        <div className="dash-sidebar-content">
          <p className="dash-nav-caption">WORKSPACE</p>
          <nav className="dash-nav" aria-label="Dashboard navigation">
            <button
              className={activeSection === "overview" ? "is-active" : ""}
              onClick={() => onNavigate("overview")}
              aria-current={activeSection === "overview" ? "page" : undefined}
              title="Overview"
            >
              <DashboardIcon name="overview" />
              <span>Overview</span>
              <i />
            </button>
            {dashboardSections.filter((section) => section.id !== "experiment").map((section) => (
              <button
                key={section.id}
                className={activeSection === section.id ? "is-active" : ""}
                onClick={() => onNavigate(section.id)}
                aria-current={
                  activeSection === section.id ? "location" : undefined
                }
                title={section.label}
              >
                <DashboardIcon name={section.icon} />
                <span>{section.label}</span>
              </button>
            ))}
          </nav>
          <div className="dash-sidebar-note">
            <DashboardIcon name="leaf" size={22} />
            <strong>A little room to grow.</strong>
            <p>
              Your path can change.
              <br />
              Your learning stays with you.
            </p>
            <span>ONE STEP AT A TIME</span>
          </div>
        </div>
        <div className="dash-sidebar-bottom">
          <button
            className="dash-sidebar-profile"
            onClick={() => onNavigate("profile")}
            title="View student profile"
          >
            <span className="dash-avatar">
              {profile.full_name.charAt(0).toUpperCase()}
            </span>
            <span>
              <h2>{profile.full_name}</h2>
              <small>
                {isExample ? "Example student" : "Student workspace"}
              </small>
            </span>
            <DashboardIcon name="chevron" size={15} />
          </button>
          {isExample ? (
            <a className="dash-logout" href="#landing">
              <DashboardIcon name="logout" size={17} />
              <span>Exit example</span>
            </a>
          ) : (
            <button className="dash-logout" onClick={onLogout}>
              <DashboardIcon name="logout" size={17} />
              <span>Log out</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
