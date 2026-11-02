"""Compose the OnePath API and its middleware and routers."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes.students import router as students_router
from app.core.config import frontend_origins
from app.api.routes.directions import router as directions_router
from app.api.routes.goals import router as goals_router
from app.api.routes.progress import router as progress_router
from app.api.routes.opportunity_finder import router as opportunity_finder_router

app = FastAPI(
    title="OnePath API",
    description="Hackathon prototype: email matching is not authentication.",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=frontend_origins(),
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)
app.include_router(students_router)
app.include_router(directions_router)
app.include_router(goals_router)
app.include_router(progress_router)
app.include_router(opportunity_finder_router)


@app.get("/")
def home():
    return {"message": "OnePath API is running"}
