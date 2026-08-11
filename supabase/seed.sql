-- M1 test seed: one business + one widget so /widget can be opened
-- standalone (no ?widgetId=) before M2 wires up real widget creation
-- from the dashboard. Safe to re-run — upserts on fixed ids.
--
-- Apply remotely with: supabase db push --include-seed
-- (or paste this file into the Supabase SQL Editor)

-- No password hash: this account only exists to satisfy the
-- owner_user_id foreign key and is never meant to log in.
insert into auth.users (
  instance_id, id, aud, role, email,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data
) values (
  '00000000-0000-0000-0000-000000000000',
  '11111111-1111-1111-1111-111111111111',
  'authenticated',
  'authenticated',
  'seed-owner@lead-collector.test',
  now(),
  now(),
  now(),
  '{"provider":"email","providers":["email"]}',
  '{}'
)
on conflict (id) do nothing;

insert into public.businesses (id, name, owner_user_id, sector)
values (
  '22222222-2222-2222-2222-222222222222',
  'Test İşletmesi',
  '11111111-1111-1111-1111-111111111111',
  'genel'
)
on conflict (id) do nothing;

insert into public.widgets (id, business_id, config)
values (
  '33333333-3333-3333-3333-333333333333',
  '22222222-2222-2222-2222-222222222222',
  '{"title": "Bize ulaşın", "submitLabel": "Gönder"}'
)
on conflict (id) do nothing;
