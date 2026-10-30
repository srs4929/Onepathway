import json
import unittest
from uuid import UUID, uuid4

import httpx
from fastapi.testclient import TestClient
from app.main import app
from app.api.dependencies import get_store
from app.repositories.student_profiles import ProfileStore


class ProfileFlowTests(unittest.TestCase):
    def setUp(self):
        self.rows = []
        self.requests = []
        self.failure = None
        def database(request):
            self.requests.append(request)
            if self.failure:
                return httpx.Response(self.failure, json={"code": "unavailable"})
            if request.method == "GET":
                email = request.url.params["email"].removeprefix("eq.")
                return httpx.Response(200, json=[r for r in self.rows if r["email"] == email])
            row = json.loads(request.content)
            self.rows.append(row)
            return httpx.Response(201, json=[row])
        self.store = ProfileStore("https://example.supabase.co/rest/v1/", "test-key", httpx.MockTransport(database))
        app.dependency_overrides[get_store] = lambda: self.store
        self.client = TestClient(app)

    def tearDown(self):
        app.dependency_overrides.clear()

    def register(self, **overrides):
        data = {"full_name": "  Demo Student  ", "email": "  DEMO@EXAMPLE.COM  ", "university": "  Example University ", "academic_year": "2"}
        data.update(overrides)
        return self.client.post("/api/students/register", json=data)

    def test_registration_normalizes_and_maps_existing_columns(self):
        response = self.register()
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["full_name"], "Demo Student")
        self.assertEqual(response.json()["email"], "demo@example.com")
        UUID(response.json()["id"])
        self.assertEqual(self.rows[0]["name"], "Demo Student")
        self.assertNotIn("full_name", self.rows[0])
        self.assertEqual(str(self.requests[0].url).split("?")[0], "https://example.supabase.co/rest/v1/student_profiles")

    def test_duplicate_does_not_overwrite(self):
        first = self.register().json()
        duplicate = self.register(full_name="Different Name")
        self.assertEqual(duplicate.status_code, 409)
        self.assertIn("log in", duplicate.json()["detail"])
        self.assertEqual(len(self.rows), 1)
        self.assertEqual(self.client.post("/api/students/login", json={"email": "demo@example.com"}).json(), first)

    def test_login_normalizes_without_creating(self):
        first = self.register().json()
        response = self.client.post("/api/students/login", json={"email": " DEMO@EXAMPLE.COM "})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), first)
        self.assertEqual(sum(r.method == "POST" for r in self.requests), 1)

    def test_missing_login_never_creates(self):
        response = self.client.post("/api/students/login", json={"email": "missing@example.com"})
        self.assertEqual(response.status_code, 404)
        self.assertEqual(self.rows, [])
        self.assertTrue(all(r.method == "GET" for r in self.requests))

    def test_invalid_inputs(self):
        for data in [{"full_name": " ", "email": "a@example.com"}, {"full_name": "A", "email": "bad"}, {"email": "a@example.com"}]:
            self.assertEqual(self.client.post("/api/students/register", json=data).status_code, 422)
        self.assertEqual(self.client.post("/api/students/login", json={"email": "bad"}).status_code, 422)
        self.assertEqual(self.rows, [])

    def test_optional_fields(self):
        response = self.client.post("/api/students/register", json={"full_name": "Demo", "email": "demo@example.com"})
        self.assertEqual(response.status_code, 201)
        self.assertIsNone(response.json()["university"])
        self.assertIsNone(response.json()["academic_year"])

    def test_database_failure_is_helpful_and_hides_details(self):
        self.failure = 403
        response = self.register()
        self.assertEqual(response.status_code, 503)
        self.assertNotIn("test-key", response.text)
        self.assertIn("temporarily unavailable", response.text)

    def test_transport_timeout(self):
        def timeout(request):
            raise httpx.ReadTimeout("private details")
        self.store.transport = httpx.MockTransport(timeout)
        response = self.client.post("/api/students/login", json={"email": "demo@example.com"})
        self.assertEqual(response.status_code, 503)
        self.assertNotIn("private details", response.text)

    def test_database_unique_conflict(self):
        self.store.transport = httpx.MockTransport(lambda request: httpx.Response(409, json={"code": "23505"}) if request.method == "POST" else httpx.Response(200, json=[]))
        self.assertEqual(self.register().status_code, 409)

    def test_no_student_list_or_id_endpoint(self):
        self.assertEqual(self.client.get("/api/students").status_code, 404)
        self.assertEqual(self.client.get("/api/students/" + str(uuid4())).status_code, 404)


