-- Lead Collector M4: owner-defined availability slots + atomic booking
--
-- availability_slots holds individual bookable time slots an owner
-- publishes for a widget (not a recurring weekly schedule) — the widget
-- only needs to list the open ones and hand an id back to book_slot(),
-- no client-side recurrence/timezone math.

create table if not exists public.availability_slots (
  id uuid primary key default gen_random_uuid(),
  widget_id uuid not null references public.widgets(id) on delete cascade,
  start_time timestamptz not null,
  is_booked boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists availability_slots_widget_id_idx on public.availability_slots(widget_id);
create index if not exists availability_slots_start_time_idx on public.availability_slots(start_time);

alter table public.appointments
  add column if not exists availability_slot_id uuid references public.availability_slots(id) on delete set null;

-- RLS: anyone can read slots (the embed widget has no session), only
-- the owning business can create/edit/delete them. Booking never goes
-- through a direct table write — see book_slot() below — so there's
-- deliberately no anon insert/update policy here.
alter table public.availability_slots enable row level security;

create policy "availability_slots_select_public" on public.availability_slots
  for select using (true);

create policy "availability_slots_insert_owner" on public.availability_slots
  for insert with check (public.is_widget_owner(widget_id));

create policy "availability_slots_update_owner" on public.availability_slots
  for update using (public.is_widget_owner(widget_id)) with check (public.is_widget_owner(widget_id));

create policy "availability_slots_delete_owner" on public.availability_slots
  for delete using (public.is_widget_owner(widget_id));

grant select, insert, update, delete on public.availability_slots to authenticated;
grant select on public.availability_slots to anon;

-- book_slot(): the only path that ever sets is_booked = true. Runs as
-- the function owner (security definer) so it can lock the slot row
-- (for update), create the lead, and create the appointment as one
-- atomic step — two visitors racing a plain "update then insert" from
-- the client could otherwise both land on the same slot.
create or replace function public.book_slot(
  p_slot_id uuid,
  p_name text,
  p_contact text,
  p_message text default null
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

  insert into public.leads (widget_id, name, contact, message)
  values (v_slot.widget_id, p_name, p_contact, p_message)
  returning id into v_lead_id;

  insert into public.appointments (widget_id, lead_id, slot_time, status, availability_slot_id)
  values (v_slot.widget_id, v_lead_id, v_slot.start_time, 'confirmed', p_slot_id)
  returning * into v_appointment;

  return v_appointment;
end;
$$;

revoke all on function public.book_slot(uuid, text, text, text) from public;
grant execute on function public.book_slot(uuid, text, text, text) to anon, authenticated;
