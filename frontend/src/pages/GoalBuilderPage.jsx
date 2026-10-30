import { useGoalBuilder } from "../hooks/useGoalBuilder";
import GoalSetupWizard from "../components/goals/GoalSetupWizard";
import GoalPlanEditor from "../components/goals/GoalPlanEditor";
import SavedGoalsWorkspace from "../components/goals/SavedGoalsWorkspace";
export default function GoalBuilderPage({ profile, isExample }) {
  const builder = useGoalBuilder(isExample ? null : profile.id);
  return (
    <div className="goal-builder">
      <nav className="goal-step-nav" aria-label="Goal Builder steps">
        {["Direction", "Goal", "Availability", "Review Plan", "Workspace"].map(
          (label, index) => (
            <span
              key={label}
              aria-current={
                (builder.view === "workspace"
                  ? 4
                  : builder.view === "plan"
                    ? 3
                    : builder.step) === index
                  ? "step"
                  : undefined
              }
            >
              <i>{index + 1}</i>
              {label}
            </span>
          ),
        )}
      </nav>
      {!builder.options || builder.view === "loading" ? (
        <p className="finder-notice" role="status">
          {builder.error || "Loading your goal workspace..."}
        </p>
      ) : builder.view === "workspace" ? (
        <SavedGoalsWorkspace builder={builder} />
      ) : builder.view === "plan" && builder.current ? (
        <GoalPlanEditor builder={builder} isExample={isExample} />
      ) : (
        <>
          <div className="goal-builder-tools">
            {builder.goals.length > 0 && (
              <button
                className="finder-text-button"
                onClick={() => builder.openGoal(builder.goals[0])}
              >
                Back to saved goals
              </button>
            )}
          </div>
          <GoalSetupWizard
            key="goal-setup"
            builder={builder}
            isExample={isExample}
          />
        </>
      )}
    </div>
  );
}
