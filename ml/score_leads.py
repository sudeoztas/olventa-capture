from __future__ import annotations

import joblib
import pandas as pd

import db
from features import FEATURE_COLUMNS, build_features

MODEL_PATH = "model.pkl"


def score_and_write(client, model, leads: list[dict], widget_field_defs: dict[str, list[dict]]) -> int:
    """Score every row in `leads` and write leads.score back. Recomputes
    every lead on every run (idempotent, no incremental bookkeeping) and
    returns how many rows were updated."""
    if not leads:
        return 0

    rows = [build_features(lead, len(widget_field_defs.get(lead["widget_id"], []))) for lead in leads]
    X = pd.DataFrame(rows)[FEATURE_COLUMNS]
    probabilities = model.predict_proba(X)[:, 1]

    for lead, p in zip(leads, probabilities):
        score = int(round(min(max(p, 0.0), 1.0) * 100))
        db.write_score(client, lead["id"], score)

    return len(leads)


def main() -> None:
    model = joblib.load(MODEL_PATH)
    client = db.get_client()
    leads = db.fetch_leads_with_outcomes(client)
    widget_field_defs = db.fetch_widget_field_defs(client)

    updated = score_and_write(client, model, leads, widget_field_defs)
    print(f"{updated} lead skorlandi ve Supabase'e yazildi.")


if __name__ == "__main__":
    main()
