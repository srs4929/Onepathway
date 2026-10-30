import GoalFeedback from "./GoalFeedback";
export default function GoalResourceRecommendations({ builder: b }) {
  const count = Object.keys(b.current.resources || {}).length;
  return (
    <aside className="goal-context-note" aria-label="Learning links">
      <p role="status">
        {count || b.current.plan.resource_status?.startsWith("We could not")
          ? b.current.plan.resource_status
          : "No learning links are attached yet. We can look for lessons and guides that help with your steps."}
      </p>
      <GoalFeedback builder={b} context="resources" />
      <button
        type="button"
        className="finder-small-button"
        disabled={Boolean(b.busy) || b.dirty}
        onClick={b.findResources}
      >
        {b.busy === "resources"
          ? "Looking for working links..."
          : count
            ? "Refresh learning links"
            : "Find learning links"}
      </button>
      <p>
        <small>
          Use the links under each step, or choose your own resources.
        </small>
      </p>
    </aside>
  );
}
