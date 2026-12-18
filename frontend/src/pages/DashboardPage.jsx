import OpportunityFinderPage from "./OpportunityFinderPage";
import { useEffect, useRef, useState } from "react";
import DirectionFinderPage from "./DirectionFinderPage";
import ProgressTracking from "../components/dashboard/ProgressTracking";
import GoalBuilderPage from "./GoalBuilderPage";
import DashboardSidebar from "../components/dashboard/DashboardSidebar";
import DashboardHeader from "../components/dashboard/DashboardHeader";
import DashboardOverview from "../components/dashboard/DashboardOverview";
import DashboardWorkspace from "../components/dashboard/DashboardWorkspace";
import DashboardIcon from "../components/dashboard/DashboardIcon";

export default function DashboardPage({
  profile,
  isExample,
  notice,
  onLogout,
  view = "overview",
  theme,
  onToggleTheme,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState(() => {
    try { return sessionStorage.getItem("onepath.dashboardSection") || "overview"; } catch { return "overview"; }
  });
  const profileMenuRef = useRef(null);
  const menuToggleRef = useRef(null);

  useEffect(() => {
    function escapeMenu(event) {
      if (event.key === "Escape" && menuOpen) {
        setMenuOpen(false);
        menuToggleRef.current?.focus();
      }
    }
    window.addEventListener("keydown", escapeMenu);
    return () => window.removeEventListener("keydown", escapeMenu);
  }, [menuOpen]);

  function navigateSection(section) {
    setMenuOpen(false);
    try { sessionStorage.setItem("onepath.dashboardSection", section); } catch { /* Navigation remains usable without storage. */ }
    if (section === "profile") {
      profileMenuRef.current.open = true;
      profileMenuRef.current.querySelector("summary")?.focus();
      return;
    }
    if (section === "direction") {
      window.location.hash = isExample ? "example-directions" : "directions";
      return;
    }
    if (section === "goal") {
      window.location.hash = isExample ? "example-goals" : "goals";
      return;
    }
    if (view !== "overview")
      window.location.hash = isExample ? "example" : "dashboard";
    setActiveSection(section);
    if (section === "overview") window.scrollTo({ top: 0 });
    else
      requestAnimationFrame(() => {
        const target = document.getElementById(`dash-section-${section}`);
        target?.scrollIntoView({ block: "center" });
        target?.focus({ preventScroll: true });
      });
  }

  return (
    <div className="dashboard-app">
      <DashboardSidebar
        profile={profile}
        isExample={isExample}
        isOpen={menuOpen}
        activeSection={
          view === "directions"
            ? "direction"
            : view === "goals"
              ? "goal"
              : activeSection
        }
        onNavigate={navigateSection}
        onClose={() => setMenuOpen(false)}
        onLogout={onLogout}
      />
      <div className="dash-main">
        <DashboardHeader
          profile={profile}
          isExample={isExample}
          pageTitle={
            view === "directions"
              ? "Direction Finder"
              : view === "goals"
                ? "Goal Builder"
                : activeSection === "opportunity" ? "Opportunity Finder" : activeSection === "progress" ? "Progress Tracking" : "Overview"
          }
          isMenuOpen={menuOpen}
          onMenuToggle={() => setMenuOpen(!menuOpen)}
          profileMenuRef={profileMenuRef}
          menuButtonRef={menuToggleRef}
          theme={theme}
          onToggleTheme={onToggleTheme}
        />
        <div className="dash-content" id="dash-overview">
          {isExample && (
            <div className="dash-example-banner">
              <span>
                <strong>Example workspace</strong>
                <span className="dash-example-divider">/</span>Alex is
                fictional. Nothing here is saved.
              </span>
              <a href="#register">
                Start my own journey <DashboardIcon name="arrow" size={14} />
              </a>
            </div>
          )}
          {notice && !isExample && (
            <div className="dash-success" role="status">
              {notice}
            </div>
          )}
          {view === "directions" ? (
            <DirectionFinderPage profile={profile} isExample={isExample} />
          ) : view === "goals" ? (
            <GoalBuilderPage profile={profile} isExample={isExample} />
          ) : activeSection === "opportunity" ? (
            <OpportunityFinderPage profile={profile} isExample={isExample} />
          ) : activeSection === "progress" ? (
            <ProgressTracking studentId={profile.id} isExample={isExample} onReview={() => navigateSection("goal")} />
          ) : (
            <>
              <section className="dash-welcome">
                <div>
                  <p className="dash-kicker">YOUR SPACE TO MOVE FORWARD</p>
                  <h1>
                    Welcome back, {profile.full_name.split(" ")[0]}
                    <span>.</span>
                  </h1>
                  <p>
                    A little curiosity. A manageable next step. A path that
                    feels like you.
                  </p>
                </div>
                <span className="dash-welcome-tag">
                  <DashboardIcon name="leaf" size={16} />
                  Grow at your own pace
                </span>
              </section>
              <DashboardOverview
                onNavigate={navigateSection}
                studentId={isExample ? null : profile.id}
              />
              <section
                className="dash-next-action"
                aria-labelledby="next-action-heading"
              >
                <div className="dash-next-copy">
                  <span className="dash-next-label">
                    <span />
                    YOUR NEXT STEP
                  </span>
                  <h2 id="next-action-heading">
                    Your next direction starts
                    <br className="dash-desktop-break" /> with a little
                    curiosity.
                  </h2>
                  <p>
                    Explore possibilities that fit your interests, strengths and
                    the life you want to build.
                  </p>
                  <button
                    className="dash-primary-button"
                    onClick={() => navigateSection("direction")}
                  >
                    Discover Directions
                    <DashboardIcon name="arrow" size={17} />
                  </button>
                  <span className="dash-mobile-availability">
                    Explore several possibilities, without committing
                  </span>
                </div>
                <div className="dash-next-aside">
                  <span className="dash-next-icon">
                    <DashboardIcon name="direction" size={30} />
                  </span>
                  <strong>Start with you.</strong>
                  <p>
                    Explore more than one possibility.
                    <br />
                    You do not have to decide everything today.
                  </p>
                  <span className="dash-next-availability">
                    Explore several possibilities, without committing
                  </span>
                </div>
              </section>
              <div className="dash-lower-grid">
                <DashboardWorkspace
                  selected={activeSection}
                  onSelect={navigateSection}
                />
                <aside className="dash-personal-space">
                  <div className="dash-section-heading">
                    <div>
                      <h2>Your next small step</h2>
                      <p>Keep it simple to begin.</p>
                    </div>
                    <DashboardIcon name="leaf" size={19} />
                  </div>
                  <div className="dash-reflection">
                    <span className="dash-reflection-label">
                      A QUESTION TO SIT WITH
                    </span>
                    <h3>
                      What is something you enjoy enough to want to try again?
                    </h3>
                    <p>
                      You do not need an answer yet. Just notice what comes to
                      mind.
                    </p>
                    <div className="dash-reflection-footer">
                      <span className="dash-small-dot" />
                      For reflection, at your own pace
                    </div>
                  </div>
                  <div className="dash-activity-empty">
                    <span className="dash-empty-icon">
                      <DashboardIcon name="progress" size={19} />
                    </span>
                    <div>
                      <strong>A fresh start</strong>
                      <p>
                        Your activity will appear here as journey tracking
                        becomes available.
                      </p>
                    </div>
                  </div>
                </aside>
              </div>
            </>
          )}
          <footer className="dash-footer">
            <span>
              OnePath <span className="dash-footer-dot">/</span> Your path, at
              your pace.
            </span>
            <span>Prototype identification. Use demo information only.</span>
          </footer>
        </div>
      </div>
    </div>
  );
}
