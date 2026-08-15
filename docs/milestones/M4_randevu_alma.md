# M4 — Randevu Alma

**Amaç:** sadece bir mesaj değil, gerçekten **rezerve edilmiş bir saat** yakalamak.

**İlgili commit'ler:** `e47ce85` ("M4: appointment booking"), `385d22b` ve `f20ddc6`
(availability_slots'a erişimde çıkan iki canlı RLS/schema-cache sorununu düzeltme).

## 1. Veri modeli: `availability_slots`

Tekil zaman dilimleri — haftalık tekrar eden bir program değil, her uygun saat kendi satırı
([supabase/migrations/20260812120000_availability_and_booking.sql](../../supabase/migrations/20260812120000_availability_and_booking.sql)):

```
availability_slots: id, widget_id, start_time, is_booked
```

`is_booked = true` olan satırlar silinmiyor, sadece işaretleniyor — geçmiş doluluk bilgisi
kayboluyor değil.

## 2. `book_slot()` — atomik rezervasyon

En kritik parça: iki ziyaretçi aynı saati aynı anda seçerse, ikisi de "randevu alındı"
görmemeli. Çözüm, `security definer` bir Postgres fonksiyonu:

```sql
select * from availability_slots where id = p_slot_id for update;  -- satırı kilitle
-- sırayla kontrol: bulunamadı mı? zaten dolu mu? geçmişte mi kalmış?
update availability_slots set is_booked = true where id = p_slot_id;
insert into leads (...) ...;         -- ya da mevcut lead'i güncelle (bkz. aşağıdaki not)
insert into appointments (..., status = 'confirmed') ...;
```

`for update` satır kilidi, aynı slot için yarışan iki çağrıdan birinin diğerini bekletmesini
sağlıyor — ikinci çağrı kilit açıldığında `is_booked = true`'yu görüp temiz bir hata mesajıyla
("Bu randevu saati az önce başkası tarafından alındı.") başarısız oluyor, widget bunu
yakalayıp o slotu listeden düşürüyor
([widget/src/App.tsx](../../widget/src/App.tsx)'teki `handleAppointmentSubmit`).

> **Not (sonradan düzeltildi):** `book_slot()` başlangıçta randevu için her zaman **yeni bir
> `leads` satırı** oluşturuyordu — aynı ziyaretçinin mesaj formundan gelen lead'inden kopuk.
> M6 sırasında bu, `p_lead_id` parametresiyle düzeltildi: artık formu dolduran lead'e bağlanıyor.
> Detay: [supabase/migrations/20260813150000_link_appointment_to_lead.sql](../../supabase/migrations/20260813150000_link_appointment_to_lead.sql).

## 3. İki kullanıcı akışı

**İşletme sahibi (dashboard → Randevu Uygunluğu, [AvailabilityManager.tsx](../../dashboard/src/components/AvailabilityManager.tsx)):**
tarih/saat seçip "Uygunluk ekle" ile tek bir slot yayınlar. Dolu slotlar "dolu" etiketiyle
görünür, silinemez; boş slotlar "Sil" ile kaldırılabilir.

**Ziyaretçi (widget):** widget'ın açık slotu varsa, mesaj formunu gönderdikten sonra otomatik
olarak randevu adımına geçer (widget'ın tam sıralı akışı için bkz.
[README.md → Randevu akışı (M4)](../../README.md)); slot seçip onaylar, `book_slot()` çağrılır,
başarılıysa "Randevunuz alındı: …" onay ekranı gösterilir.

## 4. Adım adım: uçtan uca test

1. Dashboard → **Randevu** sayfasına git, kendi widget'ın için ileri bir tarih/saat seçip
   "Uygunluk ekle".
2. Widget'ı aç (`?widgetId=...`), mesaj formunu doldurup gönder.
3. Uygun slot olduğu için otomatik olarak randevu adımına geçmeli — az önce eklediğin saati
   seçenekler arasında gör.
4. Bir saat seçip "Randevu al" — onay mesajını gör.
5. Dashboard → **Randevu** sayfasına dön → az önce eklediğin slot artık "dolu" görünmeli.
6. Dashboard → **Görüşme Talebi** sayfasına git → aynı lead satırında hem talep hem randevu
   bilgisi bir arada görünmeli (bu birleşik görünüm M6 sırasında eklendi, bkz.
   [M6 dokümanı](M6_lead_skorlama.md)).

Adım 3'te ikinci bir sekmede aynı saati aynı anda almayı denersen (yarış durumu testi),
ikincinin "Bu randevu saati az önce başkası tarafından alındı." hatası alması gerekir —
`book_slot()`'un satır kilidinin çalıştığının kanıtı.
