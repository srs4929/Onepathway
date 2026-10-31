import { useState } from "react";
import StepResources from "./StepResources";
import OnePathGuide from "../OnePathGuide";
import { planGuidance } from "../../data/planGuidance";
import DashboardIcon from "../dashboard/DashboardIcon";

export default function LearningPlanStep({ milestone: m, index, total, resources, busy, activeStep, setActiveStep, onApply, onToggleTask, onStatus, onMove, onRemove, scheduleCheck }) {
  const [guideContext, setGuideContext] = useState("tasks");
  const [draft, setDraft] = useState(null);
  const editing = activeStep === m.id && draft;
  const blocked = busy || Boolean(activeStep && activeStep !== m.id);
  const count = m.tasks.filter(t => t.completed).length;
  const normalize = text => text.replace(/\s+/g, " ").trim();
  const descriptionRepeatsTasks = normalize(m.description) === normalize(m.tasks.map(t => t.title).join(" "));
  function begin(taskId, add = false) {
    const copy = structuredClone(m);
    if (add) copy.tasks.push({ id: crypto.randomUUID(), title: "", completed: false });
    setGuideContext("tasks"); setDraft(copy); setActiveStep(m.id);
    if (taskId || add) requestAnimationFrame(() => document.getElementById(`task-action-${taskId || copy.tasks.at(-1).id}`)?.focus());
  }
  const field = (key, value) => setDraft(previous => ({ ...previous, [key]: value }));
  const editTask = (id, key, value) => field("tasks", draft.tasks.map(t => t.id === id ? { ...t, [key]: value } : t));
  function apply(event) {
    event.preventDefault();
    onApply(draft); setActiveStep(null); setDraft(null);
  }
  return <li className={`lp-journey-item ${m.completed ? "is-complete" : ""}`}>
    <span className="lp-step-number" aria-hidden="true">{m.completed ? <DashboardIcon name="milestone" size={22} /> : String(index+1).padStart(2,"0")}</span>
    <article className="lp-step" aria-labelledby={`step-title-${m.id}`}>
      <header className="lp-step-header"><div><span className="lp-overline">STEP {index+1}</span><h3 id={`step-title-${m.id}`}>{m.title}</h3></div><div className="lp-step-tools">
        <button type="button" className="lp-icon-button" title="Move earlier" aria-label={`Move ${m.title} up`} disabled={blocked || Boolean(editing) || index === 0} onClick={() => onMove(m.id,-1)}>&uarr;</button>
        <button type="button" className="lp-icon-button" title="Move later" aria-label={`Move ${m.title} down`} disabled={blocked || Boolean(editing) || index === total-1} onClick={() => onMove(m.id,1)}>&darr;</button>
        {!editing && <button type="button" className="lp-button lp-button-soft" disabled={blocked} onClick={() => begin()}>Edit step</button>}
      </div></header>
      {editing ? <form className="lp-step-form" onSubmit={apply} onFocusCapture={event => { if (event.target.dataset.guide) setGuideContext(event.target.dataset.guide); }}>
        <OnePathGuide message={planGuidance[guideContext === "deadline" && scheduleCheck?.issues?.length ? "deadlineRisk" : guideContext]} />
        <label>Step name<input data-guide="goal" required maxLength={180} value={draft.title} onChange={e => field("title",e.target.value)} /></label>
        <label>Milestone description<textarea data-guide="goal" rows={3} maxLength={1500} value={draft.description} onChange={e => field("description",e.target.value)} /></label>
        <div className="lp-field-grid"><label>Estimated time (hours)<input data-guide="hours" type="number" required min={1} max={1000} value={draft.estimated_hours} onChange={e => field("estimated_hours",Number(e.target.value))} /></label><label>Target date<input data-guide="deadline" type="date" required value={draft.deadline || ""} onChange={e => field("deadline",e.target.value)} /></label></div>
        <h4>Your tasks</h4><ul className="lp-edit-tasks">{draft.tasks.map((task,i) => <li key={task.id}><input type="checkbox" aria-label={task.title || "New action"} checked={task.completed} onChange={e => editTask(task.id,"completed",e.target.checked)} /><input data-guide="tasks" id={`task-action-${task.id}`} aria-label={`Task ${i+1} action`} required maxLength={500} placeholder="What will you do?" value={task.title} onChange={e => editTask(task.id,"title",e.target.value)} /><button type="button" className="lp-icon-button" aria-label={`Remove ${task.title || "new action"}`} title="Remove task" disabled={draft.tasks.length === 1} onClick={() => field("tasks",draft.tasks.filter(t => t.id !== task.id))}>&times;</button></li>)}</ul>
        <button type="button" className="lp-text-button" disabled={draft.tasks.length >= 30} onClick={() => field("tasks",[...draft.tasks,{id:crypto.randomUUID(),title:"",completed:false}])}>+ Add a task</button>
        <label>What you'll be able to do<textarea aria-label="What you'll be able to do" data-guide="outcomes" placeholder="Explain two key ideas in your own words." required rows={3} value={draft.completion_criteria.join("\n")} onChange={e => field("completion_criteria",e.target.value.split("\n"))} /></label>
        <div className="lp-inline-actions"><button type="submit" className="lp-button lp-button-primary">Save step</button><button type="button" className="lp-button lp-button-plain" onClick={() => { setDraft(null); setActiveStep(null); }}>Cancel step changes</button><span>Added to this plan. Choose Save my plan to keep it.</span></div>
      </form> : <>
        {m.description && !descriptionRepeatsTasks && <p className="lp-step-description">{m.description}</p>}
        <div className="lp-step-meta"><span><DashboardIcon name="progress" size={16} />{m.estimated_hours} hours</span><span>Target: {m.deadline || "Choose a date"}</span><label className="lp-status-label"><span className="lp-sr-only">Status for {m.title}</span><select aria-label={`Status for ${m.title}`} disabled={blocked} value={m.status || "pending"} onChange={e => onStatus(m.id,e.target.value)}><option value="pending">Pending</option><option value="in_progress">In Progress</option><option value="completed">Completed</option></select></label></div>
        <div className="lp-task-heading"><h4>Your tasks</h4><span>{count} of {m.tasks.length} complete</span></div>
        <ul className="lp-task-list">{m.tasks.map(task => <li key={task.id}><label><input type="checkbox" checked={task.completed} disabled={blocked} onChange={e => onToggleTask(m.id,task.id,e.target.checked)} /><span>{task.title}</span></label><button type="button" className="lp-icon-button" aria-label={`Edit ${task.title}`} title="Edit task" disabled={blocked} onClick={() => begin(task.id)}><DashboardIcon name="edit" size={16} /></button></li>)}</ul>
        <button type="button" className="lp-text-button" disabled={blocked || m.tasks.length >= 30} onClick={() => begin(null,true)}>+ Add a task</button>
        <div className="lp-completion"><h4>What you'll be able to do</h4><ul>{m.completion_criteria.map((value,i) => <li key={i}>{value}</li>)}</ul></div>
      </>}
      <StepResources resourceIds={m.resource_ids} resources={resources} />
      {!editing && scheduleCheck?.issues?.length > 0 && <p className="lp-step-warning">This step needs a later date or a smaller scope.</p>}
      {!editing && onRemove && <button type="button" className="lp-text-button lp-remove-step" disabled={blocked || m.completed} title={m.completed ? "Reopen and save this completed step before removing it" : "Remove this step from your unsaved plan"} onClick={() => onRemove(m.id)}>Remove step</button>}
    </article>
  </li>;
}
