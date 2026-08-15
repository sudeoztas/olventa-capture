# M6 — Lead Skorlama (ML)

**Amaç:** lead'leri dönüşme olasılığına göre önceliklendirmek, işletmenin dikkatini en muhtemel
dönüşecek kişilere yönlendirmek.

**İlgili commit'ler:** `983cfd8` (pipeline'ın kendisi), `ee23dfc` (bu milestone'un dayandığı
lead–randevu bağlantı düzeltmesi, aşağıda açıklanıyor), `97ecc20` (zamanlanmış otomatik
çalıştırma).

## 1. Problemi çerçeveleme

**Etiket ("dönüşüm" ne demek):** lead'e bağlı en az bir `appointments` satırının
`status = 'confirmed'` olması. Bu, şemadaki tek belirsiz olmayan "iş değeri gerçekleşti"
sinyali. `contact_preference = 'direct_contact'` gerçek bir ilgi sinyali ama kesin bir sonuç
değil — bu yüzden etiket değil, bir **özellik** olarak kullanıldı.

Bu etiketin güvenilir olması, `appointments.lead_id`'nin doğru lead'e işaret etmesine bağlı.
`book_slot()` başlangıçta randevu için hep **yeni bir lead** oluşturuyordu (aynı ziyaretçiyi iki
kopuk kayda bölerek) — M6'ya başlamadan hemen önce bu düzeltildi
([supabase/migrations/20260813150000_link_appointment_to_lead.sql](../../supabase/migrations/20260813150000_link_appointment_to_lead.sql)),
yoksa "dönüşüm" etiketi anlamsız olurdu.

**Gerçek veri vs. sentetik veri:** proje çok yeni, yeterli gerçek dönüşüm verisi yok. Pipeline
bunu otomatik yönetiyor — 3 günden eski en az 50 lead ve en az 10 dönüşüm varsa gerçek veriyle,
yoksa şema uyumlu sentetik veriyle eğitiyor ([ml/train.py](../../ml/train.py)'deki
`_build_training_set`). Hangisinin kullanıldığı her çalıştırmada
[ml/evaluation_report.md](../../ml/evaluation_report.md)'e yazılıyor.

## 2. Özellikler ve model

[ml/features.py](../../ml/features.py) — mesaj uzunluğu, doldurulan şablon alanı oranı,
iletişim tercihi, gönderim saati gibi **genel/davranışsal** sinyaller. `widget_id`/`sector`
bilinçli olarak dışarıda — M5'in "şablonlar veri, kod değil" prensibinin ML tarafındaki
karşılığı: model belirli bir işletmeyi ya da sektörü ezberlemesin, hepsinde genellenebilir bir
davranış sinyali öğrensin.

Model: `LogisticRegression(class_weight='balanced')`, küçük/sentetik veri hacminde bir karar
ağacının ezberlemesindense doğrusal modelin daha güvenilir olması ve katsayıların
yorumlanabilir olması tercih edildi.

## 3. Skor nasıl üretiliyor ve dashboard'a gidiyor

`score = round(olasılık × 100)` → `leads.score` (integer, 0-100). Henüz skorlanmamış lead'ler
`NULL` kalıyor. Dashboard'un **Görüşme Talebi** sayfası
([LeadsList.tsx](../../dashboard/src/components/LeadsList.tsx)) skora göre azalan sırada
listeliyor, `NULL`'lar en sona.

## 4. Çalıştırma: elle ve otomatik

- **Elle**: `cd ml && python train.py` (eğit + değerlendir + skorla) ya da
  `python score_leads.py` (sadece yeniden skorla). Ayrıntılı kurulum: [ml/README.md](../../ml/README.md).
- **Otomatik**: [.github/workflows/score_leads.yml](../../.github/workflows/score_leads.yml)
  her gün 03:00 UTC'de `train.py`'ı çalıştırıyor, `evaluation_report.md` değiştiyse commit'liyor.
  Repo secrets'a `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` eklenmesi gerekiyor.

## 5. Adım adım: doğrulama

1. `ml/.env`'i doldur (`SUPABASE_SERVICE_ROLE_KEY` — Supabase Dashboard → Project Settings →
   API → service_role secret).
2. `cd ml && python3 -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt`.
3. `python train.py` — konsolda hangi veri kaynağının kullanıldığını (`Eğitim verisi: ...`) ve
   precision/recall raporunu gör.
4. `ml/evaluation_report.md` ve `ml/model.pkl` oluşmuş olmalı.
5. Dashboard → **Görüşme Talebi**'ni aç → "Puan" sütununda sayısal skorlar görünmeli, liste
   yüksekten düşüğe sıralı olmalı.
6. Zamanlanmış job'u test etmek istersen: GitHub → **Actions** → "Lead skorlarını güncelle" →
   **Run workflow**, birkaç dakika içinde yeşil tik gelmeli.

## 6. Bilinen sınırlamalar

`ml/evaluation_report.md`'de ayrıntılı: sentetik veri kullanılıyorsa sonuçlar gerçek davranışı
değil tasarlanan korelasyonları yansıtır; sağ-sansürleme (yeni lead'lerin henüz dönüşmeye
zamanı olmaması) için 3 günlük bir eşik var ama bu eşik veriden türetilmedi; az işletme sayısı
nedeniyle sektörler arası genelleme test edilmedi.
