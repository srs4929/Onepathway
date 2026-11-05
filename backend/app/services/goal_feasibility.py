"""Deterministic whole-plan and milestone-prefix capacity validation."""
import math
import re
from datetime import date, datetime, timedelta, timezone


def today():
    # OnePath demo timezone; no dependency on the host machine's local timezone.
    return datetime.now(timezone(timedelta(hours=6))).date()


# Accept observable actions in ordinary language, including passive/past-tense
# criteria returned by providers ("a recording is produced", "notes are compiled").
# Keep mental states such as "understand" insufficient on their own.
OBSERVABLE_ACTION = re.compile(
    r"\b(?:writ(?:e|es|ing|ten)|wrote|build(?:s|ing)?|built|make|makes|making|made|"
    r"(?:creat|produc|complet|demonstrat|compar|analyz|calculat|summariz|explain|"
    r"annotat|solv|revis|prepar|evaluat|compil|rehears|select|includ)(?:e|es|ed|ing)?|"
    r"(?:submit|record|present|list|identify|test|document|publish|review|draft|collect|deliver)(?:s|ed|ing)?|"
    r"submitt(?:ed|ing)|identified|choos(?:e|es|ing)|chosen|chose|export(?:s|ed|ing)?|sav(?:e|es|ed|ing)|design(?:s|ed|ing)?|describ(?:e|es|ed|ing)|read|reads|reading|outlin(?:e|es|ed|ing)|estimat(?:e|es|ed|ing)|refin(?:e|es|ed|ing))\b", re.I,
)
ARTIFACT = re.compile(r"\b(?:presentation|script|recording|report|outline|prototype|budget|lesson|portfolio|case study|timing|notes|diagram|chart|brief|proposal|checklist|dataset|worksheet|poster|posters|sketch|design|file|application|model|analysis|feedback|plan)\b",re.I)
MENTAL_STATE = re.compile(r"\b(?:understand|understands|understanding|know|knows|learn|learning|feel|feels|think|believe|familiar|confident)\b",re.I)


# Completion depends on the student's own work, not another person's selection decision.
EXTERNAL_OUTCOME = re.compile(
    r"\b(?:get(?:ting)?|be(?:ing)?|become|becoming)\s+(?:hired|employed|accepted|admitted|selected)\b|"
    r"\b(?:get(?:ting)?|receiv(?:e|es|ed|ing)|secur(?:e|es|ed|ing)|obtain(?:s|ed|ing)?|land(?:s|ed|ing)?)\s+"
    r"(?:(?:a|an|the)\s+)?(?:job|internship|employment|admission|offer|acceptance|scholarship)\b|"
    r"\bwin(?:s|ning)?\s+(?:(?:a|an|the)\s+)?(?:competition|contest|hackathon|award|prize)\b",
    re.I,
)


def measurable(criteria):
    return bool(criteria) and all(
        isinstance(item,str) and bool(item.strip()) and not EXTERNAL_OUTCOME.search(item) and (
            OBSERVABLE_ACTION.search(item)
            or re.search(r"\d+\s+(pages|screens|tests|examples|sources|minutes|artifacts|questions)\b",item,re.I)
            or (len(item.split())>=4 and ARTIFACT.search(item) and not MENTAL_STATE.search(item))
        ) for item in criteria
    )


def evaluate(input,plan,as_of=None):
    as_of=as_of or today();deadline=input.target_deadline
    issues=[];suggestions=[];notes=[];checks=[]
    hours=input.weekly_hours or 0
    invalid=[m for m in plan.milestones if not isinstance(m.estimated_hours,(int,float)) or not math.isfinite(m.estimated_hours) or m.estimated_hours<=0]
    if invalid:issues.append("Each step needs a number of hours greater than zero.")
    effort=lambda m: m.estimated_hours if m not in invalid else 0
    total=sum(effort(m) for m in plan.milestones)
    remaining=sum(effort(m) for m in plan.milestones if not m.completed)
    start=max(as_of,plan.start_date)
    days=max(0,(deadline-start).days) if deadline else 0
    weeks=days/7
    capacity=hours*weeks
    if deadline is None:issues.append("Choose a date to finish your goal.")
    elif deadline<=start:issues.append("Your finish date has passed or leaves no time. Choose a later date.")
    if hours<=0:issues.append("Add how many hours you can spend each week.")
    if not measurable(plan.completion_criteria):issues.append("Choose an outcome you can demonstrate yourself, such as creating a report or explaining two ideas.")
    if remaining>capacity+0.001:issues.append(f"These steps need about {remaining:g} hours, but you have {capacity:.1f} hours before your finish date.")
    previous=None;cumulative=0
    for milestone in plan.milestones:
        problems=[]
        if not measurable(milestone.completion_criteria):problems.append("Describe what you can create, explain or demonstrate yourself.")
        if milestone.deadline is None:problems.append("Choose a finish date for this step.")
        else:
            if deadline and milestone.deadline>deadline:problems.append("This step ends after your goal finish date.")
            if milestone.deadline<plan.start_date:problems.append("This step is dated before the plan starts.")
            if previous and milestone.deadline<previous:problems.append("This step ends before an earlier step. Check their order.")
            previous=milestone.deadline
        if not milestone.completed:cumulative+=effort(milestone)
        due_days=max(0,(milestone.deadline-start).days) if milestone.deadline else 0
        due_capacity=hours*due_days/7
        if not milestone.completed and cumulative>due_capacity+0.001:
            problems.append(f"To finish this step on time, you need about {cumulative:g} hours in total, but you have only {due_capacity:.1f} hours by then.")
        checks.append({"id":str(milestone.id),"title":milestone.title,"cumulative_remaining_hours":cumulative,"capacity_by_deadline":round(due_capacity,2),"issues":problems,"feasible":not problems})
        issues.extend(milestone.title+": "+problem for problem in problems)
    if hours>0 and remaining:
        suggested=start+timedelta(days=math.ceil(remaining/hours*7))
        if deadline is None or suggested>deadline:suggestions.append("Give yourself until at least "+suggested.isoformat()+" while keeping the same weekly hours, or make the tasks smaller.")
    if remaining>capacity and capacity>0:suggestions.append(f"Choose a smaller task or remove a step so the remaining work fits in about {capacity:.1f} hours.")
    if any(not measurable(m.completion_criteria) for m in plan.milestones):suggestions.append("Instead of just saying you understand something, say what you will make, show or try.")
    if not issues and capacity>0 and remaining/capacity>.85:notes.append("Almost all your free time is already used. Leave some room for classes, rest and unexpected events.")
    if input.skill_level=="unsure":notes.append("Try the first small task to see what you already know. Then adjust the time for the next steps.")
    if input.outcome in ("custom","career_preparation"):notes.append("You can finish the preparation in your plan. A job offer or acceptance still depends on other people.")
    if not issues and capacity>0 and remaining/capacity>.85:
        suggestions.append("Make a task smaller or choose a later finish date to leave some breathing room.")
    if input.skill_level=="unsure":
        suggestions.append("After trying the first step, adjust the hours if the work feels easier or harder than expected.")
    status="Not feasible" if issues else "Feasible with adjustments" if capacity>0 and remaining/capacity>.85 else "Feasible"
    return {"status":status,"as_of":as_of.isoformat(),"weeks_until_deadline":round(weeks,2),"weekly_hours":hours,"available_capacity":round(capacity,2),"workload_fits_available_time":remaining<=capacity+0.001,"total_estimated_hours":total,"remaining_estimated_hours":remaining,"overload_hours":round(max(0,remaining-capacity),2),"issues":issues,"notes":notes,"suggestions":suggestions,"milestone_checks":checks}
