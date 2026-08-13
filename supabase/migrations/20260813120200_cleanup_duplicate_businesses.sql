-- Cleanup: removes the duplicate/unused businesses left behind by the
-- pre-idempotency-fix handle_new_user() trigger (see
-- 20260813120000_idempotent_auto_provision.sql).
--
-- >>> DO NOT RUN THIS until you've run
-- >>> 20260813120100_report_duplicate_businesses.sql and reviewed its
-- >>> NOTICE output. That report lists exactly the rows this migration
-- >>> will delete, under the same criteria used here.
--
-- Deletion criteria — a business is deleted only if ALL of these hold:
--   1. it is not on the protected id/name list (real, named test
--      businesses: "sudeoztas Test İşletmesi", "sudeoztas Kuaför Test");
--   2. it is not the oldest business for its owner_user_id (every owner
--      keeps at least one — their earliest business);
--   3. none of its widgets have any leads, appointments, or
--      availability_slots. If any do, the business is left alone and
--      reported as skipped instead of deleted, since that means real
--      activity happened through it and this needs a human decision,
--      not an automated one.
--
-- Deletes in FK-safe order: availability_slots -> appointments -> leads
-- -> widgets -> businesses.
do $$
declare
  v_protected_ids uuid[] := array[
    '44444444-4444-4444-4444-444444444444'::uuid,
    '66666666-6666-6666-6666-666666666666'::uuid
  ];
  v_protected_names text[] := array[
    'sudeoztas Test İşletmesi',
    'sudeoztas Kuaför Test'
  ];
  v_deleted_businesses uuid[] := '{}';
  v_skipped_has_data uuid[] := '{}';
  r record;
begin
  for r in
    select
      b.id,
      b.name,
      b.owner_user_id,
      (b.id = first_value(b.id) over (
        partition by b.owner_user_id order by b.created_at asc, b.id asc
      )) as is_oldest_for_owner,
      (select count(*) from public.leads l join public.widgets w on w.id = l.widget_id where w.business_id = b.id) as lead_count,
      (select count(*) from public.appointments a join public.widgets w on w.id = a.widget_id where w.business_id = b.id) as appointment_count,
      (select count(*) from public.availability_slots s join public.widgets w on w.id = s.widget_id where w.business_id = b.id) as slot_count
    from public.businesses b
  loop
    if r.id = any(v_protected_ids) or r.name = any(v_protected_names) then
      continue;
    end if;

    if r.is_oldest_for_owner then
      continue;
    end if;

    if r.lead_count > 0 or r.appointment_count > 0 or r.slot_count > 0 then
      v_skipped_has_data := v_skipped_has_data || r.id;
      continue;
    end if;

    delete from public.availability_slots
    where widget_id in (select id from public.widgets where business_id = r.id);

    delete from public.appointments
    where widget_id in (select id from public.widgets where business_id = r.id);

    delete from public.leads
    where widget_id in (select id from public.widgets where business_id = r.id);

    delete from public.widgets where business_id = r.id;

    delete from public.businesses where id = r.id;

    v_deleted_businesses := v_deleted_businesses || r.id;
  end loop;

  raise notice 'Deleted % duplicate business(es): %',
    coalesce(array_length(v_deleted_businesses, 1), 0), v_deleted_businesses;
  raise notice 'Skipped % business(es) with real data (leads/appointments/slots) — review manually: %',
    coalesce(array_length(v_skipped_has_data, 1), 0), v_skipped_has_data;
end $$;
