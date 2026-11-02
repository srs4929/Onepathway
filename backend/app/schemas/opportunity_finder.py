"""Strict, evidence-linked participation pathway contracts."""
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator

class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

class Preparation(StrictModel):
    skill: str = Field(min_length=1, max_length=100, description="Exact missing skill name, copied verbatim from required_skills.")
    why: str = Field(min_length=1, max_length=300)
    practice: str = Field(min_length=1, max_length=400)
    hours: int = Field(ge=1, le=12)

class Pathway(StrictModel):
    title: str = Field(min_length=8, max_length=140)
    involves: str = Field(min_length=20, max_length=700)
    relevance: str = Field(min_length=20, max_length=700)
    evidence_ids: list[str] = Field(min_length=1, max_length=6)
    # Existing capabilities are rendered from server evidence, never AI prose.
    brings_ids: list[str] = Field(max_length=6)
    required_skills: list[str] = Field(max_length=6, description="All prerequisites. Use exact supplied capability values for existing skills. Every other item must match one preparation.skill verbatim. Empty when no skills are required.")
    preparation: list[Preparation] = Field(max_length=2, description="Exactly the required_skills not present in supplied capability evidence, using identical skill names. Empty for Ready now.")
    get_started: list[str] = Field(min_length=1, max_length=4)
    first_move: str = Field(min_length=10, max_length=400)
    gains: list[str] = Field(min_length=1, max_length=5)
    readiness: Literal["Ready now", "A small step away"]

    @model_validator(mode="after")
    def readiness_matches_preparation(self):
        for values in (self.evidence_ids, self.brings_ids, self.required_skills, self.get_started, self.gains):
            if any(not v.strip() or len(v) > 600 for v in values):
                raise ValueError("List entries must be nonempty and concise")
            if len({v.strip().casefold() for v in values}) != len(values):
                raise ValueError("List entries must be distinct")
        if len({p.skill.casefold() for p in self.preparation}) != len(self.preparation):
            raise ValueError("Missing preparation skills must be distinct")
        if (self.readiness == "A small step away") != bool(self.preparation):
            raise ValueError("Readiness must reflect specific preparation")
        if sum(p.hours for p in self.preparation) > 12:
            raise ValueError("Preparation must remain small")
        return self

class PathwayBatch(StrictModel):
    recommendations: list[Pathway] = Field(max_length=5)
