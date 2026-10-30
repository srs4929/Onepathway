"""Direction Finder persistence using existing student tables and finder_data JSONB."""
import json
from threading import Lock
from uuid import uuid4
from fastapi import HTTPException
from app.knowledge.catalog import get_direction

write_lock = Lock()


class DirectionStore:
    def __init__(self, profiles):
        self.profiles = profiles

    def request(self, table, method="GET", **kwargs):
        return self.profiles.request(method, table=table, **kwargs)

    def student(self, student_id):
        rows = self.request("student_profiles", params={"id": "eq."+str(student_id), "select": "id,finder_data", "limit": 1})
        if not rows: raise HTTPException(404, "Student profile not found. Please log in again.")
        return rows[0]

    def save_snapshot(self, student_id, profile, result):
        self.student(student_id)
        rows = self.request("student_profiles", "PATCH", params={"id": "eq."+str(student_id), "select": "id"},
            json={"finder_data": {"profile": profile.model_dump(), "result": result.model_dump()},
                  "interests": profile.interests, "skills": [row.skill for row in profile.skill_statuses if row.status=="can_do"] if profile.skill_statuses else profile.skills,
                  **({"available_hours": int(profile.available_hours)} if profile.available_hours is not None else {})})
        if not rows: raise HTTPException(503, "Your results were generated but could not be saved. Please try again.")

    def saved(self, student_id):
        rows = self.request("student_directions", params={"student_id": "eq."+str(student_id), "select": "id,direction_name,status", "order": "created_at.asc"})
        result=[]
        for row in rows:
            direction=get_direction(row["direction_name"])
            if direction: result.append({**row,"direction_key":direction["id"],"name":direction["name"],"domain":direction["domain"]})
        return result

    def save_direction(self, student_id, direction):
        self.student(student_id)
        with write_lock:
            existing=next((r for r in self.saved(student_id) if r["direction_key"]==direction["id"]),None)
            if existing:return existing
            rows=self.request("student_directions","POST",json={"id":str(uuid4()),"student_id":str(student_id),"direction_name":direction["name"],"status":"saved"})
            return {**rows[0],"direction_key":direction["id"],"name":direction["name"],"domain":direction["domain"]}

    def experiments(self, student_id):
        rows=self.request("student_experiments",params={"student_id":"eq."+str(student_id),"select":"id,direction_id,title,description,deliverable,status","order":"created_at.asc"})
        for row in rows:
            try: row["plan"]=json.loads(row.get("description") or "").get("onepath_plan")
            except (ValueError,AttributeError):row["plan"]=None
        return rows

    def start_experiment(self, student_id, direction, plan):
        saved=self.save_direction(student_id,direction)
        with write_lock:
            existing=next((r for r in self.experiments(student_id) if r["direction_id"]==saved["id"] and r["title"]==plan["title"] and r["status"]=="in_progress"),None)
            if existing:return existing
            rows=self.request("student_experiments","POST",json={"id":str(uuid4()),"student_id":str(student_id),"direction_id":saved["id"],"title":plan["title"],"description":json.dumps({"onepath_plan":plan,"direction_key":direction["id"]}),"deliverable":plan["deliverable"],"status":"in_progress"})
            return {**rows[0],"plan":plan}
