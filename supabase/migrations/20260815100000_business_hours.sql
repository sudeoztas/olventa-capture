-- Lead Collector: automatic weekly business hours, replacing manual
-- one-slot-at-a-time entry (old AvailabilityManager -> availability_slots
-- flow from M4). Owner sets recurring hours per weekday once; every hour
-- inside those hours is automatically bookable going forward, and
-- booking one closes it -- no physical slot rows to manage.
--
-- public.availability_slots is left in place but deprecated: nothing
-- reads or writes it after this migration. Dropping it isn't worth the
-- destructive-migration risk for a table that costs nothing sitting
-- empty; appointments.availability_slot_id simply stays NULL from here on.

create table public.business_hours (
  id uuid primary key default gen_random_uuid(),
  widget_id uuid not null references public.widgets(id) on delete cascade,
  day_of_week int not null check (day_of_week between 0 and 6), -- 0=Pazar..6=Cumartesi (matches Postgres extract(dow))
  is_open boolean not null default false,
  start_time time not null default '09:00',
  end_time time not null default '18:00',
  unique (widget_id, day_of_week)
);

alter table public.widgets add column if not exists slot_duration_minutes int not null default 60;

-- RLS: owner-only, no anon access -- the widget never reads this table
-- directly, only through get_available_slots() below (security definer,
-- bypasses RLS), so there's no reason to expose it publicly the way
-- availability_slots was.
alter table public.business_hours enable row level security;

create policy "business_hours_select_owner" on public.business_hours
  for select using (public.is_widget_owner(widget_id));

create policy "business_hours_insert_owner" on public.business_hours
  for insert with check (public.is_widget_owner(widget_id));

create policy "business_hours_update_owner" on public.business_hours
  for update using (public.is_widget_owner(widget_id)) with check (public.is_widget_owner(widget_id));

create policy "business_hours_delete_owner" on public.business_hours
  for delete using (public.is_widget_owner(widget_id));

grant select, insert, update, delete on public.business_hours to authenticated;

-- get_available_slots(): computes open slots on the fly from business
-- hours minus already-confirmed appointments. security definer because
-- the widget (anon) needs to know which times are taken, and
-- appointments isn't anon-readable (appointments_select_owner) -- same
-- reasoning that already justifies submit_lead()/book_slot() as
-- security-definer RPCs (20260813140000_sequential_widget_flow.sql).
create or replace function public.get_available_slots(p_widget_id uuid, p_days_ahead int default 14)
returns table(slot_time timestamptz)
language sql
security definer
set search_path = public
stable
as $$
  with duration as (
    select slot_duration_minutes from public.widgets where id = p_widget_id
  ),
  hours as (
    select day_of_week, start_time, end_time
    from public.business_hours
    where widget_id = p_widget_id and is_open
  ),
  days as (
    select generate_series(current_date, current_date + (p_days_ahead - 1), interval '1 day')::date as d
  ),
  candidates as (
    select (d.d + h.start_time)::timestamptz
             + (n * (select slot_duration_minutes from duration) || ' minutes')::interval as slot_time
    from days d
    join hours h on extract(dow from d.d)::int = h.day_of_week
    cross join lateral generate_series(
      0,
      floor(extract(epoch from (h.end_time - h.start_time)) / (60 * (select slot_duration_minutes from duration)))::int - 1
    ) as n
  )
  select c.slot_time
  from candidates c
  where c.slot_time > now()
    and not exists (
      select 1 from public.appointments a
      where a.widget_id = p_widget_id and a.status = 'confirmed' and a.slot_time = c.slot_time
    )
  order by c.slot_time;
$$;

revoke all on function public.get_available_slots(uuid, int) from public;
grant execute on function public.get_available_slots(uuid, int) to anon, authenticated;

-- Replaces the physical-row "for update" lock (no more physical row) with
-- a DB-enforced uniqueness guarantee: two confirmed appointments can
-- never share the same widget+time, no matter how two bookings race.
create unique index appointments_widget_slot_confirmed_uniq
  on public.appointments (widget_id, slot_time) where status = 'confirmed';

drop function if exists public.book_slot(uuid, text, text, text, uuid);

create or replace function public.book_slot(
  p_widget_id uuid,
  p_slot_time timestamptz,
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
  v_lead_id uuid;
  v_appointment public.appointments;
  v_valid boolean;
begin
  if p_slot_time <= now() then
    raise exception 'Bu randevu saati geçmişte kalmış.';
  end if;

  select exists (
    select 1 from public.get_available_slots(p_widget_id, 30) s where s.slot_time = p_slot_time
  ) into v_valid;

  if not v_valid then
    raise exception 'Bu randevu saati artık uygun değil.';
  end if;

  if p_lead_id is not null then
    update public.leads
    set name = p_name, contact = p_contact
    where id = p_lead_id and widget_id = p_widget_id
    returning id into v_lead_id;
  end if;

  if v_lead_id is null then
    insert into public.leads (widget_id, name, contact, message)
    values (p_widget_id, p_name, p_contact, p_message)
    returning id into v_lead_id;
  end if;

  insert into public.appointments (widget_id, lead_id, slot_time, status, note)
  values (p_widget_id, v_lead_id, p_slot_time, 'confirmed', p_message)
  returning * into v_appointment;

  return v_appointment;
exception
  when unique_violation then
    raise exception 'Bu randevu saati az önce başkası tarafından alındı.';
end;
$$;

revoke all on function public.book_slot(uuid, timestamptz, text, text, text, uuid) from public;
grant execute on function public.book_slot(uuid, timestamptz, text, text, text, uuid) to anon, authenticated;

-- Test setup: Pazartesi-Cuma 09:00-18:00 acik, Cumartesi/Pazar kapali,
-- for the demo widget, so the widget shows real availability right away.
insert into public.business_hours (widget_id, day_of_week, is_open, start_time, end_time)
select '55555555-5555-5555-5555-555555555555', dow, true, '09:00', '18:00'
from generate_series(1, 5) as dow
on conflict (widget_id, day_of_week) do update set
  is_open = excluded.is_open,
  start_time = excluded.start_time,
  end_time = excluded.end_time;

insert into public.business_hours (widget_id, day_of_week, is_open)
select '55555555-5555-5555-5555-555555555555', dow, false
from unnest(array[0, 6]) as dow
on conflict (widget_id, day_of_week) do nothing;
