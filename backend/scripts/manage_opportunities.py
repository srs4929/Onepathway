"""Validate a manually reviewed catalog; --apply explicitly upserts it through Supabase."""
import argparse
import json
import sys
from pathlib import Path
import httpx
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.core.config import supabase_credentials
from app.schemas.opportunities import Opportunity
from app.services.opportunities import displayable

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--file", default=str(Path(__file__).resolve().parents[1] / "data/verified_opportunities.json"))
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    records = [Opportunity.model_validate(row) for row in json.loads(Path(args.file).read_text())]
    if len({r.id for r in records}) != len(records): raise SystemExit("Duplicate opportunity IDs")
    print(f"Validated {len(records)} records; {sum(displayable(r) for r in records)} currently displayable.")
    if not args.apply: return
    url, key = supabase_credentials()
    if not url or not key: raise SystemExit("Configure backend Supabase service-role credentials first.")
    with httpx.Client(timeout=30) as client:
        response = client.post(url.rstrip("/").removesuffix("/rest/v1") + "/rest/v1/verified_opportunities",
            params={"on_conflict": "id"}, headers={"apikey": key, "Authorization": "Bearer " + key,
            "Prefer": "resolution=merge-duplicates,return=minimal"},
            json=[{"id": str(row.id), "record": row.model_dump(mode="json")} for row in records])
    if response.is_error: raise SystemExit(f"Catalog write failed (HTTP {response.status_code}). Check migration 003 and backend service-role access. No fallback catalog is served.")
    print("Catalog saved. No student, goal or progress records changed.")

if __name__ == "__main__": main()
