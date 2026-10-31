import GoalFeedback from "./GoalFeedback";
export default function GoalResourceRecommendations({ builder: b }) {
  const count = Object.keys(b.current.resources || {}).length;
  return (
    <aside className="goal-context-note" aria-label="Learning resources">
      <p role="status">{count ? "Resources are attached to the relevant steps below." : "No resources are attached yet. You can find some or use your own."}</p>
      <GoalFeedback builder={b} context="resources" />
      <button
        type="button"
        className="finder-small-button"
        disabled={Boolean(b.busy) || b.dirty}
        onClick={b.findResources}
      >
        {b.busy === "resources"
          ? "Finding resources..."
          : count
            ? "Refresh resources"
            : "Find resources"}
      </button>
    </aside>
  );
}
