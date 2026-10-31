import { useEffect, useState } from "react";
import OnePathGuide from "../OnePathGuide";
import { planGuidance } from "../../data/planGuidance";
import DashboardIcon from "../dashboard/DashboardIcon";
import LearningPlanStep from "./LearningPlanStep";
import "../../styles/learning-plan.css";

function snapshot(value) {
  if (Array.isArray(value)) return value.map(snapshot);
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map(key => [key,snapshot(value[key])]));
  return value;
}

export default function GoalPlanEditor({ builder: b }) {
  const d=b.current, p=d.plan, input=d.input, r=d.feasibility;
  const [goalGuide,setGoalGuide]=useState("goal");
  const [goalDraft,setGoalDraft]=useState(null);
  const [activeStep,setActiveStep]=useState(null);
  const original=b.goals.find(goal => goal.goal_id === d.goal_id);
  const unsaved=!original || JSON.stringify(snapshot({input,plan:p})) !== JSON.stringify(snapshot({input:original.input,plan:original.plan}));
  const editing=Boolean(goalDraft || activeStep);
  const busy=Boolean(b.busy);
  const max=Math.max(r.remaining_estimated_hours,r.available_capacity,1);
  const status=r.status === "Feasible" ? "Fits your time" : r.status === "Feasible with adjustments" ? "A little tight" : "Needs an adjustment";
  const explanation=r.remaining_estimated_hours > r.available_capacity ? "You need a little more time to complete all your remaining steps." : r.status === "Not feasible" ? "You have enough time overall, but some steps or dates need adjusting." : r.status === "Feasible with adjustments" ? "Your plan fits, with little room for unexpected commitments." : "Your plan fits your available time.";
  useEffect(() => {
    if (!b.dirty) return;
    const timer=setTimeout(() => b.validate(),650);
    return () => clearTimeout(timer);
  },[b.current.plan,b.current.input,b.dirty]);
  function saveDetails(event) {
    event.preventDefault();
    for (const key of ["title","description","completion_criteria"]) b.edit("plan",key,goalDraft.plan[key]);
    for (const key of ["weekly_hours","target_deadline"]) b.edit("input",key,goalDraft.input[key]);
    setGoalDraft(null);
  }
  return <section className="learning-plan" aria-labelledby="learning-plan-heading">
    <header className="lp-page-header"><div><span className="lp-overline">A PLAN THAT GROWS WITH YOU</span><h1 id="learning-plan-heading">Your learning plan</h1><p>Make changes whenever you need.</p></div><span className={`lp-save-status ${unsaved || editing ? "is-unsaved" : ""}`}><span />{!d.goal_id ? "Draft" : editing || unsaved ? "Unsaved changes" : d.status === "draft" ? "Draft" : "Saved"}</span></header>
    <section className="lp-goal-overview" aria-label="Goal overview"><div className="lp-section-heading"><span className="lp-overline">YOUR GOAL</span>{!goalDraft && <button type="button" className="lp-button lp-button-soft" disabled={busy || Boolean(activeStep)} onClick={() => { setGoalGuide("goal"); setGoalDraft({plan:structuredClone(p),input:structuredClone(input)}); }}>Edit goal details</button>}</div>
      {goalDraft ? <form onSubmit={saveDetails} className="lp-goal-form" onFocusCapture={event => { if (event.target.dataset.guide) setGoalGuide(event.target.dataset.guide); }}>
        <OnePathGuide message={planGuidance[goalGuide === "deadline" && r.status === "Not feasible" ? "deadlineRisk" : goalGuide]} />
        <label>Goal title<input data-guide="goal" required maxLength={180} value={goalDraft.plan.title} onChange={e => setGoalDraft({...goalDraft,plan:{...goalDraft.plan,title:e.target.value}})} /></label>
        <label>Goal description<textarea data-guide="goal" required maxLength={2500} rows={3} value={goalDraft.plan.description} onChange={e => setGoalDraft({...goalDraft,plan:{...goalDraft.plan,description:e.target.value}})} /></label>
        <div className="lp-field-grid"><label>Hours per week<input data-guide="hours" type="number" min={1} max={40} required value={goalDraft.input.weekly_hours ?? ""} onChange={e => setGoalDraft({...goalDraft,input:{...goalDraft.input,weekly_hours:Number(e.target.value)}})} /></label><label>Target deadline<input data-guide="deadline" type="date" required value={goalDraft.input.target_deadline || ""} onChange={e => setGoalDraft({...goalDraft,input:{...goalDraft.input,target_deadline:e.target.value}})} /></label></div>
        <label>What you'll be able to do<textarea aria-label="What you'll be able to do for your goal" data-guide="outcomes" placeholder="Create an updated resume and explain your experience." required rows={2} value={goalDraft.plan.completion_criteria.join("\n")} onChange={e => setGoalDraft({...goalDraft,plan:{...goalDraft.plan,completion_criteria:e.target.value.split("\n")}})} /></label>
        <div className="lp-inline-actions"><button className="lp-button lp-button-primary" type="submit">Save details</button><button className="lp-button lp-button-plain" type="button" onClick={() => setGoalDraft(null)}>Cancel details</button></div>
      </form> : <><h2>{p.title}</h2><p className="lp-goal-description">{p.description}</p><div className="lp-goal-meta"><span><DashboardIcon name="progress" size={19} /><strong>{input.weekly_hours || 0} hours</strong> each week</span><span><DashboardIcon name="goal" size={19} />Finish by <strong>{input.target_deadline || "Choose a date"}</strong></span></div><div className="lp-goal-outcomes"><h3>What you'll be able to do</h3><ul>{p.completion_criteria.map((value,index)=><li key={index}>{value}</li>)}</ul></div></>}
    </section>
    <section className="lp-time-overview" aria-labelledby="time-overview-heading" aria-busy={b.dirty || undefined}><div className="lp-section-heading"><h2 id="time-overview-heading">Time for your plan</h2><span className={`lp-schedule-badge ${r.status === "Not feasible" ? "is-at-risk" : ""}`}>{b.dirty ? "Checking your changes..." : status}</span></div>
      <div className={`lp-time-comparison ${b.dirty ? "is-checking" : ""}`}>{[["Remaining work",r.remaining_estimated_hours,"work"],["Time available",r.available_capacity,"available"]].map(([label,value,tone]) => <div key={label}><div className="lp-bar-label"><span>{label}</span><strong>{Number(value.toFixed(1))}<small> hours</small></strong></div><div className="lp-time-track" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}><span className={`lp-time-fill lp-fill-${tone}`} style={{width:`${value/max*100}%`}} /></div></div>)}</div>
      <p>{b.dirty ? "Updating your schedule check." : explanation}</p>
      {!b.dirty && !d.can_save && <p className="lp-step-warning">Add your hours, dates and outcomes you can demonstrate yourself before saving.</p>}
    </section>
    <section className="lp-journey" aria-labelledby="journey-heading"><div className="lp-section-heading"><div><span className="lp-overline">ONE STEP AT A TIME</span><h2 id="journey-heading">Your journey</h2></div><span className="lp-journey-count">{p.milestones.length} steps</span></div>
      <ol className="lp-journey-list">{p.milestones.map((milestone,index) => <LearningPlanStep key={milestone.id} milestone={milestone} index={index} total={p.milestones.length} resources={d.resources || {}} busy={busy || Boolean(goalDraft)} activeStep={activeStep} setActiveStep={setActiveStep} onApply={updated => b.edit("plan","milestones",p.milestones.map(m => m.id === updated.id ? updated : m))} onToggleTask={b.toggleTask} onStatus={b.updateStatus} onMove={b.moveMilestone} onRemove={p.milestones.length > 1 ? b.removeMilestone : null} scheduleCheck={r.milestone_checks?.find(check => check.id === milestone.id)} />)}</ol>
      <button type="button" className="lp-add-step" disabled={busy || editing || p.milestones.length >= 12} onClick={b.addMilestone}>+ Add a step</button>
    </section>
    {b.error && <p className="lp-error" role="alert">{b.error}</p>}
    {b.feedbackAction === "validate" && b.error && <button className="lp-text-button" disabled={busy} onClick={b.validate}>Retry time check</button>}
    <footer className="lp-save-area"><div><strong>{editing ? "Finish your inline edits first" : unsaved ? "Your changes are not saved yet" : "Your plan is saved"}</strong><span>{editing ? "Save or cancel the step or goal details above." : r.status === "Not feasible" ? "This plan will be saved as a draft." : "You can always come back and adjust your plan."}</span></div><div className="lp-save-actions"><button className="lp-button lp-button-plain" disabled={busy} onClick={d.goal_id ? b.cancelPlanEdits : b.backToSetup}>Cancel</button><button className="lp-button lp-button-primary" disabled={busy || b.dirty || editing || !d.can_save} onClick={() => b.save()}>{b.busy === "save" ? "Saving your plan..." : "Save my plan"}<DashboardIcon name="arrow" size={18} /></button></div></footer>
  </section>;
}
