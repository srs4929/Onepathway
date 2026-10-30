import GoalFeedback from "./GoalFeedback";
import GoalPlanReason from "./GoalPlanReason";
import GoalResourceRecommendations from "./GoalResourceRecommendations";
import GoalFeasibility from "./GoalFeasibility";
import GoalMilestone from "./GoalMilestone";
export default function SavedGoalsWorkspace({ builder: b }) {
  const d = b.current || b.goals[0];
  if (!d) return <button onClick={b.newGoal}>Create a goal</button>;
  if (d.legacy)
    return (
      <section>
        <h1>{d.title}</h1>
        <p>{d.description}</p>
        <p>Your older goal is preserved.</p>
        <button onClick={b.newGoal}>Create a goal</button>
      </section>
    );
  const count = d.plan.milestones.filter(
    (m) => m.status === "completed" || m.completed,
  ).length;
  return (
    <section>
      <div className="goal-section-heading">
        <h1>Your goal workspace</h1>
        <button
          className="finder-small-button"
          disabled={Boolean(b.busy)}
          onClick={b.newGoal}
        >
          New goal
        </button>
      </div>
      {b.goals.length > 1 && (
        <label>
          Open a goal
          <select
            value={d.goal_id}
            onChange={(e) =>
              b.openGoal(b.goals.find((g) => g.goal_id === e.target.value))
            }
          >
            {b.goals.map((g) => (
              <option key={g.goal_id} value={g.goal_id}>
                {g.plan?.title || g.title}
              </option>
            ))}
          </select>
        </label>
      )}
      <section className="goal-overview">
        <h2>{d.plan.title}</h2>
        <p>{d.plan.description}</p>
        <p className="goal-focus">{d.saved_direction?.name || d.input.topic}</p>
        <p>Target deadline: {d.input.target_deadline}</p>
        <strong>
          {count} of {d.plan.milestones.length} steps finished
        </strong>
        <progress
          aria-label="Goal progress"
          value={count}
          max={d.plan.milestones.length}
        />
      </section>
      <GoalPlanReason draft={d} />
      <h2>Your steps</h2>
      {d.plan.milestones.map((m, index) => (
        <GoalMilestone
          key={m.id}
          index={index}
          milestone={m}
          resources={d.resources}
          onToggleTask={b.toggleTask}
          onStatus={b.updateStatus}
          busy={Boolean(b.busy)}
        />
      ))}
      <GoalResourceRecommendations builder={b} />
      <GoalFeasibility result={d.feasibility} />
      <GoalFeedback builder={b} />
      <div className="goal-review-actions">
        <button
          className="finder-small-button"
          onClick={() => b.setView("plan")}
        >
          Edit Goal
        </button>
        <button
          className="dash-primary-button"
          onClick={() => b.setView("plan")}
        >
          Adjust Plan
        </button>
      </div>
    </section>
  );
}
