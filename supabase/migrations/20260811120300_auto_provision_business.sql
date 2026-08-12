-- Every dashboard signup gets a default business + widget automatically,
-- so there's something to see without a manual setup step. Runs as the
-- function owner (security definer), since a brand-new auth.users row
-- has no RLS-passing session yet to insert as itself.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_business_id uuid;
begin
  insert into public.businesses (name, owner_user_id)
  values (coalesce(split_part(new.email, '@', 1), 'Yeni') || ' İşletmesi', new.id)
  returning id into new_business_id;

  insert into public.widgets (business_id, config)
  values (new_business_id, '{"title": "Bize ulaşın", "submitLabel": "Gönder"}');

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill for accounts created before this trigger existed. Fixed ids
-- so the widget test page (VITE_DEFAULT_WIDGET_ID) can point at this
-- widget directly.
insert into public.businesses (id, name, owner_user_id)
select '44444444-4444-4444-4444-444444444444', 'sudeoztas Test İşletmesi', id
from auth.users
where email = 'sudeoztas.test1@gmail.com'
on conflict (id) do nothing;

insert into public.widgets (id, business_id, config)
values (
  '55555555-5555-5555-5555-555555555555',
  '44444444-4444-4444-4444-444444444444',
  '{"title": "Bize ulaşın", "submitLabel": "Gönder"}'
)
on conflict (id) do nothing;
