"""Direction Finder endpoints. Student IDs remain prototype identifiers, not authentication."""
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from app.api.dependencies import get_store
from app.knowledge.catalog import directions, get_direction, vocabulary
from app.knowledge.discovery import discovery_options
from app.repositories.directions import DirectionStore
from app.schemas.directions import FinderProfile, FinderResult, RecommendRequest, StudentAction, StartExperimentRequest, ExperimentPreviewRequest
from app.services.directions import interpret_profile, recommend, start_experiment, preview_experiment, refresh_direction_descriptions

router=APIRouter(prefix="/api/directions",tags=["directions"])


def direction_store(profiles=Depends(get_store)):
    return DirectionStore(profiles)


@router.get("/options")
def options():
    return {"domains":sorted({d["domain"] for d in directions()}),"direction_count":len(directions()),"vocabulary":vocabulary(),"discovery":discovery_options()}


@router.post("/interpret")
def interpret(profile:FinderProfile):
    return interpret_profile(profile)


@router.post("/recommend",response_model=FinderResult)
def recommendations(data:RecommendRequest):
    store=DirectionStore(get_store()) if data.student_id else None
    return recommend(data,store)


@router.get("/students/{student_id}")
def state(student_id:UUID,store=Depends(direction_store)):
    student=store.student(student_id)
    finder_data = student.get("finder_data")
    if finder_data and finder_data.get("result"):
        for direction in finder_data["result"].get("recommendations", []):
            refresh_direction_descriptions(direction)
    return {"finder_data":finder_data,"saved_directions":store.saved(student_id),"experiments":store.experiments(student_id)}


@router.post("/saved",status_code=201)
def save(data:StudentAction,store=Depends(direction_store)):
    direction=get_direction(data.direction_id)
    if not direction:raise HTTPException(404,"Direction not found in the knowledge base.")
    return store.save_direction(data.student_id,direction)


@router.post("/experiments/start",status_code=201)
def start(data:StartExperimentRequest,store=Depends(direction_store)):
    return start_experiment(data,store)


@router.post("/experiments/preview")
def experiment_preview(data:ExperimentPreviewRequest):
    return preview_experiment(data)
