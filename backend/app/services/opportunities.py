"""Deterministic, evidence-based relevance, separate eligibility and verified display gates."""
import re
from datetime import datetime, timezone, timedelta
from fastapi import HTTPException
from pydantic import ValidationError
from app.schemas.opportunities import Opportunity
from app.knowledge.catalog import get_direction

# Initial design assumptions, not validated predictions. Missing factors are omitted.
WEIGHTS = {"interests": .25, "skills": .25, "goals_directions": .25, "experience_academic": .15, "exploration": .10}
ALIASES = {"coding": "programming", "software engineering": "programming", "software": "programming", "ai": "machine learning", "artificial intelligence": "machine learning", "ml": "machine learning", "python programming": "python", "javascript": "programming", "react": "programming", "statistics": "data analysis", "biology": "science", "ecology": "environment"}

def now():
    return datetime.now(timezone.utc)

def canonical(value):
    value = value.strip().lower()
    return ALIASES.get(value, value)

def tags(values):
    return {canonical(value) for value in values if isinstance(value, str) and value.strip()}

def mentions(text, term):
    return bool(re.search(r"(?<![\w])" + re.escape(term) + r"(?![\w])", text.lower()))

def displayable(opportunity, instant=None):
    instant = instant or now()
    today = instant.astimezone(timezone(timedelta(hours=6))).date()
    return (opportunity.verification_status == "verified" and opportunity.status in {"open", "upcoming"}
            and opportunity.last_verified_on is not None and opportunity.last_verified_on <= today
            and opportunity.verification_valid_until is not None and today <= opportunity.verification_valid_until
            and (not opportunity.deadline_at or opportunity.deadline_at > instant)
            and (not opportunity.end_date or opportunity.end_date >= today))

def parse_record(row):
    try:
        record = Opportunity.model_validate(row["record"])
        if str(record.id) != str(row["id"]):
            raise ValueError("Record ID mismatch")
        return record
    except (ValidationError, ValueError, KeyError, TypeError):
        raise HTTPException(503, "An opportunity record needs review. Please retry later.") from None

def profile_context(student, directions, goals):
    finder = (student.get("finder_data") or {}).get("profile") or {}
    interests = tags((student.get("interests") or []) + (finder.get("interests") or []) + (finder.get("subjects") or []) + [v for v in finder.get("curiosity_areas", []) if v not in {"unsure", "other"}])
    statuses = finder.get("skill_statuses") or []
    skills = tags([row["skill"] for row in statuses if row.get("status") == "can_do"] if statuses else (finder.get("skills") or student.get("skills") or []))
    tried = tags([row["skill"] for row in statuses if row.get("status") == "tried"])
    learning = tags([row["skill"] for row in statuses if row.get("status") == "learn"])
    experiences = tags((finder.get("experiences") or []) + (finder.get("experience_categories") or [])) | tried
    direction_values = []
    for row in directions:
        direction_values.append(row["direction_name"])
        catalog = get_direction(row["direction_name"])
        if catalog:
            direction_values.extend(catalog["interests"])
    active = [goal for goal in goals if goal.get("status") not in {"completed", "paused", "replaced", "cancelled", "archived"}]
    goal_texts = []
    for goal in active:
        inputs = (goal.get("plan_data") or {}).get("input") or {}
        goal_texts += [goal.get("title") or "", inputs.get("topic") or "", inputs.get("specific_goal") or ""]
    return {"interests": interests, "skills": skills, "learning": learning, "experiences": experiences,
            "directions": tags(direction_values), "goal_texts": goal_texts,
            "university": student.get("university"), "academic_year": student.get("academic_year"),
            "academic_background": finder.get("academic_background"), "experience": experiences}

def eligibility(opportunity, context):
    missing = list(opportunity.manual_checks)
    failed = []
    confirmed = []
    for rule in opportunity.eligibility_rules:
        actual = context.get(rule.field)
        if not actual:
            missing.append(rule.description)
        elif (tags(actual) if isinstance(actual, (list, set)) else tags([str(actual)])).isdisjoint(tags(rule.allowed_values)):
            failed.append(rule.description)
        else:
            confirmed.append(rule.description)
    missing_skills = tags(opportunity.required_skills) - context["skills"]
    if missing_skills:
        missing.append("Confirm or develop required skills: " + ", ".join(sorted(missing_skills)))
    if failed:
        return {"status": "Not eligible", "reasons": failed}
    if missing:
        return {"status": "Check eligibility", "reasons": missing}
    return {"status": "Eligible", "reasons": confirmed or ["The source lists no additional entry requirements for this activity. Review the official participation rules."]}

def match(opportunity, context):
    opportunity_tags = tags(opportunity.tags)
    interest_matches = context["interests"] & opportunity_tags
    skill_matches = context["skills"] & (tags(opportunity.required_skills + opportunity.preferred_skills) | opportunity_tags)
    direction_matches = context["directions"] & opportunity_tags
    goal_matches = [text for text in context["goal_texts"] if any(mentions(text, term) for term in opportunity_tags)]
    experience_matches = context["experiences"] & tags(opportunity.experience_tags)
    explore_matches = (context["interests"] | context["learning"] | context["skills"]) & tags(opportunity.exploration_tags)
    factors = {}
    if context["interests"]: factors["interests"] = len(interest_matches) / max(1, len(opportunity_tags))
    if context["skills"]: factors["skills"] = len(skill_matches) / max(1, len(tags(opportunity.required_skills + opportunity.preferred_skills) | opportunity_tags))
    if context["directions"] or context["goal_texts"]: factors["goals_directions"] = min(1, (len(direction_matches) + bool(goal_matches)) / max(1, len(opportunity_tags)))
    academic_rules = [r for r in opportunity.eligibility_rules if r.field in {"academic_year", "university", "academic_background"}]
    academic = [r for r in academic_rules if context.get(r.field)]
    if context["experiences"] or academic:
        factors["experience_academic"] = min(1, (len(experience_matches) + sum(canonical(str(context[r.field])) in tags(r.allowed_values) for r in academic)) / max(1, len(tags(opportunity.experience_tags)) + len(academic)))
    if context["interests"] or context["learning"] or context["skills"]:
        factors["exploration"] = len(explore_matches) / max(1, len(tags(opportunity.exploration_tags)))
    direct = bool(interest_matches or skill_matches or direction_matches or goal_matches or experience_matches)
    if not direct and not explore_matches:
        return None
    total_weight = sum(WEIGHTS[key] for key in factors)
    score = round(100 * sum(WEIGHTS[key] * value for key, value in factors.items()) / total_weight, 1) if total_weight else None
    connections = []
    if interest_matches: connections.append("your interest in " + ", ".join(sorted(interest_matches)))
    if skill_matches: connections.append("your reported skills in " + ", ".join(sorted(skill_matches)))
    if direction_matches: connections.append("your saved direction's connection to " + ", ".join(sorted(direction_matches)))
    if goal_matches: connections.append('your goal "' + goal_matches[0][:180] + '"')
    if experience_matches: connections.append("your experience with " + ", ".join(sorted(experience_matches)))
    if not direct: connections.append("your interest or learning choices in " + ", ".join(sorted(explore_matches)))
    category = "recommended" if direct else "explore"
    # A secondary field is a valid exploration even when it shares some skills.
    if not interest_matches and not direction_matches and not goal_matches and explore_matches:
        category = "explore"
    explanation = "This connects with " + " and ".join(connections[:2]) + "."
    if category == "explore": explanation += " It introduces a different area; it is not a confirmed fit with your current direction."
    check = eligibility(opportunity, context)
    public = opportunity.model_dump(mode="json")
    public["application_url"] = str(opportunity.application_url) if opportunity.application_open and opportunity.application_url else None
    return {"opportunity": public, "score": score, "match_label": "Strong match" if score is not None and score >= 60 else "Good match" if score is not None and score >= 30 else "Worth exploring",
            "category": category, "why": explanation, "existing_skills": sorted(skill_matches),
            "skills_to_strengthen": sorted(tags(opportunity.required_skills) - context["skills"]),
            "preferred_skills_to_develop": sorted(tags(opportunity.preferred_skills) - context["skills"]),
            "skills_to_gain": opportunity.skills_to_gain, "eligibility": check,
            "can_apply": opportunity.application_open and check["status"] != "Not eligible"}

def recommendations(student_id, store):
    student, directions, goals = store.context(student_id)
    context = profile_context(student, directions, goals)
    rows = []
    for row in store.catalog():
        opportunity = parse_record(row)
        if displayable(opportunity):
            result = match(opportunity, context)
            if result: rows.append(result)
    rows.sort(key=lambda row: (row["eligibility"]["status"] == "Not eligible", -(row["score"] or 0), row["opportunity"]["id"]))
    if context["interests"]:
        introduction = "Based on your interests in " + ", ".join(sorted(context["interests"])[:3]) + ", here are opportunities connected to your profile."
    else:
        introduction = "Adding interests or skills in Direction Finder can help us find opportunities connected to you."
    return {"recommendations": rows, "introduction": introduction,
            "incomplete_profile": not context["interests"] or not context["skills"],
            "catalog_notice": "A small, manually verified selection, not a comprehensive list. Details can change; check the official source."}

def details(opportunity_id, store):
    opportunity = parse_record(store.get(opportunity_id))
    if not displayable(opportunity):
        raise HTTPException(404, "Opportunity not found or no longer verified for display.")
    result = opportunity.model_dump(mode="json")
    if not opportunity.application_open: result["application_url"] = None
    return result

def saved_decisions(student_id, store):
    rows = store.decisions(student_id)
    result = []
    for row in rows:
        try:
            opportunity = details(row["opportunity_id"], store)
        except HTTPException as error:
            if error.status_code != 404: raise
            opportunity = None
        result.append({**row, "opportunity": opportunity, "available": opportunity is not None})
    return {"decisions": result}

def save_decision(data, store):
    store.student(data.student_id)
    details(data.opportunity_id, store)
    result = store.save_decision(data)
    if not result:
        raise HTTPException(503, "Your choice could not be confirmed. Please retry.")
    return result
