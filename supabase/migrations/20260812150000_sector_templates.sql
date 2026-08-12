-- Lead Collector M5: sector templates + dynamic widget fields
--
-- sector_templates.fields is a single jsonb OBJECT (not just an array),
-- so a template carries the customer-facing title/submitLabel alongside
-- its field list — applying a template to a widget is just "spread this
-- object into widgets.config". Shape:
--
--   {
--     "title": "...",
--     "submitLabel": "...",
--     "fields": [
--       {"key": "name", "label": "Ad Soyad", "type": "text", "required": true},
--       {"key": "case_type", "label": "Dava Türü", "type": "select",
--        "required": true, "options": ["Boşanma", "İş Hukuku", ...]}
--     ]
--   }
--
-- field.type is one of "text" | "textarea" | "select" (widget/dashboard
-- code switches on this). appointment_types stays a separate plain
-- string array — not wired into the widget's appointment-booking form in
-- this milestone (see README), just seeded for completeness since the
-- column already exists.

-- Custom field values beyond the fixed name/contact/message columns
-- (e.g. "case_type", "service") land here, keyed by field.key.
alter table public.leads add column if not exists data jsonb not null default '{}'::jsonb;

insert into public.sector_templates (id, name, fields, appointment_types)
values (
  '88888888-8888-8888-8888-888888888888',
  'Hukuk — Yeni Müvekkil Görüşmesi',
  '{
    "title": "Ücretsiz Ön Görüşme Talep Edin",
    "submitLabel": "Görüşme Talep Et",
    "fields": [
      {"key": "name", "label": "Ad Soyad", "type": "text", "required": true},
      {"key": "contact", "label": "E-posta / Telefon", "type": "text", "required": true},
      {"key": "case_type", "label": "Dava Türü", "type": "select", "required": true,
       "options": ["Boşanma", "İş Hukuku", "Ceza Hukuku", "Ticaret Hukuku", "Diğer"]},
      {"key": "message", "label": "Durumunuzu kısaca özetleyin", "type": "textarea", "required": false}
    ]
  }'::jsonb,
  '["İlk Görüşme (30 dk)", "Detaylı Dosya İncelemesi (60 dk)"]'::jsonb
)
on conflict (id) do update set
  name = excluded.name,
  fields = excluded.fields,
  appointment_types = excluded.appointment_types;

insert into public.sector_templates (id, name, fields, appointment_types)
values (
  '99999999-9999-9999-9999-999999999999',
  'Kuaför — Randevu Talebi',
  '{
    "title": "Randevu Alın",
    "submitLabel": "Randevu Talebi Gönder",
    "fields": [
      {"key": "name", "label": "Ad Soyad", "type": "text", "required": true},
      {"key": "contact", "label": "Telefon", "type": "text", "required": true},
      {"key": "service", "label": "Hangi Hizmet", "type": "select", "required": true,
       "options": ["Saç Kesimi", "Boya / Röfle", "Keratin Bakım", "Manikür / Pedikür"]},
      {"key": "message", "label": "Eklemek istediğiniz bir not var mı?", "type": "textarea", "required": false}
    ]
  }'::jsonb,
  '["Saç Kesimi (45 dk)", "Boya (120 dk)", "Bakım (60 dk)"]'::jsonb
)
on conflict (id) do update set
  name = excluded.name,
  fields = excluded.fields,
  appointment_types = excluded.appointment_types;

-- Test setup: put the Hukuk template on the existing backfilled test
-- widget, and stand up a second business+widget under the same test
-- account with the Kuaför template, so both are visible side by side in
-- one dashboard login without needing a second account.
--
-- owner_user_id is resolved by email at apply-time (not a fixed id) and
-- re-synced on conflict, same fix as 20260812140000 — avoids the exact
-- drift bug that broke M4's RLS the first time around.
update public.widgets
set config = (
  select fields from public.sector_templates where id = '88888888-8888-8888-8888-888888888888'
) || jsonb_build_object(
  'templateId', '88888888-8888-8888-8888-888888888888',
  'templateName', (select name from public.sector_templates where id = '88888888-8888-8888-8888-888888888888')
)
where id = '55555555-5555-5555-5555-555555555555';

insert into public.businesses (id, name, owner_user_id, sector)
select
  '66666666-6666-6666-6666-666666666666',
  'sudeoztas Kuaför Test',
  u.id,
  'kuaför'
from auth.users u
where u.email = 'sudeoztas.test1@gmail.com'
on conflict (id) do update set owner_user_id = excluded.owner_user_id;

insert into public.widgets (id, business_id, config)
values (
  '77777777-7777-7777-7777-777777777777',
  '66666666-6666-6666-6666-666666666666',
  (select fields from public.sector_templates where id = '99999999-9999-9999-9999-999999999999')
    || jsonb_build_object(
      'templateId', '99999999-9999-9999-9999-999999999999',
      'templateName', (select name from public.sector_templates where id = '99999999-9999-9999-9999-999999999999')
    )
)
on conflict (id) do update set config = excluded.config;
