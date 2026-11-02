import StudentProfileCard from "../StudentProfileCard";
import DashboardIcon from "./DashboardIcon";

export default function DashboardHeader({
  profile,
  isExample,
  isMenuOpen,
  onMenuToggle,
  profileMenuRef,
  menuButtonRef,
  pageTitle = "Overview",
}) {
  return (
    <header
      className="dash-topbar"
      onKeyDown={(event) => {
        if (event.key === "Escape" && profileMenuRef.current)
          profileMenuRef.current.open = false;
      }}
    >
      <div className="dash-topbar-title">
        <button
          ref={menuButtonRef}
          className="dash-icon-button dash-menu-toggle"
          aria-label="Toggle navigation"
          aria-controls="dashboard-navigation"
          aria-expanded={isMenuOpen}
          onClick={onMenuToggle}
        >
          <DashboardIcon name="menu" />
        </button>
        <span className="dash-breadcrumb">
          My workspace <span>/</span>
        </span>
        <strong>{pageTitle}</strong>
      </div>
      <div className="dash-topbar-actions">
        <span className="dash-prototype-badge">
          <i />
          {isExample ? "Example mode" : "Student workspace"}
        </span>
        <img
          className="dash-event-badge"
          src={`${import.meta.env.BASE_URL}Built%20for%20AIgnite%202026.png`}
          alt="Built for AIgnite Buildathon 2026"
          width="2105"
          height="747"
        />
        <details className="dash-profile-menu" ref={profileMenuRef}>
          <summary aria-label="Open profile menu">
            <span className="dash-avatar">
              {profile.full_name.charAt(0).toUpperCase()}
            </span>
            <span className="dash-profile-name">
              {profile.full_name.split(" ")[0]}
            </span>
            <DashboardIcon name="chevron" size={13} />
          </summary>
          <div className="dash-profile-popover">
            <StudentProfileCard profile={profile} isExample={isExample} />
            <a href="#landing">
              Back to OnePath <DashboardIcon name="arrow" size={15} />
            </a>
          </div>
        </details>
      </div>
    </header>
  );
}
