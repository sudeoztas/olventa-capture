# Lead Collector

M1–M4 tamamlandı: schema + RLS, dashboard/widget uçları, sitelere gömülebilen embed snippet'i, ve randevu alma akışı.

## Yapı

- `/widget` — React (Vite) embeddable form widget. Ziyaretçi ya bir mesaj bırakır ya da işletmenin tanımladığı uygun bir saatten randevu alır; her ikisi de Supabase'e (`leads`, `appointments`) publishable key ile doğrudan yazılır. `localhost:5174`'te bağımsız çalışır, aynı build iframe içine de gömülebilir.
- `/dashboard` — React (Vite) işletme sahibi paneli. Supabase Auth (email/password) ile giriş yapar, kendi `business_id`'sine ait lead'leri, randevuları görür ve widget'ı için randevu uygunluk saatleri tanımlar.
- `/embed` — Sitelere gömülecek vanilla JS snippet (`embed.js`) ve iki örnek sayfa (`example.html`, `test-site.html`). Widget'ı iframe olarak sayfaya enjekte eder, widget'tan gelen `postMessage` ile iframe yüksekliğini içeriğe göre otomatik ayarlar.
- `/ml` — İleride eklenecek Python tabanlı skorlama/servis kodları için ayrılmış, şu an boş.
- `/supabase` — Supabase CLI migration dosyaları (schema + RLS).

## Embed'i test etme

```bash
cd widget && npm install && npm run dev   # http://localhost:5174
```

Ayrı bir terminalde `/embed/test-site.html`'i bir dosya sunucusundan aç (ör. `npx serve embed` veya doğrudan `file://` ile aç). Sayfa, sıradan bir kuaför salonu web sitesi gibi görünür ve `embed.js` ile gömülü widget'ı "İletişim" bölümünde gösterir. Form içeriği (hata/başarı durumları dahil) değiştikçe iframe boyu otomatik ayarlanır.

## Supabase migration'larını uygulama

CLI kuruluysa:

```bash
supabase link --project-ref hketqhhymzhachahpiuc
supabase db push
```

CLI yoksa `supabase/migrations/*.sql` dosyalarını sırasıyla Supabase Dashboard → SQL Editor'de çalıştırabilirsin.

M4 için eklenen migration'lar:

- `supabase/migrations/20260812120000_availability_and_booking.sql` — `availability_slots`
  tablosu, `appointments.availability_slot_id` kolonu, RLS, ve slot'u atomik olarak kilitleyip
  lead+appointment oluşturan `book_slot()` fonksiyonu.
- `supabase/migrations/20260812130000_fix_availability_slots_access.sql` — ilk migration'ı
  uyguladıktan sonra dashboard'da `availability_slots` isteklerinde 404/403 görüldüyse (PostgREST
  şema cache'i gecikmesi ya da script'in bir yerde hata verip tamamının rollback olması ihtimaline
  karşı) her adımı tekrar çalıştırılabilir hale getirip sonunda `NOTIFY pgrst, 'reload schema'`
  ile PostgREST'i anında yeniletir.
- `supabase/migrations/20260812140000_resync_backfilled_business_owner.sql` — 404/403 çözüldükten
  sonra INSERT'te "new row violates row-level security policy" (42501) görüldüyse: M2'deki backfill,
  test işletmesinin `owner_user_id`'sini migration çalıştığı ANDAKİ `auth.users.id`'ye sabitlemişti;
  o hesap o tarihten sonra silinip yeniden oluşturulduysa `owner_user_id` eski (artık geçersiz) id'de
  kalmış olabilir — bu da is_widget_owner()'ın gerçek sahip için bile `false` dönmesine yol açar.
  Bu migration mismatch'i tespit edip düzeltiyor ve ne bulduğunu NOTICE ile raporluyor.

Sırayla üçünü de çalıştır.

## Randevu akışı (M4)

- Dashboard → **Randevu Uygunluğu**: her widget için tarih/saat seçip "Uygunluk ekle" ile tekil
  bir randevu slotu yayınlarsın (haftalık tekrar eden program değil — her slot ayrı bir satır).
  Dolu slotlar "dolu" olarak işaretlenir, silinemez; boş slotlar silinebilir.
- Widget, o widget'a ait gelecekteki boş slotları görürse formun üstünde "Mesaj gönder" /
  "Randevu al" seçeneği çıkar; hiç boş slot yoksa (M1–M3'teki gibi) sadece mesaj formu görünür.
- Randevu, `book_slot()` Postgres fonksiyonu üzerinden atomik olarak alınır (slot satırını kilitleyip
  aynı anda ikinci bir ziyaretçinin aynı saati almasını engeller), lead ve appointment kaydı bu
  fonksiyon içinde birlikte oluşturulur, ve widget'ta "Randevunuz alındı: …" onay mesajı gösterilir.
- Dashboard → **Randevular** bölümünde gelen randevular (saat, isim, iletişim, durum) listelenir.

## Ortam değişkenleri

`widget/.env` ve `dashboard/.env` dosyalarında:

```
VITE_SUPABASE_URL=https://hketqhhymzhachahpiuc.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_gTwqv858UJ81pANsJh7LTA_0A3qToX4
```
