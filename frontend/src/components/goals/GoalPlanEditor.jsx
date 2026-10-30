import GoalFeedback from "./GoalFeedback";
import GoalPlanReason from "./GoalPlanReason";
import GoalResourceRecommendations from "./GoalResourceRecommendations";
import { useEffect, useState } from "react";
import GoalFeasibility from "./GoalFeasibility";
import GoalMilestone from "./GoalMilestone";
export default function GoalPlanEditor({ builder: b }) {
  const [editing, setEditing] = useState(Boolean(b.current.goal_id));
  const d = b.current,
    { plan: p, input: i } = d;
  useEffect(() => {
    if (!b.dirty) return;
    const timer = setTimeout(() => b.validate(), 650);
    return () => clearTimeout(timer);
  }, [b.current.plan, b.current.input, b.dirty]);
  return (
    <section>
      <h1>Your personalized plan</h1>
      <section className="goal-overview">
        <div className="goal-section-heading">
          <h2>Goal overview</h2>
          <button type="button" onClick={() => setEditing(!editing)}>
            Edit
          </button>
        </div>
        {editing ? (
          <>
            <label>
              Goal title
              <input
                maxLength={180}
                value={p.title}
                onChange={(e) => b.edit("plan", "title", e.target.value)}
              />
            </label>
            <label>
              Goal description
              <textarea
                rows={3}
                value={p.description}
                onChange={(e) => b.edit("plan", "description", e.target.value)}
              />
            </label>
            <label>
              How you'll know it's complete
              <textarea
                rows={2}
                value={p.completion_criteria.join("\n")}
                onChange={(e) =>
                  b.edit(
                    "plan",
                    "completion_criteria",
                    e.target.value.split("\n"),
                  )
                }
              />
            </label>
            <div className="goal-input-grid">
              <label>
                Hours per week
                <input
                  type="number"
                  min="1"
                  max="40"
                  value={i.weekly_hours ?? ""}
                  onChange={(e) =>
                    b.edit("input", "weekly_hours", Number(e.target.value))
                  }
                />
              </label>
              <label>
                Target deadline
                <input
                  type="date"
                  value={i.target_deadline || ""}
                  onChange={(e) =>
                    b.edit("input", "target_deadline", e.target.value || null)
                  }
                />
              </label>
            </div>
          </>
        ) : (
          <>
            <h3>{p.title}</h3>
            <p>{p.description}</p>
            <p className="goal-focus">{d.saved_direction?.name || i.topic}</p>
            <p>Target deadline: {i.target_deadline}</p>
            <p>{b.options.outcomes.find((o) => o.id === i.outcome)?.label}</p>
          </>
        )}
      </section>
      <GoalPlanReason draft={d} />
      <GoalFeasibility result={d.feasibility} dirty={b.dirty} />
      <h2>Your steps</h2>
      {p.milestones.map((m, index) => (
        <GoalMilestone
          key={m.id}
          milestone={m}
          index={index}
          resources={d.resources}
          onToggleTask={b.toggleTask}
          editable={editing}
          busy={Boolean(b.busy)}
          onEdit={b.editMilestone}
          onRemove={p.milestones.length > 1 ? b.removeMilestone : null}
        />
      ))}
      {editing && p.milestones.length < 12 && (
        <button type="button" onClick={b.addMilestone}>
          Add milestone
        </button>
      )}
      <GoalResourceRecommendations builder={b} />
      {d.feasibility.status === "Not feasible" && (
        <p role="status">
          You can save this as a draft and come back to change the tasks or
          dates.
        </p>
      )}
      <GoalFeedback builder={b} />
      <div className="goal-review-actions">
        <button
          className="dash-primary-button"
          disabled={Boolean(b.busy) || b.dirty || !d.can_save}
          onClick={() => b.save()}
        >
          {b.busy === "save" ? "Saving..." : "Save Goal"}
        </button>
        <button
          className="finder-small-button"
          onClick={() => setEditing(!editing)}
        >
          Edit Plan
        </button>
      </div>
      <button className="finder-text-button" onClick={b.backToSetup}>
        Back to availability
      </button>
    </section>
  );
}
