-- Investigating a report that a previously-templated widget (Hukuk
-- template, business 44444444) "lost" its template in the dashboard
-- after the widgets!inner ownership fix in the app. It didn't lose its
-- config — `config` was never dropped from that query (verified against
-- the diff and against a live REST call: the jsonb column round-trips
-- fine). What changed is that businesses!inner now *excludes* a widget
-- entirely if its business fails the owner_user_id = auth.uid() RLS
-- check, instead of returning it with a null business name like before.
--
-- This project has twice already hit owner_user_id drift on this exact
-- test account: 20260812140000 resynced it for business 44444444 (after
-- the dev account was deleted/recreated, changing auth.users.id), and
-- 20260812150000 resolved it by email at apply-time for business
-- 66666666. Neither of those migrations reruns automatically, so if the
-- account has been recreated again since either one applied, the
-- affected business would fail RLS for the (new) current session and its
-- widget would now vanish from the dashboard's list — which looks
-- exactly like "the template disappeared".
--
-- Rerunnable: re-apply any time you suspect this account has drifted
-- again. Reports what it found either way via NOTICE.
do $$
declare
  v_current_uid uuid;
  r record;
begin
  select id into v_current_uid
  from auth.users
  where email = 'sudeoztas.test1@gmail.com';

  if v_current_uid is null then
    raise notice 'No auth.users row for sudeoztas.test1@gmail.com — nothing to resync.';
    return;
  end if;

  raise notice 'auth.users id for sudeoztas.test1@gmail.com: %', v_current_uid;

  for r in
    select id, name, owner_user_id
    from public.businesses
    where id in (
      '44444444-4444-4444-4444-444444444444',
      '66666666-6666-6666-6666-666666666666'
    )
  loop
    if r.owner_user_id is distinct from v_current_uid then
      update public.businesses set owner_user_id = v_current_uid where id = r.id;
      raise notice 'MISMATCH FOUND AND FIXED: % (%) owner_user_id % -> %',
        r.name, r.id, r.owner_user_id, v_current_uid;
    else
      raise notice 'OK: % (%) owner_user_id already matches.', r.name, r.id;
    end if;
  end loop;
end $$;
