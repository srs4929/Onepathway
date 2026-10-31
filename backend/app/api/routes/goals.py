"""Goal Builder HTTP endpoints; preserve existing prototype student identification."""
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from app.api.dependencies import get_store
from app.knowledge.goal_templates import OUTCOMES, LEVELS, context_example
from app.knowledge.catalog import directions
from app.repositories.goals import GoalStore
from app.schemas.goals import GenerateGoalRequest, ReviewGoalRequest, SaveGoalRequest
from app.services.goal_feasibility import today
from app.services.goals import generate, review, save, find_resources, clarification

router=APIRouter(prefix="/api/goals",tags=["goals"])


def goal_store(profiles=Depends(get_store)):
    return GoalStore(profiles)


@router.get("/options")
def options(student_id:UUID|None=None):
    saved=GoalStore(get_store()).saved_directions(student_id) if student_id else []
    catalog={row["name"]:row for row in directions()}
    saved=[{**row,"description":catalog.get(row["name"],{}).get("description","Explore practical work and skills in this direction.")} for row in saved]
    return {"outcomes":OUTCOMES,"skill_levels":LEVELS,"today":today().isoformat(),"saved_directions":saved,
        "examples":{row["id"]:context_example(row["name"])[0] for row in saved},
        "topic_examples":[{"name":row["name"],"example":context_example(row["name"])[0]} for row in directions()],"resources":{}}


@router.get("/clarify")
def clarify(goal:str):
    if len(goal)>1500:raise HTTPException(422,"Keep your goal under 1500 characters.")
    return clarification(goal)


@router.post("/generate")
def draft(data:GenerateGoalRequest):
    store=GoalStore(get_store()) if data.student_id else None
    return generate(data,store)


@router.post("/validate")
def check(data:ReviewGoalRequest):
    store=GoalStore(get_store()) if data.student_id else None
    return review(data,store)


@router.post("/save",status_code=201)
def confirm(data:SaveGoalRequest,store=Depends(goal_store)):
    from app.services.progress import GOAL_LOCK
    with GOAL_LOCK:
        return save(data,store)


@router.get("/students/{student_id}")
def workspace(student_id:UUID,store=Depends(goal_store)):
    return {"goals":store.list(student_id)}


@router.get("/students/{student_id}/{goal_id}")
def goal(student_id:UUID,goal_id:UUID,store=Depends(goal_store)):
    return store.get(student_id,goal_id)


@router.post("/resources")
def tailored_resources(data:ReviewGoalRequest):
    store=GoalStore(get_store()) if data.student_id else None
    return find_resources(data,store)
