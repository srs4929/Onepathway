"""Verified catalog records and student-owned opportunity choices."""
from datetime import date, datetime
from typing import Literal
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field, HttpUrl, AwareDatetime, model_validator

Category = Literal["internship", "research", "competition", "project", "open_source", "volunteering", "course"]

class Requirement(BaseModel):
    model_config = ConfigDict(extra="forbid")
    field: Literal["university", "academic_year", "academic_background", "experience"]
    allowed_values: list[str] = Field(min_length=1)
    description: str = Field(min_length=1)

class Opportunity(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    id: UUID
    title: str = Field(min_length=1, max_length=200)
    organization: str = Field(min_length=1, max_length=200)
    category: Category
    description: str = Field(min_length=1, max_length=2000)
    participant_work: str = Field(min_length=1, max_length=2000)
    required_skills: list[str] = []
    preferred_skills: list[str] = []
    eligibility_requirements: list[str] = []
    eligibility_rules: list[Requirement] = []
    manual_checks: list[str] = []
    academic_year_requirements: str | None = None
    experience_requirements: str | None = None
    skills_to_gain: list[str] = []
    preparation: list[str] = []
    tags: list[str] = Field(min_length=1)
    experience_tags: list[str] = []
    exploration_tags: list[str] = []
    deadline_at: AwareDatetime | None = None
    start_date: date | None = None
    end_date: date | None = None
    duration: str | None = None
    application_url: HttpUrl | None = None
    application_open: bool = False
    source_url: HttpUrl
    source_type: Literal["official_organization", "official_university", "official_competition", "official_repository", "official_application_portal"]
    verification_status: Literal["verified", "unverified"] = "unverified"
    last_verified_on: date | None = None
    verification_valid_until: date | None = None
    verification_note: str = Field(min_length=1)
    status: Literal["open", "upcoming", "closed", "expired"]
    location: str | None = None
    work_mode: Literal["remote", "onsite", "hybrid"] | None = None

    @model_validator(mode="after")
    def validate_record(self):
        for url in [self.source_url, self.application_url]:
            if url and url.scheme != "https":
                raise ValueError("Official links must use HTTPS")
        if self.application_open and (self.status != "open" or not self.application_url):
            raise ValueError("Open applications need an open status and a verified link")
        if self.verification_status == "verified" and (not self.last_verified_on or not self.verification_valid_until):
            raise ValueError("Verified records need checked and review-by dates")
        if self.last_verified_on and self.verification_valid_until and self.verification_valid_until < self.last_verified_on:
            raise ValueError("Review-by date must follow verification")
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("End date must follow start date")
        return self

class DecisionInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    student_id: UUID
    opportunity_id: UUID
    decision: Literal["considered", "interested", "declined"]
    note: str = Field(default="", max_length=1000)
