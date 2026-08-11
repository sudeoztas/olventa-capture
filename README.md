# Lead Collector

M1 milestone scaffold.

## Yapı

- `/widget` — React (Vite) embeddable form widget. Formu dolduran ziyaretçi verisi doğrudan Supabase'e (`leads`, `appointments`) publishable key ile yazılır.
- `/dashboard` — React (Vite) işletme sahibi paneli. Supabase Auth (email/password) ile giriş yapar, kendi `business_id`'sine ait verileri görür.
- `/embed` — Sitelere gömülecek vanilla JS snippet. Widget'ı iframe olarak sayfaya enjekte eder.
- `/ml` — İleride eklenecek Python tabanlı skorlama/servis kodları için ayrılmış, şu an boş.
- `/supabase` — Supabase CLI migration dosyaları (schema + RLS).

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
