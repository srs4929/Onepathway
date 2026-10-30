import { useEffect, useRef, useState } from "react";
import DiscoveryChoices from "./DiscoveryChoices";
import ScenarioDiscovery from "./ScenarioDiscovery";
import SkillDiscovery from "./SkillDiscovery";
import DashboardIcon from "../dashboard/DashboardIcon";

const stages = [
  ["Your background", "A little context, not a limit.", "direction"],
  ["Your curiosity", "Follow what draws your attention.", "leaf"],
  ["Your skills", "What you do, have tried, or want to learn.", "goal"],
  ["Your experiences", "Small experiences count too.", "experiment"],
  ["Your way of working", "Imagine the work you would enjoy.", "overview"],
];
export default function DirectionProfileForm({
  profile,
  onChange,
  onSubmit,
  busy,
  discovery,
}) {
  const [stage, setStage] = useState(0);
  const [curiosityStep, setCuriosityStep] = useState(0);
  const heading = useRef(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [stage]);
  function changeStage(next) {
    setStage(next);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  const input = (field, label, placeholder = "") => (
    <label>
      {label}
      <input
        name={field}
        value={profile[field] || ""}
        onChange={(event) => onChange(field, event.target.value)}
        placeholder={placeholder}
        maxLength={150}
      />
    </label>
  );
  const note = (field, label, placeholder = "") => (
    <label>
      {label}
      <textarea
        name={field}
        value={profile[field] || ""}
        onChange={(event) => onChange(field, event.target.value)}
        maxLength={2000}
        rows={3}
        placeholder={placeholder}
      />
    </label>
  );
  if (!discovery)
    return (
      <p className="finder-notice" role="status">
        Loading the discovery cards from OnePath...
      </p>
    );
  return (
    <form
      className={`discovery-journey discovery-stage-${stage}`}
      onSubmit={(event) => {
        if (stage === 1 && curiosityStep < 2) {
          event.preventDefault();
          setCuriosityStep(curiosityStep + 1);
          window.scrollTo(0, 0);
        } else if (stage !== 4) {
          event.preventDefault();
          changeStage(stage + 1);
        } else onSubmit(event);
      }}
    >
      <fieldset disabled={busy} className="finder-form-fields">
        <nav
          className="discovery-stage-nav"
          aria-label="Profile discovery stages"
        >
          {stages.map(([title, , icon], index) => (
            <button
              type="button"
              key={title}
              aria-current={stage === index ? "step" : undefined}
              onClick={() => changeStage(index)}
            >
              <span>{index + 1}</span>
              <strong>{title}</strong>
              <DashboardIcon name={icon} size={16} />
            </button>
          ))}
        </nav>
        <div className="discovery-stage-panel">
          <header className="discovery-stage-header">
            <span className="discovery-stage-icon">
              <DashboardIcon name={stages[stage][2]} size={26} />
            </span>
            <div>
              <span className="discovery-overline">
                STAGE {stage + 1} OF 5{" "}
                {stage === 0 || stage === 2 || stage === 3 ? " - OPTIONAL" : ""}
              </span>
              <h2 ref={heading} tabIndex={-1}>
                {stages[stage][0]}
              </h2>
              <p>{stages[stage][1]}</p>
            </div>
          </header>
          {stage === 0 && (
            <div className="discovery-background">
              <div className="discovery-context-note">
                <strong>
                  Your department does not define your possibilities.
                </strong>
                <p>We use it as context, never as an eligibility filter.</p>
              </div>
              {input(
                "academic_background",
                "Department / academic field",
                "Any academic field, or undecided",
              )}
              {input("academic_year", "Academic year", "e.g. Year 2")}
              <label>
                Subjects you enjoy learning about
                <input
                  name="subjects"
                  value={profile.subjects.join(", ")}
                  onChange={(e) =>
                    onChange(
                      "subjects",
                      e.target.value.split(",").map((v) => v.trim()),
                    )
                  }
                  placeholder="e.g. biology, literature, economics"
                  maxLength={1500}
                />
                <small>Separate subjects with commas.</small>
              </label>
            </div>
          )}
          {stage === 1 && (
            <div className="discovery-curiosity">
              <nav
                className="discovery-interest-tabs"
                aria-label="Interest discovery sections"
              >
                {[
                  "Areas of curiosity",
                  "Preferred activities",
                  "Scenario discovery",
                ].map((label, index) => (
                  <button
                    type="button"
                    key={label}
                    aria-current={curiosityStep === index ? "step" : undefined}
                    onClick={() => setCuriosityStep(index)}
                  >
                    {label}
                    <span>
                      {
                        [
                          profile.curiosity_areas.length,
                          profile.preferred_activities.length,
                          profile.ranked_scenarios.length,
                        ][index]
                      }
                    </span>
                  </button>
                ))}
              </nav>
              {curiosityStep === 0 && (
                <>
                  <DiscoveryChoices
                    label="Areas of curiosity"
                    options={discovery.areas}
                    selected={profile.curiosity_areas}
                    onChange={(value) => onChange("curiosity_areas", value)}
                    limit={5}
                    searchable
                  />
                  {note(
                    "interests_text",
                    "Anything else that catches your attention?",
                    "Use your own words. You do not need a career title.",
                  )}
                </>
              )}
              {curiosityStep === 1 && (
                <DiscoveryChoices
                  label="What would you enjoy doing?"
                  options={discovery.activities}
                  selected={profile.preferred_activities}
                  onChange={(value) => onChange("preferred_activities", value)}
                  limit={3}
                />
              )}
              {curiosityStep === 2 && (
                <ScenarioDiscovery
                  options={discovery.scenarios}
                  selected={profile.ranked_scenarios}
                  mode={profile.scenario_mode}
                  onChange={(value) => onChange("ranked_scenarios", value)}
                  onModeChange={(value) => onChange("scenario_mode", value)}
                />
              )}
            </div>
          )}
          {stage === 2 && (
            <>
              <SkillDiscovery
                categories={discovery.skill_categories}
                selected={profile.skill_statuses}
                onChange={(value) => onChange("skill_statuses", value)}
              />
              {note(
                "skills_text",
                "Other skills you can already use (optional)",
                "Only describe demonstrated skills here. Put learning wishes in the skill selector.",
              )}
            </>
          )}
          {stage === 3 && (
            <div className="discovery-experiences">
              <p className="discovery-hint">
                This is not a CV. Class projects, clubs, personal activities and
                helping someone all count.
              </p>
              <DiscoveryChoices
                label="Things you have tried"
                options={discovery.experiences}
                selected={profile.experience_categories}
                onChange={(value) => onChange("experience_categories", value)}
                limit={8}
              />
              {note(
                "experiences_text",
                "Tell us a little about an experience (optional)",
                "What did you actually do? What part held your attention?",
              )}
            </div>
          )}
          {stage === 4 && (
            <div className="discovery-work">
              <DiscoveryChoices
                label="Which working experiences sound most appealing?"
                options={discovery.work_styles}
                selected={profile.work_preferences}
                onChange={(value) => onChange("work_preferences", value)}
                limit={2}
              />
              <DiscoveryChoices
                label="Activities you would rather do less of (optional)"
                options={[
                  ...discovery.activities,
                  { id: "unsure", label: "Not sure yet" },
                ]}
                selected={profile.disliked_activities}
                onChange={(value) => onChange("disliked_activities", value)}
                limit={12}
              />
              {note(
                "activities_text",
                "A work preference or dislike in your own words (optional)",
                "You can explain a preference here; it will not automatically rule out a career.",
              )}
              <div className="discovery-finish-note">
                <DashboardIcon name="leaf" />
                <p>
                  You can explore more than one direction. We will ask about
                  available time only when you want to try an experiment.
                </p>
              </div>
            </div>
          )}
        </div>
        <div className="discovery-stage-controls">
          <button
            type="button"
            className="finder-small-button"
            disabled={stage === 0}
            onClick={() =>
              stage === 1 && curiosityStep > 0
                ? setCuriosityStep(curiosityStep - 1)
                : changeStage(stage - 1)
            }
          >
            Back
          </button>
          <span>
            {stage < 4 && (
              <button
                type="button"
                className="finder-text-button"
                onClick={() =>
                  stage === 1 && curiosityStep < 2
                    ? setCuriosityStep(curiosityStep + 1)
                    : changeStage(stage + 1)
                }
              >
                Skip for now
              </button>
            )}
            <button type="submit" className="dash-primary-button">
              {busy
                ? "Working..."
                : stage < 4
                  ? "Continue"
                  : "Find my directions"}
              <DashboardIcon name="arrow" size={16} />
            </button>
          </span>
        </div>
      </fieldset>
    </form>
  );
}
