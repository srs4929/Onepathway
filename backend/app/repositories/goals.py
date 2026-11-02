"""Existing goals/milestones tables; transactional writes through onepath_save_goal."""
from copy import deepcopy
from datetime import datetime, timezone
from fastapi import HTTPException
from app.repositories.directions import DirectionStore
from app.schemas.goals import GoalInput, GoalPlan

GOAL_COLUMNS="id,student_id,direction_id,title,description,weekly_hours,deadline,status,plan_data,created_at"


class GoalStore:
    def __init__(self,profiles):
        self.profiles=profiles

    def student(self,student_id):
        rows=self.profiles.request("GET",params={"id":"eq."+str(student_id),"select":"id","limit":1})
        if not rows:raise HTTPException(404,"Student profile not found. Please log in again.")

    def saved_directions(self,student_id):
        self.student(student_id)
        return DirectionStore(self.profiles).saved(student_id)

    def saved_direction(self,student_id,direction_id):
        row=next((row for row in self.saved_directions(student_id) if row["id"]==str(direction_id)),None)
        if not row:raise HTTPException(422,"Choose a direction actually saved to this student profile. Best Match is not required.")
        return row

    def interests(self,student_id):
        try:
            rows=self.profiles.request("GET",params={"id":"eq."+str(student_id),"select":"finder_data,interests","limit":1})
            if not rows:return []
            profile=(rows[0].get("finder_data") or {}).get("profile") or {}
            return list(dict.fromkeys((rows[0].get("interests") or [])+(profile.get("interests") or [])+(profile.get("curiosity_areas") or [])+(profile.get("subjects") or [])))[:20]
        except HTTPException:return []

    def save(self,student_id,goal_id,reviewed,status):
        self.student(student_id)
        previous=self.get(student_id,goal_id) if goal_id else {}
        goal_input=reviewed["input"];plan=reviewed["plan"]
        data={"title":plan["title"],"description":plan["description"],"weekly_hours":goal_input["weekly_hours"],"deadline":goal_input["target_deadline"],"status":status,
            "direction_id":goal_input["saved_direction_id"],"plan_data":{key:value for key,value in reviewed.items() if key not in ("goal_id","resources")}}
        # Metadata survives ordinary workspace edits and checklist saves.
        metadata=reviewed.get("recovery_data",previous.get("recovery_data",{}))
        metadata=deepcopy(metadata)
        timestamps=metadata.setdefault("completion_timestamps",{})
        previous_completed={m["id"]:m["completed"] for m in previous.get("plan",{}).get("milestones",[])}
        for milestone in plan["milestones"]:
            if milestone["completed"] and not previous_completed.get(milestone["id"],False):
                timestamps.setdefault(milestone["id"],datetime.now(timezone.utc).isoformat())
            elif not milestone["completed"]:timestamps.pop(milestone["id"],None)
        data["plan_data"]["recovery_data"]=metadata
        from app.services.progress_activity import record_activity
        data["plan_data"]["activity_data"]=record_activity(previous,plan)
        rows=[{"id":m["id"],"title":m["title"],"deadline":m["deadline"],"estimated_hours":m["estimated_hours"],"completed":m["completed"]} for m in plan["milestones"]]
        try:
            result=self.profiles.request("POST",table="rpc/onepath_save_goal",json={"p_student_id":str(student_id),"p_goal":data,"p_milestones":rows,"p_goal_id":str(goal_id) if goal_id else None})
        except HTTPException as error:
            raise HTTPException(error.status_code,"The goal could not be saved. Check the plan and Goal Builder migration, then try again. No partial plan should be kept.") from None
        return result

    def get(self,student_id,goal_id):
        rows=self.profiles.request("GET",table="goals",params={"student_id":"eq."+str(student_id),"id":"eq."+str(goal_id),"select":GOAL_COLUMNS,"limit":1})
        if not rows:raise HTTPException(404,"Goal not found for this student.")
        return self._workspace(rows[0])

    def list(self,student_id):
        self.student(student_id)
        rows=self.profiles.request("GET",table="goals",params={"student_id":"eq."+str(student_id),"select":GOAL_COLUMNS,"order":"created_at.desc","limit":50})
        return [self._workspace(row) for row in rows]

    def _workspace(self,row):
        from app.services.goals import response
        stored=row.get("plan_data")
        if not stored or not stored.get("plan"):
            return {"goal_id":row["id"],"legacy":True,"title":row["title"],"description":row.get("description"),"deadline":row.get("deadline"),"status":row.get("status")}
        plan=GoalPlan.model_validate(stored["plan"])
        from app.knowledge.goal_resources import validate_resource_ids
        try:validate_resource_ids(plan)
        except ValueError:
            plan.resources=[]
            plan.resource_status="Find two current resources matched to this goal."
            for milestone in plan.milestones:milestone.resource_ids=[]
        milestones=self.profiles.request("GET",table="milestones",params={"goal_id":"eq."+str(row["id"]),"select":"id,title,deadline,estimated_hours,completed"})
        actual={m["id"]:m for m in milestones}
        for milestone in plan.milestones:
            if str(milestone.id) in actual:
                milestone.completed=bool(actual[str(milestone.id)]["completed"])
                milestone.status="completed" if milestone.completed else "in_progress" if milestone.status=="in_progress" else "pending"
        result=response(GoalInput.model_validate(stored["input"]),plan,row["id"],stored.get("ai_status"),stored.get("saved_direction"))
        result["status"]="completed" if all(m.completed for m in plan.milestones) else "active" if row["status"]=="completed" else row["status"]
        result["recovery_data"]=stored.get("recovery_data",{})
        result["activity_data"]=stored.get("activity_data")
        return result
