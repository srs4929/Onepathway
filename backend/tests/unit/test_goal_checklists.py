"""Milestone checklists use existing plan JSON; checklist changes update milestone status automatically."""
import copy
import unittest
from datetime import timedelta
from uuid import UUID, uuid4
from unittest.mock import patch
from fastapi.testclient import TestClient
from pydantic import ValidationError
from app.main import app
from app.api.dependencies import get_store
from app.schemas.goals import GoalInput,GoalPlan,PlanMilestone,AIGoalProposal,GenerateGoalRequest
from app.services.goals import generate
from app.services.goal_feasibility import today


class MemoryProfiles:
    """Supabase request boundary; exercise real goal routes/services/repository."""
    def __init__(self):self.student_id=str(uuid4());self.goals={};self.rows={};self.last_rpc=None
    def request(self,method,*,table="student_profiles",params=None,json=None):
        params=params or {}
        if table=="student_profiles":return [{"id":self.student_id}]
        if table=="goals":
            goal_id=params.get("id","").removeprefix("eq.")
            return [copy.deepcopy(v) for k,v in self.goals.items() if not goal_id or k==goal_id]
        if table=="milestones":return copy.deepcopy(self.rows.get(params["goal_id"].removeprefix("eq."),[]))
        if table=="rpc/onepath_save_goal":
            self.last_rpc=copy.deepcopy(json)
            goal_id=json["p_goal_id"] or str(uuid4())
            self.goals[goal_id]={**copy.deepcopy(json["p_goal"]),"id":goal_id,"student_id":self.student_id}
            self.rows[goal_id]=copy.deepcopy(json["p_milestones"])
            return goal_id
        raise AssertionError((method,table))


class GoalChecklistTests(unittest.TestCase):
    def setUp(self):
        self.profiles=MemoryProfiles()
        app.dependency_overrides[get_store]=lambda:self.profiles
        self.client=TestClient(app)
        self.input=GoalInput(entry="explore",topic="Public Speaking",outcome="project",specific_goal="Create and record a short presentation",skill_level="beginner",weekly_hours=5,target_deadline=today()+timedelta(weeks=8))
        self.plan=GoalPlan(title="Make a short presentation",description="Practise a short talk.",start_date=today(),completion_criteria=["Record a five minute presentation"],milestones=[
            PlanMilestone(title="Prepare your talk",description="Read a short guide. Write an introduction.",estimated_hours=3,deadline=self.input.target_deadline,completion_criteria=["Create an introduction with three main points"]),
            PlanMilestone(title="Record your talk",description="Practise the talk. Record one version.",estimated_hours=3,deadline=self.input.target_deadline,completion_criteria=["Record a five minute presentation"]),
        ])
    def tearDown(self):app.dependency_overrides.clear()
    def persist(self,input,plan,goal_id=None):
        result=self.client.post("/api/goals/save",json={"student_id":self.profiles.student_id,"goal_id":goal_id,"input":input,"plan":plan})
        self.assertEqual(result.status_code,201,result.text)
        return result.json()
    def reload(self,goal):
        result=self.client.get(f"/api/goals/students/{self.profiles.student_id}/{goal['goal_id']}")
        self.assertEqual(result.status_code,200,result.text);return result.json()

    def test_check_uncheck_reload_and_automatic_milestone_completion(self):
        goal=self.persist(self.input.model_dump(mode="json"),self.plan.model_dump(mode="json"))
        tasks=goal["plan"]["milestones"][0]["tasks"]
        self.assertEqual(len(tasks),2)
        for task in tasks:task["completed"]=True
        goal=self.persist(goal["input"],goal["plan"],goal["goal_id"])
        restored=self.reload(goal)
        self.assertTrue(all(t["completed"] for t in restored["plan"]["milestones"][0]["tasks"]))
        self.assertTrue(restored["plan"]["milestones"][0]["completed"])
        self.assertEqual(restored["plan"]["milestones"][0]["status"],"completed")
        self.assertEqual(restored["progress"]["completed"],1)
        rpc=self.profiles.last_rpc
        self.assertTrue(rpc["p_goal"]["plan_data"]["plan"]["milestones"][0]["tasks"][0]["completed"])
        self.assertTrue(rpc["p_milestones"][0]["completed"])
        restored["plan"]["milestones"][0]["status"]="completed"
        restored=self.persist(restored["input"],restored["plan"],restored["goal_id"])
        self.assertEqual(restored["progress"]["completed"],1)
        restored["plan"]["milestones"][0]["tasks"][0]["completed"]=False
        restored=self.persist(restored["input"],restored["plan"],restored["goal_id"])
        restored=self.reload(restored)
        self.assertFalse(restored["plan"]["milestones"][0]["tasks"][0]["completed"])
        self.assertFalse(restored["plan"]["milestones"][0]["completed"])
        self.assertEqual(restored["plan"]["milestones"][0]["status"],"in_progress")
        self.assertEqual(restored["progress"]["completed"],0)
        for task in restored["plan"]["milestones"][0]["tasks"]:task["completed"]=False
        restored=self.persist(restored["input"],restored["plan"],restored["goal_id"])
        self.assertEqual(self.reload(restored)["plan"]["milestones"][0]["status"],"pending")
        for milestone in restored["plan"]["milestones"]:
            for task in milestone["tasks"]:task["completed"]=True
        restored=self.persist(restored["input"],restored["plan"],restored["goal_id"])
        self.assertEqual(restored["status"],"completed")
        self.assertEqual(restored["progress"]["percentage"],100)

    def test_previously_checked_tasks_override_stale_saved_status_on_load(self):
        goal=self.persist(self.input.model_dump(mode="json"),self.plan.model_dump(mode="json"))
        raw=self.profiles.goals[goal["goal_id"]]["plan_data"]["plan"]["milestones"][0]
        for task in raw["tasks"]:task["completed"]=True
        # Simulate a checklist completed with the previous independent-status implementation.
        self.assertFalse(self.profiles.rows[goal["goal_id"]][0]["completed"])
        restored=self.reload(goal)
        self.assertTrue(restored["plan"]["milestones"][0]["completed"])
        self.assertEqual(restored["plan"]["milestones"][0]["status"],"completed")
        self.assertEqual(restored["progress"]["completed"],1)
        self.assertEqual(restored["progress"]["percentage"],50)
        saved=self.persist(restored["input"],restored["plan"],restored["goal_id"])
        self.assertTrue(self.profiles.rows[saved["goal_id"]][0]["completed"])
        for task in raw["tasks"]:task["completed"]=False

    def test_old_paragraph_goals_get_stable_tasks_without_rewriting_history(self):
        goal=self.persist(self.input.model_dump(mode="json"),self.plan.model_dump(mode="json"))
        for m in self.profiles.goals[goal["goal_id"]]["plan_data"]["plan"]["milestones"]:m.pop("tasks")
        first=self.reload(goal);second=self.reload(goal)
        self.assertEqual(first["plan"]["milestones"][0]["tasks"],second["plan"]["milestones"][0]["tasks"])
        self.assertEqual([t["title"] for t in first["plan"]["milestones"][0]["tasks"]],["Read a short guide.","Write an introduction."])
        self.assertNotIn("tasks",self.profiles.goals[goal["goal_id"]]["plan_data"]["plan"]["milestones"][0])
        self.assertEqual(first["plan"]["milestones"][0]["completion_criteria"],["Create an introduction with three main points"])
        first["plan"]["milestones"][0]["tasks"][0]["completed"]=True
        saved=self.persist(first["input"],first["plan"],first["goal_id"])
        self.assertEqual(self.reload(saved)["plan"]["milestones"][0]["tasks"],saved["plan"]["milestones"][0]["tasks"])

    def test_task_validation_and_legacy_status_are_separate(self):
        raw=self.plan.milestones[0].model_dump(mode="json")
        raw["tasks"][1]["id"]=raw["tasks"][0]["id"]
        with self.assertRaises(ValidationError):PlanMilestone.model_validate(raw)
        raw=self.plan.milestones[0].model_dump(mode="json");raw["tasks"][0]["title"]="   "
        with self.assertRaises(ValidationError):PlanMilestone.model_validate(raw)
        raw.pop("tasks");raw["status"]="completed"
        legacy=PlanMilestone.model_validate(raw)
        self.assertTrue(legacy.completed)
        self.assertTrue(all(not task.completed for task in legacy.tasks))

    def test_ai_schema_requires_structured_tasks_and_server_starts_them_unchecked(self):
        proposal={"title":self.plan.title,"description":self.plan.description,"completion_criteria":self.plan.completion_criteria,"assumptions":[],"milestones":[{**m.model_dump(mode="json",exclude={"id","status","completed","tasks"}),"tasks":[{"title":task.title} for task in m.tasks]} for m in self.plan.milestones]}
        ai=AIGoalProposal.model_validate(proposal)
        with patch("app.services.goals.AIService.run",return_value=(ai,{"provider":"groq","mode":"AI-enhanced"})),patch("app.services.goals.apply_resources"):
            result=generate(GenerateGoalRequest(input=self.input))
        self.assertTrue(all(not t["completed"] and UUID(t["id"]) for m in result["plan"]["milestones"] for t in m["tasks"]))
        del proposal["milestones"][0]["tasks"]
        with self.assertRaises(ValidationError):AIGoalProposal.model_validate(proposal)

    def test_legacy_numbered_actions_do_not_become_number_only_tasks(self):
        milestone=PlanMilestone(title="Practise a talk",description="1. Read a short guide, e.g. a sample introduction.\n2. Write three points and record a practice talk.",estimated_hours=2)
        titles=[task.title for task in milestone.tasks]
        self.assertEqual(titles,["Read a short guide, e.g. a sample introduction.","Write three points and record a practice talk."])
        self.assertTrue(all(not task.completed for task in milestone.tasks))

    def test_compound_actions_stay_together_and_explicit_tasks_keep_identity(self):
        for description in ("Train and test a basic classifier.", "Compare precision and recall before choosing a model."):
            step = PlanMilestone(title="Practise evaluation", description=description, estimated_hours=2)
            self.assertEqual([task.title for task in step.tasks], [description])
        raw = self.plan.model_dump(mode="json")
        task = raw["milestones"][0]["tasks"][0]
        task["title"] = "Train and test a basic classifier. Review its confusion matrix."
        task["completed"] = True
        saved = self.persist(self.input.model_dump(mode="json"), raw)
        reloaded = self.reload(saved)
        self.assertEqual(reloaded["plan"]["milestones"][0]["tasks"][0], task)
        self.assertEqual(len(reloaded["plan"]["milestones"][0]["tasks"]), len(raw["milestones"][0]["tasks"]))
