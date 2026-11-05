import RecoveryGuide from "./RecoveryGuide";
import DashboardIcon from "../dashboard/DashboardIcon";
import GoalMilestone from "../goals/GoalMilestone";
import RecoveryChanges, { RecoveryPlanPreview } from "./RecoveryChanges";

const difficulties = [["time", "Not enough time"], ["difficult", "The task is too difficult"], ["interest", "Lost interest"], ["priorities", "Other priorities"], ["other", "Something else"]];

export default function ProgressRecovery({ controller: c }) {
  const { state, busy, reporting, setReporting, kind, setKind, description, setDescription,
    run, generating, generationFailed, availabilityConfirmed, setAvailabilityConfirmed, interestFocus, setInterestFocus, proposal, validation, editing, setEditing, setProposal, setValidation, editMilestone } = c;
  const goal = state.goal;
  const suggestion = state.suggestion;
  const goalChanged = state.difficulty?.kind === "interest" && state.difficulty.interest_focus === "goal";
  const decision = () => ({ suggestion_id: suggestion.id, proposed_plan: validation?.valid && validation.plan
    ? { deadline: validation.input.target_deadline, milestones: validation.plan.milestones }
    : proposal });
  return <section id="recovery-assistance" className="pd-recovery" aria-labelledby="recovery-heading">
    <div className="pd-recovery-invite">
      <RecoveryGuide />
      <div><span className="pd-eyebrow">RECOVERY ASSISTANCE</span><h2 id="recovery-heading" tabIndex={-1}>Need a different approach?</h2>
        <p>If your plan feels difficult, too busy or no longer right for you, we can help you adjust it.</p>
        <div className="pd-recovery-cta">
          {!suggestion && !goalChanged && <button className="pd-primary-button" disabled={busy} onClick={() => {
            if (state.difficulty) run("suggestions");
            else { setReporting(true); requestAnimationFrame(() => document.querySelector(".pd-difficulty-form input")?.focus()); }
          }}>{generating ? "Creating your recovery plan..." : "Create my recovery plan"}<DashboardIcon name="arrow" size={17} /></button>}
          <button className="pd-secondary-button" disabled={busy} aria-expanded={reporting} onClick={() => setReporting(!reporting)}>{state.difficulty ? "Update difficulty" : "Report a difficulty"}</button>
        </div>
        {generating && <div className="pd-generation-status" role="status"><span className="pd-loading-ring" />Reviewing your progress and finding a manageable next step.</div>}
      </div>
    </div>
    {reporting && <form className="pd-difficulty-form" onSubmit={e => { e.preventDefault(); run("difficulty", { kind, description, availability_confirmed: kind === "priorities" && availabilityConfirmed, interest_focus: kind === "interest" ? interestFocus || null : null }); }}>
      <fieldset disabled={busy}><legend>What's making progress difficult?</legend><div className="pd-difficulty-options">{difficulties.map(([value, label]) => <label className={kind === value ? "is-selected" : ""} key={value}><input type="radio" name="difficulty" value={value} checked={kind === value} onChange={() => { setKind(value); setAvailabilityConfirmed(false); setInterestFocus(""); setDescription(""); }} />{label}</label>)}</div>
        {kind === "interest" && <fieldset className="pd-interest-choices"><legend>What's changed for you?</legend>
          <label><input type="radio" name="interest-focus" required checked={interestFocus === "activity"} onChange={() => setInterestFocus("activity")} /><span>I still want the goal, but not these activities</span></label>
          <label><input type="radio" name="interest-focus" required checked={interestFocus === "goal"} onChange={() => setInterestFocus("goal")} /><span>I no longer want this goal</span></label>
          {interestFocus === "goal" && <p>It is okay to reconsider. You can explore directions again or edit your goal without losing completed work.</p>}
        </fieldset>}
        {!(kind === "interest" && interestFocus === "goal") && <label className="pd-field">{kind === "other" ? "Tell us a little more" : kind === "priorities" ? "What other priorities need your time?" : kind === "interest" ? "What topic or activity would you enjoy trying?" : "What would make this easier? (optional)"}<input required={kind === "other" || kind === "priorities" || kind === "interest"} maxLength={1500} value={description} onChange={e => setDescription(e.target.value)} /></label>}
        {kind === "priorities" && <><p>We know your saved weekly availability, but not the time needed for new commitments. If your available hours have changed, update them in Goal Workspace first.</p><label><input type="checkbox" required checked={availabilityConfirmed} onChange={e => setAvailabilityConfirmed(e.target.checked)} /> I still have {goal.input.weekly_hours} hours each week for this goal.</label></>}
        <button className="pd-primary-button" type="submit">Continue</button>
      </fieldset>
    </form>}
    {state.difficulty && <div className="pd-recovery-action"><span className="pd-reported">Reported difficulty: {difficulties.find(d => d[0] === state.difficulty.kind)?.[1]}{state.difficulty.description && <small>{state.difficulty.description}</small>}</span>

    </div>}
    {state.difficulty?.kind === "interest" && <div className="pd-interest-note"><p>{goalChanged ? "You don't have to keep pursuing a goal you no longer want. Take time to explore what matters to you now." : "If your aspiration has changed, you can revisit it separately from these activity changes."}</p><p><a href="#directions">return to direction exploration</a> or <a href="#goals">edit your goal in Goal Workspace</a>. Your saved goal and completed work stay unchanged until you choose to edit them.</p></div>}
    {generationFailed && <p className="pd-inline-error" role="alert">We couldn't prepare a recovery plan right now. Your existing plan is unchanged. Please try again.</p>}
    {suggestion && proposal && <div className="pd-proposal">
      <div className="pd-section-heading"><div><span className="pd-eyebrow">AI-SUGGESTED / YOUR CHOICE</span><h2>Your suggested way forward</h2></div></div>
      <RecoveryChanges validation={validation} />
      {editing && <section className="pd-proposal-plan" aria-labelledby="recovery-edit-heading"><h3 id="recovery-edit-heading">Edit your draft plan</h3>
        <p>Your edits are a draft. Check them before accepting any changes.</p>
        <label className="pd-field">Proposed overall deadline<input disabled={busy} type="date" value={proposal.deadline} onChange={e => { setProposal({ ...proposal, deadline: e.target.value }); setValidation(null); }} /></label>
        {proposal.milestones.map((m,index)=>m.completed ? null : <GoalMilestone key={m.id} milestone={m} index={index} editable protectCompletedTasks onEdit={editMilestone} busy={busy} />)}
      </section>}
      {!validation && <p className="pd-caption" role="status">Check your edited plan before accepting.</p>}
      {validation && !validation.valid && <p className="pd-inline-error" role="status">This plan needs another adjustment before you can accept it. Your existing plan is unchanged. Try changing the dates or making unfinished tasks smaller.</p>}
      <div className="pd-proposal-actions"><button className="pd-primary-button" disabled={busy || !validation?.valid || !validation.review} onClick={() => run("accept", decision())}>Accept Changes</button><button className="pd-secondary-button" disabled={busy} onClick={() => setEditing(!editing)}>Edit Plan</button>{editing && <button className="pd-secondary-button" disabled={busy} onClick={() => run("validate", decision())}>Validate edits</button>}<button className="pd-text-button" disabled={busy} onClick={() => run("reject", { suggestion_id: suggestion.id })}>Reject Suggestions</button><span className="pd-caption">Your saved plan changes only when you accept.</span></div>
      {!editing && <RecoveryPlanPreview validation={validation} />}
    </div>}
  </section>;
}
