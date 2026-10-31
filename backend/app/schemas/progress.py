"""Progress recovery contracts; goal editing retains its existing contracts."""
from datetime import date
from typing import Literal
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field, model_validator
from app.schemas.goals import PlanMilestone

class Difficulty(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    kind: Literal["time", "difficult", "interest", "priorities", "other"]
    description: str = Field(default="", max_length=1500)

    @model_validator(mode="after")
    def custom_description(self):
        if self.kind == "other" and not self.description:
            raise ValueError("Describe what is making progress difficult")
        return self

class Adjustment(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: str = Field(min_length=1, max_length=180)
    explanation: str = Field(min_length=1, max_length=1000)
    affected_milestones: list[UUID] = Field(min_length=1, max_length=12)
    proposed_changes: str = Field(min_length=1, max_length=1000)
    reason: str = Field(min_length=1, max_length=1000)
    workload_impact: str = Field(min_length=1, max_length=500)

class RecoveryPlan(BaseModel):
    model_config = ConfigDict(extra="forbid")
    deadline: date
    milestones: list[PlanMilestone] = Field(min_length=1, max_length=12)

class RecoveryProposal(BaseModel):
    model_config = ConfigDict(extra="forbid")
    understanding: str = Field(min_length=1, max_length=1500)
    adjustments: list[Adjustment] = Field(min_length=1, max_length=8)
    trade_offs: list[str] = Field(min_length=1, max_length=8)
    cautions: list[str] = Field(min_length=1, max_length=8)
    proposed_plan: RecoveryPlan

class ProposalAction(BaseModel):
    model_config = ConfigDict(extra="forbid")
    suggestion_id: UUID
    proposed_plan: RecoveryPlan | None = None
