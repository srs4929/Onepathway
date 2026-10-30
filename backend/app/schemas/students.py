"""Validation and API contracts for student profiles."""
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: EmailStr = Field(max_length=254)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value):
        return value.strip().lower() if isinstance(value, str) else value


class RegisterRequest(LoginRequest):
    full_name: str = Field(min_length=1, max_length=150)
    university: str | None = Field(default=None, max_length=200)
    academic_year: str | None = Field(default=None, max_length=50)

    @field_validator("full_name", "university", "academic_year", mode="before")
    @classmethod
    def trim_text(cls, value):
        if isinstance(value, str):
            return value.strip() or None
        return value


class StudentProfile(BaseModel):
    id: UUID
    full_name: str
    email: EmailStr
    university: str | None = None
    academic_year: str | None = None


