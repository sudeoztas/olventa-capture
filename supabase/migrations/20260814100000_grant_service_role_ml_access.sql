-- Lead Collector M6: grant the ml/ scoring job's service_role key read
-- access to what it needs (leads, its embedded appointments, and
-- widgets/sector_templates for template field shapes) and write access
-- to leads.score. Earlier grants (20260811120200_grants.sql,
-- 20260812120000_availability_and_booking.sql) only ever covered anon
-- and authenticated -- service_role bypasses RLS but still needs its
-- own explicit table grants, confirmed live via the exact 42501 hint
-- Postgres returns ("GRANT SELECT ON public.leads TO service_role").

grant select on public.leads to service_role;
grant update (score) on public.leads to service_role;
grant select on public.appointments to service_role;
grant select on public.widgets to service_role;
grant select on public.sector_templates to service_role;
