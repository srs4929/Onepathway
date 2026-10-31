"""Task transition history and a timezone-consistent, non-inferred activity series."""
from copy import deepcopy
from datetime import datetime, timedelta, timezone
from uuid import uuid4

STUDENT_TIMEZONE = timezone(timedelta(hours=6))


def record_activity(previous, plan, recorded_at=None):
    """Record real saves only. Reading old checks never invents completion dates."""
    recorded_at = recorded_at or datetime.now(timezone.utc)
    history = deepcopy(previous.get("activity_data") or {})
    history.setdefault("tracking_started_at", recorded_at.isoformat())
    events = history.setdefault("events", [])
    old_tasks = {
        (m["id"], t["id"]): t["completed"]
        for m in previous.get("plan", {}).get("milestones", [])
        for t in m.get("tasks", [])
    }
    for milestone in plan["milestones"]:
        for task in milestone.get("tasks", []):
            key = (milestone["id"], task["id"])
            before = old_tasks.get(key, False)
            if before != task["completed"]:
                events.append({"id": str(uuid4()), "milestone_id": key[0], "task_id": key[1],
                               "type": "completed" if task["completed"] else "reopened",
                               "recorded_at": recorded_at.isoformat()})
    return history


def activity_series(history, as_of):
    """Twelve calendar weeks; distinct completed tasks/day, no streak judgement."""
    start = as_of - timedelta(days=as_of.weekday(), weeks=11)
    completed = {}
    for event in (history or {}).get("events", []):
        if event.get("type") != "completed":
            continue
        try:
            stamp = datetime.fromisoformat(event["recorded_at"].replace("Z", "+00:00"))
            if stamp.tzinfo is None:
                continue
            day = stamp.astimezone(STUDENT_TIMEZONE).date()
            identity = (event["milestone_id"], event["task_id"])
        except (ValueError, TypeError, KeyError):
            continue
        if start <= day <= as_of:
            completed.setdefault(day, set()).add(identity)
    days = []
    for offset in range(84):
        day = start + timedelta(days=offset)
        days.append({"date": day.isoformat(), "count": len(completed.get(day, set())) if day <= as_of else None,
                     "future": day > as_of})
    weeks = []
    for index in range(12):
        group = days[index * 7:(index + 1) * 7]
        weeks.append({"start": group[0]["date"], "end": min(as_of, start + timedelta(days=index*7+6)).isoformat(),
                      "count": sum(day["count"] or 0 for day in group), "partial": index == 11 and as_of.weekday() < 6})
    return {"days": days, "weeks": weeks, "as_of": as_of.isoformat(), "timezone": "Asia/Dhaka",
            "tracking_started_at": (history or {}).get("tracking_started_at"),
            "recorded_completions": sum(day["count"] or 0 for day in days),
            "active_days": len(completed), "has_activity": bool(completed),
            "scale": [0, 1, 2, 4, 6]}
