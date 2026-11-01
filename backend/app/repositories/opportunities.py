"""Reuse the backend Supabase client; catalog and decisions never touch goal records."""
from datetime import datetime, timezone
from fastapi import HTTPException

class OpportunityStore:
    def __init__(self, profiles):
        self.profiles = profiles

    def request(self, method="GET", **kwargs):
        try:
            return self.profiles.request(method, **kwargs)
        except HTTPException:
            raise HTTPException(503, "Opportunities are temporarily unavailable. Please retry.") from None

    def student(self, student_id):
        rows = self.request(params={"id": "eq." + str(student_id), "select": "id,interests,skills,university,academic_year,finder_data", "limit": 1})
        if not rows:
            raise HTTPException(404, "Student profile not found. Please log in again.")
        return rows[0]

    def context(self, student_id):
        student = self.student(student_id)
        directions = self.request(table="student_directions", params={"student_id": "eq." + str(student_id), "select": "direction_name"})
        goals = self.request(table="goals", params={"student_id": "eq." + str(student_id), "select": "title,description,status,plan_data"})
        return student, directions, goals

    def catalog(self):
        # Deliberately no fallback to local fixtures when storage fails.
        return self.request(table="verified_opportunities", params={"select": "id,record", "order": "id.asc", "limit": 500})

    def get(self, opportunity_id):
        rows = self.request(table="verified_opportunities", params={"id": "eq." + str(opportunity_id), "select": "id,record", "limit": 1})
        if not rows:
            raise HTTPException(404, "Opportunity not found or no longer available.")
        return rows[0]

    def decisions(self, student_id):
        self.student(student_id)
        return self.request(table="student_opportunity_decisions", params={"student_id": "eq." + str(student_id), "select": "id,student_id,opportunity_id,decision,note,created_at,updated_at", "order": "updated_at.desc"})

    def save_decision(self, data):
        # Unique (student_id, opportunity_id) and an atomic RPC prevent duplicate writes.
        return self.request("POST", table="rpc/onepath_save_opportunity_decision", json={
            "p_student_id": str(data.student_id), "p_opportunity_id": str(data.opportunity_id),
            "p_decision": data.decision, "p_note": data.note})
