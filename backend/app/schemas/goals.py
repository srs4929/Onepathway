"""Goal inputs, editable plans and provider-neutral proposal contracts."""
import re
import textwrap
from datetime import date
from typing import Literal
from uuid import UUID, uuid4, uuid5, NAMESPACE_URL
from pydantic import BaseModel, ConfigDict, Field, model_validator, HttpUrl

Entry = Literal["saved_direction","explore","independent"]
Level = Literal["complete_beginner","beginner","intermediate","advanced","unsure"]
Outcome = Literal["fundamentals","skill","project","portfolio","experience","career_preparation","explore_fit","custom"]


class GoalInput(BaseModel):
    model_config = ConfigDict(extra="forbid",str_strip_whitespace=True)
    entry: Entry
    saved_direction_id: UUID | None = None
    topic: str = Field(default="",max_length=150)
    outcome: Outcome
    specific_goal: str = Field(min_length=5,max_length=1500)
    skill_level: Level
    weekly_hours: int | None = Field(default=None,ge=0,le=40)
    target_deadline: date | None = None
    duration_weeks: int | None = Field(default=None,ge=1,le=104)

    @model_validator(mode="after")
    def validate_entry(self):
        if self.entry=="saved_direction" and self.saved_direction_id is None:
            raise ValueError("Select one of your saved directions")
        if self.entry!="saved_direction" and self.saved_direction_id is not None:
            raise ValueError("Independent or exploratory goals cannot claim a saved-direction link")
        if self.entry=="explore" and not self.topic:
            raise ValueError("Enter a direction or skill to explore")
        if self.target_deadline is not None and self.duration_weeks is not None:
            raise ValueError("Choose a deadline or a duration, not both")
        return self


class MilestoneTask(BaseModel):
    model_config = ConfigDict(extra="forbid",str_strip_whitespace=True)
    id: UUID = Field(default_factory=uuid4)
    title: str = Field(min_length=1,max_length=500)
    completed: bool = False


def legacy_checklist(description, title, milestone_id):
    """Split old action text without inventing tasks or using completion criteria.

    Stable IDs keep checks attached to the same task when an old goal is read
    again. Original descriptions stay intact in the stored plan.
    """
    text=(description or title).strip()
    protected=text.replace("e.g.","e<dot>g<dot>").replace("i.e.","i<dot>e<dot>")
    protected=re.sub(r"(?m)^\s*(?:[-*\u2022]|\d+[.)])\s+","",protected)
    actions=r"write|create|read|watch|record|review|compare|test|try|build|design|collect|identify|list|prepare|practise|practice|revise|document|research|choose|draft|complete|find|solve|present|analyze|summarize"
    parts=re.split(r"\n+|(?<=[.!?;])\s+(?=[A-Z])|,?\s+and\s+(?=(?:"+actions+r")\b)",protected,flags=re.I)
    parts=[re.sub(r"^\s*(?:[-*\u2022]|\d+[.)])\s+","",part).replace("<dot>",".").strip() for part in parts]
    parts=[chunk for part in parts if part for chunk in textwrap.wrap(part,width=500,break_long_words=True,break_on_hyphens=False)]
    if len(parts)>30:parts=textwrap.wrap(text,width=500,break_long_words=True,break_on_hyphens=False)
    return [{"id":uuid5(NAMESPACE_URL,f"onepath-task:{milestone_id}:{index}:{part}"),"title":part,"completed":False} for index,part in enumerate(parts)]


class PlanMilestone(BaseModel):
    model_config = ConfigDict(extra="forbid",str_strip_whitespace=True)
    id: UUID = Field(default_factory=uuid4)
    title: str = Field(min_length=1,max_length=180)
    description: str = Field(default="",max_length=1500)
    tasks: list[MilestoneTask] = Field(default_factory=list,min_length=1,max_length=30)
    estimated_hours: int = Field(ge=1,le=1000)
    deadline: date | None = None
    completion_criteria: list[str] = Field(default_factory=list,max_length=8)
    resource_ids: list[str] = Field(default_factory=list,max_length=2)
    completed: bool = False
    status: Literal["pending","in_progress","completed"] = "pending"

    @model_validator(mode="before")
    @classmethod
    def sync_status(cls, value):
        if isinstance(value,dict):
            value=dict(value)
            if "tasks" not in value:
                milestone_id=value.setdefault("id",uuid4())
                value["tasks"]=legacy_checklist(value.get("description",""),value.get("title",""),milestone_id)
            if "status" not in value:value["status"]="completed" if value.get("completed") else "pending"
            value["completed"]=value["status"]=="completed"
        return value

    @model_validator(mode="after")
    def unique_tasks(self):
        if len({task.id for task in self.tasks})!=len(self.tasks):
            raise ValueError("Checklist task IDs must be unique within a milestone")
        return self


class GoalResource(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    title: str = Field(min_length=1,max_length=300)
    url: HttpUrl
    provider: str = Field(max_length=150)
    type: str = "Learning resource"
    usage: str = Field(min_length=1,max_length=600)
    verified_on: str
    verification_token: str


class GoalPlan(BaseModel):
    model_config = ConfigDict(extra="forbid",str_strip_whitespace=True)
    title: str = Field(min_length=1,max_length=180)
    description: str = Field(min_length=1,max_length=2500)
    resources: list[GoalResource] = Field(default_factory=list,max_length=2)
    resource_status: str = "Find two resources tailored to this goal."
    start_date: date
    completion_criteria: list[str] = Field(default_factory=list,max_length=8)
    milestones: list[PlanMilestone] = Field(min_length=1,max_length=12)
    assumptions: list[str] = Field(default_factory=list,max_length=8)

    @model_validator(mode="after")
    def unique_milestones(self):
        if len({milestone.id for milestone in self.milestones})!=len(self.milestones):
            raise ValueError("Milestone IDs must be unique")
        return self


class GenerateGoalRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    student_id: UUID | None = None
    input: GoalInput
    use_ai: bool = True


class ReviewGoalRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    student_id: UUID | None = None
    goal_id: UUID | None = None
    input: GoalInput
    plan: GoalPlan


class SaveGoalRequest(ReviewGoalRequest):
    student_id: UUID


class AIMilestoneTask(BaseModel):
    model_config = ConfigDict(extra="forbid",str_strip_whitespace=True)
    title: str = Field(min_length=1,max_length=500)


class AIMilestone(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: str = Field(min_length=1,max_length=180)
    description: str = Field(default="",max_length=500)
    tasks: list[AIMilestoneTask] = Field(min_length=1,max_length=12)
    estimated_hours: int = Field(ge=1,le=1000)
    deadline: date
    completion_criteria: list[str] = Field(min_length=1,max_length=6)
    resource_ids: list[str] = Field(max_length=2)


class AIGoalProposal(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: str = Field(min_length=1,max_length=180)
    description: str = Field(min_length=1,max_length=2500)
    completion_criteria: list[str] = Field(min_length=1,max_length=6)
    milestones: list[AIMilestone] = Field(min_length=2,max_length=8)
    assumptions: list[str] = Field(max_length=6)
