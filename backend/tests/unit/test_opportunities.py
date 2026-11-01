"""Verified recommendation, ownership and failure regressions; all writes are isolated."""
import json
import unittest
from copy import deepcopy
from datetime import datetime, timezone, timedelta
from pathlib import Path
from uuid import uuid4
from unittest.mock import patch, Mock
from fastapi import HTTPException
from fastapi.testclient import TestClient
from app.main import app
from app.api.routes.opportunities import opportunity_store
from app.schemas.opportunities import Opportunity, DecisionInput
from app.services import opportunities as service
from app.repositories.opportunities import OpportunityStore

STUDENT_A = str(uuid4())
STUDENT_B = str(uuid4())
NOW = datetime(2026, 11, 1, 12, tzinfo=timezone.utc)

def catalog():
    data = json.loads((Path(__file__).resolve().parents[2] / "data/verified_opportunities.json").read_text())
    return [{"id": r["id"], "record": r} for r in data]

class MemoryStore:
    def __init__(self):
        self.rows = catalog()
        self.students = {
            STUDENT_A: {"id": STUDENT_A, "interests": ["programming", "technology"], "skills": ["python"], "finder_data": {"profile": {"skill_statuses": [{"skill": "python", "status": "can_do"}, {"skill": "design", "status": "learn"}]}}},
            STUDENT_B: {"id": STUDENT_B, "interests": ["environment", "research"], "skills": [], "academic_year": "1"}}
        self.choices = {}
    def student(self, sid):
        if str(sid) not in self.students: raise HTTPException(404, "Student not found")
        return self.students[str(sid)]
    def context(self, sid): return self.student(sid), [], []
    def catalog(self): return self.rows
    def get(self, oid):
        row = next((r for r in self.rows if r["id"] == str(oid)), None)
        if row is None: raise HTTPException(404, "Opportunity not found")
        return row
    def decisions(self, sid):
        self.student(sid)
        return [r for (s, _), r in self.choices.items() if s == str(sid)]
    def save_decision(self, data):
        key = (str(data.student_id), str(data.opportunity_id))
        previous = self.choices.get(key, {})
        row = {**data.model_dump(mode="json"), "id": previous.get("id", str(uuid4())), "created_at": previous.get("created_at", NOW.isoformat()), "updated_at": NOW.isoformat()}
        self.choices[key] = row
        return row

class OpportunityTests(unittest.TestCase):
    def setUp(self):
        self.store = MemoryStore()
        app.dependency_overrides[opportunity_store] = lambda: self.store
        self.client = TestClient(app)
        self.clock = patch("app.services.opportunities.now", return_value=NOW)
        self.clock.start()
    def tearDown(self):
        app.dependency_overrides.clear()
        self.clock.stop()
    def get(self, sid=STUDENT_A):
        return self.client.get("/api/opportunities/recommendations/" + sid)
    def test_complete_profiles_have_different_evidenced_matches(self):
        a = self.get().json(); b = self.get(STUDENT_B).json()
        self.assertNotEqual([r["opportunity"]["id"] for r in a["recommendations"]], [r["opportunity"]["id"] for r in b["recommendations"]])
        self.assertTrue(any("programming" in r["why"] for r in a["recommendations"]))
        self.assertTrue(any("environment" in r["why"] for r in b["recommendations"]))
        for row in a["recommendations"]:
            self.assertEqual(row["opportunity"]["verification_status"], "verified")
            self.assertTrue(row["opportunity"]["source_url"].startswith("https://"))
            self.assertEqual(row["opportunity"]["last_verified_on"], "2026-11-01")
    def test_incomplete_and_empty_profiles_do_not_invent_personalization(self):
        self.store.students[STUDENT_A] = {"id": STUDENT_A}
        result = self.get().json()
        self.assertEqual(result["recommendations"], [])
        self.assertTrue(result["incomplete_profile"])
        self.store.students[STUDENT_A]["interests"] = ["environment"]
        self.assertTrue(self.get().json()["recommendations"])
    def test_normalization_ignores_missing_factors(self):
        context = service.profile_context({"interests": ["technology"]}, [], [])
        row = Opportunity.model_validate(self.store.rows[4]["record"])
        result = service.match(row, context)
        self.assertIsNotNone(result)
        self.assertNotIn("skills", context["skills"])
        self.assertGreater(result["score"], 0)
    def test_eligibility_is_separate_from_score(self):
        record = deepcopy(self.store.rows[4]["record"])
        record["eligibility_rules"] = [{"field": "academic_year", "allowed_values": ["3", "4"], "description": "Third or fourth year required"}]
        op = Opportunity.model_validate(record)
        context = service.profile_context({"interests": ["technology"], "academic_year": "1"}, [], [])
        result = service.match(op, context)
        self.assertEqual(result["eligibility"]["status"], "Not eligible")
        self.assertFalse(result["can_apply"])
        context["academic_year"] = None
        self.assertEqual(service.eligibility(op, context)["status"], "Check eligibility")
        context["academic_year"] = "3"
        self.assertEqual(service.eligibility(op, context)["status"], "Eligible")
    def test_required_and_preferred_skill_gaps_do_not_invent_ability(self):
        record = deepcopy(self.store.rows[4]["record"])
        record.update(required_skills=["python"], preferred_skills=["git"])
        context = service.profile_context({"skills": ["python"], "interests": ["technology"]}, [], [])
        result = service.match(Opportunity.model_validate(record), context)
        self.assertIn("python", result["existing_skills"])
        self.assertEqual(result["skills_to_strengthen"], [])
        self.assertEqual(result["preferred_skills_to_develop"], ["git"])
        self.assertEqual(result["eligibility"]["status"], "Eligible")
        context["skills"] = set()
        self.assertEqual(service.eligibility(Opportunity.model_validate(record), context)["status"], "Check eligibility")
    def test_learning_is_not_demonstrated_skill(self):
        context = service.profile_context(self.store.student(STUDENT_A), [], [])
        self.assertNotIn("design", context["skills"])
        self.assertIn("design", context["learning"])
    def test_current_goals_and_saved_directions_are_used_without_mutating(self):
        goals = [{"title": "Learn Python", "status": "active", "plan_data": {"input": {"skill_level": "beginner"}}}]
        saved = [{"direction_name": "Software Engineering"}]
        before = deepcopy(goals)
        context = service.profile_context({}, saved, goals)
        self.assertIn("programming", context["directions"])
        self.assertTrue(service.match(Opportunity.model_validate(self.store.rows[4]["record"]), context))
        self.assertEqual(goals, before)
    def test_exploration_outside_current_direction(self):
        context = service.profile_context({"interests": ["technology"]}, [{"direction_name": "Software Engineering"}], [])
        beta = Opportunity.model_validate(next(r["record"] for r in self.store.rows if r["record"]["category"] == "volunteering"))
        result = service.match(beta, context)
        self.assertEqual(result["category"], "explore")
        self.assertIn("different area", result["why"])
    def test_expired_closed_unverified_future_and_stale_excluded(self):
        for update in [{"status": "closed"}, {"status": "expired"}, {"verification_status": "unverified"}, {"last_verified_on": "2026-11-02"}, {"verification_valid_until": "2026-10-31", "last_verified_on": "2026-10-01"}, {"deadline_at": "2026-11-01T11:00:00Z"}, {"end_date": "2026-10-31"}]:
            with self.subTest(update=update):
                record = {**self.store.rows[4]["record"], **update}
                if record["status"] != "open": record["application_open"] = False
                self.assertFalse(service.displayable(Opportunity.model_validate(record), NOW))
    def test_upcoming_never_offers_unconfirmed_application(self):
        row = next(r for r in self.get(STUDENT_B).json()["recommendations"] if r["opportunity"]["category"] == "research")
        self.assertIsNone(row["opportunity"]["application_url"])
        self.assertFalse(row["can_apply"])
        self.assertEqual(row["eligibility"]["status"], "Check eligibility")
    def test_missing_and_invalid_identifiers(self):
        self.assertEqual(self.get(str(uuid4())).status_code, 404)
        self.assertEqual(self.get("bad").status_code, 422)
        self.assertEqual(self.client.get("/api/opportunities/" + str(uuid4())).status_code, 404)
    def test_save_update_retrieve_and_student_isolation(self):
        oid = self.store.rows[4]["id"]
        payload = {"student_id": STUDENT_A, "opportunity_id": oid, "decision": "interested", "note": "Read the guide"}
        first = self.client.post("/api/opportunities/decisions", json=payload)
        self.assertEqual(first.status_code, 200)
        updated = self.client.post("/api/opportunities/decisions", json={**payload, "decision": "considered"})
        self.assertEqual(first.json()["id"], updated.json()["id"])
        self.assertEqual(len(self.store.choices), 1)
        self.assertEqual(self.client.get("/api/opportunities/decisions/" + STUDENT_B).json()["decisions"], [])
        records = self.client.get("/api/opportunities/decisions/" + STUDENT_A).json()["decisions"]
        self.assertEqual(records[0]["decision"], "considered")
        self.assertTrue(records[0]["available"])
    def test_invalid_decisions_and_unavailable_opportunity_cannot_save(self):
        oid = self.store.rows[4]["id"]
        payload = {"student_id": STUDENT_A, "opportunity_id": oid, "decision": "accept"}
        self.assertEqual(self.client.post("/api/opportunities/decisions", json=payload).status_code, 422)
        self.store.rows[4]["record"]["status"] = "closed"
        self.store.rows[4]["record"]["application_open"] = False
        self.assertEqual(self.client.post("/api/opportunities/decisions", json={**payload, "decision": "interested"}).status_code, 404)
        self.assertEqual(len(self.store.choices), 0)
    def test_saved_history_preserved_after_expiry(self):
        oid = self.store.rows[4]["id"]
        service.save_decision(DecisionInput(student_id=STUDENT_A, opportunity_id=oid, decision="considered"), self.store)
        self.store.rows[4]["record"]["status"] = "closed"
        result = service.saved_decisions(STUDENT_A, self.store)
        self.assertEqual(len(result["decisions"]), 1)
        self.assertFalse(result["decisions"][0]["available"])
    def test_database_failures_and_malformed_records_never_fallback(self):
        self.store.catalog = Mock(side_effect=HTTPException(503, "Unavailable"))
        self.assertEqual(self.get().status_code, 503)
        with self.assertRaises(HTTPException): service.parse_record({"id": str(uuid4()), "record": {}})
        profiles = Mock(); profiles.request.side_effect = HTTPException(503, "secret database details")
        with self.assertRaises(HTTPException) as error: OpportunityStore(profiles).catalog()
        self.assertNotIn("secret", error.exception.detail)
