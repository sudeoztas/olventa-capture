# Lead Collector

M1–M3 tamamlandı: schema + RLS, dashboard/widget uçları, ve sitelere gömülebilen embed snippet'i.

## Yapı

- `/widget` — React (Vite) embeddable form widget. Formu dolduran ziyaretçi verisi doğrudan Supabase'e (`leads`, `appointments`) publishable key ile yazılır. `localhost:5174`'te bağımsız çalışır, aynı build iframe içine de gömülebilir.
- `/dashboard` — React (Vite) işletme sahibi paneli. Supabase Auth (email/password) ile giriş yapar, kendi `business_id`'sine ait verileri görür.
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

## Ortam değişkenleri

`widget/.env` ve `dashboard/.env` dosyalarında:

```
VITE_SUPABASE_URL=https://hketqhhymzhachahpiuc.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_gTwqv858UJ81pANsJh7LTA_0A3qToX4
```
