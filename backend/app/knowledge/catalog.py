"""Materialize complete Domain -> Direction -> Path -> Experiment records."""
import re
from functools import lru_cache
from app.knowledge.catalog_data import CATALOG
from app.knowledge.discovery import SIGNALS


def slug(value):
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")


@lru_cache
def directions():
    result = []
    for domain, name, interests, skills, experiences, styles, challenge, paths in CATALOG:
        key = slug(domain + " " + name)
        record = dict(id=key, domain=domain, name=name,
            description="Explore " + name.lower() + " through evidence, practice and reflection.",
            interests=interests, skills=skills, activities=[path[2] for path in paths],
            experiences=experiences, work_styles=styles, prerequisites=["Curiosity and time for a small desk-based activity; no prior qualification required."],
            challenges=[challenge], learning_path=["Explore an introductory public resource", "Try a small task", "Reflect and decide whether to continue"], paths=[])
        topic_map, scenario_map, activity_map, style_map = SIGNALS[name]
        record.update(relevant_scenarios=scenario_map, preferred_activity_signals=activity_map,
                      topic_signals=topic_map, work_style_signals=style_map)
        for title, description, task, deliverable, extras in paths:
            path_key = key + "-" + slug(title)
            experiment = dict(id=path_key + "-starter", path_id=path_key, title="Try " + title,
                objective=description, duration_minutes=90,
                instructions=["Choose a freely available public resource or a fictional scenario. Do not use private personal data.", task + ".", "Review your work against the objective and note one thing you would change."],
                deliverable=deliverable, completion_criteria=["Produce the stated deliverable", "Identify one limitation", "Answer the reflection questions"],
                reflection_questions=["Which part gave you energy, and which part drained it?", "What did this reveal about the work, rather than just the topic?", "Would you like another small experiment or a different direction?"],
                resources=["Public educational resources; paper or a notes app"], cost="Free; no paid tools or travel required")
            record["paths"].append(dict(id=path_key, name=title, description=description,
                interests=interests, skills=list(dict.fromkeys(skills+extras)), activities=[task], experiences=experiences,
                prerequisites=record["prerequisites"], challenges=[challenge], work_styles=styles,
                learning_path=["Learn the basics of " + title, "Create: " + deliverable, "Seek feedback and reflect"], experiments=[experiment]))
        record["experiments"] = [p["experiments"][0] for p in record["paths"]]
        result.append(record)
    return result


def get_direction(key):
    key = {"Organizational Leadership":"Organizational Management", "management-organizational-leadership":"management-organizational-management"}.get(key,key)
    return next((d for d in directions() if d["id"] == key or d["name"] == key), None)


def vocabulary():
    return {field: sorted({tag for d in directions() for tag in d[field]})
            for field in ["interests", "skills", "experiences", "work_styles"]}
