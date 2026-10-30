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
    title: "Ongoing experiments",
    icon: "experiment",
    empty: "Room for your first experiment",
    hint: "Put an interest into practice when you are ready.",
    section: "experiment",
  },
];

export default function DashboardOverview({ onNavigate, studentId }) {
  const [goals, setGoals] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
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
    if (index > 1) return widget;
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
