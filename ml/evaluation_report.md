# Lead Skorlama Modeli — Değerlendirme Raporu

Oluşturulma: 2026-10-06T09:44:42

## Ne yapıyor

Bir lead'in randevuya dönüşme (confirmed appointment) olasılığını tahmin eden ikili
sınıflandırma modeli. Etiket: lead'e bağlı en az bir `appointments` satırının
`status = 'confirmed'` olması ([supabase/migrations/20260813150000_link_appointment_to_lead.sql](../supabase/migrations/20260813150000_link_appointment_to_lead.sql)
sayesinde `lead_id` artık güvenilir).

Eğitim verisi kaynağı: sentetik veri (gercek veri yetersiz: n=19, pozitif=4; esikler: n>=50, pozitif>=10; sentetik n=800, pozitif=159) (taban dönüşüm oranı: %19.9).

## Kullanılan özellikler

- `message_length`: Mesaj alaninin karakter uzunlugu
- `message_word_count`: Mesajdaki kelime sayisi
- `has_message`: Mesaj alani dolduruldu mu (1/0)
- `contact_preference_direct`: Ziyaretci randevu yerine dogrudan iletisim istedi mi (1/0)
- `data_field_count`: Sablona ozel alanlardan kac tanesi dolduruldu
- `data_completeness_ratio`: Doldurulan sablon alani orani (0-1)
- `contact_channel_email`: Iletisim bilgisi e-posta gibi mi, '@' iceriyor mu (1/0)
- `created_hour`: Kaydin olusturuldugu saat (0-23)
- `is_business_hours`: 09:00-18:00 arasinda mi olusturuldu (1/0)
- `is_weekday`: Hafta ici mi olusturuldu (1/0)

`widget_id`, `business_id` ve `sector` kasıtlı olarak dışarıda bırakıldı: model az
sayıdaki mevcut işletmeyi ezberlemesin ve sektöre özel mantık içermesin diye — şablonlar
veri/config olarak kalmalı, model kodunda değil.

## Model

`LogisticRegression(class_weight='balanced')`, `StandardScaler` ile birlikte bir
pipeline içinde. %75/%25 stratified train/test bölünmesi, `random_state=42`.

## Ne kadar iyi

```
              precision    recall  f1-score   support

   dönüşmedi       0.86      0.66      0.74       160
     dönüştü       0.29      0.57      0.39        40

    accuracy                           0.64       200
   macro avg       0.58      0.62      0.57       200
weighted avg       0.75      0.64      0.67       200

```

Karışıklık matrisi (satır=gerçek, sütun=tahmin; sıra: [dönüşmedi, dönüştü]):

```
[[105  55]
 [ 17  23]]
```

Not: sınıf dengesizliği nedeniyle yalın doğruluk (accuracy) yanıltıcı olabilir — yukarıdaki
precision/recall/F1 değerlerine bakın, accuracy'ye değil.

## Sınırlamalar

- Eğitim verisi sentetikse: sonuçlar gerçek kullanıcı davranışını değil, tasarlanan
  korelasyonları yansıtır. Yeterli gerçek veri biriktikçe (>= 50 lead, >=
  10 dönüşüm, 3 günden eski) pipeline otomatik olarak gerçek
  veriye geçer.
- Eğitim setine sadece 3 günden eski lead'ler dahil edildi (sağ-sansürleme
  önlemi: yeni lead'ler henüz dönüşmeye zaman bulamadığı için "dönüşmedi" olarak yanlış
  etiketlenmesin diye). Bu eşik veriden türetilmedi, kaba bir önlemdir.
- Az sayıda işletme/widget var; modelin farklı sektörlere genellemesi test edilmedi.
- Train/test bölünmesi rastgele, zaman bazlı değil — gerçek dağıtım senaryosu olan
  "geçmişten geleceği tahmin et"i doğrulamıyor.
- Model kasıtlı olarak sektöre özel anlam taşıyan özellik içermiyor (ör. "bu dava türü daha
  çok dönüşüyor" öğrenemez) — sadece genel davranışsal sinyaller kullanıyor.
- Skorlama elle çalıştırılıyor (`python score_leads.py`); çalıştırmalar arasında yeni
  lead'lerin skoru boş (`score = NULL`) kalır.
