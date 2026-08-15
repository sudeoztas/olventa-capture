# M5 — Sektör Şablonları

**Amaç:** aynı widget, sektöre göre önceden yapılandırılmış, self-serve — projenin asıl
farklılaştırıcısı ("boş bir form builder değil, sektörü bilen şablonlar").

**İlgili commit:** `3d84f20` — "M5: sector templates + self-service dynamic form fields"

## 1. Tasarım prensibi

Yeni bir sektör eklemek **veri/config** olmalı, **kod** olmamalı. Bu, `sector_templates`
tablosunun tasarımına doğrudan yansıyor: bir şablon, tek bir jsonb nesnesi
([supabase/migrations/20260812150000_sector_templates.sql](../../supabase/migrations/20260812150000_sector_templates.sql)):

```json
{
  "title": "Ücretsiz Ön Görüşme Talep Edin",
  "submitLabel": "Görüşme Talep Et",
  "fields": [
    {"key": "name", "label": "Ad Soyad", "type": "text", "required": true},
    {"key": "case_type", "label": "Dava Türü", "type": "select", "required": true,
     "options": ["Boşanma", "İş Hukuku", "..."]},
    {"key": "message", "label": "Durumunuzu kısaca özetleyin", "type": "textarea"}
  ]
}
```

Bir şablon "uygulamak", bu nesneyi olduğu gibi `widgets.config`'e kopyalamaktan ibaret
([WidgetTemplateEditor.tsx:83-87](../../dashboard/src/components/WidgetTemplateEditor.tsx)) —
widget/dashboard kodunda hiçbir yerde `if (sector === 'hukuk')` yok.

Bugün iki gerçek şablon var: **Hukuk — Yeni Müvekkil Görüşmesi** (Dava Türü dropdown'lı) ve
**Kuaför — Randevu Talebi** (Hangi Hizmet dropdown'lı).

## 2. Widget tarafı: dinamik form

[widget/src/App.tsx](../../widget/src/App.tsx), `widget.config.fields`'a bakıp formu satır satır
kuruyor (`text`/`textarea`/`select`). Hiç şablon uygulanmamışsa sabit 3 alanlık varsayılana
düşüyor (`DEFAULT_FIELDS`) — geriye dönük uyumlu.

Alan-veri eşlemesi: `name`/`contact`/`message` anahtarlı alanlar `leads`'in kendi kolonlarına,
başka her şey (`case_type`, `service`, ...) `leads.data` jsonb'sine yazılıyor.

**Kapsam notu:** dinamik alanlar sadece mesaj formuna uygulandı; M4'ün randevu formu hâlâ sabit
Ad Soyad/İletişim/Not alanlarını kullanıyor — `book_slot()`'un imzasını genişletmek o zaman
kapsam dışı bırakıldı (M4'teki RLS sorunlarından hemen sonra).

## 3. Dashboard tarafı: self-serve düzenleme

Dashboard → **Widget Ayarları** ([WidgetTemplateEditor.tsx](../../dashboard/src/components/WidgetTemplateEditor.tsx)):

1. Bir şablon seçip **"Şablonu uygula"** — `widgets.config`'i tamamen değiştirir.
2. Uygulandıktan sonra alan listesi elle düzenlenebilir: etiket değiştir, yeni alan ekle
   (Metin / Uzun metin / Seçenekli), alan sil.
3. **"Değişiklikleri kaydet"** — sadece `fields`'ı günceller, `title`/`submitLabel` şablondan
   kalan haliyle korunur.

Bu, M5'in "self-serve" iddiasının kanıtı: bir işletme sahibi hiç şablon kullanmadan da kendi
alan setini tamamen kendisi kurabilir (bkz. [Yol A, docs/SEKTOR_SABLONU_EKLEME.md](../SEKTOR_SABLONU_EKLEME.md)).

## 4. Adım adım: bir şablon uygulama ve özelleştirme

1. Dashboard → **Widget Ayarları**.
2. Şablon listesinden birini seç → **"Şablonu uygula"**.
3. Widget'ı aç (`?widgetId=...`) → formun yeni başlık/alanlarla göründüğünü doğrula.
4. Dashboard'a dön, **"Alan ekle"** ile yeni bir alan ekle (örn. bir Seçenekli alan,
   virgülle ayrılmış seçeneklerle) → **"Değişiklikleri kaydet"**.
5. Widget'ı yenile → yeni alanın formda göründüğünü doğrula.
6. Formu doldurup gönder → Dashboard → **Görüşme Talebi**'nde yeni alanın değerinin "Ek bilgi"
   sütununda (ya da lead detay panelinde) göründüğünü doğrula.

Üçüncü, tamamen yeni bir **yeniden kullanılabilir** şablon eklemek istersen (başka
işletmelerin de seçebileceği, isimli bir şablon): [docs/SEKTOR_SABLONU_EKLEME.md → Yol B](../SEKTOR_SABLONU_EKLEME.md).
