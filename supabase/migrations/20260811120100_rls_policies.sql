-- Lead Collector M1: RLS

-- Helper functions (security definer so they can traverse the ownership
-- chain without the caller needing direct RLS access to the parent rows).

create or replace function public.is_business_owner(target_business_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.businesses b
    where b.id = target_business_id
      and b.owner_user_id = auth.uid()
  );
$$;

create or replace function public.is_widget_owner(target_widget_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.widgets w
    join public.businesses b on b.id = w.business_id
    where w.id = target_widget_id
      and b.owner_user_id = auth.uid()
  );
$$;

-- businesses: owner-only, full CRUD on their own row
alter table public.businesses enable row level security;

create policy "businesses_select_own" on public.businesses
  for select using (owner_user_id = auth.uid());

create policy "businesses_insert_own" on public.businesses
  for insert with check (owner_user_id = auth.uid());

create policy "businesses_update_own" on public.businesses
  for update using (owner_user_id = auth.uid()) with check (owner_user_id = auth.uid());

create policy "businesses_delete_own" on public.businesses
  for delete using (owner_user_id = auth.uid());

-- widgets: publicly readable (the embed snippet loads config with the
-- publishable key, no session), but only the owning business can write.
alter table public.widgets enable row level security;

create policy "widgets_select_public" on public.widgets
  for select using (true);

create policy "widgets_insert_owner" on public.widgets
  for insert with check (public.is_business_owner(business_id));

create policy "widgets_update_owner" on public.widgets
  for update using (public.is_business_owner(business_id)) with check (public.is_business_owner(business_id));

create policy "widgets_delete_owner" on public.widgets
  for delete using (public.is_business_owner(business_id));

-- sector_templates: shared reference data, readable by anyone (anon
-- embed and dashboard both need it), writable only via service_role.
alter table public.sector_templates enable row level security;

create policy "sector_templates_select_public" on public.sector_templates
  for select using (true);

-- leads: anyone (anonymous site visitor) can submit a lead against a
-- valid widget_id; only the owning business can read/manage them.
alter table public.leads enable row level security;

create policy "leads_insert_public" on public.leads
  for insert with check (true);

create policy "leads_select_owner" on public.leads
  for select using (public.is_widget_owner(widget_id));

create policy "leads_update_owner" on public.leads
  for update using (public.is_widget_owner(widget_id)) with check (public.is_widget_owner(widget_id));

create policy "leads_delete_owner" on public.leads
  for delete using (public.is_widget_owner(widget_id));

-- appointments: anonymous visitors can book a slot through the widget;
-- only the owning business can read/manage them.
alter table public.appointments enable row level security;

create policy "appointments_insert_public" on public.appointments
  for insert with check (true);

create policy "appointments_select_owner" on public.appointments
  for select using (public.is_widget_owner(widget_id));

create policy "appointments_update_owner" on public.appointments
  for update using (public.is_widget_owner(widget_id)) with check (public.is_widget_owner(widget_id));

create policy "appointments_delete_owner" on public.appointments
  for delete using (public.is_widget_owner(widget_id));
