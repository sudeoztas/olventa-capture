-- Fix M4: "new row violates row-level security policy for table
-- availability_slots" on INSERT from the dashboard.
--
-- Column names and the is_widget_owner() join logic are correct (checked
-- against the schema and the working leads_select_owner/appointments_select_owner
-- policies that use the same helper). But this is the very first
-- ownership-gated WRITE ever exercised in this project — every prior use
-- of is_widget_owner()/is_business_owner() was in a SELECT policy, where a
-- wrong owner_user_id just silently returns an empty list instead of
-- erroring. So a mismatch here could have existed unnoticed since M2.
--
-- The M2 backfill (20260811120300) pinned the test business to a fixed id
-- and resolved its owner by looking up auth.users by email *once*, at
-- migration time. If that account was ever deleted/recreated afterward
-- (common while iterating on auth during dev), auth.users.id changed but
-- businesses.owner_user_id kept pointing at the old, now-orphaned id —
-- which is exactly what would make is_widget_owner() return false for
-- the real, currently logged-in owner.
--
-- This re-syncs it if so, and reports what it found either way — check
-- the NOTICE output after running this in the SQL Editor.
do $$
declare
  v_current_uid uuid;
  v_business_owner uuid;
begin
  select id into v_current_uid
  from auth.users
  where email = 'sudeoztas.test1@gmail.com';

  select owner_user_id into v_business_owner
  from public.businesses
  where id = '44444444-4444-4444-4444-444444444444';

  raise notice 'auth.users id for sudeoztas.test1@gmail.com: %', v_current_uid;
  raise notice 'businesses.owner_user_id on the backfilled test business: %', v_business_owner;

  if v_current_uid is null then
    raise notice 'No auth.users row for that email — nothing to fix here.';
  elsif v_business_owner is distinct from v_current_uid then
    update public.businesses
    set owner_user_id = v_current_uid
    where id = '44444444-4444-4444-4444-444444444444';

    raise notice 'MISMATCH FOUND AND FIXED: owner_user_id updated to %.', v_current_uid;
  else
    raise notice 'No mismatch — owner_user_id already matches. This was not the bug.';
  end if;
end $$;
