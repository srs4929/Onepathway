"""Student identification rules; email matching is not authentication."""
from threading import Lock

from fastapi import HTTPException

from app.repositories.student_profiles import ProfileStore, serialize_profile
from app.schemas.students import LoginRequest, RegisterRequest, StudentProfile

registration_lock = Lock()


def register_student(data: RegisterRequest, store: ProfileStore) -> StudentProfile:
    # Single-process MVP; multiple workers require a verified DB unique email constraint.
    with registration_lock:
        if store.find(str(data.email)):
            raise HTTPException(409, "This email is already registered. Please log in.")
        return serialize_profile(store.create(data))


def login_student(data: LoginRequest, store: ProfileStore) -> StudentProfile:
    profile = store.find(str(data.email))
    if not profile:
        raise HTTPException(404, "No profile exists for this email. Please register to start your journey.")
    return serialize_profile(profile)
