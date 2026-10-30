import { useState } from "react";
export default function ExperimentCard({ experiment, onStart, busy, started }) {
  const [hours, setHours] = useState(experiment.weekly_hours ?? "");
  return (
    <article className="finder-experiment">
      <div className="finder-experiment-title">
        <h4>{experiment.title}</h4>
        <span>{experiment.duration_minutes} min total</span>
      </div>
      <p>{experiment.objective}</p>
      <p className="finder-time-note">{experiment.time_note}</p>
      <details>
        <summary>Instructions & deliverable</summary>
        <ol>
          {experiment.instructions.map((step, index) => (
            <li key={index}>{step}</li>
          ))}
        </ol>
        <p>
          <strong>Deliverable:</strong> {experiment.deliverable}
        </p>
        <p>
          <strong>Completion:</strong>{" "}
          {experiment.completion_criteria.join("; ")}.
        </p>
        <strong>Reflect afterwards</strong>
        <ul>
          {experiment.reflection_questions.map((question) => (
            <li key={question}>{question}</li>
          ))}
        </ul>
        <p>{experiment.cost}</p>
      </details>
      <label className="experiment-capacity">
        Hours available per week for this experiment
        <input
          type="number"
          min="0.5"
          max="40"
          step="0.5"
          value={hours}
          onChange={(event) => setHours(event.target.value)}
          placeholder="e.g. 2"
        />
      </label>
      <button
        type="button"
        className="finder-small-button"
        onClick={() => onStart(experiment, Number(hours))}
        disabled={
          busy ||
          started ||
          !Number.isFinite(Number(hours)) ||
          Number(hours) <= 0 ||
          Number(hours) > 40
        }
      >
        {started
          ? "Experiment started"
          : busy
            ? "Starting..."
            : "Start experiment"}
      </button>
      {!(Number(hours) > 0) && (
        <small>
          Choose a little time here before starting. Your directions are not
          restricted by this.
        </small>
      )}
    </article>
  );
}
