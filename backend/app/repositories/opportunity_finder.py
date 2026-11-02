"""Private student-linked JSON state; no changes to profile or goal records."""
from fastapi import HTTPException

class OpportunityFinderStore:
    def __init__(self, profiles):
        self.profiles = profiles

    def profile(self, student_id):
        rows = self.profiles.request("GET", params={"id": "eq." + str(student_id), "select": "id,university,academic_year,interests,skills,available_hours,finder_data", "limit": 1})
        if not rows:
            raise HTTPException(404, "Student profile not found. Please log in again.")
        return rows[0]

    def load(self, student_id):
        rows = self.profiles.request("GET", table="opportunity_finder_state", params={"student_id": "eq." + str(student_id), "select": "data", "limit": 1})
        return rows[0]["data"] if rows else {"recommendations": [], "saved": [], "dismissed": []}

    def save(self, student_id, data):
        self._write(student_id, data)

    def _write(self, student_id, data):
        # Serialized by the service, as in the existing single-worker MVP.
        rows = self.profiles.request("GET", table="opportunity_finder_state", params={"student_id": "eq." + str(student_id), "select": "student_id", "limit": 1})
        if rows:
            result = self.profiles.request("PATCH", table="opportunity_finder_state", params={"student_id": "eq." + str(student_id)}, json={"data": data})
        else:
            result = self.profiles.request("POST", table="opportunity_finder_state", json={"student_id": str(student_id), "data": data})
        if not result:
            raise HTTPException(503, "Your pathways could not be saved. Please retry.")
