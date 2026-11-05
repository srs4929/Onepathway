import { useCallback, useEffect, useRef, useState } from "react";
import { goalRequest } from "../services/goals";

export function useProgressTracking(studentId, isExample) {
  const [goals, setGoals] = useState([]);
  const [goalId, setGoalId] = useState("");
  const [state, setState] = useState(null);
  const [updatingTask, setUpdatingTask] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [reporting, setReporting] = useState(false);
  const [kind, setKind] = useState("time");
  const [description, setDescription] = useState("");
  const [availabilityConfirmed, setAvailabilityConfirmed] = useState(false);
  const [interestFocus, setInterestFocus] = useState("");
  const [editing, setEditing] = useState(false);
  const [proposal, setProposal] = useState(null);
  const [validation, setValidation] = useState(null);
  const [generationFailed, setGenerationFailed] = useState(false);
  const lock = useRef(false);
  const base = `/students/${studentId}/${goalId}/progress`;

  useEffect(() => {
    let active = true;
    if (isExample) { setLoading(false); return; }
    goalRequest(`/students/${studentId}`).then(result => {
      if (!active) return;
      setGoals(result.goals);
      setGoalId(result.goals[0]?.goal_id || "");
    }).catch(e => active && setError(e.message)).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [studentId, isExample]);

  const refresh = useCallback(async () => {
    if (!goalId) return;
    const result = await goalRequest(base);
    setState(result);
    setProposal(result.suggestion?.proposal.proposed_plan || null);
    setValidation(result.suggestion?.validation || null);
    setKind(result.difficulty?.kind || "time");
    setDescription(result.difficulty?.description || "");
    setAvailabilityConfirmed(Boolean(result.difficulty?.availability_confirmed));
    setInterestFocus(result.difficulty?.interest_focus || "");
    setEditing(false);
  }, [base, goalId]);

  useEffect(() => {
    let active = true;
    if (!goalId) return;
    setLoading(true); setState(null); setError(""); setGenerationFailed(false); setReporting(false); setNotice("");
    goalRequest(base).then(result => {
      if (!active) return;
      setState(result); setProposal(result.suggestion?.proposal.proposed_plan || null);
      setValidation(result.suggestion?.validation || null); setKind(result.difficulty?.kind || "time");
      setDescription(result.difficulty?.description || "");
      setAvailabilityConfirmed(Boolean(result.difficulty?.availability_confirmed));
      setInterestFocus(result.difficulty?.interest_focus || ""); setEditing(false);
    }).catch(e => active && setError(e.message)).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [goalId, base]);

  useEffect(() => {
    const focus = () => { if (!lock.current && !editing && !reporting) refresh().catch(e => setError(e.message)); };
    window.addEventListener("focus", focus);
    return () => window.removeEventListener("focus", focus);
  }, [refresh, editing, reporting]);

  async function toggleTask(milestoneId, taskId, completed) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setUpdatingTask(`${milestoneId}:${taskId}`);
    const before = state;
    let saved = false;
    // Reflect the click immediately; the backend response replaces this pending view.
    setState(previous => ({ ...previous, milestones: previous.milestones.map(m =>
      m.id === milestoneId ? { ...m, tasks: m.tasks.map(t => t.id === taskId ? { ...t, completed } : t) } : m) }));
    setError("");
    setNotice("");
    try {
      // Update the latest saved plan, not a separate checklist or a stale screen snapshot.
      const latest = await goalRequest(`/students/${studentId}/${goalId}`);
      const plan = { ...latest.plan, milestones: latest.plan.milestones.map(m =>
        m.id === milestoneId ? { ...m, tasks: m.tasks.map(t =>
          t.id === taskId ? { ...t, completed } : t) } : m) };
      await goalRequest("/save", { student_id: studentId, goal_id: goalId, input: latest.input, plan });
      saved = true;
      await refresh();
      setNotice("Checklist saved.");
    } catch (failure) {
      if (!saved) setState(before);
      setError(failure.message);
    } finally {
      lock.current = false;
      setBusy(false);
      setUpdatingTask(null);
    }
  }

  async function run(operation, payload = {}) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(""); setNotice("");
    if (operation === "suggestions") { setGenerationFailed(false); setGenerating(true); }
    try {
      const result = await goalRequest(`${base}/${operation}`, payload);
      if (operation === "validate") {
        setValidation(result);
        if (result.valid) setNotice("Your edited plan has been checked. Review it before accepting.");
        else setError("This adjustment does not help enough or fit your available time. Your existing plan is unchanged. Review the unfinished tasks and dates, then check it again.");
      }
      else {
        setState(result); setProposal(result.suggestion?.proposal.proposed_plan || null);
        setValidation(result.suggestion?.validation || null); setEditing(false);
        if (operation === "difficulty") { setReporting(false); setNotice("Difficulty saved. Your goal plan is unchanged."); }
        if (operation === "accept") setNotice("Changes saved. Goal Workspace and Progress Tracking now use your updated plan.");
        if (operation === "reject") setNotice("Suggestions rejected. Your goal and progress are unchanged.");
      }
    } catch (e) {
      if (operation === "suggestions" && e.code === "recovery_generation_failed") setGenerationFailed(true);
      else if (e.code === "recovery_clarification_needed") {
        setReporting(true); setAvailabilityConfirmed(false);
        setError(e.message);
      } else if (e.code === "recovery_goal_changed") {
        setError("You can explore directions again or edit your goal whenever you are ready. Your saved plan is unchanged.");
      } else if (e.code === "recovery_no_improvement") {
        setValidation(null);
        setError("We couldn't find a helpful adjustment that fits your plan. Your existing plan is unchanged. Try describing what feels difficult in more detail.");
      } else if (["suggestions", "validate", "accept"].includes(operation)) {
        if (operation === "validate" || operation === "accept") setValidation(null);
        setError("We couldn't check or save this recovery plan. Your existing plan is unchanged. Please review it and try again.");
      } else setError(e.message);
    } finally { lock.current = false; setBusy(false); setGenerating(false); }
  }
  function editMilestone(id, field, value) {
    setValidation(null);
    setProposal(p => ({ ...p, milestones: p.milestones.map(m => m.id === id ? { ...m, [field]: value } : m) }));
  }

  return { goals, goalId, setGoalId, state, busy, generating, error, setError, notice, loading,
    reporting, setReporting, kind, setKind, description, setDescription, availabilityConfirmed, setAvailabilityConfirmed, interestFocus, setInterestFocus, editing, setEditing,
    toggleTask, updatingTask, proposal, setProposal, validation, setValidation, generationFailed, refresh, run, editMilestone };
}
