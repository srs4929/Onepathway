"""Supabase persistence and mapping for the existing student_profiles table."""
import logging
from uuid import uuid4

import httpx
from fastapi import HTTPException

from app.schemas.students import RegisterRequest, StudentProfile

logger = logging.getLogger(__name__)
PROFILE_COLUMNS = "id,name,email,university,academic_year"


def serialize_profile(row: dict) -> StudentProfile:
    """Translate existing database names and types to the public profile contract."""
    academic_year = row.get("academic_year")
    return StudentProfile(
        id=row["id"],
        full_name=row["name"],
        email=row["email"],
        university=row.get("university"),
        academic_year=str(academic_year) if academic_year is not None else None,
    )


class ProfileStore:
    def __init__(self, url: str, key: str, transport=None):
        self.url = url.rstrip("/").removesuffix("/rest/v1") + "/rest/v1/student_profiles"
        self.key = key
        self.transport = transport

    def request(self, method: str, *, table="student_profiles", **kwargs):
        try:
            with httpx.Client(timeout=15, transport=self.transport) as client:
                response = client.request(
                    method,
                    self.url.rsplit("/", 1)[0] + "/" + table,
                    headers={
                        "apikey": self.key,
                        "Authorization": "Bearer " + self.key,
                        "Prefer": "return=representation",
                    },
                    **kwargs,
                )
            if response.is_error:
                try:
                    code = response.json().get("code")
                except ValueError:
                    code = None
                if method == "POST" and code == "23505":
                    raise HTTPException(409, "This email is already registered. Please log in.")
                if table == "opportunity_finder_state" and code in ("PGRST205", "42P01"):
                    logger.error("Opportunity Finder table is missing. Apply backend/migrations/004_opportunity_finder.sql in the Supabase SQL Editor, then retry.")
                    raise HTTPException(503, {
                        "code": "opportunity_storage_not_ready",
                        "message": "Opportunity Finder storage is not set up yet. Ask the project developer to finish database setup, then retry.",
                    })
                logger.warning("Database request failed for %s (status %s, code %s)", table, response.status_code, code)
                raise HTTPException(
                    503,
                    "Student profiles are temporarily unavailable. Please try again shortly.",
                )
            return response.json()
        except (httpx.HTTPError, ValueError):
            raise HTTPException(
                503,
                "Student profiles are temporarily unavailable. Please try again shortly.",
            ) from None

    def find(self, email: str) -> dict | None:
        rows = self.request(
            "GET",
            params={"select": PROFILE_COLUMNS, "email": "eq." + email, "limit": "1"},
        )
        return rows[0] if rows else None

    def create(self, data: RegisterRequest) -> dict:
        rows = self.request(
            "POST",
            params={"select": PROFILE_COLUMNS},
            json={
                "id": str(uuid4()),
                "name": data.full_name,
                "email": str(data.email),
                "university": data.university,
                "academic_year": data.academic_year,
            },
        )
        if not rows:
            raise HTTPException(
                503,
                "The profile could not be confirmed. Please try logging in before registering again.",
            )
        return rows[0]
