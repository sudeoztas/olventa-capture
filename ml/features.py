from __future__ import annotations

from datetime import datetime

from dateutil.parser import isoparse

# key -> one-line Turkish description, reused verbatim in the generated
# evaluation report so the report can't drift from what the code actually
# computes.
FEATURE_DESCRIPTIONS = {
    "message_length": "Mesaj alaninin karakter uzunlugu",
    "message_word_count": "Mesajdaki kelime sayisi",
    "has_message": "Mesaj alani dolduruldu mu (1/0)",
    "contact_preference_direct": "Ziyaretci randevu yerine dogrudan iletisim istedi mi (1/0)",
    "data_field_count": "Sablona ozel alanlardan kac tanesi dolduruldu",
    "data_completeness_ratio": "Doldurulan sablon alani orani (0-1)",
    "contact_channel_email": "Iletisim bilgisi e-posta gibi mi, '@' iceriyor mu (1/0)",
    "created_hour": "Kaydin olusturuldugu saat (0-23)",
    "is_business_hours": "09:00-18:00 arasinda mi olusturuldu (1/0)",
    "is_weekday": "Hafta ici mi olusturuldu (1/0)",
}

FEATURE_COLUMNS = list(FEATURE_DESCRIPTIONS.keys())


def parse_created_at(value) -> datetime:
    """Postgres/PostgREST timestamps can carry fractional-second
    precision Python 3.9's datetime.fromisoformat can't parse (it only
    accepts 3 or 6 digits) -- dateutil handles any precision."""
    if isinstance(value, datetime):
        return value
    return isoparse(str(value))


def build_features(lead_row: dict, expected_field_count: int) -> dict:
    """Derive the model's feature vector from one leads row (plus how
    many non-fixed template fields its widget defines, for the
    completeness ratio). Used identically for real leads, synthetic
    leads, and scoring -- the single source of truth for feature logic.
    """
    message = lead_row.get("message") or ""
    contact = lead_row.get("contact") or ""
    data = lead_row.get("data") or {}
    data_field_count = sum(1 for v in data.values() if v not in (None, ""))
    created_at = parse_created_at(lead_row["created_at"])

    return {
        "message_length": len(message),
        "message_word_count": len(message.split()),
        "has_message": 1 if message else 0,
        "contact_preference_direct": 1 if lead_row.get("contact_preference") == "direct_contact" else 0,
        "data_field_count": data_field_count,
        "data_completeness_ratio": min(data_field_count / expected_field_count, 1.0) if expected_field_count else float(data_field_count > 0),
        "contact_channel_email": 1 if "@" in contact else 0,
        "created_hour": created_at.hour,
        "is_business_hours": 1 if 9 <= created_at.hour < 18 else 0,
        "is_weekday": 1 if created_at.weekday() < 5 else 0,
    }


def is_converted(lead_row: dict) -> bool:
    """Label: the lead has at least one confirmed appointment."""
    appointments = lead_row.get("appointments") or []
    return any(a.get("status") == "confirmed" for a in appointments)
