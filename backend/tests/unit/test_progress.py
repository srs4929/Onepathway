"""Progress and recovery regression tests through real routes and persistence boundary."""
import copy
import threading
import unittest
from datetime import timedelta
from uuid import uuid4
from unittest.mock import patch
from fastapi import HTTPException
from pydantic import ValidationError
from app.repositories.goals import GoalStore
from app.schemas.progress import Difficulty, RecoveryPlan, RecoveryProposal
from app.services.progress import tracking, validate_plan, GOAL_LOCK, fingerprint
from app.services.goal_feasibility import today
from tests.unit import test_goal_checklists as checklist_tests

class ProgressTests(checklist_tests.GoalChecklistTests):
    def setUp(self):
        super().setUp()
        self.goal=self.persist(self.input.model_dump(mode="json"), self.plan.model_dump(mode="json"))
        self.base=f"/api/goals/students/{self.profiles.student_id}/{self.goal['goal_id']}/progress"

    def get(self):
        result=self.client.get(self.base)
        self.assertEqual(result.status_code,200,result.text)
        return result.json()

    def report(self,kind="time",description=""):
        result=self.client.post(self.base+"/difficulty",json={"kind":kind,"description":description})
        self.assertEqual(result.status_code,200,result.text)
        return result.json()

    def proposal(self):
        milestones=copy.deepcopy(self.goal["plan"]["milestones"])
        for m in milestones:m["deadline"]=(today()+timedelta(weeks=9)).isoformat()
        return RecoveryProposal.model_validate({"understanding":"You need more time while practising your talk.",
            "adjustments":[{"title":"Allow more time","explanation":"Keep the work and spread it out.","affected_milestones":[milestones[0]["id"]],"proposed_changes":"Extend the deadlines.","reason":"Time is limited.","workload_impact":"Same estimated workload."}],
            "trade_offs":["The recording will be ready later."],"cautions":["Estimates may change."],
            "proposed_plan":{"deadline":(today()+timedelta(weeks=10)).isoformat(),"milestones":milestones}})

    def generate(self):
        with patch("app.services.progress.AIService.run",return_value=(self.proposal(),{"provider":"gemini"})) as ai:
            result=self.client.post(self.base+"/suggestions",json={})
        self.assertEqual(result.status_code,200,result.text)
        self.assertEqual(ai.call_count,1)
        self.assertTrue(ai.call_args.kwargs["single_fallback"])
        self.assertNotIn("email",str(ai.call_args))
        return result.json()

    def test_actual_progress_explicit_completion_and_remaining_work(self):
        data=self.get();self.assertEqual(data["summary"]["percentage"],0)
        goal=self.reload(self.goal)
        first=goal["plan"]["milestones"][0]
        first["tasks"][0]["completed"]=True
        self.persist(goal["input"],goal["plan"],goal["goal_id"])
        self.assertEqual(self.get()["summary"]["percentage"],25)
        self.assertEqual(self.reload(goal)["progress"]["percentage"],25)
        first["tasks"][0]["completed"]=False
        self.persist(goal["input"],goal["plan"],goal["goal_id"])
        self.assertEqual(self.get()["summary"]["percentage"],0)
        for t in first["tasks"]:t["completed"]=True
        self.persist(goal["input"],goal["plan"],goal["goal_id"])
        data=self.get();self.assertEqual(data["summary"]["completed_tasks"],2)
        self.assertEqual(data["summary"]["completed_milestones"],1)
        self.assertEqual(data["summary"]["percentage"],50)
        self.assertEqual(data["summary"]["remaining_estimated_hours"],3)
        first["status"]="completed"
        self.persist(goal["input"],goal["plan"],goal["goal_id"])
        data=self.get();self.assertEqual(data["summary"]["percentage"],50)
        self.assertEqual(data["summary"]["remaining_estimated_hours"],3)
        self.assertIn(first["id"],data["goal"]["recovery_data"]["completion_timestamps"])

    def test_each_task_counts_equally_across_unequal_milestones(self):
        from app.schemas.goals import MilestoneTask
        from app.services.goal_progress import summarize
        plan=self.plan.model_copy(deep=True)
        plan.milestones[1].tasks.extend([MilestoneTask(title="Practise an example"),MilestoneTask(title="Review the recording")])
        plan.milestones[0].tasks[0].completed=True
        self.assertEqual(summarize(plan)["percentage"],16.7)
        plan.milestones[0].completed=True
        self.assertEqual(summarize(plan)["percentage"],16.7)
        plan.milestones[0].completed=False
        plan.milestones[0].tasks[0].completed=False
        plan.milestones[1].tasks[0].completed=True
        self.assertEqual(summarize(plan)["percentage"],16.7)
        for milestone in plan.milestones:
            for task in milestone.tasks:task.completed=True
        self.assertEqual(summarize(plan)["percentage"],100)
        self.assertEqual(summarize(plan)["completed"],0)

    def test_problem_detection_and_capacity(self):
        goal=copy.deepcopy(self.goal)
        goal["plan"]["start_date"]=(today()-timedelta(days=10)).isoformat()
        goal["plan"]["milestones"][0]["deadline"]=(today()-timedelta(days=1)).isoformat()
        goal["plan"]["milestones"][1]["deadline"]=(today()+timedelta(days=3)).isoformat()
        goal["input"]["weekly_hours"]=1
        state=tracking(goal)
        self.assertEqual(state["milestones"][0]["display_status"],"Overdue")
        self.assertTrue({"overdue","upcoming","schedule","capacity"}.issubset({w["kind"] for w in state["warnings"]}))
        goal["plan"]["milestones"][0].update(completed=True,status="completed")
        self.assertNotIn("overdue",[w["kind"] for w in tracking(goal)["warnings"]])

    def test_all_difficulties_persist_without_ai_and_keep_plan(self):
        with patch("app.services.progress.AIService.run") as ai:
            for kind in ("time","difficult","interest","priorities","other"):
                self.report(kind,"My exams are close.")
                self.assertEqual(self.get()["difficulty"]["description"],"My exams are close.")
                self.assertEqual(self.get()["goal"]["plan"],self.goal["plan"])
            ai.assert_not_called()
        self.assertEqual(self.client.post(self.base+"/difficulty",json={"kind":"other"}).status_code,422)

    def test_cache_reload_rejection_and_regeneration(self):
        self.report();state=self.generate();before=self.reload(self.goal)["plan"]
        self.assertEqual(self.get()["suggestion"]["id"],state["suggestion"]["id"])
        with patch("app.services.progress.AIService.run") as ai:
            repeated=self.client.post(self.base+"/suggestions",json={})
            self.assertEqual(repeated.status_code,200);ai.assert_not_called()
        result=self.client.post(self.base+"/reject",json={"suggestion_id":state["suggestion"]["id"]})
        self.assertEqual(result.status_code,200,result.text)
        self.assertIsNone(self.get()["suggestion"])
        self.assertEqual(self.reload(self.goal)["plan"],before)
        self.assertEqual(self.reload(self.goal)["recovery_data"]["suggestion"]["status"],"rejected")

    def test_stale_suggestions_after_check_and_difficulty_change(self):
        self.report();state=self.generate()
        goal=self.reload(self.goal);goal["plan"]["milestones"][0]["tasks"][0]["completed"]=True
        self.persist(goal["input"],goal["plan"],goal["goal_id"])
        self.assertIsNone(self.get()["suggestion"])
        self.assertEqual(self.client.post(self.base+"/accept",json={"suggestion_id":state["suggestion"]["id"]}).status_code,409)
        self.report("interest");self.assertIsNone(self.get()["suggestion"])

    def test_failure_never_saves_a_plan_and_retry_is_explicit(self):
        self.report();before=self.reload(self.goal)
        with patch("app.services.progress.AIService.run",return_value=(None,{"provider":"none"})) as ai:
            result=self.client.post(self.base+"/suggestions",json={})
            self.assertEqual(result.status_code,503);self.assertEqual(ai.call_count,1)
        self.assertEqual(self.reload(self.goal)["plan"],before["plan"])
        self.assertIsNone(self.get()["suggestion"])

    def test_validation_acceptance_and_history(self):
        self.report();state=self.generate();sid=state["suggestion"]["id"]
        proposal=state["suggestion"]["proposal"]["proposed_plan"]
        proposal["milestones"][0]["estimated_hours"]=2
        payload={"suggestion_id":sid,"proposed_plan":proposal}
        validated=self.client.post(self.base+"/validate",json=payload)
        self.assertTrue(validated.json()["valid"],validated.text)
        self.assertEqual(self.reload(self.goal)["plan"],self.goal["plan"])
        accepted=self.client.post(self.base+"/accept",json=payload)
        self.assertEqual(accepted.status_code,200,accepted.text)
        saved=self.reload(self.goal)
        self.assertEqual(saved["plan"]["milestones"][0]["estimated_hours"],2)
        self.assertEqual(saved["input"]["target_deadline"],proposal["deadline"])
        self.assertIn("before",saved["recovery_data"]["suggestion"])
        self.assertEqual(self.client.post(self.base+"/accept",json=payload).status_code,409)

    def test_validation_rejects_bad_dates_hours_capacity_and_changed_completion(self):
        goal=copy.deepcopy(self.goal)
        proposed=self.proposal().proposed_plan
        proposed.milestones[0].deadline=today()-timedelta(days=1)
        self.assertFalse(validate_plan(goal,proposed)["valid"])
        raw=self.proposal().proposed_plan.model_dump(mode="json")
        for bad in (-1,0,float("nan"),float("inf")):
            raw["milestones"][0]["estimated_hours"]=bad
            with self.assertRaises(ValidationError):RecoveryPlan.model_validate(raw)
        proposed=self.proposal().proposed_plan
        proposed.milestones[0].estimated_hours=1000
        self.assertFalse(validate_plan(goal,proposed)["valid"])
        proposed=self.proposal().proposed_plan;proposed.milestones[0].status="completed";proposed.milestones[0].completed=True
        with self.assertRaises(HTTPException):validate_plan(goal,proposed)

    def test_completed_work_preserved_and_no_duplicate_or_moved_tasks(self):
        goal=copy.deepcopy(self.goal)
        goal["plan"]["milestones"][0]["tasks"][0]["completed"]=True
        proposed=RecoveryPlan(deadline=self.input.target_deadline,milestones=GoalPlanForTest(goal))
        self.assertTrue(validate_plan(goal,proposed)["valid"])
        proposed.milestones[0].tasks[0].title="Replace previous work"
        with self.assertRaises(HTTPException):validate_plan(goal,proposed)
        proposed=RecoveryPlan(deadline=self.input.target_deadline,milestones=GoalPlanForTest(goal))
        proposed.milestones[1].tasks.append(proposed.milestones[0].tasks[0].model_copy())
        with self.assertRaises(HTTPException):validate_plan(goal,proposed)
        goal["plan"]["milestones"][0].update(status="completed",completed=True)
        proposed=RecoveryPlan(deadline=self.input.target_deadline,milestones=GoalPlanForTest(goal))
        proposed.milestones[0].estimated_hours=1
        with self.assertRaises(HTTPException):validate_plan(goal,proposed)

    def test_duplicate_generation_lock(self):
        entered=threading.Event();release=threading.Event()
        def hold():
            with GOAL_LOCK:entered.set();release.wait(5)
        worker=threading.Thread(target=hold);worker.start();entered.wait(5)
        try:
            result=self.client.post(self.base+"/suggestions",json={})
            self.assertEqual(result.status_code,409,result.text)
        finally:release.set();worker.join()

    def test_missing_goal_ownership(self):
        result=self.client.get(self.base.replace(self.goal["goal_id"],str(uuid4())))
        self.assertEqual(result.status_code,404)
        original=self.profiles.request
        def owned_request(method, **kwargs):
            if kwargs.get("table")=="goals" and kwargs.get("params",{}).get("student_id")!="eq."+self.profiles.student_id:
                return []
            return original(method, **kwargs)
        self.profiles.request=owned_request
        other=self.base.replace(self.profiles.student_id,str(uuid4()))
        self.assertEqual(self.client.get(other).status_code,404)
        for operation,payload in (("difficulty",{"kind":"time"}),("suggestions",{}),("accept",{"suggestion_id":str(uuid4())})):
            self.assertEqual(self.client.post(other+"/"+operation,json=payload).status_code,404)

    def test_buffer_status(self):
        goal=copy.deepcopy(self.goal)
        goal["input"]["weekly_hours"]=1;goal["input"]["target_deadline"]=(today()+timedelta(weeks=6)).isoformat()
        for m in goal["plan"]["milestones"]:m["deadline"]=goal["input"]["target_deadline"]
        self.assertEqual(tracking(goal)["feasibility"]["status"],"Feasible with adjustments")

def GoalPlanForTest(goal):
    from app.schemas.goals import GoalPlan
    return GoalPlan.model_validate(goal["plan"]).milestones

class RecoveryProviderTests(unittest.TestCase):
    def setUp(self):
        from app.services.ai import COOLDOWNS
        COOLDOWNS.clear()

    def test_one_primary_one_fallback_and_malformed_output(self):
        from app.services.ai import AIService
        import httpx
        from app.schemas.progress import Difficulty
        config={"GEMINI_API_KEY":"test", "GROQ_API_KEY":"test", "GEMINI_MODEL":"primary", "GROQ_MODEL":"fallback", "GROQ_FALLBACK_MODEL":"extra", "AI_TIMEOUT_SECONDS":"1"}
        scenarios=[("valid", "valid", 1, True), ("failure", "valid", 2, True), ("malformed", "valid", 2, True), ("failure", "failure", 2, False), ("malformed", "malformed", 2, False)]
        for primary,fallback,count,success in scenarios:
            calls=[]
            def handler(request):
                calls.append(request)
                mode=primary if "googleapis" in request.url.host else fallback
                if mode=="failure":return httpx.Response(500,json={"error":"unavailable"})
                content='{"kind":"time","description":"Exams"}' if mode=="valid" else '{bad JSON'
                if "googleapis" in request.url.host:
                    return httpx.Response(200,json={"candidates":[{"content":{"parts":[{"text":content}]}}]})
                return httpx.Response(200,json={"choices":[{"message":{"content":content}}]})
            with patch("app.services.ai.ai_settings",return_value=config):
                result,_=AIService(httpx.MockTransport(handler)).run("recovery",{},response_model=Difficulty,single_fallback=True)
            self.assertEqual(len(calls),count)
            self.assertEqual(result is not None,success)
