"""Resource integrity rules. Resources are discovered per goal, never selected from a fixed list."""
import hashlib
import hmac
import json
from app.core.config import ai_settings, supabase_credentials


def _key():
    settings=ai_settings()
    secret=supabase_credentials()[1] or settings["GEMINI_API_KEY"] or settings["GROQ_API_KEY"]
    return hmac.new(secret.encode(),b"onepath.goal-resource.verification.v1",hashlib.sha256).digest()


def resource_token(resource):
    values=resource.model_dump(mode="json") if hasattr(resource,"model_dump") else dict(resource)
    values.pop("verification_token",None)
    return hmac.new(_key(),json.dumps(values,sort_keys=True,separators=(",",":")).encode(),hashlib.sha256).hexdigest()


def validate_resource_ids(plan):
    resources=getattr(plan,"resources",[])
    ids=set()
    for resource in resources:
        if resource.id in ids or not hmac.compare_digest(resource.verification_token,resource_token(resource)):
            raise ValueError("Resource verification is missing or invalid")
        ids.add(resource.id)
    if any(resource_id not in ids for milestone in plan.milestones for resource_id in milestone.resource_ids):
        raise ValueError("Milestone resources must be verified for this goal")
