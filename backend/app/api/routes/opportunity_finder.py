"""Student-owned pathway reads and explicit generation/actions."""
from uuid import UUID
from fastapi import APIRouter, Depends
from app.api.dependencies import get_store
from app.repositories.opportunity_finder import OpportunityFinderStore
from app.services import opportunity_finder as service

router = APIRouter(prefix="/api/opportunity-finder/students/{student_id}", tags=["opportunity-finder"])

def finder_store(profiles=Depends(get_store)):
    return OpportunityFinderStore(profiles)

@router.get("")
def list_pathways(student_id: UUID, store=Depends(finder_store)):
    return service.fetch(store, student_id)

@router.post("/generate")
def generate(student_id: UUID, store=Depends(finder_store)):
    return service.fetch(store, student_id, generate=True)

@router.get("/saved")
def saved(student_id: UUID, store=Depends(finder_store)):
    store.profile(student_id)
    return {"saved": [service.public_pathway(row) for row in store.load(student_id).get("saved", [])]}

@router.get("/{pathway_id}")
def detail(student_id: UUID, pathway_id: str, store=Depends(finder_store)):
    return service.action(store, student_id, pathway_id, "detail")

@router.post("/{pathway_id}/save")
def save(student_id: UUID, pathway_id: str, store=Depends(finder_store)):
    return service.action(store, student_id, pathway_id, "save")

@router.post("/{pathway_id}/dismiss")
def dismiss(student_id: UUID, pathway_id: str, store=Depends(finder_store)):
    return service.action(store, student_id, pathway_id, "dismiss")
