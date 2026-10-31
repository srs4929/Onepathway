import DashboardIcon from "../dashboard/DashboardIcon";
import { shortDate } from "./ProgressOverview";

export default function ProgressMilestones({ milestones, onReview, onToggleTask, busy, updatingTask }) {
  const done = milestones.filter(m => m.completed).length;
  return <section className="pd-panel pd-milestones" aria-labelledby="milestones-heading">
    <div className="pd-section-heading"><div><h2 id="milestones-heading">Your milestones</h2><p className="pd-caption">One step at a time.</p></div><span className="pd-count-pill">{done} / {milestones.length}</span></div>
    {updatingTask && <p className="pd-checklist-status" role="status">Saving checklist...</p>}
    <ol className="pd-timeline">
      {milestones.map((m, index) => {
        const tone = m.completed ? "completed" : m.display_status === "Overdue" ? "overdue" : m.display_status === "In Progress" ? "active" : "pending";
        return <li className={`pd-timeline-item pd-state-${tone}`} key={m.id}>
          <span className="pd-timeline-node" aria-hidden="true">{m.completed ? <DashboardIcon name="milestone" size={18} /> : String(index+1).padStart(2, "0")}</span>
          <details id={`progress-${m.id}`}>
            <summary><div className="pd-milestone-top"><h3>{m.title}</h3><span className="pd-milestone-status">{m.display_status}</span></div>
              <div className="pd-milestone-meta"><span>{shortDate(m.deadline)}</span><span>{m.completed_tasks}/{m.total_tasks} tasks</span><DashboardIcon name="chevron" size={14} /></div>
              <div className="pd-bar-track" role="meter" aria-label={`Task progress for ${m.title}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={m.task_percentage}><span className="pd-bar-fill" style={{ width: `${m.task_percentage}%` }} /></div>
            </summary>
            <div className="pd-milestone-details"><p className="pd-caption">{m.estimated_hours} estimated hours</p>
              <ul className="pd-task-list">{m.tasks.map(t => <li key={t.id}><label><input type="checkbox" checked={t.completed} disabled={busy || !onToggleTask} onChange={event => onToggleTask(m.id, t.id, event.target.checked)} aria-label={t.title} /><span className="pd-task-label">{t.title}</span></label></li>)}</ul>
              <p className="pd-caption">Check off tasks here. Mark milestones complete in Goal Workspace.</p>
              <button className="pd-text-button" onClick={onReview}>Manage tasks <span aria-hidden="true">&rarr;</span></button>
            </div>
          </details>
        </li>;
      })}
    </ol>
  </section>;
}
