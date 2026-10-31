import RecoveryGuide from "./RecoveryGuide";
import DashboardIcon from "../dashboard/DashboardIcon";
import GoalMilestone from "../goals/GoalMilestone";
import { FeasibilityBadge, shortDate } from "./ProgressOverview";

const difficulties = [["time", "Not enough time"], ["difficult", "The task is too difficult"], ["interest", "Lost interest"], ["priorities", "Other priorities"], ["other", "Something else"]];

export default function ProgressRecovery({ controller: c }) {
  const { state, busy, reporting, setReporting, kind, setKind, description, setDescription,
    run, generating, generationFailed, proposal, validation, editing, setEditing, setProposal, setValidation, editMilestone } = c;
  const goal = state.goal;
  const suggestion = state.suggestion;
  const decision = () => ({ suggestion_id: suggestion.id, proposed_plan: proposal });
  return <section id="recovery-assistance" className="pd-recovery" aria-labelledby="recovery-heading">
    <div className="pd-recovery-invite">
      <RecoveryGuide />
      <div><span className="pd-eyebrow">RECOVERY ASSISTANCE</span><h2 id="recovery-heading" tabIndex={-1}>Need a different approach?</h2>
        <p>If your plan feels difficult, too busy or no longer right for you, we can help you adjust it.</p>
        <div className="pd-recovery-cta">
          {!suggestion && <button className="pd-primary-button" disabled={busy} onClick={() => {
            if (state.difficulty) run("suggestions");
            else { setReporting(true); requestAnimationFrame(() => document.querySelector(".pd-difficulty-form input")?.focus()); }
          }}>{generating ? "Creating your recovery plan..." : "Create my recovery plan"}<DashboardIcon name="arrow" size={17} /></button>}
          <button className="pd-secondary-button" disabled={busy} aria-expanded={reporting} onClick={() => setReporting(!reporting)}>{state.difficulty ? "Update difficulty" : "Report a difficulty"}</button>
        </div>
        {generating && <div className="pd-generation-status" role="status"><span className="pd-loading-ring" />Reviewing your progress and finding a manageable next step.</div>}
      </div>
    </div>
    {reporting && <form className="pd-difficulty-form" onSubmit={e => { e.preventDefault(); run("difficulty", { kind, description }); }}>
      <fieldset disabled={busy}><legend>What's making progress difficult?</legend><div className="pd-difficulty-options">{difficulties.map(([value, label]) => <label className={kind === value ? "is-selected" : ""} key={value}><input type="radio" name="difficulty" value={value} checked={kind === value} onChange={() => setKind(value)} />{label}</label>)}</div>
        {kind === "other" && <label className="pd-field">Tell us a little more<input required maxLength={1500} value={description} onChange={e => setDescription(e.target.value)} /></label>}
        <button className="pd-primary-button" type="submit">Continue</button>
      </fieldset>
    </form>}
    {state.difficulty && <div className="pd-recovery-action"><span className="pd-reported">Reported difficulty: {difficulties.find(d => d[0] === state.difficulty.kind)?.[1]}{state.difficulty.description && <small>{state.difficulty.description}</small>}</span>

    </div>}
    {generationFailed && <p className="pd-inline-error" role="alert">We couldn't generate recovery suggestions right now. Please try again later.</p>}
    {suggestion && proposal && <div className="pd-proposal">
      <div className="pd-section-heading"><div><span className="pd-eyebrow">AI-SUGGESTED / YOUR CHOICE</span><h2>A possible way forward</h2></div>{validation && <FeasibilityBadge status={validation.feasibility.status} />}</div>
      <div className="pd-proposal-grid">{suggestion.proposal.adjustments.map((a, index) => {
        const before = goal.plan.milestones.filter(m => a.affected_milestones.includes(m.id));
        const after = proposal.milestones.filter(m => a.affected_milestones.includes(m.id));
        const previousHours = before.filter(m=>!m.completed).reduce((sum,m)=>sum+m.estimated_hours,0);
        const proposedHours = after.filter(m=>!m.completed).reduce((sum,m)=>sum+m.estimated_hours,0);
        return <article className="pd-proposal-card" key={index}>
          <span className="pd-proposal-number">{String(index+1).padStart(2,"0")}</span><h3>{a.title}</h3>
          <p className="pd-caption">{before.map(m=>m.title).join(", ")}</p>
          <div className="pd-proposal-impacts"><div><span>Workload</span><strong>{previousHours}h <span aria-hidden="true">&rarr;</span> {proposedHours}h</strong></div><div><span>Deadline</span><strong>{shortDate(before.at(-1)?.deadline)} <span aria-hidden="true">&rarr;</span> {shortDate(after.at(-1)?.deadline)}</strong></div></div>
          <details><summary>Why this could help</summary><p>{a.proposed_changes}</p><p>{a.explanation}</p><p>{a.reason}</p><p>Suggested impact: {a.workload_impact}</p></details>
        </article>;
      })}</div>
      <div className="pd-proposal-summary"><span>Goal deadline <strong>{shortDate(goal.input.target_deadline)} &rarr; {shortDate(proposal.deadline)}</strong></span><span>Remaining work <strong>{state.summary.remaining_estimated_hours}h &rarr; {validation ? `${validation.feasibility.remaining_estimated_hours}h` : "Check edits"}</strong></span></div>
      <details className="pd-proposal-context"><summary>Understanding, trade-offs &amp; cautions</summary><p>{suggestion.proposal.understanding}</p><h3>Trade-offs</h3><ul>{suggestion.proposal.trade_offs.map((value,i)=><li key={i}>{value}</li>)}</ul><h3>Cautions</h3><ul>{suggestion.proposal.cautions.map((value,i)=><li key={i}>{value}</li>)}</ul></details>
      <details className="pd-proposal-plan" open={editing || undefined}><summary>Proposed plan details</summary>
        {editing && <label className="pd-field">Proposed overall deadline<input disabled={busy} type="date" value={proposal.deadline} onChange={e => { setProposal({ ...proposal, deadline: e.target.value }); setValidation(null); }} /></label>}
        {proposal.milestones.map((m,index)=><GoalMilestone key={m.id} milestone={m} index={index} editable={editing && !m.completed} onEdit={editMilestone} busy={busy} />)}
      </details>
      {!validation && <p className="pd-caption" role="status">Check your edited plan before accepting.</p>}
      {validation && !validation.valid && <p className="pd-inline-error" role="status">The proposed work does not fit yet. Adjust the dates or scope before accepting.</p>}
      <div className="pd-proposal-actions"><button className="pd-primary-button" disabled={busy || !validation?.valid} onClick={() => run("accept", decision())}>Accept Changes</button><button className="pd-secondary-button" disabled={busy} onClick={() => setEditing(!editing)}>Edit Plan</button>{editing && <button className="pd-secondary-button" disabled={busy} onClick={() => run("validate", decision())}>Validate edits</button>}<button className="pd-text-button" disabled={busy} onClick={() => run("reject", { suggestion_id: suggestion.id })}>Reject Suggestions</button><span className="pd-caption">Your saved plan changes only when you accept.</span></div>
    </div>}
  </section>;
}
