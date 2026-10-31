"""Real task-save transitions and calendar aggregation; historical checks are never backfilled."""
import copy
import unittest
from datetime import date, datetime, timedelta, timezone
from app.services.progress_activity import activity_series, record_activity
from tests.unit import test_goal_checklists as checklist

class ActivitySeriesTests(unittest.TestCase):
    def setUp(self):
        self.plan={"milestones":[{"id":"m1","tasks":[{"id":"t1","completed":False},{"id":"t2","completed":False}]}]}
        self.previous={"plan":copy.deepcopy(self.plan)}
        self.now=datetime(2026,10,30,20,0,tzinfo=timezone.utc)

    def test_real_transitions_timestamp_and_no_duplicate_on_unchanged_save(self):
        self.plan["milestones"][0]["tasks"][0]["completed"]=True
        history=record_activity(self.previous,self.plan,self.now)
        self.assertEqual(len(history["events"]),1)
        self.assertEqual(history["events"][0]["recorded_at"],self.now.isoformat())
        self.assertEqual(history["events"][0]["type"],"completed")
        again=record_activity({"plan":self.plan,"activity_data":history},self.plan,self.now)
        self.assertEqual(again["events"],history["events"])
        data=activity_series(history,date(2026,10,31))
        self.assertEqual(next(d["count"] for d in data["days"] if d["date"]=="2026-10-31"),1)
        self.assertEqual(next(d["count"] for d in data["days"] if d["date"]=="2026-10-30"),0)

    def test_old_completed_tasks_are_not_given_invented_dates(self):
        self.plan["milestones"][0]["tasks"][0]["completed"]=True
        history=record_activity({"plan":copy.deepcopy(self.plan)},self.plan,self.now)
        self.assertEqual(history["events"],[])
        self.assertFalse(activity_series(history,self.now.date())["has_activity"])
        empty=activity_series(None,date(2026,10,31))
        self.assertEqual(len(empty["days"]),84)
        self.assertEqual(len(empty["weeks"]),12)
        self.assertIsNone(empty["tracking_started_at"])
        self.assertEqual(sum(w["count"] for w in empty["weeks"]),0)

    def test_unchecking_keeps_history_and_same_day_rechecks_are_deduplicated(self):
        checked=copy.deepcopy(self.plan);checked["milestones"][0]["tasks"][0]["completed"]=True
        history=record_activity(self.previous,checked,self.now)
        history=record_activity({"plan":checked,"activity_data":history},self.plan,self.now+timedelta(minutes=1))
        history=record_activity({"plan":self.plan,"activity_data":history},checked,self.now+timedelta(minutes=2))
        self.assertEqual([e["type"] for e in history["events"]],["completed","reopened","completed"])
        data=activity_series(history,date(2026,10,31))
        self.assertEqual(data["recorded_completions"],1)
        self.assertEqual(sum(w["count"] for w in data["weeks"]),1)
        self.assertTrue(data["days"][-1]["future"])
        self.assertIsNone(data["days"][-1]["count"])

    def test_distinct_days_counts_and_invalid_or_outside_events(self):
        events=[{"milestone_id":"m1","task_id":"t1","type":"completed","recorded_at":"2026-10-30T02:00:00+00:00"},
                {"milestone_id":"m1","task_id":"t2","type":"completed","recorded_at":"2026-10-30T03:00:00+00:00"},
                {"milestone_id":"m1","task_id":"t1","type":"completed","recorded_at":"2026-10-31T02:00:00+00:00"},
                {"type":"completed","recorded_at":"bad"},
                {"milestone_id":"m1","task_id":"t1","type":"completed","recorded_at":"2025-01-01T02:00:00+00:00"}]
        data=activity_series({"events":events},date(2026,10,31))
        self.assertEqual(data["recorded_completions"],3)
        self.assertEqual(data["active_days"],2)
        self.assertEqual(data["weeks"][-1]["count"],3)
        self.assertTrue(data["weeks"][-1]["partial"])
        self.assertEqual(data["scale"],[0,1,2,4,6])

class ActivityPersistenceTests(unittest.TestCase):
    def setUp(self):
        self.fixture=checklist.GoalChecklistTests()
        self.fixture.setUp()
        self.addCleanup(self.fixture.tearDown)
        self.goal=self.fixture.persist(self.fixture.input.model_dump(mode="json"),self.fixture.plan.model_dump(mode="json"))
        self.base=f"/api/goals/students/{self.fixture.profiles.student_id}/{self.goal['goal_id']}/progress"

    def test_saved_checks_feed_charts_and_difficulty_does_not_create_activity(self):
        self.assertEqual(self.goal["activity_data"]["events"],[])
        self.goal["plan"]["milestones"][0]["tasks"][0]["completed"]=True
        self.goal=self.fixture.persist(self.goal["input"],self.goal["plan"],self.goal["goal_id"])
        data=self.fixture.client.get(self.base).json()
        self.assertEqual(data["activity"]["recorded_completions"],1)
        self.assertEqual(data["summary"]["completed_milestones"],0)
        history=copy.deepcopy(data["goal"]["activity_data"])
        self.fixture.client.post(self.base+"/difficulty",json={"kind":"time"})
        self.assertEqual(self.fixture.client.get(self.base).json()["goal"]["activity_data"],history)
        self.goal["plan"]["milestones"][0]["tasks"][0]["completed"]=False
        self.fixture.persist(self.goal["input"],self.goal["plan"],self.goal["goal_id"])
        data=self.fixture.client.get(self.base).json()
        self.assertEqual(data["activity"]["recorded_completions"],1)
        self.assertEqual(data["summary"]["completed_tasks"],0)
        self.assertEqual(len(data["goal"]["activity_data"]["events"]),2)

    def test_recovery_keeps_activity_out_of_ai_fingerprint(self):
        from app.services.progress import fingerprint
        before=fingerprint(self.goal)
        self.goal["activity_data"]={"tracking_started_at":"2026-10-31T00:00:00+00:00","events":[]}
        self.assertEqual(fingerprint(self.goal),before)
