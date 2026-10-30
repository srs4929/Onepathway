import { features } from "../data/journey";

export default function LandingPage() {
  return (
    <>
      <section className="hero section-shell">
        <div className="hero-copy">
          <span className="eyebrow">
            <span className="little-dot" /> FOR THE FUTURE YOU’RE STILL
            EXPLORING
          </span>
          <h1>
            You don't need your whole future figured out.{" "}
            <em>You need a way to explore it.</em>
          </h1>
          <p className="hero-description">
            OnePath helps university students discover possible directions, test
            their interests through practical experiences, build achievable
            goals, evaluate opportunities against existing commitments, and
            adapt as they grow.
          </p>
          <div className="actions">
            <a className="button primary" href="#register">
              Discover my directions <span aria-hidden="true">↗</span>
            </a>
            <a className="text-link" href="#example">
              Explore an example <span aria-hidden="true">↗</span>
            </a>
          </div>
          <p className="small-note">
            A little curiosity is all you need to start.
          </p>
        </div>
        <div
          className="exploration-board"
          aria-label="An illustration of the OnePath journey"
        >
          <div className="board-top">
            <span>YOUR NEXT CHAPTER</span>
            <span className="board-badge">Open to possibilities</span>
          </div>
          <div className="orbit">
            <span className="orbit-label label-one">
              What sparks your curiosity?
            </span>
            <span className="orbit-label label-two">What could you try?</span>
            <span className="orbit-label label-three">
              What matters to you?
            </span>
            <div className="compass">
              <span>N</span>
              <div className="needle" />
              <small>START WITH YOU</small>
            </div>
          </div>
          <div className="board-bottom">
            <span className="spark">↗</span>
            <div>
              <strong>Many possibilities. Your own path.</strong>
              <p>You don’t have to pick just one.</p>
            </div>
          </div>
        </div>
      </section>
      <section className="philosophy section-shell">
        <span className="eyebrow">LESS PRESSURE. MORE POSSIBILITY.</span>
        <p>
          Your next step doesn’t have to be <em>your forever step.</em>
        </p>
        <span>Explore. Try. Reflect. Repeat.</span>
      </section>
      <section className="section-shell feature-section" id="how-it-works">
        <div className="section-heading">
          <div>
            <span className="eyebrow">ONE CONNECTED JOURNEY</span>
            <h2>
              From “what if?”
              <br />
              to your next step.
            </h2>
          </div>
          <p>
            Five ways to move forward, at your own pace.
            <br />
            We’re building the journey, one step at a time.
          </p>
        </div>
        <div className="feature-grid">
          {features.map(([number, title, subtitle, description]) => (
            <article className="feature-card" key={number}>
              <div className="feature-top">
                <span>{number}</span>
                <span className="status-label">Upcoming</span>
              </div>
              <h3>{title}</h3>
              <strong>{subtitle}</strong>
              <p>{description}</p>
            </article>
          ))}
        </div>
        <div className="start-banner">
          <div>
            <h2>You can start with a question.</h2>
            <p>
              Create your profile today. Your possibilities can grow from here.
            </p>
          </div>
          <a className="button primary" href="#register">
            Discover my directions <span aria-hidden="true">↗</span>
          </a>
        </div>
      </section>
    </>
  );
}
