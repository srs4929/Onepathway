"""Goal Builder checks: entry paths, plan arithmetic, fallback and verified resources."""
import unittest
import json
from datetime import timedelta
from unittest.mock import patch, Mock
from uuid import uuid4
import httpx
from fastapi import HTTPException
from fastapi.testclient import TestClient
from app.main import app
from pydantic import ValidationError
from app.schemas.goals import GoalInput, GenerateGoalRequest
from app.services.goals import generate, validate_proposal
from app.services.goal_feasibility import evaluate, today, measurable
from app.services.ai import AIService, COOLDOWNS
from app.knowledge.goal_resources import validate_resource_ids


class SavedDirectionStore:
    def __init__(self):self.direction_id=uuid4()
    def saved_direction(self,student_id,direction_id):
        if direction_id!=self.direction_id:raise ValueError("Wrong saved direction")
        return {"id":str(self.direction_id),"name":"Product Management","domain":"Management"}


class GoalBuilderTests(unittest.TestCase):
    def tearDown(self):COOLDOWNS.clear()

    def input(self,**changes):
        values=dict(entry="independent",outcome="project",specific_goal="Create a small student service case study",skill_level="beginner",weekly_hours=5,duration_weeks=8)
        values.update(changes);return GoalInput(**values)

    def test_outcomes_are_observable_and_within_student_control(self):
        for outcome in (
            "Explain what a product manager does",
            "Describe two basic prioritization methods",
            "Identify a real user problem",
            "Present a proposed solution with clear reasoning",
            "Create an updated resume",
            "Explain your project experience clearly",
            "Prepare an application for an internship",
        ):
            with self.subTest(outcome=outcome):self.assertTrue(measurable([outcome]))
        for outcome in (
            "Create a resume and get hired",
            "Present a case study and receive an offer",
            "Build a prototype and win a competition",
            "Write an application and be accepted into a program",
            "Prepare a portfolio and secure an internship",
        ):
            with self.subTest(outcome=outcome):self.assertFalse(measurable([outcome]))

    def test_two_entry_paths_preserve_optional_direction(self):
        store=SavedDirectionStore();student=uuid4()
        for entry in ["saved_direction","explore"]:
            with self.subTest(entry=entry):
                input=self.input(entry=entry,saved_direction_id=store.direction_id if entry=="saved_direction" else None,topic="Product Management" if entry=="explore" else "")
                result=generate(GenerateGoalRequest(student_id=student,input=input,use_ai=False),store)
                self.assertEqual(bool(result["saved_direction"]),entry=="saved_direction")
                self.assertEqual(result["input"]["saved_direction_id"],str(store.direction_id) if entry=="saved_direction" else None)
                self.assertEqual(len(result["plan"]["milestones"]),4)
        with self.assertRaises(ValidationError):self.input(entry="independent",saved_direction_id=store.direction_id)

    def test_all_skill_levels_and_outcomes_have_complete_fallback(self):
        totals={}
        for level in ["complete_beginner","beginner","intermediate","advanced","unsure"]:
            for outcome in ["fundamentals","skill","project","portfolio","experience","career_preparation","explore_fit","custom"]:
                with self.subTest(level=level,outcome=outcome):
                    result=generate(GenerateGoalRequest(input=self.input(skill_level=level,outcome=outcome),use_ai=False))
                    self.assertTrue(all(m["deadline"] and measurable(m["completion_criteria"]) for m in result["plan"]["milestones"]))
                    self.assertTrue(all(not m["resource_ids"] for m in result["plan"]["milestones"]))
                    self.assertEqual(result["resources"],{})
                    if outcome=="project":totals[level]=result["feasibility"]["total_estimated_hours"]
        self.assertGreaterEqual(totals["complete_beginner"],totals["advanced"])

    def test_feasible_and_overloaded_without_silent_deadline_change(self):
        feasible=generate(GenerateGoalRequest(input=self.input(),use_ai=False))
        self.assertEqual(feasible["feasibility"]["status"],"Feasible")
        self.assertEqual(feasible["feasibility"]["available_capacity"],40)
        overloaded=generate(GenerateGoalRequest(input=self.input(weekly_hours=1,duration_weeks=1),use_ai=False))
        self.assertEqual(overloaded["feasibility"]["status"],"Not feasible")
        self.assertEqual(overloaded["input"]["target_deadline"],(today()+timedelta(weeks=1)).isoformat())
        self.assertTrue(overloaded["feasibility"]["suggestions"])

    def test_prefix_capacity_and_measurable_checks(self):
        from app.schemas.goals import GoalPlan
        result=generate(GenerateGoalRequest(input=self.input(),use_ai=False))
        plan=GoalPlan.model_validate(result["plan"])
        plan.milestones[0].deadline=today()+timedelta(days=1)
        check=evaluate(GoalInput.model_validate(result["input"]),plan)
        self.assertEqual(check["status"],"Not feasible")
        self.assertFalse(check["milestone_checks"][0]["feasible"])
        self.assertFalse(measurable(["Understand three concepts"]))
        self.assertFalse(measurable(["Understand 3 concepts"]))
        self.assertFalse(measurable([]))
        self.assertTrue(measurable(["Create a sourced report with three findings"]))

    def test_ai_failures_never_return_template_or_run_resources_or_save(self):
        for kind in ["api_error","timeout","unavailable","invalid_json","invalid_schema","invalid_criteria","malformed_body"]:
            with self.subTest(kind=kind):
                COOLDOWNS.clear();calls=[];store=Mock()
                def provider(request):
                    calls.append(str(request.url))
                    if kind=="timeout":raise httpx.ReadTimeout("test timeout",request=request)
                    if kind=="api_error":return httpx.Response(500,json={"error":"unavailable"})
                    if kind=="unavailable":return httpx.Response(429,json={"error":"quota"})
                    if kind=="malformed_body":return httpx.Response(200,json={"candidates":[None],"choices":[None]})
                    content="not JSON" if kind=="invalid_json" else json.dumps({})
                    if "googleapis" in str(request.url):return httpx.Response(200,json={"candidates":[{"content":{"parts":[{"text":content}]}}]})
                    return httpx.Response(200,json={"choices":[{"message":{"content":content}}]})
                # Prepare invalid-criteria response before forbidding template access.
                if kind=="invalid_criteria":
                    base=generate(GenerateGoalRequest(input=self.input(),use_ai=False))["plan"]
                    bad={key:base[key] for key in ["title","description","completion_criteria","assumptions"]}
                    bad["completion_criteria"]=["Understand everything"]
                    bad["milestones"]=[{**{key:m[key] for key in ["title","description","estimated_hours","deadline","completion_criteria","resource_ids"]},"tasks":[{"title":task["title"]} for task in m["tasks"]]} for m in base["milestones"]]
                    def provider(request):
                        calls.append(str(request.url));content=json.dumps(bad)
                        return httpx.Response(200,json={"candidates":[{"content":{"parts":[{"text":content}]}}]} if "googleapis" in str(request.url) else {"choices":[{"message":{"content":content}}]})
                with patch.dict("os.environ",{"GEMINI_API_KEY":"test","GROQ_API_KEY":"test"}),patch("app.services.goals.fallback_plan") as fallback,patch("app.services.goals.apply_resources") as resources:
                    with self.assertRaises(HTTPException) as caught:
                        generate(GenerateGoalRequest(input=self.input(),use_ai=True),store,AIService(httpx.MockTransport(provider)))
                    self.assertEqual(caught.exception.status_code,503)
                    self.assertEqual(caught.exception.detail["code"],"ai_generation_failed")
                    self.assertNotIn("plan",caught.exception.detail)
                    fallback.assert_not_called();resources.assert_not_called();store.save.assert_not_called();store.interests.assert_not_called()
                    self.assertEqual(len(calls),2 if kind=="unavailable" else 3)

    def test_unconfigured_ai_and_http_error_contract(self):
        with patch.dict("os.environ",{"GEMINI_API_KEY":"","GROQ_API_KEY":""}),patch("app.services.goals.fallback_plan") as fallback,patch("app.services.goals.apply_resources") as resources:
            result=TestClient(app).post("/api/goals/generate",json=GenerateGoalRequest(input=self.input()).model_dump(mode="json"))
            self.assertEqual(result.status_code,503)
            self.assertEqual(result.json()["detail"]["message"],"We couldn't generate your goal plan right now.")
            self.assertNotIn("plan",result.json());fallback.assert_not_called();resources.assert_not_called()
        vague=TestClient(app).post("/api/goals/generate",json=GenerateGoalRequest(input=self.input(specific_goal="I want to have a job")).model_dump(mode="json"))
        self.assertEqual(vague.status_code,422)
        self.assertEqual(vague.json()["detail"]["code"],"clarification_required")

    def test_retry_can_succeed_after_failure_without_changing_input(self):
        base=generate(GenerateGoalRequest(input=self.input(),use_ai=False))["plan"]
        proposal={key:base[key] for key in ["title","description","completion_criteria","assumptions"]}
        proposal["milestones"]=[{**{key:m[key] for key in ["title","description","estimated_hours","deadline","completion_criteria","resource_ids"]},"tasks":[{"title":task["title"]} for task in m["tasks"]]} for m in base["milestones"]]
        payloads=[]
        def provider(request):
            data=json.loads(request.content)
            payloads.append(json.loads(data["contents"][0]["parts"][0]["text"].split("Task data:\n")[1]) if "googleapis" in str(request.url) else json.loads(data["messages"][1]["content"]))
            if len(payloads)<=3:return httpx.Response(500,json={"error":"temporary"})
            return httpx.Response(200,json={"candidates":[{"content":{"parts":[{"text":json.dumps(proposal)}]}}]})
        request=GenerateGoalRequest(input=self.input());original=request.model_dump(mode="json")
        with patch.dict("os.environ",{"GEMINI_API_KEY":"test","GROQ_API_KEY":"test"}),patch("app.services.goals.apply_resources") as resources,patch("app.services.goals.fallback_plan") as fallback:
            ai=AIService(httpx.MockTransport(provider))
            with self.assertRaises(HTTPException):generate(request,ai=ai)
            resources.assert_not_called()
            result=generate(request,ai=ai)
            self.assertEqual(result["plan"]["title"],proposal["title"])
            self.assertEqual(result["ai_status"]["provider"],"gemini")
            self.assertEqual(request.model_dump(mode="json"),original)
            self.assertEqual(payloads[0]["input"],payloads[3]["input"])
            self.assertNotIn("reference_plan",payloads[3])
            self.assertEqual(resources.call_count,1);fallback.assert_not_called()

    def test_resources_require_goal_specific_verification(self):
        from app.schemas.goals import GoalPlan
        result=generate(GenerateGoalRequest(input=self.input(),use_ai=False))
        plan=GoalPlan.model_validate(result["plan"]);plan.milestones[0].resource_ids=["invented-course"]
        with self.assertRaises(ValueError):validate_resource_ids(plan)
        self.assertEqual(result["resources"],{})

    def test_goal_schema_fallback_and_python_override_of_overloaded_ai_plan(self):
        base=generate(GenerateGoalRequest(input=self.input(),use_ai=False))["plan"]
        proposal={key:base[key] for key in ["title","description","completion_criteria","assumptions"]}
        proposal["milestones"]=[{**{key:m[key] for key in ["title","description","estimated_hours","deadline","completion_criteria","resource_ids"]},"tasks":[{"title":task["title"]} for task in m["tasks"]]} for m in base["milestones"]]
        proposal["milestones"][0]["estimated_hours"]=200
        calls=[]
        def provider(request):
            calls.append(str(request.url))
            if "googleapis" in str(request.url):
                invalid={**proposal,"milestones":[{**proposal["milestones"][0],"resource_ids":["invented-resource"]}]+proposal["milestones"][1:]}
                return httpx.Response(200,json={"candidates":[{"content":{"parts":[{"text":json.dumps(invalid)}]}}]})
            return httpx.Response(200,json={"choices":[{"message":{"content":json.dumps(proposal)}}]})
        with patch.dict("os.environ",{"GEMINI_API_KEY":"test","GROQ_API_KEY":"test"}):
            result=generate(GenerateGoalRequest(input=self.input(),use_ai=True),ai=AIService(httpx.MockTransport(provider)))
        self.assertEqual(len(calls),5)
        self.assertIn("api.groq.com/openai/v1/chat/completions",calls[1])
        self.assertEqual(result["ai_status"]["provider"],"groq")
        self.assertEqual(result["plan"]["milestones"][0]["estimated_hours"],200)
        self.assertEqual(result["feasibility"]["status"],"Not feasible")

    def test_buffer_and_context_and_invalid_effort(self):
        from app.schemas.goals import GoalPlan
        result=generate(GenerateGoalRequest(input=self.input(skill_level="unsure",outcome="custom"),use_ai=False))
        plan=GoalPlan.model_validate(result["plan"]);input=GoalInput.model_validate(result["input"])
        for m in plan.milestones:m.deadline=input.target_deadline;m.estimated_hours=2
        self.assertEqual(evaluate(input,plan)["status"],"Feasible")
        for m in plan.milestones:m.estimated_hours=10
        self.assertEqual(evaluate(input,plan)["status"],"Feasible with adjustments")
        plan.milestones[0].estimated_hours=11
        self.assertEqual(evaluate(input,plan)["status"],"Not feasible")
        for invalid in [-1,float("nan"),float("inf")]:
            with self.assertRaises(ValidationError):type(plan.milestones[0]).model_validate({**plan.milestones[0].model_dump(),"estimated_hours":invalid})

    def test_clarification_and_pending_defaults(self):
        from app.services.goals import clarification
        from fastapi import HTTPException
        self.assertTrue(clarification("I want to have a job")["needs_clarification"])
        self.assertFalse(clarification("Create a product case study with three user interviews")["needs_clarification"])
        with self.assertRaises(HTTPException):generate(GenerateGoalRequest(input=self.input(specific_goal="I want to have a job"),use_ai=False))
        result=generate(GenerateGoalRequest(input=self.input(),use_ai=False))
        self.assertTrue(all(m["status"]=="pending" and not m["completed"] for m in result["plan"]["milestones"]))

    def test_fallback_uses_requested_artifact_and_short_scope(self):
        cv=generate(GenerateGoalRequest(input=self.input(topic="Marketing",specific_goal="Prepare a CV and two sample application responses"),use_ai=False))
        self.assertIn("CV",cv["plan"]["milestones"][2]["title"])
        short=generate(GenerateGoalRequest(input=self.input(outcome="explore_fit",duration_weeks=2),use_ai=False))
        self.assertEqual(len(short["plan"]["milestones"]),3)

    def test_observable_passive_and_past_tense_criteria_are_valid(self):
        for criterion in [
            "A video recording of the five-minute presentation is produced.",
            "The presentation is rehearsed at least three times.",
            "Notes on effective presentation structure are compiled.",
            "Outline the key elements of an introduction, body, and conclusion.",
            "Estimate the speaking time for each section of the outline.",
            "Refine the script for clarity and logical flow.",
            "Choose the best sketch for each poster to develop further",
            "Export three posters as high-resolution PNG files",
            "A presentation with an introduction, main body and conclusion.",
            "A presentation topic is selected.",
            "An outline of the introduction and main points is created.",
            "The script is reviewed for clarity and adherence to the time limit.",
            "Timing of the presentation is within the five-minute limit.",
            "Self-assessment notes on pace and gestures are made.",
            "The recorded presentation demonstrates an introduction and conclusion.",
        ]:
            with self.subTest(criterion=criterion):self.assertTrue(measurable([criterion]))
        for vague in ["Understand public speaking","Understand 3 concepts","Feel more confident","Know the subject better","Understand the presentation structure","Feel confident about the script", ""]:
            self.assertFalse(measurable([vague]))
