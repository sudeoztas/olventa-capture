from __future__ import annotations

import random
from datetime import datetime, timedelta

import numpy as np
import pandas as pd

from features import build_features

# Structural fallback only used if the DB has neither real widgets nor
# sector_templates yet (fresh install) -- a generic select + free-text
# shape, not tied to any sector.
GENERIC_FALLBACK_SHAPES = [
    [
        {"key": "konu", "label": "Konu", "type": "select", "options": ["Genel Bilgi", "Fiyat Teklifi", "Destek", "Diger"]},
        {"key": "detay", "label": "Detay", "type": "text"},
    ]
]

LOREM_WORDS = (
    "merhaba talep bilgi almak istiyorum fiyat randevu uygun zaman "
    "musait misiniz detay paylasabilir misiniz tesekkurler acil durum "
    "iletisim numaram asagida yer almaktadir lutfen donus yapin"
).split()


def _random_text(min_words: int, max_words: int) -> str:
    n = random.randint(min_words, max_words)
    return " ".join(random.choices(LOREM_WORDS, k=n))


def _random_contact() -> str:
    if random.random() < 0.55:
        return f"kisi{random.randint(1, 9999)}@example.com"
    return f"05{random.randint(300000000, 599999999)}"


def _random_created_at() -> datetime:
    days_ago = random.uniform(0, 90)
    return datetime.utcnow() - timedelta(days=days_ago)


def _random_lead_row(field_shapes: list[list[dict]]) -> tuple[dict, int]:
    shape = random.choice(field_shapes)

    data = {}
    for field in shape:
        if random.random() > 0.7:  # not every field gets filled in
            continue
        if field.get("type") == "select" and field.get("options"):
            data[field["key"]] = random.choice(field["options"])
        else:
            data[field["key"]] = _random_text(1, 4)

    message = _random_text(3, 30) if random.random() < 0.8 else ""
    contact_preference = "direct_contact" if random.random() < 0.15 else None

    lead_row = {
        "message": message,
        "contact": _random_contact(),
        "data": data,
        "contact_preference": contact_preference,
        "created_at": _random_created_at(),
    }
    return lead_row, len(shape)


def generate_synthetic_dataset(
    field_shapes: list[list[dict]] | None = None,
    n: int = 800,
    target_positive_rate: float = 0.175,
    seed: int = 42,
) -> pd.DataFrame:
    """Fabricate n leads-shaped rows and a synthetic conversion label.

    field_shapes come from the real DB when available (real widgets'
    template fields, or sector_templates as a fallback) so the fake
    `data` blobs look like real ones; only falls back to a generic
    built-in shape if the DB has neither.
    """
    random.seed(seed)
    np.random.seed(seed)

    shapes = field_shapes or GENERIC_FALLBACK_SHAPES

    rows = []
    for _ in range(n):
        lead_row, expected_field_count = _random_lead_row(shapes)
        rows.append(build_features(lead_row, expected_field_count))

    df = pd.DataFrame(rows)

    # Learnable-but-noisy label: a handful of the generic features
    # nudge conversion odds, standardized where the raw scale would
    # otherwise dominate, then calibrated so the *average* probability
    # lands on target_positive_rate before sampling.
    message_length_z = (df["message_length"] - df["message_length"].mean()) / (df["message_length"].std() or 1)

    raw_score = (
        1.1 * message_length_z
        + 1.3 * df["contact_preference_direct"]
        + 0.9 * df["data_completeness_ratio"]
        + 0.5 * df["is_business_hours"]
    )
    logit_target = np.log(target_positive_rate / (1 - target_positive_rate))
    noise = np.random.normal(0, 0.6, size=n)

    # sigmoid is convex in the low-probability regime targeted here, so
    # E[sigmoid(z + noise)] runs above sigmoid(E[z]) (Jensen's
    # inequality) -- one empirical correction pass on the intercept
    # keeps the realized rate close to target_positive_rate instead of
    # calibrating only the noise-free mean.
    intercept = logit_target - raw_score.mean()
    p = 1 / (1 + np.exp(-(intercept + raw_score + noise)))
    intercept += logit_target - np.log(p.mean() / (1 - p.mean()))
    p = 1 / (1 + np.exp(-(intercept + raw_score + noise)))

    df["converted"] = np.random.binomial(1, p)
    return df
