"""Provider grammar stays small without relaxing the local recovery contract."""
import copy
import json
import unittest
from unittest.mock import patch
from uuid import uuid4
import httpx
from pydantic import ValidationError
from app.schemas.progress import RecoveryProposal, RecoveryProposalRejected
from app.services.ai import AIService, failure_reason, recovery_output_schema


class RecoveryProviderSchemaTests(unittest.TestCase):
    def setUp(self):
        self.mid, self.tid = str(uuid4()), str(uuid4())
        self.payload = {
            "understanding": "Time is limited.",
            "adjustments": [{"title": "Spread out remaining work", "explanation": "Allow more time.",
                "affected_milestones": [self.mid], "proposed_changes": "Extend the finish date.",
                "reason": "Leave room for classes.", "workload_impact": "The workload stays the same."}],
            "trade_offs": ["Finish later."], "cautions": ["Estimates may change."],
            "proposed_plan": {"deadline": "2027-02-01", "milestones": [{
                "id": self.mid, "title": "Record your presentation", "description": "Prepare a short recording.",
                "tasks": [{"id": self.tid, "title": "Record the opening", "completed": False}],
                "estimated_hours": 2, "deadline": "2027-02-01", "completion_criteria": ["Record the opening"],
                "resource_ids": [], "completed": False, "status": "pending"}]},
        }

    def call(self, provider, payload=None, task="recovery", original_milestones=None):
        requests = []
        def handler(request):
            requests.append(json.loads(request.content))
            content = json.dumps(payload or self.payload)
            body = {"candidates": [{"content": {"parts": [{"text": content}]}}]} if provider == "gemini" else {"choices": [{"message": {"content": content}}]}
            return httpx.Response(200, json=body)
        result = AIService(httpx.MockTransport(handler))._call(provider, "synthetic-key", {"task": task, "milestones": original_milestones}, response_model=RecoveryProposal)
        return result, requests[0]

    def test_schema_does_not_mutate_or_weaken_pydantic_contract(self):
        full = RecoveryProposal.model_json_schema()
        before = copy.deepcopy(full)
        small = recovery_output_schema(full)
        self.assertEqual(full, before)
        task = small["$defs"]["MilestoneTask"]
        milestone = small["$defs"]["PlanMilestone"]
        self.assertIn("title", task["properties"])
        self.assertEqual(set(task["required"]), {"id", "title", "completed"})
        self.assertEqual(set(milestone["required"]), set(milestone["properties"]))
        self.assertNotIn("format", task["properties"]["id"])
        self.assertNotIn("maxItems", milestone["properties"]["tasks"])
        self.assertNotIn("minimum", milestone["properties"]["estimated_hours"])
        self.assertEqual(full["$defs"]["PlanMilestone"]["properties"]["estimated_hours"]["minimum"], 1)

    def test_both_providers_receive_reduced_schema_and_preserve_identity(self):
        for provider in ("gemini", "groq"):
            result, request = self.call(provider)
            schema = request["generationConfig"]["responseJsonSchema"] if provider == "gemini" else request["response_format"]["json_schema"]["schema"]
            self.assertNotIn("maxItems", schema["$defs"]["PlanMilestone"]["properties"]["tasks"])
            self.assertEqual(str(result.proposed_plan.milestones[0].id), self.mid)
            self.assertEqual(str(result.proposed_plan.milestones[0].tasks[0].id), self.tid)
            self.assertFalse(result.proposed_plan.milestones[0].tasks[0].completed)

    def test_invalid_provider_values_are_still_rejected_locally(self):
        for field, invalid in (("estimated_hours", 0), ("deadline", "not-a-date")):
            payload = copy.deepcopy(self.payload)
            payload["proposed_plan"]["milestones"][0][field] = invalid
            for provider in ("gemini", "groq"):
                with self.subTest(provider=provider, field=field), self.assertRaises(ValidationError):
                    self.call(provider, payload)

    def test_non_recovery_requests_keep_existing_schema(self):
        _, request = self.call("gemini", task="goal_plan")
        schema = request["generationConfig"]["responseJsonSchema"]
        self.assertEqual(schema["$defs"]["PlanMilestone"]["properties"]["tasks"]["maxItems"], 30)

    def test_safe_recovery_diagnostics_never_echo_arbitrary_exceptions(self):
        self.assertIn("difficulty-specific", failure_reason(ValueError("Recovery change does not address difficulty")))
        self.assertIn("protected completed work", failure_reason(ValueError("Recovery completed work was changed")))
        self.assertEqual(failure_reason(ValueError("sensitive student text")), "response parsing or validation failed")

    def test_complex_schema_http_error_is_logged_without_provider_body(self):
        request = httpx.Request("POST", "https://example.com")
        response = httpx.Response(400, request=request, json={"error": {"message": "The schema has too many states; private synthetic detail"}})
        error = httpx.HTTPStatusError("Bad request", request=request, response=response)
        self.assertEqual(failure_reason(error), "response schema too complex for provider (HTTP 400)")

    def test_new_null_and_placeholder_ids_are_generated_by_python(self):
        originals = copy.deepcopy(self.payload["proposed_plan"]["milestones"])
        for provider in ("gemini", "groq"):
            for marker in (None, "new-task-one", "not-a-valid-uuid"):
                payload = copy.deepcopy(self.payload)
                payload["proposed_plan"]["milestones"][0]["tasks"].append({"id": marker, "title": "Practise the opening aloud", "completed": False})
                before = copy.deepcopy(originals)
                result, _ = self.call(provider, payload, original_milestones=originals)
                tasks = result.proposed_plan.milestones[0].tasks
                self.assertEqual(str(tasks[0].id), self.tid)
                self.assertNotEqual(tasks[1].id, tasks[0].id)
                self.assertFalse(tasks[1].completed)
                self.assertEqual(originals, before)

    def test_new_task_ids_are_unique_and_only_available_at_generation_boundary(self):
        originals = copy.deepcopy(self.payload["proposed_plan"]["milestones"])
        payload = copy.deepcopy(self.payload)
        payload["proposed_plan"]["milestones"][0]["tasks"] += [
            {"id": None, "title": "Choose an audience", "completed": False},
            {"id": None, "title": "List three examples", "completed": False},
        ]
        result, _ = self.call("gemini", payload, original_milestones=originals)
        ids = [task.id for task in result.proposed_plan.milestones[0].tasks]
        self.assertEqual(len(set(ids)), 3)
        self.assertTrue(all(task["id"] is not None for task in result.model_dump(mode="json")["proposed_plan"]["milestones"][0]["tasks"]))
        with self.assertRaises(ValidationError):
            RecoveryProposal.model_validate(payload)

    def test_existing_task_identity_and_completed_flags_cannot_be_repaired_away(self):
        originals = copy.deepcopy(self.payload["proposed_plan"]["milestones"])
        for title, completed in (("Record the opening", False), ("Practise a new activity", True)):
            payload = copy.deepcopy(self.payload)
            payload["proposed_plan"]["milestones"][0]["tasks"].append({"id": None, "title": title, "completed": completed})
            with self.assertRaises(ValidationError):
                self.call("gemini", payload, original_milestones=originals)
        payload = copy.deepcopy(self.payload)
        payload["proposed_plan"]["milestones"][0]["tasks"][0]["id"] = "broken-existing-id"
        with self.assertRaises(ValidationError):
            self.call("gemini", payload, original_milestones=originals)

    def test_fallback_receives_python_feedback_without_changing_attempt_budget(self):
        feedback = {"issues": ["The work does not fit before the proposed finish date."]}
        calls = []
        def provider(*args, **kwargs):
            calls.append(args[2])
            return RecoveryProposal.model_validate(self.payload)
        checks = 0
        def validate(result):
            nonlocal checks
            checks += 1
            if checks == 1:
                raise RecoveryProposalRejected("Recovery schedule is not feasible", feedback)
        from app.services.ai import COOLDOWNS
        COOLDOWNS.clear()
        with patch.dict("os.environ", {"GEMINI_API_KEY": "synthetic", "GROQ_API_KEY": "synthetic"}), patch.object(AIService, "_call", side_effect=provider):
            result, status = AIService().run("recovery", {"milestones": []}, validate, response_model=RecoveryProposal, single_fallback=True)
        self.assertIsNotNone(result)
        self.assertEqual(status["provider"], "groq")
        self.assertEqual(len(calls), 2)
        self.assertNotIn("validation_feedback", calls[0])
        self.assertEqual(calls[1]["validation_feedback"], feedback)
