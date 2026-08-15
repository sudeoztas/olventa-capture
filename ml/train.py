from __future__ import annotations

from datetime import datetime, timezone

import joblib
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, confusion_matrix
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

import db
import score_leads
from features import FEATURE_COLUMNS, FEATURE_DESCRIPTIONS, build_features, is_converted, parse_created_at
from synthetic_data import generate_synthetic_dataset

MIN_LEADS = 50
MIN_POSITIVE = 10
MIN_LEAD_AGE_DAYS = 3
MODEL_PATH = "model.pkl"
REPORT_PATH = "evaluation_report.md"
RANDOM_STATE = 42


def _eligible_real_rows(leads: list[dict], widget_field_defs: dict[str, list[dict]]) -> pd.DataFrame:
    """Real leads old enough to have plausibly had time to convert
    (mitigates right-censoring: a 1-day-old lead isn't yet "not
    converted", it just hasn't had time)."""
    now = datetime.now(timezone.utc)
    rows = []
    for lead in leads:
        age_days = (now - parse_created_at(lead["created_at"])).days
        if age_days < MIN_LEAD_AGE_DAYS:
            continue
        features = build_features(lead, len(widget_field_defs.get(lead["widget_id"], [])))
        features["converted"] = int(is_converted(lead))
        rows.append(features)
    return pd.DataFrame(rows)


def _build_training_set(
    client, leads: list[dict], widget_field_defs: dict[str, list[dict]]
) -> tuple[pd.DataFrame, str]:
    real_df = _eligible_real_rows(leads, widget_field_defs)
    n_total = len(real_df)
    n_positive = int(real_df["converted"].sum()) if n_total else 0

    if n_total >= MIN_LEADS and n_positive >= MIN_POSITIVE:
        return real_df, f"gercek veri (n={n_total}, pozitif={n_positive})"

    field_shapes = [f for f in widget_field_defs.values() if f]
    if not field_shapes:
        field_shapes = db.fetch_sector_template_field_defs(client)

    synthetic_df = generate_synthetic_dataset(field_shapes=field_shapes or None)
    n_syn_positive = int(synthetic_df["converted"].sum())
    source = (
        f"sentetik veri (gercek veri yetersiz: n={n_total}, pozitif={n_positive}; "
        f"esikler: n>={MIN_LEADS}, pozitif>={MIN_POSITIVE}; "
        f"sentetik n={len(synthetic_df)}, pozitif={n_syn_positive})"
    )
    return synthetic_df, source


def _write_report(source: str, y: pd.Series, report: str, matrix) -> None:
    base_rate = y.mean()
    feature_lines = "\n".join(f"- `{col}`: {FEATURE_DESCRIPTIONS[col]}" for col in FEATURE_COLUMNS)

    content = f"""# Lead Skorlama Modeli — Değerlendirme Raporu

Oluşturulma: {datetime.now().isoformat(timespec='seconds')}

## Ne yapıyor

Bir lead'in randevuya dönüşme (confirmed appointment) olasılığını tahmin eden ikili
sınıflandırma modeli. Etiket: lead'e bağlı en az bir `appointments` satırının
`status = 'confirmed'` olması ([supabase/migrations/20260813150000_link_appointment_to_lead.sql](../supabase/migrations/20260813150000_link_appointment_to_lead.sql)
sayesinde `lead_id` artık güvenilir).

Eğitim verisi kaynağı: {source} (taban dönüşüm oranı: %{base_rate * 100:.1f}).

## Kullanılan özellikler

{feature_lines}

`widget_id`, `business_id` ve `sector` kasıtlı olarak dışarıda bırakıldı: model az
sayıdaki mevcut işletmeyi ezberlemesin ve sektöre özel mantık içermesin diye — şablonlar
veri/config olarak kalmalı, model kodunda değil.

## Model

`LogisticRegression(class_weight='balanced')`, `StandardScaler` ile birlikte bir
pipeline içinde. %75/%25 stratified train/test bölünmesi, `random_state={RANDOM_STATE}`.

## Ne kadar iyi

```
{report}
```

Karışıklık matrisi (satır=gerçek, sütun=tahmin; sıra: [dönüşmedi, dönüştü]):

```
{matrix}
```

Not: sınıf dengesizliği nedeniyle yalın doğruluk (accuracy) yanıltıcı olabilir — yukarıdaki
precision/recall/F1 değerlerine bakın, accuracy'ye değil.

## Sınırlamalar

- Eğitim verisi sentetikse: sonuçlar gerçek kullanıcı davranışını değil, tasarlanan
  korelasyonları yansıtır. Yeterli gerçek veri biriktikçe (>= {MIN_LEADS} lead, >=
  {MIN_POSITIVE} dönüşüm, {MIN_LEAD_AGE_DAYS} günden eski) pipeline otomatik olarak gerçek
  veriye geçer.
- Eğitim setine sadece {MIN_LEAD_AGE_DAYS} günden eski lead'ler dahil edildi (sağ-sansürleme
  önlemi: yeni lead'ler henüz dönüşmeye zaman bulamadığı için "dönüşmedi" olarak yanlış
  etiketlenmesin diye). Bu eşik veriden türetilmedi, kaba bir önlemdir.
- Az sayıda işletme/widget var; modelin farklı sektörlere genellemesi test edilmedi.
- Train/test bölünmesi rastgele, zaman bazlı değil — gerçek dağıtım senaryosu olan
  "geçmişten geleceği tahmin et"i doğrulamıyor.
- Model kasıtlı olarak sektöre özel anlam taşıyan özellik içermiyor (ör. "bu dava türü daha
  çok dönüşüyor" öğrenemez) — sadece genel davranışsal sinyaller kullanıyor.
- Skorlama elle çalıştırılıyor (`python score_leads.py`); çalıştırmalar arasında yeni
  lead'lerin skoru boş (`score = NULL`) kalır.
"""
    with open(REPORT_PATH, "w", encoding="utf-8") as f:
        f.write(content)


def train() -> None:
    client = db.get_client()
    leads = db.fetch_leads_with_outcomes(client)
    widget_field_defs = db.fetch_widget_field_defs(client)

    df, source = _build_training_set(client, leads, widget_field_defs)
    print(f"Eğitim verisi: {source}")

    X = df[FEATURE_COLUMNS]
    y = df["converted"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.25, random_state=RANDOM_STATE, stratify=y
    )

    model = Pipeline(
        [
            ("scale", StandardScaler()),
            ("clf", LogisticRegression(class_weight="balanced", max_iter=1000, random_state=RANDOM_STATE)),
        ]
    )
    model.fit(X_train, y_train)

    y_pred = model.predict(X_test)
    report = classification_report(y_test, y_pred, target_names=["dönüşmedi", "dönüştü"], zero_division=0)
    matrix = confusion_matrix(y_test, y_pred)

    joblib.dump(model, MODEL_PATH)
    _write_report(source, y, report, matrix)

    print(report)
    print(f"Model kaydedildi: {MODEL_PATH}")
    print(f"Rapor kaydedildi: {REPORT_PATH}")

    updated = score_leads.score_and_write(client, model, leads, widget_field_defs)
    print(f"{updated} lead skorlandı ve Supabase'e yazıldı.")


if __name__ == "__main__":
    train()
