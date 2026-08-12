-- Fix for M4: availability_slots gave 404 (table)/403 (permission) in the
-- dashboard right after applying 20260812120000. Column names there match
-- what widget/dashboard code queries (start_time, is_booked) — that's not
-- the issue. The likely cause is one of two well-known Supabase gotchas:
--
--   1. The previous script ran as a single implicit transaction (Postgres
--      wraps a semicolon-separated multi-statement script that way unless
--      it has its own BEGIN/COMMIT). If anything in it errored, EVERYTHING
--      before it — including the grants — rolled back too, even statements
--      that looked like they succeeded in the SQL editor's scroll history.
--   2. PostgREST's schema cache can lag behind a DDL change by a few
--      seconds to a couple of minutes on hosted Supabase, so a table that
--      was actually created still 404s until the cache reloads.
--
-- Every statement below is safe to run again even if the original script
-- partially or fully succeeded, and the NOTIFY at the end forces an
-- immediate PostgREST cache reload instead of waiting on it.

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

alter table public.availability_slots enable row level security;

drop policy if exists "availability_slots_select_public" on public.availability_slots;
create policy "availability_slots_select_public" on public.availability_slots
  for select using (true);

drop policy if exists "availability_slots_insert_owner" on public.availability_slots;
create policy "availability_slots_insert_owner" on public.availability_slots
  for insert with check (public.is_widget_owner(widget_id));

drop policy if exists "availability_slots_update_owner" on public.availability_slots;
create policy "availability_slots_update_owner" on public.availability_slots
  for update using (public.is_widget_owner(widget_id)) with check (public.is_widget_owner(widget_id));

drop policy if exists "availability_slots_delete_owner" on public.availability_slots;
create policy "availability_slots_delete_owner" on public.availability_slots
  for delete using (public.is_widget_owner(widget_id));

grant select, insert, update, delete on public.availability_slots to authenticated;
grant select on public.availability_slots to anon;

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

-- Force PostgREST to pick up the schema change immediately instead of
-- waiting for its next automatic reload.
notify pgrst, 'reload schema';
