"""Dependency construction shared by API routes and test overrides."""
from functools import lru_cache

from fastapi import HTTPException

from app.core.config import supabase_credentials
from app.repositories.student_profiles import ProfileStore


@lru_cache
def get_store() -> ProfileStore:
    url, key = supabase_credentials()
    if not url or not key:
        raise HTTPException(503, "Student profile storage is not configured. You can still explore the example journey.")
    return ProfileStore(url, key)
