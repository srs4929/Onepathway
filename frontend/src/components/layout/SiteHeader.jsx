import Brand from "../Brand";
import ThemeToggle from "../ThemeToggle";

export default function SiteHeader({ route, profile, onLogout, theme, onToggleTheme }) {
  return (
    <header className="site-header">
      <div className="header-inner">
        <div className="header-branding">
          <Brand />
        </div>
        <nav aria-label="Main navigation">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          <a
            className="nav-explainer"
            href="#landing"
            onClick={(event) => {
              event.preventDefault();
              if (route !== "landing") window.location.hash = "landing";
              requestAnimationFrame(() => requestAnimationFrame(() => {
                document.getElementById("how-it-works")?.scrollIntoView();
              }));
            }}
          >
            Explore OnePath
          </a>
          {profile ? (
            <>
              <a href="#dashboard">My dashboard</a>
              <button className="button small secondary" onClick={onLogout}>
                Log out
              </button>
            </>
          ) : (
            <>
              <a
                href="#login"
                aria-current={route === "login" ? "page" : undefined}
              >
                Login
              </a>
              <a
                className="button small secondary"
                href="#register"
                aria-current={route === "register" ? "page" : undefined}
              >
                Register <span aria-hidden="true">&#8599;</span>
              </a>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
