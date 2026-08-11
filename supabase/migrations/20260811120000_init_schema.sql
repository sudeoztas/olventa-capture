-- Lead Collector M1: core schema
create extension if not exists "pgcrypto";

create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  sector text,
  created_at timestamptz not null default now()
);

create index if not exists businesses_owner_user_id_idx on public.businesses(owner_user_id);

create table if not exists public.widgets (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists widgets_business_id_idx on public.widgets(business_id);

create table if not exists public.sector_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  fields jsonb not null default '[]'::jsonb,
  appointment_types jsonb not null default '[]'::jsonb
);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  widget_id uuid not null references public.widgets(id) on delete cascade,
  name text,
  contact text,
  message text,
  score integer,
  created_at timestamptz not null default now()
);

create index if not exists leads_widget_id_idx on public.leads(widget_id);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  widget_id uuid not null references public.widgets(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete set null,
  slot_time timestamptz not null,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create index if not exists appointments_widget_id_idx on public.appointments(widget_id);
create index if not exists appointments_lead_id_idx on public.appointments(lead_id);
