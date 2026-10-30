"""Backend-only environment configuration."""
import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[2] / ".env")


def frontend_origins() -> list[str]:
    value = os.getenv("FRONTEND_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
    return [origin.strip() for origin in value.split(",") if origin.strip()]


def supabase_credentials() -> tuple[str, str]:
    url = os.getenv("SUPABASE_URL", "").strip()
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_KEY", "")
    return url, key


def ai_settings() -> dict[str, str]:
    """Backend-only settings; absent keys leave deterministic matching available."""
    defaults = {"GEMINI_API_KEY":"", "GROQ_API_KEY":"", "GEMINI_MODEL":"gemini-2.5-flash", "GROQ_MODEL":"openai/gpt-oss-120b", "AI_TIMEOUT_SECONDS":"18", "AI_SEARCH_TIMEOUT_SECONDS":"40", "GROQ_FALLBACK_MODEL":"openai/gpt-oss-20b"}
    return {name:os.getenv(name,default).strip() for name,default in defaults.items()}
