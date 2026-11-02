"""Deployment configuration, backend-root imports and production CORS without live services."""
import os
from pathlib import Path
import subprocess
import sys
import tomllib
import unittest
from unittest.mock import patch

from app.core.config import frontend_origins


class DeploymentTests(unittest.TestCase):
    def test_vercel_and_local_dependency_manifests_match(self):
        root = Path(__file__).resolve().parents[2]
        manifest = tomllib.loads((root / "pyproject.toml").read_text())
        requirements = {line.strip() for line in (root / "requirements.txt").read_text().splitlines()
                        if line.strip() and not line.lstrip().startswith("#")}
        self.assertEqual(set(manifest["project"]["dependencies"]), requirements)
        self.assertEqual(manifest["tool"]["vercel"]["entrypoint"], "main:app")
        self.assertEqual((root / ".python-version").read_text().strip(), "3.12")

    def test_local_defaults_and_legacy_origins(self):
        with patch.dict(os.environ, {}, clear=True):
            self.assertEqual(frontend_origins(), ["http://localhost:5173", "http://127.0.0.1:5173"])
        with patch.dict(os.environ, {"FRONTEND_ORIGINS": "http://localhost:5173/"}, clear=True):
            self.assertEqual(frontend_origins(), ["http://localhost:5173"])

    def test_hosted_origins_are_exact_and_deduplicated(self):
        values = {"VERCEL": "1", "FRONTEND_URL": " https://frontend.example.test/ ",
                  "FRONTEND_ORIGINS": "https://preview.example.test,https://frontend.example.test"}
        with patch.dict(os.environ, values, clear=True):
            self.assertEqual(frontend_origins(), ["https://frontend.example.test", "https://preview.example.test"])

    def test_hosted_missing_or_invalid_origins_fail_closed(self):
        for value in ("", "*", "http://localhost:5173", "https://localhost", "https://frontend.example.test/login",
                      "https://frontend.example.test?x=1", "https://user:password@frontend.example.test"):
            with self.subTest(origin=value), patch.dict(os.environ, {"VERCEL": "1", "FRONTEND_URL": value}, clear=True):
                with self.assertRaises(ValueError):
                    frontend_origins()

    def test_vercel_entrypoint_and_cors_without_developer_env(self):
        env = dict(os.environ)
        for key in ("SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_KEY", "GEMINI_API_KEY", "GROQ_API_KEY", "FRONTEND_ORIGINS"):
            env.pop(key, None)
        env.update(VERCEL="1", FRONTEND_URL="https://frontend.example.test")
        code = '''
from fastapi.testclient import TestClient
from main import app
from app.core.config import supabase_credentials
assert supabase_credentials() == ("", ""), "Developer .env was loaded in hosted mode"
with TestClient(app) as client:
    assert client.get("/").json() == {"message": "OnePath API is running"}
    assert client.get("/api/directions/options").status_code == 200
    assert client.get("/api/goals/options").status_code == 200
    assert client.get("/openapi.json").status_code == 200
    headers = {"Origin": "https://frontend.example.test", "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type"}
    response = client.options("/api/students/login", headers=headers)
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == headers["Origin"]
    headers["Origin"] = "https://untrusted.example.test"
    assert client.options("/api/students/login", headers=headers).status_code == 400
    headers["Origin"] = "http://localhost:5173"
    assert client.options("/api/students/login", headers=headers).status_code == 400
    assert client.post("/api/students/login", json={"email": "demo@example.com"}).status_code == 503
print("Backend-root ASGI startup, representative routes, unavailable-storage handling and CORS passed")
'''
        result = subprocess.run([sys.executable, "-c", code], cwd=Path(__file__).resolve().parents[2],
                                env=env, capture_output=True, text=True, timeout=30)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)