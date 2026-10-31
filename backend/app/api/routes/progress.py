"""Recovery is scoped to an owned saved goal; reads never call AI."""
from uuid import UUID
from fastapi import APIRouter, Depends
from app.api.routes.goals import goal_store
from app.schemas.progress import Difficulty, ProposalAction
from app.services import progress

router = APIRouter(prefix="/api/goals/students/{student_id}/{goal_id}/progress", tags=["progress"])

@router.get("")
def retrieve(student_id: UUID, goal_id: UUID, store=Depends(goal_store)):
    return progress.tracking(store.get(student_id, goal_id))

@router.post("/difficulty")
def difficulty(student_id: UUID, goal_id: UUID, data: Difficulty, store=Depends(goal_store)):
    return progress.report(store, student_id, goal_id, data)

@router.post("/suggestions")
def suggestions(student_id: UUID, goal_id: UUID, store=Depends(goal_store)):
    return progress.generate(store, student_id, goal_id)

@router.post("/{operation}")
def decide(student_id: UUID, goal_id: UUID, operation: str, data: ProposalAction, store=Depends(goal_store)):
    from fastapi import HTTPException
    if operation not in ("validate", "accept", "reject"): raise HTTPException(404, "Unknown recovery action")
    return progress.action(store, student_id, goal_id, data, operation)
