import Brand from "../Brand";

export default function SiteHeader({ route, profile, onLogout }) {
  return (
    <header className="site-header">
      <div className="header-inner">
        <div className="header-branding">
          <Brand />
          <img
            className="header-event-badge"
            src={`${import.meta.env.BASE_URL}Built%20for%20AIgnite%202026.png`}
            alt="Built for AIgnite Buildathon 2026"
            width="2105"
            height="747"
          />
        </div>
        <nav aria-label="Main navigation">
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
