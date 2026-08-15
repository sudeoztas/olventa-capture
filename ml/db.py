from __future__ import annotations

import os

from dotenv import load_dotenv
from supabase import Client, create_client

load_dotenv()

# Fields that map to their own leads columns rather than the data jsonb
# blob -- excluded when counting a widget's "extra" template fields.
FIXED_FIELD_KEYS = {"name", "contact", "message"}


def get_client() -> Client:
    url = os.environ["SUPABASE_URL"]
    key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
    return create_client(url, key)


def fetch_leads_with_outcomes(client: Client) -> list[dict]:
    """Every lead, with its appointments' statuses embedded so the caller
    can derive the conversion label (confirmed appointment) without a
    second round trip."""
    res = (
        client.table("leads")
        .select("id, widget_id, contact, message, data, contact_preference, created_at, score, appointments(status)")
        .execute()
    )
    return res.data


def fetch_widget_field_defs(client: Client) -> dict[str, list[dict]]:
    """widget_id -> that widget's non-fixed template field defs (full
    {key, label, type, options?} dicts). The count is used for
    data_completeness_ratio; the full defs (type/options) double as
    realistic shapes for synthetic data generation."""
    res = client.table("widgets").select("id, config").execute()
    result: dict[str, list[dict]] = {}
    for row in res.data:
        config = row.get("config") or {}
        fields = config.get("fields") or []
        result[row["id"]] = [f for f in fields if f.get("key") not in FIXED_FIELD_KEYS]
    return result


def fetch_sector_template_field_defs(client: Client) -> list[list[dict]]:
    """Fallback source of realistic field shapes for synthetic data when
    no real widgets exist yet: each sector_templates row's non-fixed
    field defs."""
    res = client.table("sector_templates").select("fields").execute()
    result = []
    for row in res.data:
        fields = (row.get("fields") or {}).get("fields") or []
        extra = [f for f in fields if f.get("key") not in FIXED_FIELD_KEYS]
        if extra:
            result.append(extra)
    return result


def write_score(client: Client, lead_id: str, score: int) -> None:
    client.table("leads").update({"score": score}).eq("id", lead_id).execute()
