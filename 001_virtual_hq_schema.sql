-- 4G NEXORA GROUP — initial schema draft
-- Review and test in a non-production Supabase project before applying.
create extension if not exists pgcrypto;

create type public.member_role as enum ('founder','admin','operator','viewer');
create type public.task_status as enum ('draft','queued','in_progress','blocked','completed','cancelled');
create type public.approval_status as enum ('pending','approved','rejected','withdrawn');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  role public.member_role not null default 'viewer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.org_units (
  id text primary key,
  name text not null,
  description text not null default ''
);

create table public.agent_registry (
  id text primary key,
  name text not null,
  division text not null references public.org_units(id),
  role_title text not null,
  mission text not null,
  configuration jsonb not null default '{}'::jsonb,
  enabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  assigned_agent text references public.agent_registry(id),
  status public.task_status not null default 'draft',
  priority text not null default 'medium' check (priority in ('low','medium','high','urgent')),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.approvals (
  id uuid primary key default gen_random_uuid(),
  task_id uuid references public.tasks(id) on delete set null,
  title text not null,
  category text not null,
  details jsonb not null default '{}'::jsonb,
  status public.approval_status not null default 'pending',
  requested_by uuid references public.profiles(id),
  decided_by uuid references public.profiles(id),
  decision_note text not null default '',
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id),
  action text not null,
  resource_type text not null,
  resource_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

insert into public.org_units(id,name) values
('hq','Kantor Pusat'),('digital','Digital Services'),('technology','Technology'),
('commercial','Commercial'),('product','Product'),('knowledge','Knowledge'),('ventures','Business Ventures')
on conflict (id) do nothing;

alter table public.profiles enable row level security;
alter table public.org_units enable row level security;
alter table public.agent_registry enable row level security;
alter table public.tasks enable row level security;
alter table public.approvals enable row level security;
alter table public.audit_logs enable row level security;

-- Authenticated members can read organization/agent directory only.
create policy "members read org units" on public.org_units for select to authenticated using (true);
create policy "members read agent registry" on public.agent_registry for select to authenticated using (true);

-- A user can read their own profile. Role changes must be performed by a trusted
-- server-side administrative process; never expose role assignment to the browser.
create policy "read own profile" on public.profiles for select to authenticated using (auth.uid() = id);

-- Tasks, approvals and audit logs intentionally have no client write policies.
-- Add narrowly scoped policies only after defining the authorization model and
-- server-side RPC/Edge Functions. Never put service_role keys in frontend code.
