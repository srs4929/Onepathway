"""Validated contracts shared by Direction Finder and AI providers."""
from typing import Annotated, Literal
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Text = Annotated[str, StringConstraints(strip_whitespace=True, max_length=150)]
Notes = Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)]
Tags = Annotated[list[Text], Field(max_length=30)]


class SkillStatus(BaseModel):
    model_config = ConfigDict(extra="forbid")
    skill: Text
    status: Literal["can_do", "tried", "learn"]


class FinderProfile(BaseModel):
    model_config = ConfigDict(extra="forbid")
    academic_background: Text = ""
    academic_year: Text = ""
    curiosity_areas: list[Text] = Field(default_factory=list, max_length=5)
    preferred_activities: list[Text] = Field(default_factory=list, max_length=3)
    ranked_scenarios: list[Text] = Field(default_factory=list, max_length=3)
    scenario_mode: Literal["ranked", "equal", "none"] = "ranked"
    skill_statuses: list[SkillStatus] = Field(default_factory=list, max_length=30)
    experience_categories: list[Text] = Field(default_factory=list, max_length=8)
    work_preferences: list[Text] = Field(default_factory=list, max_length=2)
    subjects: Tags = []
    interests: Tags = []
    interests_text: Notes = ""
    skills: Tags = []
    skills_text: Notes = ""
    experiences: Tags = []
    experiences_text: Notes = ""
    enjoyed_activities: Tags = []
    disliked_activities: Tags = []
    activities_text: Notes = ""
    work_styles: Tags = []
    aspirations: Notes = ""
    uncertainties: Notes = ""
    available_hours: float | None = Field(default=None, ge=0, le=40)
    constraints: Tags = []
    constraints_text: Notes = ""

    @model_validator(mode="after")
    def validate_discovery(self):
        from app.knowledge.discovery import AREAS, ACTIVITIES, SCENARIOS, WORK_STYLES, EXPERIENCES
        for field, options in [("curiosity_areas",AREAS),("preferred_activities",ACTIVITIES),("ranked_scenarios",SCENARIOS),("work_preferences",WORK_STYLES),("experience_categories",EXPERIENCES)]:
            values=getattr(self,field)
            if len(values)!=len(set(values)) or any(value not in {row[0] for row in options} for value in values):
                raise ValueError("Unknown or repeated discovery choice: "+field)
            if "unsure" in values and len(values)>1:raise ValueError("Not sure cannot be combined with other choices")
        if self.scenario_mode=="none" and self.ranked_scenarios:raise ValueError("None of these cannot include scenario choices")
        if len({s.skill.lower() for s in self.skill_statuses})!=len(self.skill_statuses):raise ValueError("Each skill needs one status")
        return self


class RecommendRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    student_id: UUID | None = None
    profile: FinderProfile
    use_ai: bool = False  # Deprecated compatibility field; Direction Finder never calls AI.


class StudentAction(BaseModel):
    model_config = ConfigDict(extra="forbid")
    student_id: UUID
    direction_id: Text


class ExperimentPreviewRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    direction_id: Text
    experiment_id: Text
    available_hours: float = Field(gt=0, le=40)


class StartExperimentRequest(StudentAction):
    experiment_id: Text
    available_hours: float | None = Field(default=None, gt=0, le=40)


class Evidence(BaseModel):
    field: str
    answer: str
    matched_tag: str
    criterion: str
    points: float
    relevance: float = 1
    priority: float = 1
    relation: str = "Direct match"
    interpretation: str = "Direct answer match"


class Recommendation(BaseModel):
    id: str
    domain: str
    name: str
    description: str
    match_level: str
    heuristic_points: float
    base_score: float
    dimension_scores: dict[str, float | None]
    effective_weights: dict[str, float]
    adjustments: dict[str, float]
    evidence_coverage: dict
    near_tie: bool = False
    criteria: dict[str, float]
    evidence: list[Evidence]
    why: list[str]
    strengths: list[str]
    skill_gaps: list[str]
    challenges: list[str]
    uncertainties: list[str]
    constraints: list[str]
    paths: list[dict]
    experiments: list[dict]
    reasoning: list[str]
    rank_reason: str
    provisional: bool
    matching_signals: list[str] = Field(default_factory=list)
    ai_explanation: str | None = None
    ai_evidence_quotes: list[str] = []


class FinderResult(BaseModel):
    best_match_id: str | None
    recommendations: list[Recommendation]
    follow_up_questions: list[str]
    profile_sufficient: bool
    ai_status: dict[str, str]
    score_notice: str
    persistence: dict[str, str]
    evidence_coverage: dict
    matching_stages: list[dict]


class GroundedFact(BaseModel):
    model_config = ConfigDict(extra="forbid")
    field: Literal["interests", "skills", "experiences", "work_styles", "enjoyed_activities", "aspirations", "uncertainties"]
    value: str
    source_field: str
    quote: str


class DirectionExplanation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    direction_id: str
    explanation: str
    evidence_quotes: list[str]


class AIResult(BaseModel):
    model_config = ConfigDict(extra="forbid")
    facts: list[GroundedFact] = Field(max_length=25)
    explanations: list[DirectionExplanation] = Field(max_length=5)
    ambiguities: list[str] = Field(max_length=5)
    reflection_summary: str
    reflection_questions: list[str] = Field(max_length=3)
