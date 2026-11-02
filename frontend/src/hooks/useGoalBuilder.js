import { useEffect, useState, useRef } from "react";
import { goalRequest } from "../services/goals";
function syncChecklist(milestone) {
  const tasks = milestone.tasks || [];
  if (!tasks.length) return milestone;
  const checked = tasks.filter(task => task.completed).length;
  const completed = checked === tasks.length;
  return { ...milestone, completed, status: completed ? "completed" : checked ? "in_progress" : "pending" };
}
const initialInput = () => ({
  entry: "explore",
  saved_direction_id: null,
  topic: "",
  outcome: "custom",
  specific_goal: "",
  skill_level: "unsure",
  weekly_hours: 3,
  target_deadline: null,
  duration_weeks: null,
});
export function useGoalBuilder(studentId) {
  const [step, setStep] = useState(0);
  const [clarification, setClarification] = useState(null);
  const lock = useRef(false);
  const revision = useRef(0);
  const [options, setOptions] = useState(null);
  const [goals, setGoals] = useState([]);
  const [input, setInput] = useState(initialInput);
  const [view, setView] = useState("loading");
  const [current, setCurrent] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState("");
  const [feedbackAction, setFeedbackAction] = useState("");
  const [error, setError] = useState("");
  const [generationFailed, setGenerationFailed] = useState(false);
  const [message, setMessage] = useState("");
  const [useAI, setUseAI] = useState(true);
  useEffect(() => {
    let active = true;
    Promise.allSettled([
      goalRequest("/options" + (studentId ? `?student_id=${studentId}` : "")),
      studentId
        ? goalRequest(`/students/${studentId}`)
        : Promise.resolve({ goals: [] }),
    ]).then((results) => {
      if (!active) return;
      if (results[0].status === "fulfilled") setOptions(results[0].value);
      else setError(results[0].reason.message);
      if (results[1].status === "fulfilled") {
        setGoals(results[1].value.goals);
        let preferred;
        try { preferred = sessionStorage.getItem(`onepath.selectedGoal.${studentId}`); } catch { /* Optional navigation hint. */ }
        const selected = results[1].value.goals.find(g => g.goal_id === preferred) || results[1].value.goals[0];
        setCurrent(selected || null);
        if (selected?.input) setInput(selected.input);
        setView(results[1].value.goals.length ? "workspace" : "builder");
        try {
          const key = `onepath.pathwayGoal.${studentId}`;
          const seed = JSON.parse(sessionStorage.getItem(key) || "null");
          if (seed && typeof seed.topic === "string" && typeof seed.specific_goal === "string") {
            setInput({ ...initialInput(), ...seed, entry: "explore", saved_direction_id: null, outcome: "custom" });
            setCurrent(null); setStep(1); setView("builder");
            setMessage("Review this pathway and choose your availability before generating a plan.");
            sessionStorage.removeItem(key);
          }
        } catch { /* A missing navigation hint leaves the normal workspace intact. */ }

      } else {
        setError(results[1].reason.message);
        setView("builder");
      }
    });
    return () => {
      active = false;
    };
  }, [studentId]);
  function change(field, value) {
    setGenerationFailed(false);
    if (field === "specific_goal") setClarification(null);
    setInput((previous) => ({ ...previous, [field]: value }));
  }
  function newGoal() {
    setFeedbackAction("");
    setGenerationFailed(false);
    setStep(0);
    setClarification(null);
    setInput(initialInput());
    setCurrent(null);
    setDirty(false);
    setView("builder");
    setError("");
    setMessage("");
  }
  async function generate(event) {
    event?.preventDefault();
    if (busy || lock.current) return;
    lock.current = true;
    setFeedbackAction("generate");
    setBusy("generate");
    setGenerationFailed(false);
    setCurrent(null);
    setView("builder");
    setError("");
    setMessage("");
    try {
      const response = await goalRequest("/generate", {
        student_id: studentId || null,
        input,
        use_ai: useAI,
      });
      if (
        !response?.plan?.title ||
        !response.plan.milestones?.length ||
        !response.feasibility
      ) {
        throw new Error("Incomplete generation response");
      }
      setCurrent(response);
      setDirty(false);
      setView("plan");
      window.scrollTo(0, 0);
    } catch (failure) {
      if (failure.code === "clarification_required") {
        setClarification(failure.detail);
        setStep(1);
      } else if (
        failure.status === 422 ||
        failure.status === 404 ||
        failure.status === 409
      ) {
        setError(failure.message);
      } else {
        setGenerationFailed(true);
      }
    } finally {
      lock.current = false;
      setBusy("");
    }
  }
  function edit(section, field, value) {
    if (section === "plan" && field === "milestones") {
      value = value.map(m => {
        const old = current.plan.milestones.find(row => row.id === m.id);
        return JSON.stringify(old?.tasks) !== JSON.stringify(m.tasks) ? syncChecklist(m) : m;
      });
    }
    revision.current++;
    setCurrent((previous) => ({
      ...previous,
      [section]: { ...previous[section], [field]: value },
    }));
    setDirty(true);
    setMessage("");
  }
  function editMilestone(id, field, value) {
    revision.current++;
    setCurrent((previous) => ({
      ...previous,
      plan: {
        ...previous.plan,
        milestones: previous.plan.milestones.map((row) =>
          row.id === id ? (field === "tasks" ? syncChecklist({ ...row, tasks: value }) : { ...row, [field]: value }) : row,
        ),
      },
    }));
    setDirty(true);
    setMessage("");
  }
  function addMilestone() {
    revision.current++;
    setCurrent((previous) => ({
      ...previous,
      plan: {
        ...previous.plan,
        milestones: [
          ...previous.plan.milestones,
          {
            id: crypto.randomUUID(),
            title: "New milestone",
            description: "",
            tasks: [
              {
                id: crypto.randomUUID(),
                title: "Write down the first action for this step",
                completed: false,
              },
            ],
            estimated_hours: 2,
            deadline: previous.input.target_deadline,
            completion_criteria: [
              "Create a concrete deliverable and document its success checks",
            ],
            resource_ids: [],
            completed: false,
            status: "pending",
          },
        ],
      },
    }));
    setDirty(true);
  }
  function removeMilestone(id) {
    const savedMilestone = goals.find(g => g.goal_id === current.goal_id)?.plan?.milestones.find(m => m.id === id);
    if (savedMilestone?.completed) {
      setError("Reopen and save this completed milestone before removing it.");
      return;
    }
    revision.current++;
    setCurrent((previous) => ({
      ...previous,
      plan: {
        ...previous.plan,
        milestones: previous.plan.milestones.filter(
          (row) => row.id !== id || row.completed,
        ),
      },
    }));
    setDirty(true);
  }
  function moveMilestone(id, offset) {
    if (busy) return;
    const milestones = [...current.plan.milestones];
    const from = milestones.findIndex(m => m.id === id);
    const to = from + offset;
    if (from < 0 || to < 0 || to >= milestones.length) return;
    [milestones[from], milestones[to]] = [milestones[to], milestones[from]];
    edit("plan", "milestones", milestones);
  }
  function cancelPlanEdits() {
    const saved = goals.find(g => g.goal_id === current.goal_id);
    if (!saved) return;
    revision.current++;
    openGoal(saved);
  }
  const payload = () => ({
    student_id: studentId || null,
    goal_id: current.goal_id || null,
    input: current.input,
    plan: current.plan,
  });
  async function findResources() {
    if (busy || lock.current) return;
    lock.current = true;
    const version = revision.current;
    setFeedbackAction("resources");
    setBusy("resources");
    setError("");
    setMessage("");
    try {
      let result = await goalRequest("/resources", payload());
      if (version !== revision.current) return;
      if (view === "workspace" && studentId)
        result = await goalRequest("/save", {
          student_id: studentId,
          goal_id: current.goal_id,
          input: result.input,
          plan: result.plan,
        });
      const updated = { ...current, ...result };
      setCurrent(updated);
      if (view === "workspace")
        setGoals((previous) =>
          previous.map((row) =>
            row.goal_id === updated.goal_id ? updated : row,
          ),
        );
      setDirty(false);
    } catch (failure) {
      setError(failure.message);
    } finally {
      lock.current = false;
      setBusy("");
    }
  }
  async function validate() {
    const version = revision.current;
    setFeedbackAction("validate");
    setBusy("validate");
    setError("");
    try {
      const response = await goalRequest("/validate", payload());
      if (version !== revision.current) return;
      setCurrent((previous) => ({ ...previous, ...response }));
      setDirty(false);
      setMessage("Your time check has been updated.");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy("");
    }
  }
  async function save(override = null, { quiet = false } = {}) {
    if (busy || lock.current) return;
    lock.current = true;
    setFeedbackAction("save");
    setBusy("save");
    setError("");
    setMessage("");
    try {
      let saved;
      const checked = await goalRequest("/validate", override || payload());
      if (studentId)
        saved = await goalRequest("/save", {
          ...(override || payload()),
          input: checked.input,
          plan: checked.plan,
        });
      else {
        saved = {
          ...current,
          ...checked,
          goal_id: current.goal_id || crypto.randomUUID(),
          status:
            checked.feasibility.status === "Not feasible"
              ? "draft"
              : checked.plan.milestones.every((m) => m.completed)
                ? "completed"
                : "active",
          progress: {
            ...checked.progress,
            completed: checked.plan.milestones.filter((m) => m.completed)
              .length,
            total: checked.plan.milestones.length,
          },
        };
      }
      setCurrent(saved);
      setInput(saved.input);
      setGoals((previous) => [
        saved,
        ...previous.filter((row) => row.goal_id !== saved.goal_id),
      ]);
      setDirty(false);
      if (!quiet) setView("workspace");
      setMessage(
        quiet
          ? "Checklist saved."
          : studentId
            ? "Your goal and steps are saved."
            : "Example goal kept for this visit only. Register or log in to save your own plan.",
      );
      if (!quiet) window.scrollTo(0, 0);
      return saved;
    } catch (failure) {
      setError(failure.message);
      return null;
    } finally {
      lock.current = false;
      setBusy("");
    }
  }
  function openGoal(goal) {
    setGenerationFailed(false);
    setFeedbackAction("");
    setCurrent(goal);
    setInput(goal.input || initialInput());
    setDirty(false);
    setError("");
    setMessage("");
    setView("workspace");
    window.scrollTo(0, 0);
  }
  async function checkGoal() {
    setFeedbackAction("clarify");
    setBusy("clarify");
    setError("");
    try {
      const result = await goalRequest(
        `/clarify?goal=${encodeURIComponent(input.specific_goal)}`,
      );
      if (result.needs_clarification) setClarification(result);
      else {
        setClarification(null);
        setStep(2);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }
  function backToSetup() {
    setInput(current.input);
    setStep(2);
    setView("builder");
  }
  async function toggleTask(milestoneId, taskId, completed) {
    if (busy || lock.current) return;
    const previous = current;
    const updated = {
      ...current,
      plan: {
        ...current.plan,
        milestones: current.plan.milestones.map((m) => {
          if (m.id !== milestoneId) return m;
          const tasks = m.tasks.map((task) => task.id === taskId ? { ...task, completed } : task);
          const checked = tasks.filter((task) => task.completed).length;
          const done = tasks.length > 0 && checked === tasks.length;
          return { ...m, tasks, completed: done, status: done ? "completed" : checked ? "in_progress" : "pending" };
        }),
      },
    };
    setCurrent(updated);
    if (view !== "workspace" || !current.goal_id) {
      revision.current++;
      setDirty(true);
      setMessage("Choose Save Goal to keep your checklist changes.");
      return;
    }
    const result = await save(
      {
        student_id: studentId || null,
        goal_id: current.goal_id,
        input: current.input,
        plan: updated.plan,
      },
      { quiet: true },
    );
    if (!result) setCurrent(previous);
  }
  function updateStatus(id, status) {
    if (busy || lock.current) return;
    if (view === "plan") {
      revision.current++;
      setCurrent(previous => ({ ...previous, plan: { ...previous.plan,
        milestones: previous.plan.milestones.map(m => m.id === id ? { ...m, status, completed: status === "completed" } : m),
      } }));
      setDirty(true);
      setMessage("Choose Save changes to keep your milestone status.");
      return;
    }
    const data = payload();
    data.plan = {
      ...data.plan,
      milestones: data.plan.milestones.map((m) =>
        m.id === id ? { ...m, status, completed: status === "completed" } : m,
      ),
    };
    save(data);
  }
  return {
    step,
    generationFailed,
    feedbackAction,
    backToSetup,
    setStep,
    clarification,
    checkGoal,
    updateStatus,
    toggleTask,
    options,
    goals,
    input,
    change,
    view,
    setView,
    current,
    dirty,
    busy,
    error,
    message,
    useAI,
    setUseAI,
    newGoal,
    generate,
    edit,
    editMilestone,
    addMilestone,
    removeMilestone,
    moveMilestone,
    cancelPlanEdits,
    validate,
    findResources,
    save,
    openGoal,
  };
}
