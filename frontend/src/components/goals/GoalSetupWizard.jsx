import GoalFeedback from "./GoalFeedback";
import { useState } from "react";
const entries = [
  [
    "saved_direction",
    "Continue with a discovered direction",
    "Choose one of the directions you've saved in Direction Finder.",
  ],
  [
    "explore",
    "Explore another direction or skill",
    "Choose a different field or skill you want to develop.",
  ],
];
export default function GoalSetupWizard({ builder: b, isExample }) {
  const { input: i, options: o, step } = b;
  const [search, setSearch] = useState("");
  const topics = [
    ...new Set([
      ...o.topic_examples.map((t) => t.name),
      "Public Speaking",
      "AI Engineering",
    ]),
  ];
  const [other, setOther] = useState(
    Boolean(i.topic && !topics.includes(i.topic)),
  );
  const [selectedOutcome, setSelectedOutcome] = useState(
    i.specific_goal ? i.outcome : null,
  );
  function outcomeGoal(id) {
    return {
      fundamentals: `Learn the fundamentals of ${focus}`,
      skill: `Develop a specific skill in ${focus}`,
      project: `Complete a practical project in ${focus}`,
      portfolio: `Build a portfolio or case study in ${focus}`,
      experience: `Complete hands-on practice in ${focus}`,
      career_preparation: `Prepare for an internship or job in ${focus}`,
      explore_fit: `Complete an experiment to explore whether ${focus} suits me`,
    }[id];
  }
  function selectOutcome(id) {
    setSelectedOutcome(id);
    b.change("outcome", id);
    b.change(
      "specific_goal",
      id === "custom"
        ? i.outcome === "custom"
          ? i.specific_goal
          : ""
        : outcomeGoal(id),
    );
  }
  const saved = o.saved_directions.find((d) => d.id === i.saved_direction_id);
  const focus = saved?.name || i.topic;
  const example =
    o.examples[i.saved_direction_id] ||
    o.topic_examples.find(
      (t) => i.topic && t.name.toLowerCase().includes(i.topic.toLowerCase()),
    )?.example ||
    "a small demonstration, report or practice task you can show";
  function submit(e) {
    e.preventDefault();
    if (step === 0) {
      if (i.entry === "saved_direction" && !saved) return;
      b.setStep(1);
    } else if (step === 1) {
      if (selectedOutcome === "custom") b.checkGoal();
      else if (selectedOutcome) {
        b.change("specific_goal", outcomeGoal(selectedOutcome));
        b.setStep(2);
      }
    } else b.generate(e);
  }
  return (
    <form className="goal-setup" onSubmit={submit}>
      <fieldset disabled={Boolean(b.busy)}>
        {step === 0 && (
          <section>
            <h1>What would you like to work toward?</h1>
            <div className="goal-entry-grid">
              {entries.map(([id, title, description]) => (
                <button
                  type="button"
                  key={id}
                  aria-pressed={i.entry === id}
                  className={i.entry === id ? "is-selected" : ""}
                  onClick={() => {
                    b.change("entry", id);
                    b.change("saved_direction_id", null);
                  }}
                >
                  <strong>{title}</strong>
                  <span>{description}</span>
                </button>
              ))}
            </div>
            {i.entry === "saved_direction" ? (
              <div className="goal-choice-list">
                {o.saved_directions.map((d) => (
                  <button
                    type="button"
                    key={d.id}
                    aria-pressed={saved?.id === d.id}
                    onClick={() => b.change("saved_direction_id", d.id)}
                  >
                    <strong>{d.name}</strong>
                    <span>{d.description}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    b.change("entry", "explore");
                    b.change("saved_direction_id", null);
                    b.change("topic", "");
                    setOther(true);
                  }}
                >
                  Other
                </button>
                {!o.saved_directions.length && (
                  <p>
                    No saved directions yet.{" "}
                    <a href={isExample ? "#example-directions" : "#directions"}>
                      Explore Direction Finder
                    </a>
                    , or choose another direction or skill.
                  </p>
                )}
              </div>
            ) : (
              <div>
                <label>
                  Find a direction or skill
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search the options"
                  />
                </label>
                <div
                  className="goal-outcome-grid"
                  role="group"
                  aria-label="Directions to follow"
                >
                  {topics
                    .filter((name) =>
                      name.toLowerCase().includes(search.toLowerCase()),
                    )
                    .map((name) => (
                      <button
                        type="button"
                        key={name}
                        aria-pressed={!other && i.topic === name}
                        onClick={() => {
                          setOther(false);
                          b.change("topic", name);
                        }}
                      >
                        {name}
                      </button>
                    ))}
                  <button
                    type="button"
                    aria-pressed={other}
                    onClick={() => {
                      setOther(true);
                      b.change("topic", "");
                    }}
                  >
                    Other
                  </button>
                </div>
                {other && (
                  <label>
                    Your direction or skill
                    <input
                      autoFocus
                      required
                      minLength={2}
                      maxLength={150}
                      value={i.topic}
                      onChange={(e) => b.change("topic", e.target.value)}
                      placeholder="Enter a direction or skill"
                    />
                  </label>
                )}
              </div>
            )}
            <p className="goal-context-note">
              Selected focus:{" "}
              <strong>{focus || "Choose a direction or skill"}</strong>
            </p>
          </section>
        )}
        {step === 1 && (
          <section>
            <h1 id="goal-achievement-question">
              What would you like to achieve?
            </h1>
            <p className="goal-focus">{focus}</p>
            <div
              className="goal-outcome-grid"
              role="group"
              aria-label="Achievement options"
            >
              {o.outcomes.map((option) => (
                <button
                  type="button"
                  key={option.id}
                  aria-pressed={selectedOutcome === option.id}
                  onClick={() => selectOutcome(option.id)}
                >
                  {option.id === "custom" ? "Other" : option.label}
                </button>
              ))}
            </div>
            {selectedOutcome === "custom" && (
              <textarea
                aria-labelledby="goal-achievement-question"
                required
                minLength={5}
                maxLength={1500}
                rows={4}
                value={i.specific_goal}
                onChange={(e) => b.change("specific_goal", e.target.value)}
                placeholder={`For example: ${example}`}
              />
            )}
            {b.clarification && (
              <p className="goal-context-note" role="status">
                Add one concrete task or deliverable to your goal above so we
                can build a useful plan.
              </p>
            )}
          </section>
        )}
        {step === 2 && (
          <section>
            <h1>Let's make a plan that fits your life.</h1>
            <h2>Current skill level</h2>
            <div className="goal-level-grid">
              {o.skill_levels.map((v) => (
                <button
                  type="button"
                  key={v.id}
                  aria-pressed={i.skill_level === v.id}
                  onClick={() => b.change("skill_level", v.id)}
                >
                  <strong>{v.label}</strong>
                  <span>{v.description}</span>
                </button>
              ))}
            </div>
            <label>
              Hours available per week
              <input
                required
                type="number"
                min="1"
                max="40"
                value={i.weekly_hours ?? ""}
                onChange={(e) =>
                  b.change(
                    "weekly_hours",
                    e.target.value === "" ? null : Number(e.target.value),
                  )
                }
              />
            </label>
            <label>
              Target deadline
              <input
                required
                type="date"
                min={o.today}
                value={i.target_deadline || ""}
                onChange={(e) => b.change("target_deadline", e.target.value)}
              />
            </label>
            <p className="goal-context-note">
              Your plan will be adjusted to fit the time you can realistically
              spend. You'll review its scope and timing before saving.
            </p>
          </section>
        )}
        <GoalFeedback builder={b} />
        <div className="goal-wizard-actions">
          {step > 0 && (
            <button
              type="button"
              className="finder-small-button"
              onClick={() => b.setStep(step - 1)}
            >
              Back
            </button>
          )}
          <button
            className="dash-primary-button"
            disabled={
              b.busy ||
              (step === 0 &&
                (i.entry === "saved_direction" ? !saved : !i.topic.trim())) ||
              (step === 1 &&
                (!selectedOutcome ||
                  (selectedOutcome === "custom" &&
                    i.specific_goal.trim().length < 5)))
            }
          >
            {b.busy
              ? "Working on your plan..."
              : step === 2
                ? "Generate My Plan"
                : "Continue"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
