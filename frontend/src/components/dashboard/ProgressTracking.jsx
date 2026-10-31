import { useProgressTracking } from "../../hooks/useProgressTracking";
import ProgressOverview, { ProgressSchedule } from "../progress/ProgressOverview";
import ProgressMilestones from "../progress/ProgressMilestones";
import ProgressActivity from "../progress/ProgressActivity";
import ProgressRecovery from "../progress/ProgressRecovery";
import DashboardIcon from "./DashboardIcon";
import "../../styles/progress.css";

export default function ProgressTracking({ studentId, isExample, onReview }) {
  const c = useProgressTracking(studentId, isExample);
  const { goals, goalId, setGoalId, state, loading, busy, error, notice, refresh, setError } = c;
  function reviewGoal() {
    try { if (goalId) sessionStorage.setItem(`onepath.selectedGoal.${studentId}`, goalId); } catch { /* Optional navigation hint. */ }
    onReview();
  }
  function showRecovery() {
    document.getElementById("recovery-assistance")?.scrollIntoView({ block: "center" });
    document.getElementById("recovery-heading")?.focus({ preventScroll: true });
  }
  return <section className="progress-tracking" aria-labelledby="progress-heading" aria-busy={loading}>
    <header className="pd-page-header"><div><span className="pd-eyebrow">YOUR MOMENTUM</span><h1 id="progress-heading">Progress Tracking</h1><p>Every small step is a step forward.</p></div><div className="pd-header-actions"><button className="pd-secondary-button" onClick={reviewGoal}>Goal Workspace <DashboardIcon name="arrow" size={16} /></button>{state?.summary && <button className="pd-secondary-button pd-support-shortcut" onClick={showRecovery}><DashboardIcon name="leaf" size={18} />Recovery assistance</button>}</div></header>
    {goals.length > 0 && <label className="pd-goal-selector">Active goal<select disabled={busy} value={goalId} onChange={e => setGoalId(e.target.value)}>{goals.map(g => <option key={g.goal_id} value={g.goal_id}>{g.plan?.title || g.title}</option>)}</select></label>}
    {loading && <div className="pd-loading" role="status"><span className="pd-loading-ring" />Loading saved progress...</div>}
    {error && <div className="pd-feedback pd-error" role="alert"><p>{error}</p><button disabled={busy} onClick={() => { if (goalId) refresh().then(() => setError("")).catch(e => setError(e.message)); else window.location.reload(); }}>Retry loading</button></div>}
    {notice && <p className="pd-feedback pd-success" role="status">{notice}</p>}
    {!loading && !goals.length && !error && <div className="pd-empty"><span className="pd-empty-icon"><DashboardIcon name="leaf" size={34} /></span><h2>{isExample ? "Explore your next step" : "Your next chapter starts here"}</h2><p>{isExample ? "Try an example goal in Goal Workspace. Saved activity starts with your own profile." : "Create a goal to start seeing your milestones, activity and progress."}</p><button className="pd-primary-button" onClick={reviewGoal}>Open Goal Workspace</button></div>}
    {state?.legacy && <div className="pd-empty"><h2>{state.goal.title}</h2><p>Your older goal is preserved. Open Goal Workspace to review it.</p><button className="pd-primary-button" onClick={reviewGoal}>Open Goal Workspace</button></div>}
    {state?.summary && <>
      <ProgressOverview goal={state.goal} summary={state.summary} />
      <div className="pd-plan-grid"><ProgressMilestones milestones={state.milestones} onReview={reviewGoal} onToggleTask={c.toggleTask} busy={busy} updatingTask={c.updatingTask} /><ProgressSchedule feasibility={state.feasibility} warnings={state.warnings} onReview={reviewGoal} /></div>
      <ProgressActivity key={goalId} activity={state.activity} />
      <section className="pd-next-steps" aria-labelledby="next-steps-heading"><span className="pd-next-step-icon"><DashboardIcon name="milestone" size={23} /></span><div><h2 id="next-steps-heading">Your next steps</h2><p>{state.milestones.find(m => !m.completed)?.title || "Your milestones are complete. Take a moment to reflect."}</p></div><button className="pd-secondary-button" onClick={reviewGoal}>Edit my plan <DashboardIcon name="arrow" size={17} /></button></section>
      <ProgressRecovery controller={c} />
    </>}
  </section>;
}
