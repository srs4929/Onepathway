import { useEffect, useState } from "react";
import { goalRequest } from "../../services/goals";
import DashboardIcon from "./DashboardIcon";

// Goal counts come from saved goal/milestone records; missing data is never treated as a statistic.
const widgets = [
  {
    title: "Active goals",
    icon: "goal",
    empty: "No goals to show",
    hint: "A direction is the first step toward a goal.",
    section: "goal",
  },
  {
    title: "Completed milestones",
    icon: "milestone",
    empty: "Your small wins go here",
    hint: "Completed steps will become visible here.",
    section: "goal",
  },
  {
    title: "Progress",
    icon: "progress",
    empty: "Your progress, at a glance",
    hint: "Track your milestones, reflect and adjust your next steps.",
    section: "progress",
  },
];

export default function DashboardOverview({ onNavigate, studentId }) {
  const [goals, setGoals] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    setGoals(null);
    setFailed(false);
    if (!studentId) {
      setGoals([]);
      return;
    }
    goalRequest(`/students/${studentId}`)
      .then((data) => {
        if (active) setGoals(data.goals);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [studentId]);
  const connected = widgets.map((widget, index) => {

    if (failed)
      return {
        ...widget,
        empty: "Goal data unavailable",
        hint: "Open Goals to retry your saved workspace.",
      };
    if (goals === null)
      return {
        ...widget,
        empty: "Loading your goals...",
        hint: "Reading saved goals and milestones.",
      };
    const activeGoals = goals.filter((goal) => goal.status === "active").length;
    const completed = goals.reduce(
      (total, goal) => total + (goal.progress?.completed || 0),
      0,
    );
    if (index > 0) {
      const total = goals.reduce((sum, goal) => sum + (goal.progress?.total || 0), 0);
      const totalTasks = goals.reduce((sum, goal) => sum + (goal.progress?.total_tasks || 0), 0);
      const completedTasks = goals.reduce((sum, goal) => sum + (goal.progress?.completed_tasks || 0), 0);
      const percent = index === 1
        ? (total ? Math.round(100 * completed / total) : 0)
        : (totalTasks ? Math.round(100 * completedTasks / totalTasks) : 0);
      const hasData = index === 1 ? total > 0 : totalTasks > 0;
      return {
        ...widget,
        ring: {
          percent: Math.min(100, Math.max(0, percent)),
          value: hasData ? (index === 1 ? `${completed}/${total}` : `${percent}%`) : "—",
          label: hasData ? (index === 1 ? "completed" : "complete") : "Start a goal",
          description: hasData
            ? (index === 1 ? `${completed} of ${total} milestones completed` : `${percent}% overall task completion`)
            : "No saved progress yet",
        },
        empty: hasData
          ? (index === 1 ? (completed ? "Small wins add up" : "Your first win is ahead") : (percent === 100 ? "Look how far you have come" : "Keep moving at your pace"))
          : (index === 1 ? "Your milestones will appear here" : "Make room for your next step"),
        hint: hasData
          ? (index === 1 ? "Completed milestones across your saved goals." : `${completedTasks} of ${totalTasks} tasks completed across your saved goals.`)
          : "Create a goal and save a plan to start tracking.",
      };
    }
    return index === 0
      ? {
          ...widget,
          empty: activeGoals
            ? `${activeGoals} active goal${activeGoals === 1 ? "" : "s"}`
            : "No active goals yet",
          hint: goals.length
            ? `${goals.length} saved goal${goals.length === 1 ? "" : "s"} in your workspace.`
            : "Start with any direction, skill or goal of your own.",
        }
      : {
          ...widget,
          empty: completed
            ? `${completed} completed milestone${completed === 1 ? "" : "s"}`
            : "Your small wins go here",
          hint: "Progress from your saved goal plans.",
        };
  });
  return (
    <section className="dash-overview-widgets" aria-label="Journey overview">
      {connected.map((widget) => (
        <article className="dash-widget" key={widget.title}>
          <div className="dash-widget-title">
            <span>{widget.title}</span>
            <DashboardIcon name={widget.icon} size={18} />
          </div>
          {widget.ring && (
            <div className="dash-summary-ring" role="img" aria-label={widget.ring.description}>
              <svg viewBox="0 0 120 120" aria-hidden="true">
                <circle className="dash-summary-ring-track" cx="60" cy="60" r="50" />
                <circle className="dash-summary-ring-fill" cx="60" cy="60" r="50" pathLength="100" strokeDasharray={`${widget.ring.percent} 100`} />
              </svg>
              <div><strong>{widget.ring.value}</strong><span>{widget.ring.label}</span></div>
            </div>
          )}
          <h3>{widget.empty}</h3>
          <p>{widget.hint}</p>
          <button onClick={() => onNavigate(widget.section)}>
            View {widget.title.toLowerCase()}{" "}
            <DashboardIcon name="arrow" size={14} />
          </button>
        </article>
      ))}
    </section>
  );
}
