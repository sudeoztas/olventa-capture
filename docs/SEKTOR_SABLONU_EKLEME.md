# Yeni Bir Sektör Şablonu Ekleme Rehberi

İki farklı yol var, ikisi de bugün gerçekten çalışıyor. Hangisini seçeceğin, ihtiyacına bağlı.

## Yol A — Self-serve: sadece kendi widget'ını özelleştir (kod/SQL yok)

Bir işletme sahibi, önceden tanımlı bir "Hukuk" / "Kuaför" şablonuna ihtiyaç duymadan, kendi
widget'ının alanlarını tamamen kendisi kurabilir. Bu, projenin "self-serve, never done-for-them"
prensibinin tam karşılığı — yeni bir sektör için bizim (geliştirici olarak) hiçbir şey
yapmamıza gerek yok.

1. Dashboard → **Widget Ayarları**
   ([dashboard/src/components/WidgetTemplateEditor.tsx](../dashboard/src/components/WidgetTemplateEditor.tsx)).
2. İstersen mevcut şablonlardan birini uygula (aşağıdaki alan listesi ona göre dolar), istersen
   sıfırdan başla.
3. **"Alan ekle"** ile istediğin kadar alan ekle: etiket yaz, tipini seç (Metin / Uzun metin /
   Seçenekli — seçenekli için virgülle ayrılmış liste), gerekirse mevcut alanları düzenle/sil.
4. **"Değişiklikleri kaydet"** — bu, `widgets.config.fields`'a yazılır ve widget anında yeni
   alanlarla formu gösterir (kod değişikliği, deploy, migration — hiçbiri gerekmez).

Bu, tek bir widget'a özel kalır — başka bir işletme bu alan setini şablon olarak seçemez. Bunu
başka işletmelerin de seçebileceği, isimli, yeniden kullanılabilir bir şablon yapmak istiyorsan
Yol B'ye bak.

## Yol B — Yeniden kullanılabilir bir şablon ekle (`sector_templates` satırı, SQL)

Bugün `sector_templates` tablosuna yeni satır eklemenin dashboard'da bir arayüzü yok — mevcut iki
şablon (Hukuk, Kuaför) bir migration dosyasıyla eklendi
([supabase/migrations/20260812150000_sector_templates.sql](../supabase/migrations/20260812150000_sector_templates.sql)).
Üçüncü bir şablon eklemek de aynı deseni izliyor:

```sql
insert into public.sector_templates (id, name, fields, appointment_types)
values (
  gen_random_uuid(),
  'Diş Kliniği — Randevu Talebi',
  '{
    "title": "Randevu Talep Edin",
    "submitLabel": "Randevu Talebi Gönder",
    "fields": [
      {"key": "name", "label": "Ad Soyad", "type": "text", "required": true},
      {"key": "contact", "label": "Telefon", "type": "text", "required": true},
      {"key": "treatment", "label": "Tedavi Türü", "type": "select", "required": true,
       "options": ["Muayene", "Dolgu", "Kanal Tedavisi", "İmplant", "Diğer"]},
      {"key": "message", "label": "Eklemek istediğiniz bir not var mı?", "type": "textarea", "required": false}
    ]
  }'::jsonb,
  '["Muayene (20 dk)", "Detaylı Tedavi Görüşmesi (40 dk)"]'::jsonb
);
```

Notlar:

- `fields` bir jsonb **nesnesi** (`title`/`submitLabel`/`fields` üçlüsü) — Widget Ayarları'nın
  "Şablonu uygula" butonu bu nesneyi olduğu gibi `widgets.config`'e kopyalar
  ([WidgetTemplateEditor.tsx:83-87](../dashboard/src/components/WidgetTemplateEditor.tsx)).
- `field.type` sadece `"text"` | `"textarea"` | `"select"` olabilir (widget/dashboard kodu bu
  üçünü biliyor).
- `name`/`contact`/`message` anahtarlı alanlar `leads` tablosunun kendi kolonlarına yazılır;
  başka her anahtar (`treatment` gibi) `leads.data` jsonb'sine gider — bu yüzden Yol A'daki alan
  editörü de aynı şekilde çalışıyor, tutarlı.
- `appointment_types` seedleniyor ama widget'ın randevu alma formuna henüz bağlanmadı (M4'ten
  beri kapsam dışı, bkz. kök [README.md](../README.md)'deki not) — sadece kolon dolu dursun diye
  var.
- Bu SQL'i çalıştırdıktan sonra şablon, her işletmenin **Widget Ayarları** sayfasındaki şablon
  seçim listesinde otomatik görünür (`sector_templates` herkese açık okunabilir).

Bunu bir migration dosyası (`supabase/migrations/<tarih>_<isim>.sql`) olarak eklemen, mevcut
migration geçmişiyle tutarlı kalması ve `supabase db push` ile diğer ortamlara da taşınabilmesi
için önerilir.
