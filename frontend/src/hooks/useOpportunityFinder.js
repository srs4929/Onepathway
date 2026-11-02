import { useCallback, useEffect, useRef, useState } from "react";
import { pathwayRequest } from "../services/opportunityFinder";

export function useOpportunityFinder(studentId) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const lock = useRef(false);
  const currentStudent = useRef(studentId);
  currentStudent.current = studentId;
  const load = useCallback(async (generate = false) => {
    if (!studentId || lock.current) return;
    lock.current = true;
    setBusy(generate ? "generate" : "load"); setError(""); setMessage("");
    try {
      const result = await pathwayRequest(studentId, generate ? "/generate" : "", generate ? {} : undefined);
      if (currentStudent.current === studentId) setData(result);
    } catch (e) { if (currentStudent.current === studentId) setError(e.message); }
    finally { lock.current = false; setBusy(""); }
  }, [studentId]);
  useEffect(() => {
    load();
    const refresh = () => load();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [load]);
  async function action(row, operation) {
    if (lock.current) return;
    lock.current = true; setBusy(operation); setError(""); setMessage("");
    try {
      await pathwayRequest(studentId, `/${row.id}/${operation}`, {});
      const result = await pathwayRequest(studentId);
      if (currentStudent.current === studentId) {
        setData(result);
        setMessage(operation === "save" ? "Pathway saved for later." : "Pathway dismissed. We will avoid suggesting it again.");
      }
    } catch (e) { setError(e.message); }
    finally { lock.current = false; setBusy(""); }
  }
  return { data, busy, error, message, load, action };
}
