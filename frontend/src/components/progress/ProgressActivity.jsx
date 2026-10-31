import { useRef, useState } from "react";
import { shortDate } from "./ProgressOverview";

const intensity = count => count >= 6 ? 4 : count >= 4 ? 3 : count >= 2 ? 2 : count >= 1 ? 1 : 0;
const dayLabel = day => `${shortDate(day.date, { weekday: "long", year: "numeric" })}: ${day.count} task${day.count === 1 ? "" : "s"} completed`;

export default function ProgressActivity({ activity }) {
  const [selected, setSelected] = useState(null);
  const [week, setWeek] = useState(null);
  const refs = useRef([]);
  const days = activity?.days || [];
  const weeks = activity?.weeks || [];
  const latest = days.findLastIndex(day => !day.future);
  const focused = selected === null ? latest : selected;
  const max = Math.max(1, ...weeks.map(w => w.count));
  function move(event, index) {
    const keys = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 };
    let next;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = latest;
    else if (event.key in keys) next = Math.max(0, Math.min(latest, index + keys[event.key]));
    else return;
    event.preventDefault(); setSelected(next); refs.current[next]?.focus();
  }
  return <section className="pd-panel pd-activity" aria-labelledby="activity-heading">
    <div className="pd-section-heading"><div><h2 id="activity-heading">Small steps add up</h2><p className="pd-caption">Your activity over the last 12 weeks</p></div><span className="pd-count-pill">{activity?.recorded_completions || 0} task {activity?.recorded_completions === 1 ? "check" : "checks"}</span></div>
    <div className="pd-activity-grid">
      <div className="pd-heatmap-panel">
        <div className="pd-chart-title"><h3>Daily activity</h3><span>12 weeks</span></div>
        {days.length > 0 ? <>
          <div className="pd-heatmap-months" aria-hidden="true">{weeks.map((w,i) => <span key={w.start}>{i === 0 || w.start.slice(0,7) !== weeks[i-1].start.slice(0,7) ? shortDate(w.start, { day: undefined }) : ""}</span>)}</div>
          <div className="pd-heatmap-with-axis"><div className="pd-heatmap-axis" aria-hidden="true"><span>Mon</span><span>Wed</span><span>Fri</span><span>Sun</span></div>
            <div className="pd-heatmap" role="group" aria-label="Daily task completion calendar. Use arrow keys to explore days.">
              {days.map((day, i) => day.future ? <span className="pd-heat-cell pd-future" key={day.date} aria-hidden="true" /> :
                <button type="button" key={day.date} ref={node => { refs.current[i] = node; }} className={`pd-heat-cell pd-intensity-${intensity(day.count)} ${selected === i ? "is-selected" : ""}`}
                  aria-label={dayLabel(day)} aria-pressed={selected === i} tabIndex={focused === i ? 0 : -1} title={dayLabel(day)}
                  onFocus={() => setSelected(i)} onClick={() => setSelected(i)} onKeyDown={event => move(event,i)} />)}
            </div>
          </div>
          <div className="pd-heatmap-footer"><p className="pd-chart-readout" aria-live="polite">{selected !== null && days[selected] ? dayLabel(days[selected]) : "Choose a day to see your activity"}</p><div className="pd-heatmap-legend" aria-label="Scale: 0, 1, 2 to 3, 4 to 5, and 6 or more tasks"><span>Less</span>{[0,1,2,3,4].map(level => <i className={`pd-intensity-${level}`} key={level} />)}<span>More</span></div></div>
        </> : <div className="pd-chart-empty">Your calendar starts with your next saved task check.</div>}
        <p className="pd-caption">{activity?.has_activity ? "A blank day is simply a day with no recorded checks." : "No recorded activity yet. Earlier checks have no dates and are not shown."}</p>
      </div>
      <div className="pd-weekly-panel">
        <div className="pd-chart-title"><h3>Weekly rhythm</h3><span>Tasks / week</span></div>
        <div className="pd-weekly-chart" role="group" aria-label="Tasks completed per week">
          <div className="pd-chart-axis" aria-hidden="true"><span>{weeks.some(w=>w.count) ? max : 1}</span><span>0</span></div>
          <div className="pd-weekly-columns">{weeks.map((w, i) => {
            const label = `Week of ${shortDate(w.start)}: ${w.count} tasks completed${w.partial ? " (week so far)" : ""}`;
            return <button type="button" className={`pd-week-column ${week === i ? "is-selected" : ""}`} key={w.start} aria-label={label} title={label} onFocus={() => setWeek(i)} onClick={() => setWeek(i)}>
              <span className="pd-week-bar-area"><span className="pd-week-bar" style={{ height: `${w.count / max * 100}%` }} /><span className="pd-week-zero" /></span>
              <span className="pd-week-label" aria-hidden="true">{i % 4 === 0 || i === 11 ? shortDate(w.start) : ""}</span>
            </button>;
          })}</div>
        </div>
        <p className="pd-chart-readout" aria-live="polite">{week !== null && weeks[week] ? `${shortDate(weeks[week].start)}: ${weeks[week].count} tasks${weeks[week].partial ? " (week so far)" : ""}` : "A view of your pace, not a score."}</p>
        <p className="pd-caption">{!activity?.has_activity ? "No trend yet. Your next steps will show up here." : "The latest week is still in progress."}</p>
      </div>
    </div>
    <details className="pd-chart-note"><summary>About this activity</summary><p>Distinct tasks checked per day, from saved completion events. Checking the same task again on the same day counts once. Reopening a task keeps its recorded activity. Dates use Bangladesh time. Empty days are neutral.</p>{activity?.tracking_started_at && <p>Activity recording started {shortDate(activity.tracking_started_at, { year: "numeric" })}. Earlier completion dates are unknown.</p>}</details>
  </section>;
}
