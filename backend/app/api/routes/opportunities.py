"""Opportunity APIs use prototype student IDs, not authentication."""
from uuid import UUID
from fastapi import APIRouter, Depends
from app.api.dependencies import get_store
from app.repositories.opportunities import OpportunityStore
from app.schemas.opportunities import DecisionInput
from app.services import opportunities as service

router = APIRouter(prefix="/api/opportunities", tags=["opportunities"])

def opportunity_store(profiles=Depends(get_store)):
    return OpportunityStore(profiles)

@router.get("/recommendations/{student_id}")
def recommendations(student_id: UUID, store=Depends(opportunity_store)):
    return service.recommendations(student_id, store)

@router.get("/decisions/{student_id}")
def decisions(student_id: UUID, store=Depends(opportunity_store)):
    return service.saved_decisions(student_id, store)

@router.post("/decisions")
def save(data: DecisionInput, store=Depends(opportunity_store)):
    return service.save_decision(data, store)

@router.get("/{opportunity_id}")
def details(opportunity_id: UUID, store=Depends(opportunity_store)):
    return service.details(opportunity_id, store)
