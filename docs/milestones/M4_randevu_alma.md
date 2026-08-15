# M4 — Randevu Alma

**Amaç:** sadece bir mesaj değil, gerçekten **rezerve edilmiş bir saat** yakalamak.

**İlgili commit'ler:** `e47ce85` ("M4: appointment booking"), `385d22b` ve `f20ddc6`
(availability_slots'a erişimde çıkan iki canlı RLS/schema-cache sorununu düzeltme).

> **Güncelleme — otomatik mesai saatleri:** Aşağıdaki 1-2. bölümlerde anlatılan "elle tek tek
> slot ekleme" modeli sonradan tamamen değişti. Artık işletme sahibi haftalık **mesai saatlerini**
> bir kere ayarlıyor (ör. "Pzt–Cum 09:00–18:00"), o saatler içindeki her randevu aralığı otomatik
> olarak açık kabul ediliyor, bir randevu alınınca o saat otomatik kapanıyor — elle slot
> yönetimi kalmadı. Detay:
> [supabase/migrations/20260815100000_business_hours.sql](../../supabase/migrations/20260815100000_business_hours.sql)
> (`business_hours` tablosu, `get_available_slots()` ve yeni `book_slot()` imzası).
> `availability_slots` tablosu duruyor ama artık hiçbir kod yolu onu okumuyor/yazmıyor — tarihi
> bağlam için 1-2. bölümler olduğu gibi bırakıldı, 3-4. bölümler güncel modele göre güncellendi.

## 1. Veri modeli: `availability_slots` (eski model, artık kullanılmıyor)

Tekil zaman dilimleri — haftalık tekrar eden bir program değil, her uygun saat kendi satırı
([supabase/migrations/20260812120000_availability_and_booking.sql](../../supabase/migrations/20260812120000_availability_and_booking.sql)):

```
availability_slots: id, widget_id, start_time, is_booked
```

`is_booked = true` olan satırlar silinmiyor, sadece işaretleniyor — geçmiş doluluk bilgisi
kayboluyor değil.

## 2. `book_slot()` — atomik rezervasyon (eski model, artık kullanılmıyor)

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

## 3. Güncel model: otomatik mesai saatleri

**`business_hours`** tablosu, widget başına 7 satır (haftanın her günü için bir tane):
`day_of_week` (0=Pazar..6=Cumartesi), `is_open`, `start_time`, `end_time`. `widgets.slot_duration_minutes`
her randevunun kaç dakika sürdüğünü tutar (varsayılan 60).

**`get_available_slots(widget_id, days_ahead)`** — fiziksel bir slot tablosu yok; bu `security
definer` fonksiyon, önümüzdeki N gün (varsayılan 14) için mesai saatleri içindeki her randevu
aralığını hesaplar, o widget'ta zaten onaylı bir randevu olan saatleri çıkarır, geri kalanı
döner. Widget bu fonksiyonu anon key ile çağırır — `appointments` tablosuna doğrudan okuma
erişimi yoktur (`appointments_select_owner`), bu yüzden hangi saatlerin dolu olduğunu bilmenin
tek yolu bu server-side hesaplama.

**`book_slot(widget_id, slot_time, ...)`** — artık kilitlenecek fiziksel bir satır yok; onun
yerine `appointments (widget_id, slot_time) where status = 'confirmed'` üzerinde **kısmi bir
unique index** var. Fonksiyon önce `p_slot_time`'ın hâlâ `get_available_slots()` çıktısında
olduğunu doğrular (savunma amaçlı — istemciden gelen saate körü körüne güvenilmez), sonra
randevuyu ekler; iki ziyaretçi aynı saati aynı anda alırsa, ikincisi unique index ihlaliyle
karşılaşır ve bu, widget'ın zaten yakaladığı aynı **"Bu randevu saati az önce başkası
tarafından alındı."** hatasına çevrilir — widget tarafında hiçbir hata-yakalama kodu
değişmedi, sadece istek şekli (`p_slot_id` yerine `p_widget_id`+`p_slot_time`).

Lead bağlama mantığı (M6'da eklenen `p_lead_id`) aynen korundu.

## 4. İki kullanıcı akışı

**İşletme sahibi (dashboard → Randevu, [AvailabilityManager.tsx](../../dashboard/src/components/AvailabilityManager.tsx)):**
her widget için haftanın 7 gününü açık/kapalı işaretler, açık günler için başlangıç/bitiş
saati girer, bir randevu süresi seçer (30/45/60/90 dk), "Mesai saatlerini kaydet"e basar.
Bu bir kerelik ayar — her hafta tekrar girmeye gerek yok.

**Ziyaretçi (widget):** widget'ın açık slotu varsa, mesaj formunu gönderdikten sonra otomatik
olarak randevu adımına geçer; slot seçip onaylar, `book_slot()` çağrılır, başarılıysa
"Randevunuz alındı: …" onay ekranı gösterilir.

## 5. Adım adım: uçtan uca test

1. Dashboard → **Randevu** sayfasına git, bir widget için birkaç günü açık işaretle, saat
   aralığı gir, kaydet.
2. Widget'ı aç (`?widgetId=...`), mesaj formunu doldurup gönder.
3. Uygun slot olduğu için otomatik olarak randevu adımına geçmeli — az önce açtığın mesai
   saatlerine göre hesaplanmış saatleri seçenekler arasında gör.
4. Bir saat seçip "Randevu al" — onay mesajını gör.
5. Widget'ı tekrar aç ve aynı akışı dene — az önce alınan saat artık listede görünmemeli
   (otomatik olarak kapandı, elle bir şey yapmana gerek kalmadan).
6. Dashboard → **Görüşme Talebi** sayfasına git → aynı lead satırında hem talep hem randevu
   bilgisi bir arada görünmeli (bu birleşik görünüm M6 sırasında eklendi, bkz.
   [M6 dokümanı](M6_lead_skorlama.md)).

Adım 3-4'ü iki ayrı sekmede aynı saat için aynı anda denersen (yarış durumu testi), ikincinin
"Bu randevu saati az önce başkası tarafından alındı." hatası alması gerekir — unique index'in
çalıştığının kanıtı.
