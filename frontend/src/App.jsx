import { useEffect } from "react";
import SiteHeader from "./components/layout/SiteHeader";
import SiteFooter from "./components/layout/SiteFooter";
import LandingPage from "./pages/LandingPage";
import IdentityPage from "./pages/IdentityPage";
import DashboardPage from "./pages/DashboardPage";
import { exampleStudent } from "./data/exampleStudent";
import { getRoute, useHashRoute } from "./hooks/useHashRoute";
import { useStudentSession } from "./hooks/useStudentSession";
import "./styles/index.css";

export default function App() {
  const { route, navigate } = useHashRoute();
  const { profile, notice, identified, logout } = useStudentSession(navigate);

  useEffect(() => {
    if (
      ["dashboard", "directions", "goals"].includes(route) &&
      getRoute() === route &&
      !profile
    ) {
      window.location.hash = "login";
    }
  }, [route, profile]);

  const isDashboard = [
    "dashboard",
    "example",
    "directions",
    "example-directions",
    "goals",
    "example-goals",
  ].includes(route);

  return (
    <>
      <a
        className="skip-link"
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("main")?.focus();
        }}
      >
        Skip to content
      </a>
      {!isDashboard && (
        <SiteHeader route={route} profile={profile} onLogout={logout} />
      )}
      <main id="main" tabIndex={-1}>
        {route === "landing" && <LandingPage />}
        {(route === "register" || route === "login") && (
          <IdentityPage key={route} mode={route} onIdentified={identified} />
        )}
        {route === "dashboard" && profile && (
          <DashboardPage profile={profile} notice={notice} onLogout={logout} />
        )}
        {route === "example" && (
          <DashboardPage profile={exampleStudent} isExample onLogout={logout} />
        )}
        {route === "directions" && profile && (
          <DashboardPage
            key="directions"
            profile={profile}
            onLogout={logout}
            view="directions"
          />
        )}
        {route === "example-directions" && (
          <DashboardPage
            key="example-directions"
            profile={exampleStudent}
            isExample
            onLogout={logout}
            view="directions"
          />
        )}
        {route === "goals" && profile && (
          <DashboardPage
            key="goals"
            profile={profile}
            onLogout={logout}
            view="goals"
          />
        )}
        {route === "example-goals" && (
          <DashboardPage
            key="example-goals"
            profile={exampleStudent}
            isExample
            onLogout={logout}
            view="goals"
          />
        )}
        {["dashboard", "directions", "goals"].includes(route) && !profile && (
          <p className="section-shell" role="status">
            Taking you to Login&#8230;
          </p>
        )}
      </main>
      {!isDashboard && <SiteFooter />}
    </>
  );
}
