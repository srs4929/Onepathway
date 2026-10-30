"""Opt-in real Supabase flow; creates and cleans up one demo profile."""
import os
import unittest
from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app
from app.api.dependencies import get_store


@unittest.skipUnless(os.getenv("ONEPATH_LIVE_TEST") == "1", "Opt-in Supabase integration test")
class LiveSupabaseTests(unittest.TestCase):
    def test_live_profile_flow(self):
        client = TestClient(app)
        email = "onepath-test-" + uuid4().hex + "@example.com"
        profile = None
        try:
            created = client.post("/api/students/register", json={"full_name": "OnePath Test Student", "email": email.upper(), "academic_year": "2"})
            self.assertEqual(created.status_code, 201, created.text)
            profile = created.json()
            self.assertEqual(profile["email"], email)
            self.assertEqual(client.post("/api/students/register", json={"full_name": "Do not overwrite", "email": email}).status_code, 409)
            logged_in = client.post("/api/students/login", json={"email": " " + email.upper() + " "})
            self.assertEqual(logged_in.status_code, 200)
            self.assertEqual(logged_in.json(), profile)
            self.assertEqual(client.post("/api/students/login", json={"email": "missing-" + uuid4().hex + "@example.com"}).status_code, 404)
        finally:
            if profile:
                store = get_store()
                store.request("DELETE", params={"id": "eq." + profile["id"], "email": "eq." + email})
                self.assertIsNone(store.find(email), "Test profile cleanup failed")


if __name__ == "__main__":
    unittest.main()
