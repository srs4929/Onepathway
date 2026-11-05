"""Progress recovery contracts; goal editing retains its existing contracts."""
from copy import deepcopy
from datetime import date
from typing import Literal
from uuid import UUID, uuid4
from pydantic import BaseModel, ConfigDict, Field, ValidationInfo, model_validator
from app.schemas.goals import PlanMilestone

class Difficulty(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    kind: Literal["time", "difficult", "interest", "priorities", "other"]
    description: str = Field(default="", max_length=1500)
    availability_confirmed: bool = False
    interest_focus: Literal["activity", "goal"] | None = None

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

    @model_validator(mode="before")
    @classmethod
    def assign_new_task_ids(cls, value, info: ValidationInfo):
        """Normalize only new AI tasks, never persisted identities or completion."""
        originals = (info.context or {}).get("original_milestones")
        if not originals or not isinstance(value, dict):
            return value
        value = deepcopy(value)
        source = {str(m["id"]): m for m in originals}
        known_ids = {str(t["id"]) for m in originals for t in m.get("tasks", [])}
        known_titles = {t["title"].strip().casefold() for m in originals for t in m.get("tasks", [])}
        plan = value.get("proposed_plan")
        if not isinstance(plan, dict):
            return value
        milestones = plan.get("milestones", [])
        if not isinstance(milestones, list):
            return value
        for milestone in milestones:
            if not isinstance(milestone, dict) or str(milestone.get("id")) not in source:
                continue  # The normal UUID/identity checks must reject unknown steps.
            tasks = milestone.get("tasks", [])
            if not isinstance(tasks, list):
                continue
            original = source[str(milestone["id"])]
            retained = {str(t.get("id")) for t in tasks if isinstance(t, dict)}
            all_existing_retained = all(str(t["id"]) in retained for t in original.get("tasks", []))
            for task in tasks:
                if not isinstance(task, dict) or str(task.get("id")) in known_ids:
                    continue
                if "id" not in task:
                    raise ValueError("Recovery task identity must be explicit")
                identifier = task["id"]
                # Older model placeholders are safe to replace only when every
                # original task in this step is still explicitly retained.
                if identifier is not None and not (isinstance(identifier, str) and all_existing_retained):
                    continue
                if original.get("completed") or task.get("completed") is not False:
                    raise ValueError("New recovery tasks must be unchecked and belong to unfinished steps")
                if not isinstance(task.get("title"), str) or task["title"].strip().casefold() in known_titles:
                    raise ValueError("Existing recovery tasks must retain their saved IDs")
                identifier = str(uuid4())
                while identifier in known_ids:
                    identifier = str(uuid4())
                task["id"] = identifier
                known_ids.add(identifier)
        return value

class ProposalAction(BaseModel):
    model_config = ConfigDict(extra="forbid")
    suggestion_id: UUID
    proposed_plan: RecoveryPlan | None = None


class RecoveryProposalRejected(ValueError):
    """Fixed safe log message plus Python-owned feedback for the one fallback."""
    def __init__(self, reason, feedback):
        super().__init__(reason)
        self.feedback = feedback
