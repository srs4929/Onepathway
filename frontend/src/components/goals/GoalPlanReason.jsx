export default function GoalPlanReason({ draft }) {
  const { input, plan, feasibility } = draft;
  const reasons = {
    complete_beginner:
      "You said you are just starting. Begin with one small task, take your time, and practise before moving on. You do not need to know everything already.",
    beginner:
      "You know some basics. Use these steps to practise what you know and learn the parts that are still new to you.",
    intermediate:
      "You have some experience. Use these steps to put it into practice and make something you can show.",
    advanced:
      "You said you have strong experience. Use this plan to work toward your chosen result. You can shorten any early task you already know how to do.",
    unsure:
      "You are not sure of your level yet, and that is fine. Try the first small task, then adjust the next steps if they feel too easy or too hard.",
  };
  return (
    <section className="goal-context-note" aria-label="Why this plan fits you">
      <h2>Why this plan fits you</h2>
      <p>{reasons[input.skill_level]}</p>
      <p>
        You chose to spend <strong>{input.weekly_hours} hours a week</strong> on
        this goal. The steps still to do may take about{" "}
        <strong>{feasibility.remaining_estimated_hours} hours</strong> in total.
      </p>
      <p>
        {feasibility.status === "Not feasible"
          ? "This draft asks for more time or changes to its dates. Make a task smaller or give yourself longer before committing to it."
          : feasibility.status === "Feasible with adjustments"
            ? "The work fits, but there is not much spare time. A little extra time would make it easier to manage alongside your studies."
            : "The planned work fits within the time you have, with some room for breaks or unexpected commitments."}
      </p>
      <p>
        Start with <strong>{plan.milestones[0].title}</strong>. You can edit any
        step before saving.
      </p>
    </section>
  );
}
