# M2 — Uçtan Uca Lead Yakalama

**Amaç:** temel değeri bir kez, basitçe kanıtlamak — form → Supabase → dashboard'da liste.

**İlgili commit:** `f6184dc` — "M2: auto-provision business+widget on signup, list widgets in dashboard"

> Not: bu milestone'da kurulan form o zaman embeddable değildi, sadece bağımsız bir sayfaydı
> (embeddable hale getirmek M3'ün işiydi) ve sabit 3 alanlıydı (isim/iletişim/mesaj). Bugün
> aynı kod tabanı çok daha fazlasını yapıyor (sıralı randevu adımı, sektöre özel alanlar) —
> güncel davranış için [M3](M3_gomulebilirlik.md)/[M5](M5_sektor_sablonlari.md) dokümanlarına
> bak. Buradaki adımlar hâlâ "temel döngü çalışıyor mu" diye doğrulamak için geçerli.

## 1. Ne eklendi

- **Otomatik provisioning** — [supabase/migrations/20260811120300_auto_provision_business.sql](../../supabase/migrations/20260811120300_auto_provision_business.sql):
  `auth.users` tablosuna her yeni kayıtta tetiklenen bir `handle_new_user()` trigger'ı, o
  kullanıcı için otomatik bir `businesses` satırı (`"<email-kullanıcı-adı> İşletmesi"`) ve
  varsayılan config'li bir `widgets` satırı oluşturuyor. Böylece kayıt olan herkes elle bir
  şey kurmadan hemen bir widget'a sahip oluyor — M1'in auth'u tek başına yeterli değildi,
  "self-serve, done-for-them değil" prensibinin ilk uygulaması burada.
- **`dashboard/src/components/WidgetsList.tsx`** — dashboard ana sayfasında "Widget'larım"
  listesi: her widget için işletme adı, bir test linki (`?widgetId=...` ile widget'ı açan),
  ve widget id'sinin kendisi.
- Basit form → `leads` tablosuna doğrudan insert (o zamanki hali; bugün
  [`submit_lead()` RPC'si](M5_sektor_sablonlari.md) üzerinden gidiyor, sebebi orada anlatılıyor).

## 2. Adım adım: temel döngüyü doğrulama

1. Dashboard'a giriş yap (M1'deki hesapla).
2. Ana sayfada **"Widget'larım"** altında en az bir widget görünmeli (otomatik provisioning
   sayesinde, elle bir şey oluşturman gerekmeden).
3. O widget'ın id'sini kopyala (`<code>` içinde görünüyor) ya da "test formunu aç" linkine
   tıkla.
4. Açılan widget sayfasında formu doldurup gönder.
5. Dashboard'a dön → **Görüşme Talebi** sayfasına git → az önce gönderdiğin lead listede
   görünüyor olmalı.

Bu beş adım geçiyorsa M2'nin review checkpoint'i sağlanmış demektir: "formda gönderilen bir
lead, işletme sahibinin panelinde görünüyor" — karmaşıklık eklemeden önce temel döngü
kanıtlanmış oluyor.

## 3. Sonraki milestone'larla ilişkisi

- M3, bu formu bir `<iframe>` içine taşıyıp gerçekten gömülebilir hale getirdi.
- M4, forma bir randevu adımı ekledi.
- M5, sabit 3 alanı sektöre göre özelleştirilebilir hale getirdi.
- M6, `leads.score` kolonunu (o zamandan beri boştu) gerçek bir skorla doldurmaya başladı.

Yani M2'nin kod tabanı hâlâ hayatta ama üzerine o kadar katman bindi ki artık "basit form"
tanımı sadece tarihsel — bugünkü tam davranış için ilgili milestone dokümanlarına bak.
