-- PostgREST only exposes tables the calling role has a base grant on;
-- RLS then filters rows on top of that. Without these grants the tables
-- created above are invisible to the API even though RLS is configured.

grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on public.businesses to authenticated;

grant select, insert, update, delete on public.widgets to authenticated;
grant select on public.widgets to anon;

grant select on public.sector_templates to anon, authenticated;

grant select, update, delete on public.leads to authenticated;
grant insert on public.leads to anon, authenticated;

grant select, update, delete on public.appointments to authenticated;
grant insert on public.appointments to anon, authenticated;
