import { useState } from "react";
import { features } from "../data/journey";
import ExplorationMap from "../components/ExplorationMap";
import DashboardIcon from "../components/dashboard/DashboardIcon";

const interests = ["Designing things", "Understanding people", "Protecting nature", "Telling stories", "Solving problems", "Helping a community"];
const icons = ["direction", "goal", "opportunity", "progress"];

function JourneySketch({ step }) {
  if (step === 0) return <div className="op-sketch-directions"><span className="op-sketch-label">MORE THAN ONE POSSIBILITY</span><div><span>Creative practice</span><span>Research & discovery</span><span>Community work</span></div><p>Compare. Stay curious. You choose.</p></div>;
  if (step === 1) return <div className="op-sketch-plan"><span className="op-sketch-label">A LITTLE MORE ACHIEVABLE</span>{["A place to begin", "Something to practise", "Something you can make"].map((text, i) => <div key={text}><span>{i + 1}</span><p>{text}</p><i /></div>)}</div>;
  if (step === 2) return <div className="op-sketch-opportunity"><span className="op-sketch-label">PUT YOUR CURIOSITY TO WORK</span><div><DashboardIcon name="opportunity" size={30} /><p>Contribute.<br />Collaborate.<br /><em>Learn by doing.</em></p></div><span>Participation pathways, shaped around you.</span></div>;
  return <div className="op-sketch-growth"><span className="op-sketch-label">EVERY STEP TEACHES YOU SOMETHING</span><svg viewBox="0 0 300 100" aria-hidden="true"><path d="M12 82h276" stroke="#d7dfcc" /><path d="M15 76C50 76 40 25 85 42s42 32 72 6 50-5 65-26 35-6 60-16" fill="none" stroke="#6c8556" strokeWidth="3" /><circle cx="85" cy="42" r="5" fill="#af7a50" /><circle cx="157" cy="48" r="5" fill="#af7a50" /><circle cx="282" cy="6" r="5" fill="#456448" /></svg><p>A changed plan. Learning you keep.</p></div>;
}

export default function LandingPage() {
  const [selected, setSelected] = useState([interests[0], interests[1]]);
  function toggleInterest(interest) {
    setSelected(previous => previous.includes(interest) ? previous.filter(item => item !== interest) : [...previous, interest]);
  }
  return (
    <div className="op-landing">
      <section className="op-hero section-shell" aria-labelledby="op-hero-heading">
        <div className="op-hero-copy">
          <span className="op-eyebrow"><i /> FOR THE FUTURE YOU'RE STILL EXPLORING</span>
          <h1 id="op-hero-heading">You don't need your whole future figured out. <em>You need a way<br className="op-desktop-break" /> to explore it.</em></h1>
          <p className="op-lead">OnePath helps university students explore possible directions, turn their interests into achievable goals, discover meaningful opportunities to gain practical experience, and adapt their plans as they grow.</p>
          <div className="op-actions"><a className="button primary" href="#register">Discover my directions <DashboardIcon name="arrow" size={19} /></a><a className="op-example-link" href="#example">Explore an example <span aria-hidden="true">↗</span></a></div>
          <p className="op-microcopy">A little curiosity is all you need to start.</p>
        </div>
        <ExplorationMap />
      </section>
      <div className="op-page-note section-shell"><span>FOR THE CURIOUS. THE UNSURE. THE STILL-FIGURING-IT-OUT.</span><span>Your pace. Your possibilities. Your path.</span></div>

      <section className="op-possibilities section-shell" aria-labelledby="op-possibilities-heading">
        <div className="op-possibility-copy"><span className="op-eyebrow">BEGIN WITH WHAT MAKES YOU, YOU</span><h2 id="op-possibilities-heading">Your next chapter is<br /><em>open to possibilities.</em></h2><p>You can love science and storytelling. Be good with numbers and care about people. There is room for all of it.</p><p className="op-handwritten">Many possibilities. Your own path.</p><strong>You don't have to pick just one.</strong></div>
        <div className="op-interest-notes">
          <div className="op-note-question op-question-one">What sparks your curiosity?</div>
          <p className="op-interest-instruction">Try a few interests. See them sit together.</p>
          <div className="op-interest-chips">{interests.map(interest => <button type="button" key={interest} aria-pressed={selected.includes(interest)} onClick={() => toggleInterest(interest)}>{selected.includes(interest) && <span aria-hidden="true">✓ </span>}{interest}</button>)}</div>
          <div className="op-question-pair"><span className="op-note-question">What could you try?</span><span className="op-note-question">What matters to you?</span></div>
          <p className="op-interest-result" aria-live="polite">{selected.length ? `${selected.length} ${selected.length === 1 ? "spark" : "sparks"} of curiosity. No need to narrow it down.` : "Not sure yet? That is a starting point, too."}</p>
          <span className="op-illustration-note">Just a little exploration. These choices aren't saved.</span>
        </div>
      </section>

      <section className="op-philosophy" aria-labelledby="op-philosophy-heading"><div className="section-shell op-philosophy-inner">
        <div><span className="op-eyebrow">LESS PRESSURE. MORE POSSIBILITY.</span><h2 id="op-philosophy-heading">Your next step doesn't have to be <em>your forever step.</em></h2></div>
        <div className="op-evolution"><div className="op-evolution-line" aria-hidden="true" /><ol><li><span>01 / A SPARK</span><strong>“I'm curious.”</strong><p>Follow an interest.</p></li><li><span>02 / A SMALL TRY</span><strong>“What if I tried?”</strong><p>Make room to learn.</p></li><li><span>03 / A NEW INSIGHT</span><strong>“Now I know more.”</strong><p>Keep going. Or turn.</p></li></ol><p className="op-evolution-end">Explore. Try. Reflect. Repeat. <span aria-hidden="true">↻</span></p></div>
      </div></section>

      <section className="op-journey section-shell" id="how-it-works" aria-labelledby="op-journey-heading">
        <header className="op-journey-heading"><span className="op-eyebrow">ONE CONNECTED JOURNEY</span><h2 id="op-journey-heading">From 'what if?' to <em>your next step.</em></h2><p>Four connected ways to explore, plan, participate and grow.</p></header>
        <ol className="op-journey-stops">{features.map(([number, name, title, description], index) => <li className={`op-journey-stop op-stop-${index}`} key={number}>
          <div className="op-stop-marker" aria-hidden="true">{number}</div>
          <div className="op-stop-copy"><span className="op-feature-name"><DashboardIcon name={icons[index]} size={20} />{name}</span><h3>{title}</h3><p>{description}</p></div>
          <div className="op-journey-sketch" aria-label={`Illustration of ${name}`}><JourneySketch step={index} /></div>
        </li>)}</ol>
        <p className="op-journey-footnote"><DashboardIcon name="leaf" size={20} /> This is your journey. You can revisit any step.</p>
      </section>

      <section className="op-final section-shell" aria-labelledby="op-final-heading"><div className="op-final-spark" aria-hidden="true">✳</div><span className="op-eyebrow">YOUR NEXT CHAPTER CAN BEGIN HERE</span><h2 id="op-final-heading">You can start<br />with <em>a question.</em></h2><p>Create your profile today. Your possibilities can grow from here.</p><a className="button primary" href="#register">Start exploring <DashboardIcon name="arrow" size={20} /></a><span className="op-microcopy">No need to have everything figured out before you begin.</span><div className="op-final-path" aria-hidden="true"><span /> <span /> <span /></div></section>
    </div>
  );
}