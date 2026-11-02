import { useState } from "react";
import OnePathGuide from "../components/OnePathGuide";
import PathwayCard from "../components/opportunities/PathwayCard";
import { useOpportunityFinder } from "../hooks/useOpportunityFinder";

export default function OpportunityFinderPage({ profile, isExample }) {
  const finder = useOpportunityFinder(isExample ? null : profile.id);
  const [tab, setTab] = useState("discover");
  function turnIntoGoal(row) {
    const latest = finder.data?.skill_levels?.find(level =>
      row.evidence.some(e => e.value === level.goal || (level.topic && e.value === level.topic)));

    try {
      sessionStorage.setItem(`onepath.pathwayGoal.${profile.id}`, JSON.stringify({
        topic: row.title,
        specific_goal: [row.first_move, `Pathway: ${row.title}. ${row.involves}`,
          row.preparation.length ? `Preparation: ${row.preparation.map(p => `${p.skill}: ${p.practice}`).join("; ")}` : "",
          row.brings.length ? `Reported capabilities: ${row.brings.join("; ")}` : "",
          row.evidence.length ? `Profile evidence: ${row.evidence.map(e => `${e.field}: ${e.value}`).join("; ")}` : "",
        ].filter(Boolean).join("\n").slice(0, 1500),
        skill_level: latest?.level || "unsure",
      }));
      window.location.hash = "goals";
    } catch { window.alert("Your browser could not transfer this pathway. Open Goal Builder and copy your first move into a new goal."); }
  }
  const data = finder.data;
  const hasResults = Boolean(data?.recommendations.length);
  const generated = Boolean(data?.generated || hasResults);
  const guideMessage = finder.busy === "generate"
    ? "Finding opportunities that fit what you already bring."
    : finder.error
      ? "I couldn't finish that step. You can retry, and your saved pathways are still available."
      : generated
        ? hasResults ? "Here are some ways you could put your interests and skills into practice." : "I couldn't find another useful pathway from the current evidence. You can add interests or experience in Direction Finder."
        : "Want to discover opportunities that match your skills and interests? I'll help you find meaningful ways to get involved and gain practical experience.";
  return <div className="opportunity-finder">
    <header className="pathway-heading"><p className="dash-kicker">PUT YOUR INTERESTS INTO PRACTICE</p><h1>Opportunity Finder</h1><p>Discover meaningful ways to get involved, gain experience, and take your next step.</p></header>
    <OnePathGuide message={guideMessage} />
    <p className="pathway-notice">Personalized participation pathways, not verified active vacancies. Check local availability and requirements before committing.</p>
    {isExample ? <div className="pathway-empty"><h2>Start with your own interests</h2><p>Pathways use your saved discovery answers and goals. No goal or prior experience is required.</p><a className="dash-primary-button" href="#register">Start my own journey</a></div> : <>
      <div className="pathway-toolbar"><div role="group" aria-label="Pathway views"><button className="finder-text-button" aria-pressed={tab === "discover"} onClick={() => setTab("discover")}>Discover pathways</button><button className="finder-text-button" aria-pressed={tab === "saved"} onClick={() => setTab("saved")}>Saved for later ({data?.saved.length || 0})</button></div><button className="dash-primary-button" disabled={Boolean(finder.busy) || (Boolean(data?.recommendations.length) && !data?.stale)} onClick={() => finder.load(true)}>{finder.busy === "generate" ? "Finding opportunities..." : generated ? "Update opportunities" : "Find my opportunities"}</button></div>
      {finder.busy === "load" && <p role="status">Loading your saved pathways...</p>}
      {finder.busy === "generate" && <p role="status">Finding your opportunities. This may take a moment...</p>}
      {finder.error && <div className="pathway-error" role="alert"><p>{finder.error}</p><button className="finder-text-button" disabled={Boolean(finder.busy)} onClick={() => finder.load(Boolean(data))}>Retry</button></div>}
      {finder.message && <p role="status">{finder.message}</p>}
      {data?.stale && data.recommendations.length > 0 && <p className="pathway-notice">Your profile or plans may have changed. Update pathways to use your latest saved information. Saved pathways remain available.</p>}
      {data?.skill_levels.length > 0 && <p className="pathway-notice">Uses the skill levels saved with your current Goal Builder plans. Levels apply to their original topics. Time planning comes later in Goal Builder.</p>}
      {!generated && !finder.busy && !finder.error && <p className="pathway-intro">We'll use your existing profile, skills, experience and goals to suggest relevant ways to participate. No goal or prior experience is required.</p>}
      {tab === "saved" ? <section><h2>Saved for later</h2>{!data?.saved.length && <p>No saved pathways yet. Explore a pathway and choose Save for later.</p>}<div className="pathway-grid">{data?.saved.map(row => <PathwayCard key={row.id} row={row} finder={finder} onGoal={turnIntoGoal} savedView />)}</div></section> : <>
        {generated && !hasResults && <div className="pathway-empty"><h2>No further pathways from your current evidence</h2><p>Saved ideas remain available. Add interests or experience to explore more possibilities.</p><a href="#directions">Review my discovery profile</a></div>}
        {hasResults && ["Ready now", "A small step away"].filter(category => data.recommendations.some(r => r.readiness === category)).map(category => <section key={category} className="pathway-group"><h2>{category}</h2><p>{category === "Ready now" ? "Ways to begin with what you bring today." : "A little focused preparation before you join in."}</p>{data && !data.recommendations.some(r => r.readiness === category) && <p className="pathway-muted">No current pathways in this group.</p>}<div className="pathway-grid">{data?.recommendations.filter(r => r.readiness === category).map(row => <PathwayCard key={row.id} row={row} finder={finder} onGoal={turnIntoGoal} />)}</div></section>)}
      </>}
    </>}
  </div>;
}
