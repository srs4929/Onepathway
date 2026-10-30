"""HTTP endpoints for registration and prototype email login."""
from fastapi import APIRouter, Depends

from app.api.dependencies import get_store
from app.repositories.student_profiles import ProfileStore
from app.schemas.students import LoginRequest, RegisterRequest, StudentProfile
from app.services.students import login_student, register_student

router = APIRouter(prefix="/api/students", tags=["students"])


@router.post("/register", response_model=StudentProfile, status_code=201)
def register(data: RegisterRequest, store: ProfileStore = Depends(get_store)):
    return register_student(data, store)


@router.post("/login", response_model=StudentProfile)
def login(data: LoginRequest, store: ProfileStore = Depends(get_store)):
    return login_student(data, store)
