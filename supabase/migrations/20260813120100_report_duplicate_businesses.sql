-- READ-ONLY report. Changes nothing. Run this in the Supabase SQL Editor
-- (or `psql ... -f this_file.sql`) and read the NOTICE output *before*
-- running 20260813120200_cleanup_duplicate_businesses.sql — that
-- migration deletes exactly the rows this report marks as
-- "[DELETE candidate]", using the same criteria, so this is your preview
-- of the real delete.
--
-- For each business, grouped by owner_user_id:
--   [KEEP  protected]  — on the explicit do-not-touch list (real,
--                        named test businesses), regardless of age.
--   [KEEP  oldest]     — the earliest business for that owner; every
--                        owner keeps at least this one.
--   [DELETE candidate] — not protected, not the oldest for its owner,
--                        and none of its widgets have any leads,
--                        appointments, or availability_slots. This is
--                        what the cleanup migration removes.
--   [REVIEW has-data]  — would otherwise be a delete candidate, but has
--                        real leads/appointments/slots attached. The
--                        cleanup migration will NOT touch these — they
--                        need a manual decision.
do $$
declare
  r record;
  v_protected_ids uuid[] := array[
    '44444444-4444-4444-4444-444444444444'::uuid, -- sudeoztas Test İşletmesi
    '66666666-6666-6666-6666-666666666666'::uuid  -- sudeoztas Kuaför Test
  ];
  v_protected_names text[] := array[
    'sudeoztas Test İşletmesi',
    'sudeoztas Kuaför Test'
  ];
  v_total int := 0;
  v_candidates int := 0;
  v_review int := 0;
begin
  raise notice '--- Business duplicate report ---';

  for r in
    select
      b.id,
      b.name,
      b.owner_user_id,
      b.created_at,
      u.email,
      (b.id = first_value(b.id) over (
        partition by b.owner_user_id order by b.created_at asc, b.id asc
      )) as is_oldest_for_owner,
      (select count(*) from public.widgets w where w.business_id = b.id) as widget_count,
      (select count(*) from public.leads l join public.widgets w on w.id = l.widget_id where w.business_id = b.id) as lead_count,
      (select count(*) from public.appointments a join public.widgets w on w.id = a.widget_id where w.business_id = b.id) as appointment_count,
      (select count(*) from public.availability_slots s join public.widgets w on w.id = s.widget_id where w.business_id = b.id) as slot_count
    from public.businesses b
    left join auth.users u on u.id = b.owner_user_id
    order by b.owner_user_id, b.created_at
  loop
    v_total := v_total + 1;

    if r.id = any(v_protected_ids) or r.name = any(v_protected_names) then
      raise notice '[KEEP  protected]  id=% name=% owner=%(%) created_at=%',
        r.id, r.name, r.email, r.owner_user_id, r.created_at;
      continue;
    end if;

    if r.is_oldest_for_owner then
      raise notice '[KEEP  oldest]     id=% name=% owner=%(%) created_at=% widgets=% leads=% appts=% slots=%',
        r.id, r.name, r.email, r.owner_user_id, r.created_at, r.widget_count, r.lead_count, r.appointment_count, r.slot_count;
      continue;
    end if;

    if r.lead_count > 0 or r.appointment_count > 0 or r.slot_count > 0 then
      v_review := v_review + 1;
      raise notice '[REVIEW has-data]  id=% name=% owner=%(%) created_at=% widgets=% leads=% appts=% slots=%  <-- NOT auto-deleted, has real data',
        r.id, r.name, r.email, r.owner_user_id, r.created_at, r.widget_count, r.lead_count, r.appointment_count, r.slot_count;
    else
      v_candidates := v_candidates + 1;
      raise notice '[DELETE candidate] id=% name=% owner=%(%) created_at=% widgets=% (unused: no leads/appointments/slots)',
        r.id, r.name, r.email, r.owner_user_id, r.created_at, r.widget_count;
    end if;
  end loop;

  raise notice '--- % business(es) total: % delete candidate(s), % needing manual review ---',
    v_total, v_candidates, v_review;
end $$;
