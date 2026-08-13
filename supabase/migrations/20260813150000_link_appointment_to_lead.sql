-- Lead Collector M7: link appointments to the lead that created them
--
-- book_slot() used to always insert a brand-new leads row, so a visitor
-- who submitted the message form and then booked a slot ended up as two
-- disconnected leads: one with the request info, one with the
-- appointment. The widget's sequential flow already has the Step-1
-- lead's id in hand by the time Step 2 runs (see submit_lead() in
-- 20260813140000_sequential_widget_flow.sql), so book_slot() now takes
-- an optional p_lead_id and reuses that row instead of forking a new
-- one, refreshing name/contact in case the visitor edited them in Step
-- 2. p_lead_id is trusted the same way mark_lead_contact_preference()
-- already trusts it (lead ids are random, non-enumerable uuids) and is
-- scoped to the slot's own widget as a sanity check; a missing/mismatched
-- id falls back to the old insert-a-new-lead behavior so the RPC still
-- works standalone.

-- Booking-specific note, kept separate from the lead's own inquiry
-- message (previously p_message silently became the second lead's
-- message column).
alter table public.appointments add column if not exists note text;

drop function if exists public.book_slot(uuid, text, text, text);

create or replace function public.book_slot(
  p_slot_id uuid,
  p_name text,
  p_contact text,
  p_message text default null,
  p_lead_id uuid default null
)
returns public.appointments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_slot public.availability_slots;
  v_lead_id uuid;
  v_appointment public.appointments;
begin
  select * into v_slot
  from public.availability_slots
  where id = p_slot_id
  for update;

  if not found then
    raise exception 'Slot bulunamadı.';
  end if;

  if v_slot.is_booked then
    raise exception 'Bu randevu saati az önce başkası tarafından alındı.';
  end if;

  if v_slot.start_time < now() then
    raise exception 'Bu randevu saati geçmişte kalmış.';
  end if;

  update public.availability_slots set is_booked = true where id = p_slot_id;

  if p_lead_id is not null then
    update public.leads
    set name = p_name, contact = p_contact
    where id = p_lead_id and widget_id = v_slot.widget_id
    returning id into v_lead_id;
  end if;

  if v_lead_id is null then
    insert into public.leads (widget_id, name, contact, message)
    values (v_slot.widget_id, p_name, p_contact, p_message)
    returning id into v_lead_id;
  end if;

  insert into public.appointments (widget_id, lead_id, slot_time, status, availability_slot_id, note)
  values (v_slot.widget_id, v_lead_id, v_slot.start_time, 'confirmed', p_slot_id, p_message)
  returning * into v_appointment;

  return v_appointment;
end;
$$;

revoke all on function public.book_slot(uuid, text, text, text, uuid) from public;
grant execute on function public.book_slot(uuid, text, text, text, uuid) to anon, authenticated;
