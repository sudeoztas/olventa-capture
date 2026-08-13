-- Fix: handle_new_user() unconditionally inserted a new business + widget
-- on every row inserted into auth.users. The trigger itself only ever
-- fires on INSERT (never on login/page load), so the accumulation of
-- duplicate "<email> İşletmesi" businesses under one account traces back
-- to repeated real auth.users rows being created for what was
-- conceptually the same owner (retried/duplicate signups, dev account
-- churn, etc.) — each one fired this trigger once and each fire produced
-- a brand-new, empty business. See the report/cleanup migrations that
-- follow this one for identifying and removing what already accumulated.
--
-- No DB-level UNIQUE(owner_user_id) constraint here on purpose: this
-- project intentionally allows one owner to hold more than one business
-- (e.g. "sudeoztas Kuaför Test" shares an owner with "sudeoztas Test
-- İşletmesi"), so a hard constraint would be incompatible with existing,
-- legitimate data. Instead, the auto-provisioning path itself is made
-- idempotent: it only creates a business for a given owner_user_id the
-- first time that owner has none, so the automatic path can never be the
-- source of a second (or third...) business for the same auth.users.id.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_business_id uuid;
begin
  if exists (
    select 1 from public.businesses where owner_user_id = new.id
  ) then
    return new;
  end if;

  insert into public.businesses (name, owner_user_id)
  values (coalesce(split_part(new.email, '@', 1), 'Yeni') || ' İşletmesi', new.id)
  returning id into new_business_id;

  insert into public.widgets (business_id, config)
  values (new_business_id, '{"title": "Bize ulaşın", "submitLabel": "Gönder"}');

  return new;
end;
$$;
