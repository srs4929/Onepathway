"""Pathway evidence, cache, persistence and failure regression checks."""
import copy
import unittest
from unittest.mock import patch, Mock
from uuid import uuid4
from fastapi import HTTPException
from fastapi.testclient import TestClient
from pydantic import ValidationError
from app.main import app
from app.schemas.opportunity_finder import PathwayBatch
from app.services import opportunity_finder as service
from app.api.routes.opportunity_finder import finder_store
from app.repositories.opportunity_finder import OpportunityFinderStore


def batch(evidence_id="e1"):
    base = dict(title="Join a campus community interview project", involves="Help a small campus group document a community problem through interviews.", relevance="Connect your recorded interest to a small practical community contribution.", evidence_ids=[evidence_id], brings_ids=[], required_skills=[], preparation=[], get_started=["Ask a campus group about beginner participation."], first_move="Write three questions about a local community problem.", gains=["Interview practice", "Collaboration"], readiness="Ready now")
    second = {**base, "title": "Contribute a short community survey report", "involves": "Summarize anonymous survey responses into a short report for a campus group.", "first_move": "Draft five clear survey questions for a peer review.", "readiness": "A small step away", "required_skills": ["survey design"], "preparation": [{"skill": "survey design", "why": "Keep survey questions clear.", "practice": "Draft five questions and ask a peer to review them.", "hours": 2}]}
    return PathwayBatch(recommendations=[base, second])

class MemoryStore:
    def __init__(self):
        self.profiles = Mock()
        self.state = {"recommendations": [], "saved": [], "dismissed": []}
    def load(self, student_id): return copy.deepcopy(self.state)
    def save(self, student_id, state): self.state = copy.deepcopy(state)
    def profile(self, student_id): return {"id": str(student_id)}

class PathwayTests(unittest.TestCase):
    def setUp(self):
        self.student = uuid4()
        self.store = MemoryStore()
        self.data = {"evidence": {"e1": {"field": "interest", "value": "social impact"}}, "capability_ids": [], "skill_levels": [], "workload": {"available_weekly_hours": None, "goal_commitment_hours": 0, "remaining_weekly_hours": None}}

    @patch.object(service, "context")
    def test_internal_evidence_ids_never_leak_in_list_saved_or_detail_prose(self, context):
        context.return_value = (self.data, "v1")
        token = "e_1234567890abcdef1234"
        other = "e_abcdef1234567890abcd"
        row = {**batch().recommendations[0].model_dump(), "id": "pathway-1", "brings": [], "evidence": []}
        row.update(relevance=f"Connect your Python interest ({token}, {other}) with community work.",
                   title=f"Join a campus project [{token}]", first_move=f"Write an outline `{token}`.",
                   preparation=[{"skill": "interviewing", "why": f"Practise clear questions ({token}).", "practice": "Ask a peer.", "hours": 1}],
                   evidence_ids=[token], brings_ids=[other])
        self.store.state.update(recommendations=[copy.deepcopy(row)], saved=[copy.deepcopy(row)])
        before = copy.deepcopy(self.store.state)
        app.dependency_overrides[finder_store] = lambda: self.store
        try:
            client = TestClient(app)
            base = f"/api/opportunity-finder/students/{self.student}"
            for suffix in ("", "/saved", "/pathway-1"):
                result = client.get(base + suffix)
                self.assertEqual(result.status_code, 200, result.text)
                self.assertNotIn(token, result.text)
                self.assertNotIn(other, result.text)
                self.assertNotIn("evidence_ids", result.text)
                self.assertNotIn("brings_ids", result.text)
            public = client.get(base + "/pathway-1").json()
            self.assertEqual(public["id"], "pathway-1")
            self.assertEqual(public["relevance"], "Connect your Python interest with community work.")
            self.assertEqual(public["first_move"], "Write an outline.")
            self.assertEqual(self.store.state, before)
        finally:
            app.dependency_overrides.clear()
    def test_exactly_two_readiness_categories_and_small_preparation(self):
        self.assertEqual({r.readiness for r in batch().recommendations}, {"Ready now", "A small step away"})
        for changes in ({"readiness": "Long-term"}, {"preparation": batch().recommendations[1].model_dump()["preparation"]}):
            row = batch().model_dump(); row["recommendations"][0].update(changes)
            with self.assertRaises(ValidationError): PathwayBatch.model_validate(row)

    def test_validation_rejects_invented_skills_links_and_missing_prerequisites(self):
        service.validate(batch(), self.data)
        for changes in ({"brings_ids": ["e1"]}, {"evidence_ids": ["fake"]}, {"first_move": "Apply at https://fake.example"}, {"required_skills": ["programming"]}, {"relevance": "You have completed a programming internship."}):
            result = batch(); result.recommendations[0] = result.recommendations[0].model_copy(update=changes)
            with self.subTest(changes=changes), self.assertRaises(ValueError): service.validate(result, self.data)

    @patch.object(service, "context")
    @patch.object(service, "AIService")
    def test_cache_save_dismiss_refresh_and_updated_profile(self, ai, context):
        context.return_value = (self.data, "v1")
        ai.return_value.run.return_value = (batch(), {"provider": "gemini"})
        initial = service.fetch(self.store, self.student)
        self.assertFalse(initial["recommendations"])
        ai.return_value.run.assert_not_called()
        first = service.fetch(self.store, self.student, True)
        pathway = first["recommendations"][0]
        service.fetch(self.store, self.student)
        service.fetch(self.store, self.student, True)
        self.assertEqual(ai.return_value.run.call_count, 1)
        service.action(self.store, self.student, pathway["id"], "save")
        service.action(self.store, self.student, pathway["id"], "save")
        self.assertEqual(len(self.store.state["saved"]), 1)
        service.action(self.store, self.student, pathway["id"], "dismiss")
        self.assertEqual(self.store.state["saved"], [])
        self.assertEqual(len(service.fetch(self.store, self.student)["recommendations"]), 1)
        context.return_value = (self.data, "v2")
        self.assertTrue(service.fetch(self.store, self.student)["stale"])
        service.fetch(self.store, self.student, True)
        self.assertEqual(ai.return_value.run.call_count, 2)
        self.assertEqual(len(service.fetch(self.store, self.student)["recommendations"]), 1)

    @patch.object(service, "context")
    @patch.object(service, "AIService")
    def test_provider_failure_does_not_write_fabricated_pathways(self, ai, context):
        context.return_value = (self.data, "v1")
        ai.return_value.run.return_value = (None, {})
        with self.assertRaises(HTTPException) as error: service.fetch(self.store, self.student, True)
        self.assertEqual(error.exception.status_code, 503)
        self.assertEqual(self.store.state["recommendations"], [])

    def test_student_ownership_is_always_filtered(self):
        profiles = Mock(); profiles.request.return_value = []
        store = OpportunityFinderStore(profiles)
        with self.assertRaises(HTTPException): store.profile(self.student)
        store.load(self.student)
        self.assertEqual(profiles.request.call_args.kwargs["params"]["student_id"], "eq." + str(self.student))

    @patch.object(service, "context")
    def test_api_saved_detail_actions_and_uuid_validation(self, context):
        context.return_value = (self.data, "v1")
        self.store.state["recommendations"] = [{**r.model_dump(), "id": str(i), "brings": [], "evidence": []} for i,r in enumerate(batch().recommendations)]
        app.dependency_overrides[finder_store] = lambda: self.store
        try:
            client = TestClient(app); base = f"/api/opportunity-finder/students/{self.student}"
            self.assertEqual(client.get(base).status_code, 200)
            self.assertEqual(client.get(base + "/0").status_code, 200)
            self.assertEqual(client.post(base + "/0/save").status_code, 200)
            self.assertEqual(len(client.get(base + "/saved").json()["saved"]), 1)
            self.assertEqual(client.post(base + "/0/dismiss").status_code, 200)
            self.assertEqual(client.get(base + "/missing").status_code, 404)
            self.assertEqual(client.get("/api/opportunity-finder/students/not-a-uuid").status_code, 422)
        finally: app.dependency_overrides.clear()

    @patch.object(service, "DirectionStore")
    @patch.object(service, "GoalStore")
    @patch("app.repositories.opportunity_finder.OpportunityFinderStore.profile")
    def test_five_profiles_and_latest_goal_level_are_not_invented(self, profile, goal_store, direction_store):
        direction_store.return_value.saved.return_value = []
        goal_store.return_value.list.return_value = []
        variants = [
            {"finder_data": {"profile": {"interests": ["drawing"]}}},
            {"skills": ["programming"], "finder_data": {"profile": {"experiences": ["Built a campus project"]}}},
            {"skills": ["programming"], "interests": ["debating", "social impact"]},
            {"interests": ["research"]},
            {},
        ]
        fingerprints = set()
        for row in variants:
            profile.return_value = row
            data, fingerprint = service.context(Mock(), self.student)
            fingerprints.add(fingerprint)
            self.assertNotIn("workload", data)
            for key in data["capability_ids"]: self.assertNotIn(data["evidence"][key]["field"], ["interest", "interests"])
        self.assertEqual(len(fingerprints), 5)
        profile.return_value = {"available_hours": 6}
        goal_store.return_value.list.return_value = [{"status": "active", "input": {"skill_level": "beginner", "topic": "research", "weekly_hours": 4}}]
        before, a = service.context(Mock(), self.student)
        self.assertNotIn("workload", before)
        profile.return_value["available_hours"] = 1
        goal_store.return_value.list.return_value[0]["input"]["weekly_hours"] = 20
        _, unchanged = service.context(Mock(), self.student)
        self.assertEqual(a, unchanged)
        goal_store.return_value.list.return_value[0]["input"]["skill_level"] = "intermediate"
        after, b = service.context(Mock(), self.student)
        self.assertNotEqual(a, b)
        self.assertEqual(after["skill_levels"][0]["level"], "intermediate")


class PathwayProviderTests(unittest.TestCase):
    def tearDown(self):
        from app.services.ai import COOLDOWNS
        COOLDOWNS.clear()

    def test_malformed_primary_uses_existing_groq_fallback(self):
        import httpx
        import json
        from app.services.ai import AIService
        calls = []
        def handle(request):
            calls.append(request.url.host)
            if "googleapis" in request.url.host:
                return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": "invalid json"}]}}]})
            return httpx.Response(200, json={"choices": [{"message": {"content": json.dumps(batch().model_dump())}}]})
        settings = {"GEMINI_API_KEY": "test", "GROQ_API_KEY": "test", "GEMINI_MODEL": "test", "GROQ_MODEL": "test", "GROQ_FALLBACK_MODEL": "", "AI_TIMEOUT_SECONDS": "2"}
        data = {"evidence": {"e1": {"field": "interest", "value": "social impact"}}, "capability_ids": []}
        with patch("app.services.ai.ai_settings", return_value=settings):
            result, status = AIService(httpx.MockTransport(handle)).run("opportunity_pathways", data, validate=lambda result: service.validate(result, data), response_model=PathwayBatch, instructions=service.INSTRUCTIONS)
        self.assertIsNotNone(result)
        self.assertEqual(status["provider"], "groq")
        self.assertEqual(len(calls), 2)

    def test_legacy_time_estimates_are_hidden_without_changing_readiness(self):
        state = {"recommendations": [{**r.model_dump(), "id": str(i), "weekly_hours": 2, "duration_weeks": 3} for i,r in enumerate(batch().recommendations)], "saved": [], "dismissed": [], "fingerprint": "v1"}
        data = {"workload": {"remaining_weekly_hours": 0}, "skill_levels": []}
        response = service.response(state, "v1", data)
        self.assertTrue(all("weekly_hours" not in r and "duration_weeks" not in r and "capacity_note" not in r for r in response["recommendations"]))
        self.assertEqual({r["readiness"] for r in response["recommendations"]}, {"Ready now", "A small step away"})


class UpdatedInstructionTests(unittest.TestCase):
    def test_sparse_evidence_allows_zero_or_one_pathway(self):
        self.assertEqual(PathwayBatch(recommendations=[]).recommendations, [])
        self.assertEqual(len(PathwayBatch(recommendations=[batch().recommendations[0]]).recommendations), 1)

    def test_ai_schema_has_no_participation_time_fields(self):
        from app.schemas.opportunity_finder import Pathway
        fields = Pathway.model_json_schema()["properties"]
        self.assertNotIn("weekly_hours", fields)
        self.assertNotIn("duration_weeks", fields)


class OpportunityEntryRegressionTests(unittest.TestCase):
    @patch.object(service, "DirectionStore")
    @patch.object(service, "GoalStore")
    @patch("app.repositories.opportunity_finder.OpportunityFinderStore.profile")
    def test_evidence_ids_are_stable_when_unrelated_answers_are_added(self, profile, goals, directions):
        goals.return_value.list.return_value = []
        directions.return_value.saved.return_value = []
        profile.return_value = {"interests": ["social impact"], "skills": ["python"]}
        first, _ = service.context(Mock(), uuid4())
        profile.return_value = {"university": "Demo University", "interests": ["social impact"], "skills": ["python"], "finder_data": {"profile": {"constraints_text": "Only free on weekends", "available_hours": 1}}}
        second, _ = service.context(Mock(), uuid4())
        for key, value in first["evidence"].items(): self.assertEqual(second["evidence"][key], value)
        self.assertFalse(any(e["field"] in ("constraints_text", "available_hours") for e in second["evidence"].values()))

    def test_renamed_duplicates_and_dismissed_activities_are_filtered(self):
        first, other = [r.model_dump() for r in batch().recommendations]
        renamed = {**first, "title": "Document local community needs with a campus team"}
        self.assertEqual(len(service.unique_pathways([first, renamed, other], {})), 2)
        state = {"dismissed_pathways": [first]}
        self.assertEqual(service.unique_pathways([renamed, other], state), [other])

    @patch.object(service, "context")
    @patch.object(service, "AIService")
    def test_empty_success_is_cached_and_never_automatically_generated(self, ai, context):
        context.return_value = ({"evidence": {"e1": {"field": "interest", "value": "drawing"}}, "capability_ids": [], "skill_levels": []}, "v1")
        ai.return_value.run.return_value = (PathwayBatch(recommendations=[]), {})
        store = MemoryStore(); student = uuid4()
        service.fetch(store, student)
        ai.return_value.run.assert_not_called()
        result = service.fetch(store, student, True)
        self.assertTrue(result["generated"])
        service.fetch(store, student, True)
        self.assertEqual(ai.return_value.run.call_count, 1)

    def test_single_missing_skill_can_use_twelve_hours_but_not_more(self):
        result = batch().model_dump()
        result["recommendations"][1]["preparation"][0]["hours"] = 12
        PathwayBatch.model_validate(result)
        result["recommendations"][1]["preparation"][0]["hours"] = 13
        with self.assertRaises(ValidationError): PathwayBatch.model_validate(result)


class MissingOpportunityStorageTests(unittest.TestCase):
    def test_missing_table_identifies_required_setup_without_exposing_database_details(self):
        import httpx
        from app.repositories.student_profiles import ProfileStore
        def handler(request):
            return httpx.Response(404, json={"code": "PGRST205", "message": "Could not find the table", "hint": "private database details"})
        profiles = ProfileStore("https://example.supabase.co", "test-key", httpx.MockTransport(handler))
        with self.assertRaises(HTTPException) as result:
            profiles.request("GET", table="opportunity_finder_state")
        self.assertEqual(result.exception.status_code, 503)
        self.assertEqual(result.exception.detail["code"], "opportunity_storage_not_ready")
        self.assertNotIn("private database details", str(result.exception.detail))


class PathwayDiagnosticTests(unittest.TestCase):
    def test_prerequisite_contract_is_in_provider_schema_and_prompt(self):
        from app.schemas.opportunity_finder import Pathway
        fields = Pathway.model_json_schema()["properties"]
        self.assertIn("verbatim", fields["required_skills"]["description"])
        self.assertIn("identical skill names", fields["preparation"]["description"])
        self.assertIn("No preparation entry may be omitted from required_skills", service.INSTRUCTIONS)

    def test_fixed_validation_diagnostics_do_not_log_arbitrary_student_text(self):
        from app.services.ai import failure_reason
        self.assertEqual(failure_reason(ValueError("Preparation must cover exactly the missing prerequisites")), "pathway preparation does not match missing required skills")
        self.assertEqual(failure_reason(ValueError("private student text")), "response parsing or validation failed")

    def test_provider_json_failure_is_classified_without_printing_generated_content(self):
        import httpx
        from app.services.ai import failure_reason
        response = httpx.Response(400, request=httpx.Request("POST", "https://example.com"), json={"error": {"code": "json_validate_failed", "message": "private generated text", "failed_generation": "private generated content"}})
        try:
            response.raise_for_status()
        except httpx.HTTPStatusError as error:
            reason = failure_reason(error)
        self.assertEqual(reason, "provider could not satisfy JSON schema (HTTP 400)")
