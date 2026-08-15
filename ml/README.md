# ml — Lead Skorlama (M6)

Bir lead'in randevuya dönüşme (confirmed appointment) olasılığını tahmin eden, sonucu
`leads.score` kolonuna yazan basit bir Python pipeline'ı. Dashboard bu skora göre lead'leri
sıralar (bkz. [dashboard/src/components/LeadsList.tsx](../dashboard/src/components/LeadsList.tsx)).

## Kurulum

```bash
cd ml
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

`.env` içine `SUPABASE_SERVICE_ROLE_KEY`'i yapıştır — Supabase Dashboard → Project Settings →
API → **service_role secret**. Bu anahtar RLS'i bypass eder (doğrudan DB erişimiyle aynı güven
seviyesi); **asla git'e commit etme, tarayıcıya gönderilen hiçbir koda ekleme.** `.env` zaten
`ml/.gitignore`'da.

## Çalıştırma

```bash
python train.py       # ilk çalıştırma / yeniden eğitim: eğitir, değerlendirir,
                       # evaluation_report.md'yi yazar, model.pkl'i kaydeder,
                       # VE mevcut tüm lead'leri skorlayıp Supabase'e yazar
python score_leads.py  # sadece yeniden skorla (model.pkl'i yeniden eğitmeden),
                        # örn. yeni lead'ler biriktikten sonra
```

## Nasıl çalışıyor

- **Etiket**: lead'e bağlı en az bir `appointments` satırının `status = 'confirmed'` olması.
- **Veri kaynağı**: yeterli gerçek lead varsa (≥50, ≥10 dönüşüm, 3 günden eski) gerçek veri;
  yoksa şema uyumlu sentetik veri (`synthetic_data.py`) — hangisinin kullanıldığı
  `evaluation_report.md`'de yazar.
- **Özellikler**: `features.py` — mesaj uzunluğu, doldurulan alan oranı, iletişim tercihi vb.
  genel/davranışsal sinyaller. Sektöre özel hiçbir alan yok (`widget_id`/`sector` dahil değil) —
  şablonlar veri olarak kalmalı, model kodunda sektör mantığı olmamalı.
- **Model**: `LogisticRegression(class_weight='balanced')`, `StandardScaler` ile pipeline.
- **Skor**: `leads.score` integer, 0–100 (olasılık × 100). Henüz skorlanmamış lead'ler `NULL`
  kalır.

Dosyalar: `db.py` (Supabase okuma/yazma), `features.py` (özellik mühendisliği, hem eğitim hem
skorlama tarafından kullanılıyor), `synthetic_data.py`, `train.py`, `score_leads.py`.

## `evaluation_report.md`

Her `train.py` çalıştırmasında yeniden üretilir: modelin ne yaptığı, hangi veri kaynağının
kullanıldığı, precision/recall/F1 (sınıf dengesizliği nedeniyle accuracy değil), ve
sınırlamalar (sentetik veri, sağ-sansürleme, küçük işletme sayısı, rastgele train/test
bölünmesi).

## Zamanlanmış çalıştırma (GitHub Actions)

Elle çalıştırmaya ek olarak, [.github/workflows/score_leads.yml](../.github/workflows/score_leads.yml)
her gün 03:00 UTC'de otomatik olarak `train.py`'ı çalıştırır (repo → **Actions** sekmesinden
"Run workflow" ile elle de tetiklenebilir). `evaluation_report.md` değiştiyse otomatik commit'lenir.

Çalışması için repo'ya iki secret eklenmesi gerekiyor (GitHub → repo → **Settings → Secrets and
variables → Actions → New repository secret**):

- `SUPABASE_URL` — `.env`'deki ile aynı.
- `SUPABASE_SERVICE_ROLE_KEY` — `.env`'deki ile aynı, service_role secret.

Bu ikisi eklenmeden workflow her gece başarısız olur (Supabase'e bağlanamaz) — zararsız ama
gereksiz; secrets eklenene kadar elle çalıştırmaya devam edebilirsin.

İki çalıştırma arasında (elle ya da zamanlanmış) yeni gelen lead'ler bir sonraki çalıştırmaya
kadar skorsuz (`NULL`) kalır — bu normal, `score_leads.py`/`train.py` her çalıştığında tüm
lead'leri yeniden hesaplıyor.
