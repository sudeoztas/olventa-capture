# M1 — Temeller ve Veri Modeli

**Amaç:** her şeyin üzerine kurulacağı iskelet — repo yapısı, Supabase şeması, RLS, ve giriş
yapabilen bir işletme sahibi hesabı.

**İlgili commit:** `dc00ad5` — "Set up M1 scaffold: widget, dashboard, embed, Supabase schema"

## 1. Repo yapısı

```
olventa-capture/
├── widget/     — React (Vite), ziyaretçi tarafı embeddable form
├── dashboard/  — React (Vite), işletme sahibi paneli
├── embed/      — vanilla JS embed snippet + örnek test sayfaları
├── ml/         — Python lead skorlama pipeline'ı (M6'da eklendi)
├── docs/       — bu dokümantasyon (M7'de eklendi)
└── supabase/   — migration dosyaları (schema + RLS + fonksiyonlar)
```

Üç ayrı Vite uygulaması (widget, dashboard) + bir Supabase projesi. Aralarında paylaşılan kod
yok — her biri kendi `package.json`/`.env`'ine sahip, sadece aynı Supabase projesine farklı
yetkilerle (anon/publishable key vs. sonradan eklenen service_role key) bağlanıyorlar.

## 2. Veri modeli

Altı tablo, [supabase/migrations/20260811120000_init_schema.sql](../../supabase/migrations/20260811120000_init_schema.sql)'de
tanımlandı (`availability_slots` M4'te, `leads.data`/`contact_preference` M5/M6'da eklendi —
aşağıdaki diyagram bugünkü tam hali):

```mermaid
erDiagram
    businesses ||--o{ widgets : "business_id"
    widgets ||--o{ leads : "widget_id"
    widgets ||--o{ appointments : "widget_id"
    widgets ||--o{ availability_slots : "widget_id"
    leads ||--o{ appointments : "lead_id"
    availability_slots |o--o| appointments : "availability_slot_id"

    businesses {
        uuid id PK
        text name
        uuid owner_user_id FK "auth.users.id"
        text sector
    }
    widgets {
        uuid id PK
        uuid business_id FK
        jsonb config "title, submitLabel, fields[], templateId"
    }
    leads {
        uuid id PK
        uuid widget_id FK
        text name
        text contact
        text message
        jsonb data "sablona ozel alanlar"
        text contact_preference
        integer score "M6: ML skoru"
    }
    appointments {
        uuid id PK
        uuid widget_id FK
        uuid lead_id FK
        uuid availability_slot_id FK
        timestamptz slot_time
        text status "pending/confirmed/cancelled"
        text note
    }
    availability_slots {
        uuid id PK
        uuid widget_id FK
        timestamptz start_time
        boolean is_booked
    }
    sector_templates {
        uuid id PK
        text name
        jsonb fields "title, submitLabel, fields[]"
        jsonb appointment_types
    }
```

`sector_templates` diyagramda izole duruyor çünkü gerçek bir foreign key ile bağlı değil —
`widgets.config.templateId` içinde düz bir uuid string olarak referans veriliyor (jsonb'nin
içinde, DB seviyesinde zorunlu tutulmuyor). Detay: [M5 dokümanı](M5_sektor_sablonlari.md).

## 3. RLS (Row Level Security)

Her tablo `enable row level security` ile korunuyor
([supabase/migrations/20260811120100_rls_policies.sql](../../supabase/migrations/20260811120100_rls_policies.sql)).
İki yardımcı fonksiyon (`security definer`, yani RLS'i bypass ederek çağıranın sahiplik
zincirini kontrol edebiliyor):

- `is_business_owner(business_id)` — `businesses.owner_user_id = auth.uid()` mi?
- `is_widget_owner(widget_id)` — widget'ın bağlı olduğu business'ın sahibi `auth.uid()` mi?

Genel desen:

| Tablo | Kim okuyabilir | Kim yazabilir |
|---|---|---|
| `businesses` | sadece sahibi | sadece sahibi |
| `widgets` | **herkes** (embed, session'sız config okumalı) | sadece sahibi |
| `sector_templates` | herkes | kimse (sadece migration/service_role) |
| `leads` | sadece widget sahibi | **insert: herkes** (anonim ziyaretçi), geri kalanı sadece sahip |
| `appointments` | sadece widget sahibi | **insert: herkes**, geri kalanı sadece sahip |

RLS'e ek olarak, PostgREST'in bir tabloyu API'de göstermesi için ayrı bir temel `grant` şart —
RLS olmadan grant, grant olmadan RLS hiçbir şey ifade etmiyor
([supabase/migrations/20260811120200_grants.sql](../../supabase/migrations/20260811120200_grants.sql)).
Bu ikili sistem projedeki her migration'da tekrar ediyor: yeni bir tablo/fonksiyon eklerken
hem `create policy` hem `grant` unutulmamalı (M6'da `service_role`'e bu grant'lar unutulduğu
için canlıda 42501 hatası alındı — bkz. [M6 dokümanı](M6_lead_skorlama.md)).

## 4. Auth

[dashboard/src/components/AuthForm.tsx](../../dashboard/src/components/AuthForm.tsx) —
Supabase Auth'un kendi email/şifre akışı, başka bir şey yok:

- **Kayıt ol**: `supabase.auth.signUp({ email, password })`. Supabase e-posta doğrulaması
  istiyorsa (proje ayarına bağlı), kullanıcı doğrulama linkine tıklayana kadar giriş
  yapamaz.
- **Giriş yap**: `supabase.auth.signInWithPassword({ email, password })`.
- Şifre en az 6 karakter (`minLength={6}`, `input type="password"`).

## 5. Adım adım: yerelde kurulum ve doğrulama

1. **Migration'ları uygula** (sırayla, `supabase/migrations/` altındaki tüm dosyalar):
   ```bash
   supabase link --project-ref hketqhhymzhachahpiuc
   supabase db push
   ```
   CLI yoksa, dosyaları tarih sırasına göre Supabase Dashboard → SQL Editor'de tek tek çalıştır.
2. **`.env` dosyalarını doldur** — `widget/.env` ve `dashboard/.env`'e `VITE_SUPABASE_URL` /
   `VITE_SUPABASE_PUBLISHABLE_KEY` (bkz. kök [README.md](../../README.md#ortam-değişkenleri)).
3. **Dashboard'u başlat**: `cd dashboard && npm install && npm run dev`.
4. **Kayıt ol**: açılan giriş ekranında "Hesabın yok mu? Kayıt ol"a tıkla, bir e-posta/şifre
   gir. Supabase projende e-posta doğrulama açıksa, doğrulama linkine tıklamadan giriş
   yapamayacağını unutma.
5. **Doğrula**: giriş yaptıktan sonra dashboard'un ana sayfası açılıyorsa (boş da olsa,
   hata vermiyorsa) M1'in review checkpoint'i geçildi demektir — şema kurulu, RLS çalışıyor,
   auth çalışıyor.

M2'de bu hesaba otomatik bir business + widget provizyonlanması eklendi — bkz.
[M2 dokümanı](M2_lead_yakalama.md).
