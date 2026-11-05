"""Conservative recovery relevance checks and Python-owned student previews.

Hours belong to milestones, never individual tasks. Content checks are heuristics,
not a claim that Python can prove the educational value of natural-language work.
"""
import re
from datetime import date
from difflib import SequenceMatcher
from app.schemas.goals import GoalInput, GoalPlan
from app.services.goal_feasibility import evaluate

TECHNICAL = re.compile(r"[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}|\be_[0-9a-f]{20}\b|```|[{}]|\b(?:UUID|JSON|system prompt|response_model|model_dump|affected_milestones|estimated_hours|capacity_by_deadline|fingerprint|validate_plan|required structured recovery proposal|ignore previous instructions)\b", re.I)
# Effort claims in prose cannot be reconciled: this model stores milestone hours only.
EFFORT_CLAIM = re.compile(r"\b(?:\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:hours?|hrs?)\b|\d+\s*%|\d+\s*/\s*\d+|\d{4}-\d{2}-\d{2}", re.I)
STOP = {"a", "an", "the", "please", "your", "you", "to", "and", "then", "carefully", "successfully"}
SYNONYMS = {"draft": "write", "compose": "write", "produce": "create", "make": "create", "practice": "practise"}
REASONS = {
    "time": "You said time is limited. These changes reduce unfinished work or give you more time to finish it.",
    "difficult": "You said the work feels difficult. These changes adjust the unfinished tasks without adding to the overall estimated workload.",
    "interest": "You said you have lost interest. These changes offer different activities toward the same goal.",
    "priorities": "These changes use the weekly availability you confirmed to make room around your other priorities.",
    "other": "These changes respond to the difficulty you described. Review whether they would help before accepting.",
}


def signature(text):
    return [SYNONYMS.get(word, word) for word in re.findall(r"[a-z0-9]+", text.lower()) if word not in STOP]


def substantive(before, after):
    left, right = signature(before), signature(after)
    return left != right and set(left) != set(right) and SequenceMatcher(None, left, right).ratio() < .85


def student_text(text):
    # Older saved content may predate presentation checks.
    return "Saved task or step" if TECHNICAL.search(text) or EFFORT_CLAIM.search(text) else text


def task_changes(old, new):
    before = {str(t.id): t for t in old.tasks if not t.completed}
    after = {str(t.id): t for t in new.tasks if not t.completed}
    changes = []
    for tid, task in before.items():
        replacement = after.get(tid)
        if replacement is None or task.title != replacement.title:
            changes.append({"before": student_text(task.title), "after": student_text(replacement.title) if replacement else None})
    for tid, task in after.items():
        if tid not in before:
            changes.append({"before": None, "after": student_text(task.title)})
    return changes


def priorities_need_clarification(goal):
    difficulty = goal.get("recovery_data", {}).get("difficulty") or {}
    return difficulty.get("kind") == "priorities" and (
        not difficulty.get("description", "").strip()
        or not difficulty.get("availability_confirmed")
        or difficulty.get("weekly_hours_at_report") != goal["input"]["weekly_hours"]
    )


def clarification_for(goal):
    difficulty = goal.get("recovery_data", {}).get("difficulty") or {}
    kind = difficulty.get("kind")
    description = difficulty.get("description", "")
    vague = {"i", "my", "me", "it", "is", "are", "feel", "feels", "something", "else", "help", "need", "not", "sure", "anything", "change", "different"}
    informative = len(set(signature(description)) - vague) >= 2 and len(description.strip()) >= 8
    if priorities_need_clarification(goal):
        return "What other priorities need your time, and do your saved weekly hours still fit?"
    if kind == "interest":
        if difficulty.get("interest_focus") not in ("activity", "goal"):
            return "Is it the current activities or the goal itself that no longer interests you?"
        if difficulty.get("interest_focus") == "goal":
            return "You don't have to continue an unwanted goal. Explore directions again or edit your goal when you're ready. Your saved plan is unchanged."
        if not informative:
            return "What topic or activity would you enjoy trying while working toward this goal?"
    if kind == "other" and not informative:
        return "What is getting in the way, and what would make the next task easier?"
    return None


def deadline_explanation(kind, deadline, original_date_check):
    days = (date.fromisoformat(deadline["after"]) - date.fromisoformat(deadline["before"])).days if deadline["before"] else None
    # The proposed scope is checked against the ORIGINAL date and saved hours.
    # A failing intermediate milestone alone does not prove the goal needs extending.
    needs_more_time = not original_date_check["workload_fits_available_time"]
    deadline.update({"days_change": days, "required_for_current_scope": bool(days and days > 0 and needs_more_time)})
    if days is None or days <= 0:
        return "This is a suggested finish date for the adjusted work. It is not a change to your weekly availability."
    amount = f"{days} extra day" + ("s" if days != 1 else "")
    if needs_more_time:
        return f"At your saved weekly study hours, the proposed remaining work does not fit before the original finish date. More time or less unfinished work is needed; this particular date is a suggestion that gives you {amount}."
    context = {"priorities": "Since you have other responsibilities right now", "time": "Since you said time is limited", "difficult": "While you work through the challenging tasks", "interest": "While you try a different activity", "other": "While you work around the difficulty you described"}[kind]
    return f"{context}, giving yourself {amount} may make the remaining work easier to manage. This is optional: the estimated work already fits before your original finish date at your saved weekly hours."


def supportive_summary(goal, kind, changes, workload, deadline, original_date_check):
    title = student_text(goal["plan"]["title"])
    messages = {
        "time": f'Time is limited right now. We can make room around your work on "{title}".',
        "difficult": f'The next task in "{title}" feels challenging. A smaller starting point can help you try it at your own pace.',
        "interest": f'You still want to work toward "{title}", but would prefer different activities. Let us try another approach without starting over.',
        "priorities": f'Other responsibilities also need your time. Let us adjust the unfinished work in "{title}" around them.',
        "other": f'Let us adjust the unfinished work in "{title}" around what you shared.',
    }
    task_why = {
        "time": "Focusing on these revised activities can make the unfinished work easier to fit around your studies.",
        "difficult": "Smaller or simpler actions give you a more manageable place to begin without increasing the total estimated workload.",
        "interest": "This alternative connects to the topic or activity you said you would enjoy, while working toward the same goal.",
        "priorities": "Focusing on the revised unfinished activities can make room for your other responsibilities without changing completed work.",
        "other": "This adjusts the unfinished activities in response to the difficulty you described.",
    }
    actions, reasons = [], []
    if deadline:
        deadline["reason"] = deadline_explanation(kind, deadline, original_date_check)
        reasons.append(deadline["reason"])
        days = deadline["days_change"]
        if days and days > 0:
            actions.append(f"Give yourself {days} extra day" + ("s" if days != 1 else "") + " to finish the remaining work.")
        else:
            actions.append("Finish the adjusted remaining work by the proposed goal date.")
    for change in changes:
        explanations = []
        if change["tasks"]:
            explanations.append(task_why[kind])
            actions.extend(task["after"] for task in change["tasks"] if task["after"])
            actions.extend(f'Leave out the unfinished activity: "{task["before"]}".' for task in change["tasks"] if task["after"] is None)
        if "estimated_hours" in change["fields"]:
            explanations.append("The estimate reflects the revised unfinished tasks, rather than a change to your weekly availability.")
        if "deadline" in change["fields"]:
            if deadline:
                explanations.append("This suggested step date keeps the unfinished work within the proposed goal timeline.")
            else:
                explanations.append("Moving this unfinished step gives it a different place in your schedule while keeping your goal finish date unchanged. The suggested date is optional.")
            if not deadline:
                actions.append(f'Spread out the unfinished work on "{change["title"]}" until its proposed step date.')
        change["reason"] = " ".join(explanations)
        if change["tasks"] and task_why[kind] not in reasons:
            reasons.append(task_why[kind])
        if not reasons and explanations:
            reasons.append(explanations[-1])
    # Preserve existing work as an action only when that completed work exists.
    if len(actions) < 2:
        if any(m["completed"] for m in goal["plan"]["milestones"]):
            actions.append("Keep your completed learning milestones unchanged.")
        elif any(t["completed"] for m in goal["plan"]["milestones"] for t in m["tasks"]):
            actions.append("Keep your completed tasks unchanged while you work on the remaining activities.")
    difficulty = goal.get("recovery_data", {}).get("difficulty") or {}
    confirmed = difficulty.get("availability_confirmed") and difficulty.get("weekly_hours_at_report") == goal["input"]["weekly_hours"]
    availability_note = f'You confirmed {goal["input"]["weekly_hours"]:g} hours each week for this goal. This suggestion keeps that availability unchanged.' if confirmed else None
    return {"message": messages[kind], "actions": list(dict.fromkeys(actions))[:3], "why": " ".join(reasons), "availability_note": availability_note}


def outcome_review_warnings(old, new):
    """Flag lost, previously supported outcome terms; do not rewrite saved work.

    This conservative check highlights uncertainty for student review rather
    than claiming to prove semantic equivalence between learning activities.
    """
    generic = {"create", "prepare", "complete", "a", "an", "the", "of", "for", "with", "in", "on", "by", "be", "able", "will", "can"}
    before = {word for task in old.tasks for word in signature(task.title)}
    after = {word for task in new.tasks for word in signature(task.title)}
    retained = {tuple(signature(text)) for text in new.completion_criteria}
    warnings = []
    for criterion in old.completion_criteria:
        supported = (set(signature(criterion)) - generic) & before
        if supported - after or (tuple(signature(criterion)) not in retained and not supported):
            warnings.append(f'"{student_text(old.title)}" may no longer support this learning outcome: "{student_text(criterion)}".')
    return warnings


def review_recovery(goal, proposed, validated):
    """Review a temporary, structurally validated plan; never mutate the saved goal."""
    original = GoalPlan.model_validate(goal["plan"])
    source = GoalInput.model_validate(goal["input"])
    before_check = evaluate(source, original)
    after_check = validated["feasibility"]
    original_date_check = evaluate(source, GoalPlan.model_validate(validated["plan"]))
    difficulty = goal.get("recovery_data", {}).get("difficulty") or {}
    kind = difficulty.get("kind", "other")
    errors, changes, outcome_warnings = [], [], []
    task_improvement = False
    schedule_relief = proposed.deadline > source.target_deadline if source.target_deadline else False
    before_hours = before_check["remaining_estimated_hours"]
    after_hours = after_check["remaining_estimated_hours"]
    clarification = clarification_for(goal)
    if clarification:
        errors.append(clarification)
    for old in original.milestones:
        new = next(m for m in proposed.milestones if m.id == old.id)
        if old.completed:
            continue
        outcome_warnings.extend(outcome_review_warnings(old, new))
        old_tasks = {str(t.id): t for t in old.tasks if not t.completed}
        new_tasks = {str(t.id): t for t in new.tasks if not t.completed}
        removed = set(old_tasks) - set(new_tasks)
        added = set(new_tasks) - set(old_tasks)
        revised = {tid for tid in set(old_tasks) & set(new_tasks) if substantive(old_tasks[tid].title, new_tasks[tid].title)}
        # Fresh IDs alone must not turn the same work into an apparent improvement.
        genuinely_added = {tid for tid in added if all(substantive(t.title, new_tasks[tid].title) for t in old_tasks.values())}
        genuinely_removed = {tid for tid in removed if all(substantive(old_tasks[tid].title, t.title) for t in new_tasks.values())}
        altered = bool(revised or genuinely_removed)
        if added and (not altered or not genuinely_added):
            errors.append("New tasks must replace or simplify unfinished work, rather than just add more work.")
        if new.estimated_hours < old.estimated_hours and not altered:
            errors.append("A lower time estimate needs a matching change to the unfinished tasks.")
        if new.estimated_hours > old.estimated_hours and not altered:
            errors.append("Extra estimated time needs a matching change to the unfinished tasks.")
        if added and kind == "difficult" and max((len(signature(t.title)) for t in new_tasks.values()), default=0) >= max((len(signature(t.title)) for t in old_tasks.values()), default=0):
            errors.append("A breakdown should replace a difficult action with smaller actions, not add complexity.")
        if task_changes(old, new) and not altered:
            errors.append("Keep unchanged task wording and identities instead of making cosmetic edits.")
        task_improvement = task_improvement or altered
        schedule_relief = schedule_relief or bool(old.deadline and new.deadline and new.deadline > old.deadline)
        texts = [new.title, new.description, *new.completion_criteria, *(t.title for t in new.tasks if not t.completed)]
        old_texts = {old.title, old.description, *old.completion_criteria, *(t.title for t in old.tasks)}
        for text in texts:
            if text not in old_texts and (TECHNICAL.search(text) or EFFORT_CLAIM.search(text)):
                errors.append("Keep task descriptions focused on student actions; put estimates and dates in the plan fields.")
        if len({tuple(signature(t.title)) for t in new.tasks}) != len(new.tasks):
            errors.append("Use distinct tasks without repeating the same work.")
        tasks = task_changes(old, new)
        fields = {}
        for field in ("title", "description", "completion_criteria", "estimated_hours", "deadline"):
            left, right = getattr(old, field), getattr(new, field)
            if left != right:
                def display(value):
                    if isinstance(value, list): return [student_text(v) for v in value]
                    if isinstance(value, str): return student_text(value)
                    return value.isoformat() if hasattr(value, "isoformat") else value
                fields[field] = {"before": display(left), "after": display(right)}
        if any(field in fields for field in ("title", "description", "completion_criteria")) and not altered:
            errors.append("Keep unaffected step details unchanged; focus changes on the unfinished work that needs help.")
        if tasks or fields:
            changes.append({"id": str(old.id), "title": student_text(old.title), "fields": fields, "tasks": tasks})
    if after_hours > before_hours:
        errors.append("Recovery should not increase the overall estimated workload. Simplify or replace unfinished work instead.")
    if kind in ("time", "priorities") and not (after_hours < before_hours or schedule_relief):
        errors.append("This suggestion does not reduce the workload or give you more time.")
    elif kind == "difficult" and not task_improvement:
        errors.append("This suggestion needs to simplify or break down the unfinished tasks, not just change dates or wording.")
    elif kind == "interest" and not any(c["after"] for m in changes for c in m["tasks"]):
        errors.append("Suggest a different unfinished activity toward the same goal.")
    elif kind == "interest" and not task_improvement:
        errors.append("This suggestion needs a different activity, rather than a cosmetic rewrite.")
    elif kind == "other" and not (task_improvement or after_hours < before_hours or schedule_relief):
        errors.append("There is no clear adjustment to help with the difficulty you described.")
    if kind == "interest" and not clarification:
        preference_words = set(signature(difficulty.get("description", ""))) - {"i", "my", "would", "like", "prefer", "want", "try", "topic", "activity", "activities", "interested", "enjoy", "about", "with", "instead", "more", "same", "goal"}
        changed_words = {word for change in changes for task in change["tasks"] if task["after"] for word in signature(task["after"])}
        if not preference_words.intersection(changed_words):
            errors.append("The alternative activity should connect to the topic or activity you said you would enjoy.")
    if kind == "other":
        time_pressure = re.search(r"\b(?:time|exams?|busy|schedule|deadlines?|commitments?|priorities|hours?)\b", difficulty.get("description", ""), re.I)
        if not time_pressure and not task_improvement:
            errors.append("Adjust the unfinished activities to address your explanation; changing dates alone does not resolve this difficulty.")
    if not changes and proposed.deadline == source.target_deadline:
        errors.append("The proposal does not change your plan.")
    review = {"reason": REASONS[kind], "changes": changes, "outcome_warnings": list(dict.fromkeys(outcome_warnings)),
              "workload": {"before": before_hours, "after": after_hours} if before_hours != after_hours else None,
              "deadline": {"before": source.target_deadline.isoformat() if source.target_deadline else None, "after": proposed.deadline.isoformat()} if source.target_deadline != proposed.deadline else None,
              "unchanged": "Your original goal, chosen direction, completed milestones and completed tasks stay unchanged."}
    review.update(supportive_summary(goal, kind, changes, review["workload"], review["deadline"], original_date_check))
    # Only plan text and structured plan values form the student preview.
    review["full_plan"] = [{"id": str(m.id), "title": student_text(m.title), "completed": m.completed,
                           "deadline": m.deadline.isoformat() if m.deadline else None, "estimated_hours": m.estimated_hours,
                           "tasks": [{"title": student_text(t.title), "completed": t.completed} for t in m.tasks],
                           "completion_criteria": [student_text(text) for text in m.completion_criteria]} for m in proposed.milestones]
    return {**validated, "valid": validated["valid"] and not errors, "recovery_issues": list(dict.fromkeys(errors)), "review": review}
