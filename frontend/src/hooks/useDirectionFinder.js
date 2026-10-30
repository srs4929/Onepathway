import { useEffect, useState } from "react";
import { directionRequest } from "../services/directions";
import { emptyDirectionProfile } from "../data/directionProfile";

function cleanProfile(profile) {
  return Object.fromEntries(
    Object.entries(profile).map(([key, value]) => [
      key,
      Array.isArray(value)
        ? key === "skill_statuses"
          ? value
          : [...new Set(value.map((v) => v.trim()).filter(Boolean))]
        : value,
    ]),
  );
}
export function useDirectionFinder(studentId) {
  const [discovery, setDiscovery] = useState(null);
  const [profile, setProfile] = useState({ ...emptyDirectionProfile });
  const [step, setStep] = useState("profile");
  const [result, setResult] = useState(null);
  const [saved, setSaved] = useState([]);
  const [experiments, setExperiments] = useState([]);
  const [useAI, setUseAI] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(Boolean(studentId));
  useEffect(() => {
    let active = true;
    directionRequest("/options")
      .then((data) => {
        if (active) setDiscovery(data.discovery);
      })
      .catch((failure) => {
        if (active) setError(failure.message);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    let active = true;
    if (!studentId) {
      setLoading(false);
      return;
    }
    directionRequest(`/students/${studentId}`)
      .then((state) => {
        if (!active) return;
        if (state.finder_data?.profile)
          setProfile({
            ...emptyDirectionProfile,
            ...state.finder_data.profile,
            skill_statuses:
              state.finder_data.profile.skill_statuses ||
              (state.finder_data.profile.skills || []).map((skill) => ({
                skill,
                status: "can_do",
              })),
          });
        if (state.finder_data?.result?.evidence_coverage) {
          setResult(state.finder_data.result);
          setStep("results");
        }
        setSaved(state.saved_directions);
        setExperiments(state.experiments);
      })
      .catch((failure) => {
        if (active)
          setError(
            failure.message + " You can still fill in your profile and retry.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [studentId]);
  function change(field, value) {
    setProfile((previous) => ({ ...previous, [field]: value }));
  }
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setMessage("");
    const answers = cleanProfile(profile);
    setProfile(answers);
    setStep("matching");
    setResult(null);
    setBusy("recommend");
    window.scrollTo(0, 0);
    try {
      const response = await directionRequest("/recommend", {
        student_id: studentId || null,
        profile: answers,
        use_ai: useAI,
      });
      setResult(response);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy("");
    }
  }
  async function save(direction) {
    setBusy("save");
    setError("");
    setMessage("");
    try {
      const row = studentId
        ? await directionRequest("/saved", {
            student_id: studentId,
            direction_id: direction.id,
          })
        : {
            id: direction.id,
            direction_key: direction.id,
            name: direction.name,
            domain: direction.domain,
          };
      setSaved((previous) => [
        ...previous.filter((item) => item.direction_key !== direction.id),
        row,
      ]);
      setMessage(
        studentId
          ? `${direction.name} saved. You can keep exploring other directions.`
          : "Saved for this example visit only. Register to keep your own journey.",
      );
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy("");
    }
  }
  async function start(direction, experiment, hours) {
    setBusy("start");
    setError("");
    setMessage("");
    try {
      const row = studentId
        ? await directionRequest("/experiments/start", {
            student_id: studentId,
            direction_id: direction.id,
            experiment_id: experiment.id,
            available_hours: hours,
          })
        : {
            id: experiment.id,
            title: experiment.title,
            status: "in_progress",
            plan: await directionRequest("/experiments/preview", {
              direction_id: direction.id,
              experiment_id: experiment.id,
              available_hours: hours,
            }),
          };
      setExperiments((previous) => [
        ...previous.filter((item) => item.id !== row.id),
        row,
      ]);
      if (!saved.some((item) => item.direction_key === direction.id))
        setSaved((previous) => [
          ...previous,
          {
            id: direction.id,
            direction_key: direction.id,
            name: direction.name,
            domain: direction.domain,
          },
        ]);
      setMessage(
        studentId
          ? "Experiment started. Your instructions and deliverable are saved below."
          : "Example experiment started for this visit only. No database records were created.",
      );
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy("");
    }
  }
  return {
    discovery,
    profile,
    change,
    step,
    setStep,
    result,
    saved,
    experiments,
    useAI,
    setUseAI,
    busy,
    error,
    message,
    loading,
    submit,
    save,
    start,

  };
}
