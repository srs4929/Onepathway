import { shortDate } from "./ProgressOverview";

const labels = { title: "Step", description: "Approach", completion_criteria: "What you'll be able to do", estimated_hours: "Estimated time", deadline: "Finish date" };
function Value({ field, value }) {
  if (field === "deadline") return shortDate(value, { year: "numeric" });
  if (field === "estimated_hours") return `${value} hours`;
  if (Array.isArray(value)) return <ul>{value.map((text, i) => <li key={i}>{text}</li>)}</ul>;
  return value || "No description";
}

export default function RecoveryChanges({ validation }) {
  const review = validation?.valid ? validation.review : null;
  if (!review) return <p role="status">Check your edited plan to see the updated comparison.</p>;
  return <>
    <p className="pd-recovery-message">{review.message}</p>
    <section className="pd-recovery-try"><h3>Here's what you can try</h3><ol>{review.actions.map((action, index) => <li key={index}>{action}</li>)}</ol></section>
    <section className="pd-recovery-why"><h3>Why this might help</h3><p>{review.why}</p>{review.availability_note && <p>{review.availability_note}</p>}</section>
    <h3>Your plan changes</h3>
    {!review.deadline && <p className="pd-caption">Your deadline stays the same.</p>}
    {!review.workload && <p className="pd-caption">Your estimated workload stays the same.</p>}
    {(review.workload || review.deadline) && <div className="pd-proposal-summary">
      {review.workload && <span>Estimated work remaining <strong>Before: {review.workload.before} hours</strong><strong>After: {review.workload.after} hours</strong></span>}
      {review.deadline && <span>{review.deadline.required_for_current_scope ? "Suggested finish date for the remaining work" : "Optional goal finish date"} <strong>Before: {shortDate(review.deadline.before, { year: "numeric" })}</strong><strong>After: {shortDate(review.deadline.after, { year: "numeric" })}</strong></span>}
    </div>}
    <div className="pd-proposal-grid">{review.changes.map(change => {
      const revised = change.tasks.filter(task => task.before && task.after);
      const removed = change.tasks.filter(task => task.before && !task.after);
      const added = change.tasks.filter(task => !task.before && task.after);
      return <article className="pd-proposal-card" key={change.id}>
        <h3>{change.title}</h3>
        {change.reason && <p className="pd-change-reason">{change.reason}</p>}
        {(Object.keys(change.fields).length > 0 || revised.length > 0) && <div className="pd-recovery-comparison">{["before", "after"].map(side => <section key={side} aria-label={`${side === "before" ? "Before" : "After"}: ${change.title}`}>
          <h4>{side === "before" ? "Before" : "After"}</h4>
          {Object.entries(change.fields).map(([field, values]) => <div key={field}><h4>{labels[field]}</h4><Value field={field} value={values[side]} /></div>)}
          {revised.length > 0 && <><h4>Revised unfinished tasks</h4><ul>{revised.map((task, i) => <li key={i}>{task[side]}</li>)}</ul></>}
        </section>)}</div>}
        {(removed.length > 0 || added.length > 0) && <section className="pd-task-change-summary" aria-label={`Task changes: ${change.title}`}>
          {removed.length > 0 && <><h4>Removed unfinished tasks</h4><ul>{removed.map((task, i) => <li key={i}>{task.before}</li>)}</ul></>}
          {added.length > 0 && <><h4>Added unfinished tasks</h4><ul>{added.map((task, i) => <li key={i}>{task.after}</li>)}</ul></>}
        </section>}
      </article>;
    })}</div>
    {review.outcome_warnings?.length > 0 && <section className="pd-inline-error" role="alert"><h3>Check learning outcomes before accepting</h3><ul>{review.outcome_warnings.map((warning, i) => <li key={i}>{warning}</li>)}</ul><p>Keep an activity that supports each outcome, or edit the proposed step before accepting.</p></section>}
    <section className="pd-recovery-fit"><p>{validation.feasibility.status === "Feasible" ? "Your remaining tasks fit within your available study time." : "The work fits, but leaves little spare time. Consider classes, rest and unexpected events before accepting."}</p></section>
    <section className="pd-preserved-work"><h3>Your progress is safe</h3><p>{review.unchanged} No changes are saved until you accept.</p></section>
  </>;
}

export function RecoveryPlanPreview({ validation }) {
  const review = validation?.valid ? validation.review : null;
  if (!review?.full_plan) return null;
  return <section className="pd-recovery-full-plan" aria-labelledby="recovery-full-plan-heading">
    <h3 id="recovery-full-plan-heading">Your full proposed plan</h3>
    <p>Review each step before deciding. Completed work is included so you can see what stays in place.</p>
    <ol>{review.full_plan.map((step, index) => <li key={step.id}>
      <h4>{index + 1}. {step.title} {step.completed && <span className="pd-badge pd-good">Completed (unchanged)</span>}</h4>
      <p className="pd-caption">{step.estimated_hours} hours estimated | Finish by {shortDate(step.deadline, { year: "numeric" })}</p>
      <ul>{step.tasks.map((task, index) => <li key={index}>{task.title}{task.completed && <span className="pd-caption"> (completed, unchanged)</span>}</li>)}</ul>
      <h4>What you'll be able to do</h4><ul>{step.completion_criteria.map((text, index) => <li key={index}>{text}</li>)}</ul>
    </li>)}</ol>
  </section>;
}
