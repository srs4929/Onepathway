import DashboardIcon from "../dashboard/DashboardIcon";

export function shortDate(value, options = {}) {
  if (!value) return "No date set";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC", ...options })
    .format(new Date(`${value.slice(0, 10)}T12:00:00Z`));
}

export function FeasibilityBadge({ status }) {
  const tone = status === "Feasible" ? "good" : status === "Not feasible" ? "risk" : "caution";
  return <span className={`pd-badge pd-${tone}`}><span className="pd-status-dot" />{status}</span>;
}

export default function ProgressOverview({ goal, summary }) {
  const metrics = [
    ["milestone", `${summary.completed_milestones}/${summary.total_milestones}`, "Milestones completed", `${summary.completed_milestones} of ${summary.total_milestones} milestones completed`],
    ["experiment", `${summary.completed_tasks}/${summary.total_tasks}`, "Tasks completed", `${summary.completed_tasks} of ${summary.total_tasks} tasks completed`],
    ["progress", summary.remaining_estimated_hours, "Hours remaining", "Estimated hours for incomplete milestones. Checked tasks do not automatically complete a milestone."],
  ];
  return <>
    <section className="pd-hero" aria-label="Goal overview">
      <div className="pd-hero-copy">
        <span className="pd-eyebrow"><span className="pd-status-dot" /> YOUR NEXT CHAPTER</span>
        <h2>{goal.plan.title}</h2>
        <div className="pd-hero-meta"><span className="pd-direction">{goal.saved_direction?.name || goal.input.topic || "Personal goal"}</span><span>Due {shortDate(goal.input.target_deadline, { year: "numeric" })}</span></div>
        <details className="pd-goal-context"><summary>About this goal</summary><p>{goal.input.specific_goal}</p><p>{goal.plan.description}</p></details>
      </div>
      <div className="pd-ring" role="img" aria-label={`Overall goal progress: ${summary.percentage}%`}>
        <svg viewBox="0 0 160 160" aria-hidden="true"><circle className="pd-ring-track" cx="80" cy="80" r="66" />{summary.percentage > 0 && <circle className="pd-ring-value" cx="80" cy="80" r="66" pathLength="100" strokeDasharray={`${summary.percentage} 100`} />}</svg>
        <div><strong>{summary.percentage}<small>%</small></strong><span>complete</span></div>
      </div>
    </section>
    <div className="pd-metrics" aria-label="Progress metrics">
      {metrics.map(([icon, value, label, detail]) => <div className="pd-metric" key={label} title={detail}>
        <span className="pd-metric-icon"><DashboardIcon name={icon} size={18} /></span>
        <strong>{value}</strong><span>{label}</span><span className="pd-sr-only">{detail}</span>
      </div>)}
    </div>
  </>;
}

export function WorkloadBars({ remaining, available }) {
  const max = Math.max(remaining, available, 1);
  return <div className="pd-workload-bars">
    {[["Work remaining", remaining, "work"], ["Time available", available, "available"]].map(([label, value, tone]) =>
      <div key={label} className="pd-comparison-row"><div><span>{label}</span><strong>{Number(value.toFixed(1))}<small>h</small></strong></div>
        <div className="pd-bar-track" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-valuetext={`${value} hours`}><span className={`pd-bar-fill pd-bar-${tone}`} style={{ width: `${value / max * 100}%` }} /></div>
      </div>)}
  </div>;
}

export function ProgressSchedule({ feasibility, warnings, onReview }) {
  const remaining = feasibility.remaining_estimated_hours;
  const available = feasibility.available_capacity;
  const milestoneWarnings = new Map();
  warnings.filter(w => w.milestone_id).forEach(w => {
    if (!milestoneWarnings.has(w.milestone_id)) milestoneWarnings.set(w.milestone_id, []);
    milestoneWarnings.get(w.milestone_id).push(w);
  });
  const overdue = [...milestoneWarnings.values()].filter(group => group.some(w => w.kind === "overdue")).length;
  const upcoming = [...milestoneWarnings.values()].filter(group => group.some(w => w.kind === "upcoming")).length;
  const label = feasibility.status === "Not feasible" ? "Your plan needs a little reshaping." : feasibility.status === "Feasible with adjustments" ? "A tight fit. Leave a little breathing room." : "There is room for your remaining work.";
  return <section className="pd-panel pd-schedule" aria-labelledby="schedule-heading">
    <div className="pd-section-heading"><h2 id="schedule-heading">A plan that fits</h2><DashboardIcon name="goal" size={19} /></div>
    <FeasibilityBadge status={feasibility.status} />
    <WorkloadBars remaining={remaining} available={available} />
    <p className="pd-caption">{label}</p>
    {(milestoneWarnings.size > 0 || feasibility.status !== "Feasible") && <details className="pd-attention">
      <summary><span className="pd-attention-dot">!</span>{overdue ? `${overdue} overdue` : upcoming ? `${upcoming} upcoming` : "Schedule needs attention"}{overdue > 0 && upcoming > 0 ? ` / ${upcoming} upcoming` : ""}<span className="pd-expand">Review</span></summary>
      {milestoneWarnings.size ? <ul>{[...milestoneWarnings].map(([id, group]) => <li key={id}><strong>{group.some(w => w.kind === "overdue") ? "Overdue milestone" : group[0].title}</strong><p>{group[0].message}</p><button type="button" onClick={() => { const row = document.getElementById(`progress-${id}`); if (row) { row.open = true; row.scrollIntoView({ block: "center" }); row.querySelector("summary")?.focus({ preventScroll: true }); } }}>View milestone</button></li>)}</ul> : <button type="button" onClick={onReview}>Review your dates and weekly availability</button>}
    </details>}
    <button className="pd-text-button" onClick={onReview}>Review plan <span aria-hidden="true">&rarr;</span></button>
  </section>;
}
