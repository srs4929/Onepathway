"""Backend-only environment configuration."""
import os
from pathlib import Path
from urllib.parse import urlsplit

from dotenv import load_dotenv

# Vercel supplies environment variables. Never load a bundled developer .env there.
if os.getenv("VERCEL") != "1":
    load_dotenv(Path(__file__).resolve().parents[2] / ".env")


def frontend_origins() -> list[str]:
    hosted = os.getenv("VERCEL") == "1"
    values = [os.getenv("FRONTEND_URL", ""), *os.getenv("FRONTEND_ORIGINS", "").split(",")]
    if not any(value.strip() for value in values):
        if hosted:
            raise ValueError("Set FRONTEND_URL to the frontend HTTPS origin before deploying the API.")
        values = ["http://localhost:5173", "http://127.0.0.1:5173"]
    origins = []
    for value in values:
        origin = value.strip().rstrip("/")
        if not origin:
            continue
        parsed = urlsplit(origin)
        if (parsed.scheme not in ("http", "https") or not parsed.hostname
                or parsed.username or parsed.password or parsed.path or parsed.query or parsed.fragment
                or "*" in origin):
            raise ValueError("FRONTEND_URL and FRONTEND_ORIGINS must contain exact HTTP(S) origins, without paths or wildcards.")
        if hosted and (parsed.scheme != "https" or parsed.hostname in ("localhost", "127.0.0.1", "::1")
                       or parsed.hostname.endswith(".localhost")):
            raise ValueError("Vercel CORS origins must be public HTTPS origins.")
        if origin not in origins:
            origins.append(origin)
    return origins


def supabase_credentials() -> tuple[str, str]:
    url = os.getenv("SUPABASE_URL", "").strip()
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_KEY", "")
    return url, key


def ai_settings() -> dict[str, str]:
    """Backend-only settings; absent keys leave deterministic matching available."""
    defaults = {"GEMINI_API_KEY":"", "GROQ_API_KEY":"", "GEMINI_MODEL":"gemini-2.5-flash", "GROQ_MODEL":"openai/gpt-oss-120b", "AI_TIMEOUT_SECONDS":"18", "AI_SEARCH_TIMEOUT_SECONDS":"40", "GROQ_FALLBACK_MODEL":"openai/gpt-oss-20b"}
    return {name:os.getenv(name,default).strip() for name,default in defaults.items()}
