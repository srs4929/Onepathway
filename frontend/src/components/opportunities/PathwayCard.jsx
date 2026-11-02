import { useState } from "react";

export default function PathwayCard({ row, finder, onGoal, savedView }) {
  const [open, setOpen] = useState(false);
  const saved = savedView || row.saved;
  return <article className="pathway-card">
    <div className="pathway-meta"><span>{row.readiness}</span></div>
    <h3>{row.title}</h3><p>{row.involves}</p>
    <div className="pathway-fit"><strong>Why this is relevant to you</strong><p>{row.relevance}</p></div>
    <p className="pathway-first"><strong>Your first move</strong>{row.first_move}</p>
    <button className="finder-text-button" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close pathway" : "Explore pathway"}</button>
    {open && <div className="pathway-details">
      <h4>What you'll actually do</h4><p>{row.involves}</p>
      <h4>Why this is relevant to you</h4><p>{row.relevance}</p>
      <ul className="pathway-evidence">{row.evidence.map((e, i) => <li key={i}>{e.field}: {e.value}</li>)}</ul>
      {row.brings.length > 0 && <section><h4>What you already bring</h4><ul>{row.brings.map((s, i) => <li key={i}>{s}</li>)}</ul></section>}
      {row.preparation.length > 0 && <section><h4>What you may need to strengthen</h4>{row.preparation.map((p, i) => <div key={i}><strong>{p.skill} / ~{p.hours}h preparation</strong><p>{p.why}</p><p>{p.practice}</p></div>)}</section>}
      <h4>How you can get started</h4><ol>{row.get_started.map((s, i) => <li key={i}>{s}</li>)}</ol>
      <h4>Your first move</h4><p>{row.first_move}</p>
      <h4>What you may gain</h4><ul>{row.gains.map((s, i) => <li key={i}>{s}</li>)}</ul>
      <p className="pathway-caution">Plan your time in Goal Builder. You decide whether and when to commit.</p>
    </div>}
    <div className="pathway-actions">
      <button className="dash-primary-button" onClick={() => onGoal(row)}>Turn into a goal</button>
      <button className="finder-text-button" disabled={Boolean(finder.busy) || saved} onClick={() => finder.action(row, "save")}>{saved ? "Saved" : "Save for later"}</button>
      <button className="finder-text-button" disabled={Boolean(finder.busy)} onClick={() => finder.action(row, "dismiss")}>Not interested</button>
    </div>
  </article>;
}
