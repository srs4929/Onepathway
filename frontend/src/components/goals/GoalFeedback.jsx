export default function GoalFeedback({ builder: b, context = "actions" }) {
  if ((b.feedbackAction === "resources") !== (context === "resources"))
    return null;
  const progress = {
    generate:
      "Putting your plan together and checking the time it needs. This may take a moment.",
    resources:
      "Looking for lessons and guides, then checking that the links open.",
    validate: "Checking whether your changes fit your time...",
    save: "Saving your goal and steps...",
    clarify: "Checking your answer...",
  }[b.busy];
  return (
    <div className="goal-action-feedback" aria-live="polite">
      {b.generationFailed && (
        <div className="finder-error" role="alert">
          <strong>We couldn't generate your goal plan right now.</strong>
          <p>
            The AI service may be temporarily unavailable. Please try again
            later.
          </p>
          <button
            type="button"
            className="finder-small-button"
            disabled={Boolean(b.busy)}
            onClick={() => b.generate()}
          >
            Retry
          </button>
        </div>
      )}
      {b.error && (
        <div className="finder-error" role="alert">
          {b.error}
        </div>
      )}
      {b.message && (
        <p className="finder-notice" role="status">
          {b.message}
        </p>
      )}
      {progress && (
        <p className="finder-notice" role="status">
          {progress}
        </p>
      )}
    </div>
  );
}
