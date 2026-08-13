-- Lead Collector M6: sequential widget flow (message form -> appointment
-- step), replacing the old message/appointment toggle.
--
-- The new flow needs the lead's id back after the message-form insert (so
-- the appointment step can later mark it "wants direct contact" instead
-- of booking a slot), but anon only has an INSERT grant on public.leads
-- (see 20260811120200_grants.sql) - no SELECT. Confirmed live: PostgREST's
-- INSERT ... RETURNING still needs a base SELECT grant to build the
-- response, so a plain `.insert().select()` from the anon key 42501s.
--
-- Rather than grant anon SELECT on leads (which would only be blocked
-- from reading other rows by leads_select_owner - fine today, but a
-- silent, easy-to-miss privilege escalation if that policy is ever
-- loosened later), this follows the same pattern already established by
-- book_slot(): a narrow security-definer RPC that does exactly one
-- thing and returns exactly what the client needs.

alter table public.leads add column if not exists contact_preference text;

create or replace function public.submit_lead(
  p_widget_id uuid,
  p_name text,
  p_contact text,
  p_message text default null,
  p_data jsonb default '{}'::jsonb
)
returns uuid
language sql
security definer
set search_path = public
as $$
  insert into public.leads (widget_id, name, contact, message, data)
  values (p_widget_id, p_name, p_contact, p_message, p_data)
  returning id;
$$;

revoke all on function public.submit_lead(uuid, text, text, text, jsonb) from public;
grant execute on function public.submit_lead(uuid, text, text, text, jsonb) to anon, authenticated;

-- Step 2's "Firma benimle iletişime geçsin" option: no slot is booked,
-- just flag the already-submitted lead so the owner can see the visitor
-- asked to be contacted directly instead. Trusts the caller-supplied
-- p_lead_id the same way book_slot() trusts p_slot_id - lead ids are
-- random UUIDs, not enumerable, and this is the same anonymous-RPC trust
-- model the project already uses.
create or replace function public.mark_lead_contact_preference(p_lead_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.leads
  set contact_preference = 'direct_contact'
  where id = p_lead_id;
$$;

revoke all on function public.mark_lead_contact_preference(uuid) from public;
grant execute on function public.mark_lead_contact_preference(uuid) to anon, authenticated;
