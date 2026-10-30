export default function GoalMilestone({
  milestone: m,
  index,
  resources = {},
  editable = false,
  onEdit,
  onRemove,
  onStatus,
  onToggleTask,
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
                  disabled={Boolean(busy)}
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
                  disabled={Boolean(busy) || tasks.length === 1}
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
        These checks track your tasks. Mark the step Completed separately when
        you are ready.
      </p>
    </section>
  );
  return (
    <article className="goal-milestone">
      <header>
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
            How you'll know it's complete (one check per line)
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
          <h4>How you'll know it's complete</h4>
          <ul>
            {m.completion_criteria.map((v, n) => (
              <li key={n}>{v}</li>
            ))}
          </ul>
        </>
      )}
      {m.resource_ids.some((id) => resources[id]) && (
        <div className="goal-milestone-resources">
          <h4>Learn how to do this step</h4>
          {m.resource_ids.map(
            (id) =>
              resources[id] && (
                <p key={id}>
                  <a href={resources[id].url} target="_blank" rel="noreferrer">
                    {resources[id].title}
                  </a>
                  <br />
                  <small>{resources[id].usage}</small>
                </p>
              ),
          )}
          <small>You can choose your own resources as well.</small>
        </div>
      )}
    </article>
  );
}
