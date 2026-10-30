import DashboardIcon from "./DashboardIcon";

// Only profile data is connected in this slice. Do not infer counts from missing activity data.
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
    section: "progress",
  },
  {
    title: "Ongoing experiments",
    icon: "experiment",
    empty: "Room for your first experiment",
    hint: "Put an interest into practice when you are ready.",
    section: "experiment",
  },
];

export default function DashboardOverview({ onNavigate }) {
  return (
    <section className="dash-overview-widgets" aria-label="Journey overview">
      {widgets.map((widget) => (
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
