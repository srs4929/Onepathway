import StepResources from "./StepResources";
export default function GoalMilestone({
  milestone: m,
  index,
  resources = {},
  editable = false,
  protectCompletedTasks = false,
  onEdit,
  onRemove,
  onStatus,
  onToggleTask,
  onMove,
  canMoveUp,
  canMoveDown,
  busy,
}) {
  const edit = (field, value) => onEdit(m.id, field, value);
  const tasks = m.tasks || [];
  const checked = tasks.filter((task) => task.completed).length;
  const checklist = (
    <section className="goal-task-section" aria-label={`Tasks for ${m.title}`}>
      <div className="goal-checklist-heading">
        <h4>What to do</h4>
        <span aria-live="polite">
          {checked} of {tasks.length} completed
        </span>
      </div>
      <ul className="goal-task-list">
        {tasks.map((task, index) => (
          <li key={task.id}>
            <label className="goal-task-check">
              <input
                type="checkbox"
                checked={task.completed}
                disabled={Boolean(busy) || !onToggleTask}
                onChange={(e) => onToggleTask(m.id, task.id, e.target.checked)}
              />
              <span className={task.completed ? "is-done" : ""}>
                {editable ? `Task ${index + 1}` : task.title}
              </span>
            </label>
            {editable && (
              <div className="goal-task-edit">
                <input
                  aria-label={`Task ${index + 1} action`}
                  maxLength={500}
                  value={task.title}
                  disabled={Boolean(busy) || (protectCompletedTasks && task.completed)}
                  onChange={(e) =>
                    edit(
                      "tasks",
                      tasks.map((row) =>
                        row.id === task.id
                          ? { ...row, title: e.target.value }
                          : row,
                      ),
                    )
                  }
                />
                <button
                  type="button"
                  className="finder-text-button"
                  disabled={Boolean(busy) || tasks.length === 1 || (protectCompletedTasks && task.completed)}
                  onClick={() =>
                    edit(
                      "tasks",
                      tasks.filter((row) => row.id !== task.id),
                    )
                  }
                >
                  Remove task
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {!tasks.length && <p>{m.description}</p>}
      {editable && (
        <button
          type="button"
          className="finder-small-button"
          disabled={Boolean(busy) || tasks.length >= 30}
          onClick={() =>
            edit("tasks", [
              ...tasks,
              {
                id: crypto.randomUUID(),
                title: "New action",
                completed: false,
              },
            ])
          }
        >
          Add task
        </button>
      )}
      <p className="goal-checklist-note">
        Status updates automatically as you check or uncheck tasks.
      </p>
    </section>
  );
  return (
    <article className="goal-milestone">
      <header>
        {editable && onMove && <div className="goal-reorder-controls" aria-label={`Reorder ${m.title}`}>
          <button type="button" className="finder-small-button" aria-label={`Move ${m.title} up`} disabled={busy || !canMoveUp} onClick={() => onMove(m.id, -1)}>Move up</button>
          <button type="button" className="finder-small-button" aria-label={`Move ${m.title} down`} disabled={busy || !canMoveDown} onClick={() => onMove(m.id, 1)}>Move down</button>
        </div>}
        <span className="goal-milestone-number">{index + 1}</span>
        {onStatus ? (
          <label>
            Status
            <select
              aria-label={`Status for ${m.title}`}
              disabled={busy}
              value={m.status || (m.completed ? "completed" : "pending")}
              onChange={(e) => onStatus(m.id, e.target.value)}
            >
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
          </label>
        ) : (
          <span>
            {m.completed
              ? "Completed"
              : m.status === "in_progress"
                ? "In Progress"
                : "Pending"}
          </span>
        )}
      </header>
      {editable ? (
        <>
          <label>
            Step name
            <input
              maxLength={180}
              value={m.title}
              onChange={(e) => edit("title", e.target.value)}
            />
          </label>
          <label>
            Milestone description
            <textarea rows={3} maxLength={1500} disabled={busy} value={m.description} onChange={e => edit("description", e.target.value)} />
          </label>
          {checklist}
          <div className="goal-input-grid">
            <label>
              Estimated time (hours)
              <input
                type="number"
                min="1"
                max="1000"
                value={m.estimated_hours}
                onChange={(e) =>
                  edit("estimated_hours", Number(e.target.value))
                }
              />
            </label>
            <label>
              Target date
              <input
                type="date"
                value={m.deadline || ""}
                onChange={(e) => edit("deadline", e.target.value || null)}
              />
            </label>
          </div>
          <label>
            What you'll be able to do (one outcome per line)
            <textarea
              rows={3}
              value={m.completion_criteria.join("\n")}
              onChange={(e) =>
                edit("completion_criteria", e.target.value.split("\n"))
              }
            />
          </label>
          {onRemove && (
            <button
              className="finder-text-button"
              type="button"
              disabled={m.completed}
              onClick={() => onRemove(m.id)}
            >
              Remove step
            </button>
          )}
        </>
      ) : (
        <>
          <h3>{m.title}</h3>
          {checklist}
          <p className="goal-metadata">
            {m.estimated_hours} hours &middot; Target: {m.deadline}
          </p>
          <h4>What you'll be able to do</h4>
          <ul>
            {m.completion_criteria.map((v, n) => (
              <li key={n}>{v}</li>
            ))}
          </ul>
        </>
      )}
      <StepResources resourceIds={m.resource_ids} resources={resources} />
    </article>
  );
}
