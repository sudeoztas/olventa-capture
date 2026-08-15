# Proje Sonuç Raporu — Lead Collector

## Ne yapıldı (M1–M7)

- **M1 — Temeller**: `businesses` / `widgets` / `leads` / `appointments` / `sector_templates`
  şeması, Supabase Auth ile işletme sahibi girişi, RLS.
- **M2 — Uçtan uca lead yakalama**: Basit form → Supabase'e kayıt → dashboard'da liste. Temel
  döngü kanıtlandı.
- **M3 — Gömülebilirlik**: Vanilla-JS `embed.js` snippet'i, `<iframe>` izolasyonu, boyut
  otomasyonu (`postMessage` handshake), gerçek olmayan bir sitede test.
- **M4 — Randevu alma**: Owner tarafından tanımlanan uygunluk saatleri, atomik slot kilitleme
  (`book_slot()`), onay ekranı.
- **M5 — Sektör şablonları**: `sector_templates` veri/config olarak alan tanımlar, dashboard'da
  self-serve uygulama + alan düzenleme. İki gerçek şablon (Hukuk, Kuaför).
- **M6 — Lead skorlama (ML)**: Python pipeline, dönüşüm olasılığına göre `leads.score` yazıyor,
  dashboard skora göre sıralıyor. Detay aşağıda.
- **M7 — Dokümantasyon**: bu rapor + [docs/milestones/](milestones/M7_dokumantasyon.md)'da her
  milestone için ayrı, adım adım dokümantasyon + [ml/README.md](../ml/README.md),
  [docs/GOMME_REHBERI.md](GOMME_REHBERI.md), [docs/SEKTOR_SABLONU_EKLEME.md](SEKTOR_SABLONU_EKLEME.md).

## Önemli kararlar

- **İframe izolasyonu**: widget her zaman bir `<iframe>` içinde çalışıyor — müşteri sitesinin
  CSS/JS'i widget'ı bozamaz, widget da müşteri sitesini bozamaz. Boyut, sabit değil,
  `postMessage` ile içerik değiştikçe otomatik ayarlanıyor.
- **Sıralı akış (mesaj → randevu)**: başlangıçta ziyaretçiye "mesaj mı, randevu mu" diye
  sorulmuyordu; önce her zaman mesaj formu, ardından (uygun slot varsa) otomatik olarak randevu
  adımı geliyor — daha az karar yorgunluğu, daha yüksek tamamlama oranı hedefleniyor.
- **Lead–randevu bağlantısı düzeltmesi**: `book_slot()` başlangıçta her randevuda ayrı bir
  `leads` satırı oluşturuyordu; bu, aynı ziyaretçiyi iki kopuk kayda bölüyordu.
  [20260813150000_link_appointment_to_lead.sql](../supabase/migrations/20260813150000_link_appointment_to_lead.sql)
  ile randevu artık formu dolduran aynı lead'e bağlanıyor — hem dashboard'daki birleşik
  görünüm hem de M6'nın "dönüşüm" etiketi bu düzeltmeye dayanıyor.
- **Şablonlar veri, kod değil**: yeni bir sektör eklemek `sector_templates`'e bir satır eklemek
  (veya işletme sahibinin kendi alan editörüyle self-serve yapması) — widget/dashboard kodunda
  hiçbir sektöre özel `if` yok. M6'nın özellik mühendisliği de bilinçli olarak bu prensibe
  uydu: model `sector`/`widget_id` görmüyor, sadece genel davranışsal sinyaller kullanıyor.

## M6 — ML sonuçları

Model: `LogisticRegression(class_weight='balanced')`. Etiket: lead'e bağlı onaylı (`confirmed`)
bir randevu olması. Şu an gerçek veri eşiğinin (≥50 lead, ≥10 dönüşüm) altında olduğumuz için
pipeline sentetik veriyle eğitildi — bu, tasarım gereği: yeterli gerçek veri biriktikçe pipeline
otomatik olarak gerçek veriye geçiyor, kod değişikliği gerekmiyor.

Kesin precision/recall/F1 sayıları ve sınırlamalar için bkz.
**[ml/evaluation_report.md](../ml/evaluation_report.md)** (her `train.py` çalıştırmasında güncel
kalır). Özetle: model, çoğunluk sınıfını ezbere tahmin eden yalın bir taban çizgiyi anlamlı
şekilde geçiyor — yani öğrenilebilir bir sinyal var, ama küçük/sentetik veri setiyle sonuçlar
temkinli okunmalı.

## Sırada ne var (kapsam dışı bırakılanlar)

Geliştirme planında bilinçli olarak kapsam dışı tutuldu:

- Olventa CRM entegrasyonu (veri modeli buna izin verecek şekilde tasarlandı, ama bağlantı
  kurulmadı)
- Widget için faturalama/ödeme
- Daha gelişmiş ML (şu an bilinçli olarak basit — sofistikasyon sonraya bırakıldı)
- E-posta/SMS bildirim altyapısı (ekran üstü onay yeterli görüldü)
- Çok dilli widget

**Sonradan çözülenler:** `embed.js` artık `widget/public/embed.js`'de yaşıyor, widget'ın kendi
Vercel deploy'undan servis ediliyor (ayrı hosting gerekmiyor, bkz.
[docs/GOMME_REHBERI.md](GOMME_REHBERI.md)); ve M6'nın skorlaması artık
[.github/workflows/score_leads.yml](../.github/workflows/score_leads.yml) ile günlük otomatik
çalışıyor (repo secrets'a `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` eklenmesi gerekiyor — bkz.
[ml/README.md](../ml/README.md)), elle çalıştırma da hâlâ mümkün.

Gerçek bir müşteriye gömme adımı vermeden önce kalan tek pratik eksik: yeterli gerçek lead
birikmemiş olması — model hâlâ sentetik veriyle çalışıyor, gerçek dönüşüm verisi yansımıyor.
Bu, tasarım gereği kendiliğinden çözülecek (eşik aşılınca pipeline otomatik geçiş yapıyor), yeni
bir kod değişikliği gerekmiyor.
