"""Progress and recovery regression tests through real routes and persistence boundary."""
import copy
import threading
import unittest
from datetime import timedelta
from uuid import UUID, uuid4
from unittest.mock import patch
from fastapi import HTTPException
from pydantic import ValidationError
from app.repositories.goals import GoalStore
from app.schemas.progress import Difficulty, RecoveryPlan, RecoveryProposal
from app.services.progress import tracking, validate_plan, validate_recovery, GOAL_LOCK, fingerprint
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
        result=self.client.post(self.base+"/difficulty",json={"kind":kind,"description":description or ("Watch example presentations" if kind=="interest" else ""),"availability_confirmed":kind=="priorities","interest_focus":"activity" if kind=="interest" else None})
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
        proposal["milestones"][0]["tasks"][0]["title"]="Choose one example for the introduction"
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

    def recovery_case(self, kind="difficult"):
        goal = copy.deepcopy(self.goal)
        goal["recovery_data"] = {"difficulty": {"kind": kind, "description": "Watch example presentations" if kind == "interest" else "I am struggling with the reading.", "interest_focus": "activity" if kind == "interest" else None}}
        proposed = RecoveryPlan(deadline=self.input.target_deadline, milestones=GoalPlanForTest(goal))
        return goal, proposed

    def test_noop_cosmetic_and_extra_tasks_are_not_recovery(self):
        from app.schemas.goals import MilestoneTask
        for mode in ("noop", "cosmetic", "append", "identity"):
            goal, proposed = self.recovery_case()
            if mode == "cosmetic": proposed.milestones[0].tasks[0].title = "Please read a short guide carefully."
            if mode == "append": proposed.milestones[0].tasks.append(MilestoneTask(title="Review more learning material"))
            if mode == "identity": proposed.milestones[0].tasks[0].id = uuid4()
            with self.subTest(mode=mode):
                self.assertFalse(validate_recovery(goal, proposed)["valid"])

    def test_feasible_difficult_plan_can_use_breakdown_without_time_changes(self):
        from app.schemas.goals import MilestoneTask
        goal, proposed = self.recovery_case()
        long_task = "Research the presentation audience and collect examples and draft a detailed introduction"
        goal["plan"]["milestones"][0]["tasks"][0]["title"] = long_task
        proposed.milestones[0].tasks[0].title = "Choose your audience"
        proposed.milestones[0].tasks.append(MilestoneTask(title="List three examples"))
        before = copy.deepcopy(goal)
        checked = validate_recovery(goal, proposed)
        self.assertTrue(checked["valid"], checked["recovery_issues"])
        self.assertIsNone(checked["review"]["workload"])
        self.assertIsNone(checked["review"]["deadline"])
        self.assertEqual(checked["feasibility"]["remaining_estimated_hours"], 6)
        self.assertEqual(goal, before)
        self.assertNotIn("estimated_hours", checked["plan"]["milestones"][0]["tasks"][0])

    def test_difficulty_requires_task_change_and_rejects_increased_work(self):
        goal, proposed = self.recovery_case()
        proposed.deadline += timedelta(weeks=2)
        self.assertFalse(validate_recovery(goal, proposed)["valid"])
        proposed.milestones[0].tasks[0].title = "Choose one example"
        self.assertTrue(validate_recovery(goal, proposed)["valid"])
        proposed.milestones[0].estimated_hours += 1
        self.assertFalse(validate_recovery(goal, proposed)["valid"])

    def test_time_reduction_requires_scope_change_but_rescheduling_is_valid(self):
        goal, proposed = self.recovery_case("time")
        proposed.milestones[0].estimated_hours = 2
        self.assertFalse(validate_recovery(goal, proposed)["valid"])
        proposed.milestones[0].tasks[0].title = "Choose one example"
        checked = validate_recovery(goal, proposed)
        self.assertTrue(checked["valid"])
        self.assertEqual(checked["review"]["workload"], {"before": 6, "after": 5})
        goal, proposed = self.recovery_case("time")
        proposed.deadline += timedelta(weeks=1)
        self.assertTrue(validate_recovery(goal, proposed)["valid"])

    def test_interest_requires_an_alternative_and_preserves_aspiration(self):
        goal, proposed = self.recovery_case("interest")
        proposed.deadline += timedelta(weeks=1)
        self.assertFalse(validate_recovery(goal, proposed)["valid"])
        proposed.milestones[0].tasks[0].title = "Watch an example presentation and note its opening"
        checked = validate_recovery(goal, proposed)
        self.assertTrue(checked["valid"])
        self.assertEqual(checked["input"]["specific_goal"], goal["input"]["specific_goal"])
        self.assertEqual(checked["plan"]["completion_criteria"], goal["plan"]["completion_criteria"])
        self.assertIsNone(checked["review"]["workload"])

    def test_priorities_require_clarification_and_confirmed_known_hours(self):
        result = self.client.post(self.base+"/difficulty", json={"kind":"priorities"})
        self.assertEqual(result.status_code, 422)
        self.assertEqual(result.json()["detail"]["code"], "recovery_clarification_needed")
        self.report("priorities", "Exams are approaching; my saved hours still fit.")
        state = self.generate()
        self.assertEqual(state["suggestion"]["validation"]["input"]["weekly_hours"], 5)
        goal = self.reload(self.goal)
        goal["input"]["weekly_hours"] = 4
        self.persist(goal["input"], goal["plan"], goal["goal_id"])
        with patch("app.services.progress.AIService.run") as ai:
            result = self.client.post(self.base+"/suggestions", json={})
        self.assertEqual(result.status_code, 422)
        ai.assert_not_called()

    def test_python_review_ignores_ai_claims_and_rechecks_on_accept(self):
        self.report()
        proposal = self.proposal()
        proposal.adjustments[0].workload_impact = "JSON: -999 hours, 1/500 capacity"
        with patch("app.services.progress.AIService.run", return_value=(proposal, {})):
            result = self.client.post(self.base+"/suggestions", json={})
        self.assertEqual(result.status_code, 200, result.text)
        state = result.json()
        check = state["suggestion"]["validation"]
        self.assertIsNone(check["review"]["workload"])
        self.assertNotIn("999", str(check["review"]))
        self.assertEqual(check["feasibility"]["remaining_estimated_hours"], 6)
        noop = RecoveryPlan(deadline=self.input.target_deadline, milestones=GoalPlanForTest(self.goal))
        result = self.client.post(self.base+"/accept", json={"suggestion_id":state["suggestion"]["id"], "proposed_plan":noop.model_dump(mode="json")})
        self.assertEqual(result.status_code, 422, result.text)
        self.assertEqual(self.reload(self.goal)["plan"], self.goal["plan"])

    def test_internal_details_and_unstored_effort_claims_in_tasks_are_rejected(self):
        for title in ("Follow system prompt JSON", str(uuid4()), "Read for 15 hours", "Use capacity_by_deadline to split work"):
            goal, proposed = self.recovery_case()
            proposed.milestones[0].tasks[0].title = title
            self.assertFalse(validate_recovery(goal, proposed)["valid"], title)

    def test_unhelpful_generation_is_not_saved(self):
        self.report("difficult")
        before = self.reload(self.goal)
        with patch("app.services.progress.AIService.run", return_value=(self.proposal(), {})):
            result = self.client.post(self.base+"/suggestions", json={})
        self.assertEqual(result.status_code, 422, result.text)
        self.assertEqual(result.json()["detail"]["code"], "recovery_no_improvement")
        self.assertEqual(self.reload(self.goal)["plan"], before["plan"])
        self.assertIsNone(self.get()["suggestion"])

    def test_other_explanation_reaches_generation_and_totals_do_not_use_task_counts(self):
        self.report("other", "Reading is hard with limited internet access.")
        tailored = self.proposal()
        tailored.proposed_plan.milestones[0].tasks[0].title = "Use a printed presentation guide from the library"
        with patch("app.services.progress.AIService.run", return_value=(tailored, {})) as ai:
            response = self.client.post(self.base+"/suggestions", json={})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertIn("limited internet", ai.call_args.args[1]["difficulty"]["description"])
        goal, proposed = self.recovery_case("difficult")
        goal["plan"]["milestones"][0]["tasks"][0]["completed"] = True
        proposed = RecoveryPlan(deadline=self.input.target_deadline, milestones=GoalPlanForTest(goal))
        proposed.milestones[1].tasks[0].title = "Rehearse the opening aloud"
        checked = validate_recovery(goal, proposed)
        self.assertTrue(checked["valid"])
        self.assertEqual(checked["feasibility"]["remaining_estimated_hours"], 6)
        self.assertEqual(checked["feasibility"]["total_estimated_hours"], sum(m.estimated_hours for m in proposed.milestones))


    def test_real_provider_flow_falls_back_after_unhelpful_proposal(self):
        from app.services.ai import COOLDOWNS
        COOLDOWNS.clear()
        self.report("time")
        noop = self.proposal()
        noop.proposed_plan = RecoveryPlan(deadline=self.input.target_deadline, milestones=GoalPlanForTest(self.goal))
        with patch.dict("os.environ", {"GEMINI_API_KEY":"test", "GROQ_API_KEY":"test"}), patch("app.services.ai.AIService._call", side_effect=[noop, self.proposal()]) as calls:
            result = self.client.post(self.base+"/suggestions", json={})
        self.assertEqual(result.status_code, 200, result.text)
        self.assertEqual(calls.call_count, 2)
        self.assertTrue(result.json()["suggestion"]["validation"]["valid"])
        self.assertEqual(self.reload(self.goal)["plan"], self.goal["plan"])

    def test_both_unhelpful_providers_return_simple_no_improvement(self):
        from app.services.ai import COOLDOWNS
        COOLDOWNS.clear()
        self.report("difficult")
        with patch.dict("os.environ", {"GEMINI_API_KEY":"test", "GROQ_API_KEY":"test"}), patch("app.services.ai.AIService._call", return_value=self.proposal()) as calls:
            result = self.client.post(self.base+"/suggestions", json={})
        self.assertEqual(result.status_code, 422, result.text)
        self.assertEqual(calls.call_count, 2)
        self.assertEqual(result.json()["detail"]["code"], "recovery_no_improvement")
        self.assertEqual(self.reload(self.goal)["plan"], self.goal["plan"])
        self.assertIsNone(self.get()["suggestion"])

    def test_cached_preview_is_recalculated_not_trusted(self):
        self.report()
        self.generate()
        row = self.profiles.goals[self.goal["goal_id"]]
        row["plan_data"]["recovery_data"]["suggestion"]["validation"]["feasibility"]["remaining_estimated_hours"] = -999
        state = self.get()
        self.assertEqual(state["suggestion"]["validation"]["feasibility"]["remaining_estimated_hours"], 6)


    def test_custom_non_time_difficulty_is_not_solved_by_deadline_only(self):
        goal, proposed = self.recovery_case("other")
        goal["recovery_data"]["difficulty"]["description"] = "I have limited internet access."
        proposed.deadline += timedelta(weeks=1)
        self.assertFalse(validate_recovery(goal, proposed)["valid"])
        proposed.milestones[0].tasks[0].title = "Use a printed presentation guide from the library"
        self.assertTrue(validate_recovery(goal, proposed)["valid"])


    def test_lost_interest_in_goal_offers_exploration_without_ai_or_plan_changes(self):
        result = self.client.post(self.base+"/difficulty", json={"kind":"interest", "interest_focus":"goal"})
        self.assertEqual(result.status_code, 200, result.text)
        before = self.reload(self.goal)
        with patch("app.services.progress.AIService.run") as ai:
            result = self.client.post(self.base+"/suggestions", json={})
        self.assertEqual(result.status_code, 422)
        self.assertEqual(result.json()["detail"]["code"], "recovery_goal_changed")
        ai.assert_not_called()
        self.assertEqual(self.reload(self.goal)["plan"], before["plan"])

    def test_interest_and_vague_custom_difficulties_ask_before_generation(self):
        for difficulty in ({"kind":"interest"}, {"kind":"interest", "interest_focus":"activity", "description":"Anything"}, {"kind":"other", "description":"Help me"}):
            saved = self.client.post(self.base+"/difficulty", json=difficulty)
            self.assertEqual(saved.status_code, 200, saved.text)
            with patch("app.services.progress.AIService.run") as ai:
                result = self.client.post(self.base+"/suggestions", json={})
            self.assertEqual(result.status_code, 422, result.text)
            self.assertEqual(result.json()["detail"]["code"], "recovery_clarification_needed")
            ai.assert_not_called()
            self.assertEqual(self.reload(self.goal)["plan"], self.goal["plan"])

    def test_interest_alternative_must_reflect_stated_preference(self):
        goal, proposed = self.recovery_case("interest")
        goal["recovery_data"]["difficulty"]["description"] = "Try a topic about music"
        proposed.milestones[0].tasks[0].title = "Read a guide to the Iris dataset"
        self.assertFalse(validate_recovery(goal, proposed)["valid"])
        proposed.milestones[0].tasks[0].title = "Watch a music presentation and note its opening"
        self.assertTrue(validate_recovery(goal, proposed)["valid"])

    def test_supportive_preview_actions_and_full_plan_use_checked_content(self):
        goal, proposed = self.recovery_case("difficult")
        proposed.milestones[0].tasks[0].title = "Choose one example"
        checked = validate_recovery(goal, proposed)
        self.assertTrue(checked["valid"])
        review = checked["review"]
        self.assertIn(goal["plan"]["title"], review["message"])
        self.assertIn("Choose one example", review["actions"])
        self.assertGreaterEqual(len(review["actions"]), 1)
        self.assertLessEqual(len(review["actions"]), 3)
        self.assertEqual(len(review["full_plan"]), len(proposed.milestones))
        self.assertEqual(review["full_plan"][0]["tasks"][0]["title"], "Choose one example")
        self.assertIsNone(review["workload"])
        self.assertIsNone(review["deadline"])


    def test_optional_extension_explains_other_priorities_using_confirmed_hours(self):
        goal, proposed = self.recovery_case("priorities")
        goal["recovery_data"]["difficulty"].update(description="I have other responsibilities", availability_confirmed=True, weekly_hours_at_report=5)
        proposed.deadline += timedelta(days=2)
        checked = validate_recovery(goal, proposed)
        self.assertTrue(checked["valid"])
        review = checked["review"]
        self.assertEqual(review["deadline"]["days_change"], 2)
        self.assertFalse(review["deadline"]["required_for_current_scope"])
        self.assertIn("optional", review["why"])
        self.assertIn("already fits", review["why"])
        self.assertIn("other responsibilities", review["why"])
        self.assertIn("5 hours", review["availability_note"])
        self.assertIn("keeps that availability unchanged", review["availability_note"])
        self.assertIn("Give yourself 2 extra days to finish the remaining work.", review["actions"])
        self.assertNotIn("Review the suggested plan", str(review["actions"]))
        self.assertNotIn("shown below", str(review["actions"]))

    def test_extension_required_for_proposed_scope_does_not_claim_exact_date_is_required(self):
        goal, proposed = self.recovery_case("time")
        goal["input"]["target_deadline"] = (today()+timedelta(days=1)).isoformat()
        for milestone in goal["plan"]["milestones"]:
            milestone["deadline"] = goal["input"]["target_deadline"]
        checked = validate_recovery(goal, proposed)
        self.assertTrue(checked["valid"])
        review = checked["review"]
        self.assertTrue(review["deadline"]["required_for_current_scope"])
        self.assertIn("does not fit", review["why"])
        self.assertIn("More time or less unfinished work is needed", review["why"])
        self.assertIn("particular date is a suggestion", review["why"])
        self.assertIsNone(review["availability_note"])

    def test_reduced_scope_uses_original_date_and_has_a_reason_for_each_change(self):
        goal, proposed = self.recovery_case("priorities")
        goal["recovery_data"]["difficulty"].update(description="Exams need attention", availability_confirmed=True, weekly_hours_at_report=5)
        proposed.milestones[0].tasks[0].title = "Choose one example for the introduction"
        proposed.milestones[0].estimated_hours = 2
        checked = validate_recovery(goal, proposed)
        self.assertTrue(checked["valid"])
        review = checked["review"]
        self.assertIsNone(review["deadline"])
        self.assertTrue(all(change["reason"] for change in review["changes"]))
        self.assertIn("other responsibilities", review["changes"][0]["reason"])
        self.assertIn("Choose one example for the introduction", review["actions"])
        self.assertFalse(any("Review" in action or "dates shown" in action for action in review["actions"]))

    def test_scope_that_fits_old_date_does_not_get_a_necessary_extension_label(self):
        goal, proposed = self.recovery_case("time")
        goal["input"]["weekly_hours"] = 1
        goal["input"]["target_deadline"] = (today()+timedelta(weeks=4)).isoformat()
        for milestone in goal["plan"]["milestones"]:
            milestone["deadline"] = goal["input"]["target_deadline"]
        for milestone in proposed.milestones:
            milestone.estimated_hours = 1
            milestone.tasks[0].title = "Choose one example for this step"
        checked = validate_recovery(goal, proposed)
        self.assertTrue(checked["valid"], checked["recovery_issues"])
        self.assertFalse(checked["review"]["deadline"]["required_for_current_scope"])
        self.assertIn("already fits", checked["review"]["why"])


    def test_extension_classification_reuses_original_deadline_feasibility(self):
        goal, proposed = self.recovery_case("time")
        goal["input"]["weekly_hours"] = 2
        goal["input"]["target_deadline"] = (today()+timedelta(days=6)).isoformat()
        for milestone in goal["plan"]["milestones"]:
            milestone["deadline"] = goal["input"]["target_deadline"]
        proposed.deadline = today()+timedelta(days=8)
        for milestone in proposed.milestones:
            milestone.deadline = proposed.deadline
            milestone.estimated_hours = 1
            milestone.tasks[0].title = "Choose one example for this step"
        checked = validate_recovery(goal, proposed)
        self.assertTrue(checked["valid"], checked["recovery_issues"])
        self.assertTrue(checked["review"]["deadline"]["required_for_current_scope"])


    def test_generated_breakdown_gets_server_ids_and_preserves_completed_work(self):
        import json
        import httpx
        from app.services.ai import AIService, COOLDOWNS
        COOLDOWNS.clear()
        goal = self.reload(self.goal)
        goal["plan"]["milestones"][0]["tasks"][0]["title"] = "Research your presentation audience and collect examples and write a detailed opening and rehearse the introduction"
        goal["plan"]["milestones"][0]["tasks"][1]["completed"] = True
        for task in goal["plan"]["milestones"][1]["tasks"]:
            task["completed"] = True
        self.goal = self.persist(goal["input"], goal["plan"], goal["goal_id"])
        self.report("difficult")
        raw = self.proposal().model_dump(mode="json")
        raw["proposed_plan"] = {"deadline": self.goal["input"]["target_deadline"], "milestones": copy.deepcopy(self.goal["plan"]["milestones"])}
        tasks = raw["proposed_plan"]["milestones"][0]["tasks"]
        tasks[0]["title"] = "Choose your audience"
        for title in ("List three examples", "Practise the opening", "Record a short rehearsal"):
            tasks.append({"id": None, "title": title, "completed": False})
        def handler(request):
            return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": json.dumps(raw)}]}}]})
        with patch.dict("os.environ", {"GEMINI_API_KEY":"synthetic", "GROQ_API_KEY":"synthetic"}), patch("app.services.progress.AIService", return_value=AIService(httpx.MockTransport(handler))):
            result = self.client.post(self.base+"/suggestions", json={})
        self.assertEqual(result.status_code, 200, result.text)
        state = result.json()
        self.assertEqual(self.reload(self.goal)["plan"], self.goal["plan"])
        proposed = state["suggestion"]["proposal"]["proposed_plan"]
        generated_ids = [task["id"] for task in proposed["milestones"][0]["tasks"][2:]]
        self.assertEqual(len(set(generated_ids)), 3)
        for identifier in generated_ids: self.assertEqual(str(UUID(identifier)), identifier)
        self.assertEqual(proposed["milestones"][0]["tasks"][1], self.goal["plan"]["milestones"][0]["tasks"][1])
        self.assertEqual(proposed["milestones"][1], self.goal["plan"]["milestones"][1])
        accepted = self.client.post(self.base+"/accept", json={"suggestion_id":state["suggestion"]["id"]})
        self.assertEqual(accepted.status_code, 200, accepted.text)
        self.assertEqual(self.reload(self.goal)["plan"]["milestones"][1], self.goal["plan"]["milestones"][1])
        self.assertEqual(self.reload(self.goal)["plan"]["milestones"], proposed["milestones"])


    def test_removed_outcome_activity_is_flagged_but_preserved_activity_is_not(self):
        goal, _ = self.recovery_case("difficult")
        step = goal["plan"]["milestones"][0]
        step["tasks"][0]["title"] = "Train a classifier and evaluate accuracy and a confusion matrix"
        step["tasks"][1]["title"] = "Document the classification report"
        step["completion_criteria"] = ["Evaluate a classifier using accuracy and a confusion matrix"]
        proposed = RecoveryPlan(deadline=self.input.target_deadline, milestones=GoalPlanForTest(goal))
        proposed.milestones[0].tasks[0].title = "Train a classifier"
        checked = validate_recovery(goal, proposed)
        self.assertTrue(checked["valid"])
        self.assertTrue(checked["review"]["outcome_warnings"])
        self.assertIn("accuracy", checked["review"]["outcome_warnings"][0])
        proposed.milestones[0].completion_criteria = ["Create a classifier"]
        self.assertTrue(validate_recovery(goal, proposed)["review"]["outcome_warnings"])
        proposed.milestones[0].tasks[0].title = "Evaluate classifier accuracy and a confusion matrix"
        self.assertEqual(validate_recovery(goal, proposed)["review"]["outcome_warnings"], [])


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
