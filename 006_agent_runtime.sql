-- 4G NEXORA GROUP — Migration 006: agent runtime and orchestrator foundation
-- Run AFTER migrations 001–005. Runtime defaults OFF; agent replies are text-only drafts.

begin;

create table if not exists public.agent_runtime_settings (
  id boolean primary key default true check (id = true),
  runtime_enabled boolean not null default false,
  max_agents_per_run integer not null default 3 check (max_agents_per_run between 1 and 3),
  max_runs_per_hour integer not null default 15 check (max_runs_per_hour between 1 and 60),
  require_founder_approval boolean not null default true check (require_founder_approval = true),
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);
insert into public.agent_runtime_settings(id,runtime_enabled,require_founder_approval)
values(true,false,true) on conflict(id) do nothing;

alter table public.agent_runtime_settings enable row level security;
revoke all on public.agent_runtime_settings from anon,authenticated;
grant select,update on public.agent_runtime_settings to authenticated;
drop policy if exists "founders read agent runtime settings" on public.agent_runtime_settings;
create policy "founders read agent runtime settings" on public.agent_runtime_settings
for select to authenticated using(public.current_member_role()='founder');
drop policy if exists "founders update agent runtime settings" on public.agent_runtime_settings;
create policy "founders update agent runtime settings" on public.agent_runtime_settings
for update to authenticated
using(public.current_member_role()='founder')
with check(public.current_member_role()='founder' and updated_by=auth.uid() and require_founder_approval=true);
drop trigger if exists agent_runtime_settings_updated_at on public.agent_runtime_settings;
create trigger agent_runtime_settings_updated_at before update on public.agent_runtime_settings
for each row execute function public.set_updated_at();

create table if not exists public.agent_runs (
  id uuid primary key default gen_random_uuid(),
  channel_id text not null references public.chat_channels(id),
  requested_by uuid not null references public.profiles(id),
  prompt text not null check(length(trim(prompt)) between 1 and 4000),
  status text not null default 'queued' check(status in ('queued','running','completed','failed')),
  provider_model text not null default '',
  response_count integer not null default 0 check(response_count between 0 and 3),
  summary text not null default '',
  error_message text not null default '',
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz
);
create index if not exists agent_runs_founder_created_idx on public.agent_runs(requested_by,created_at desc);
create index if not exists agent_runs_status_created_idx on public.agent_runs(status,created_at);

create table if not exists public.agent_run_steps (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.agent_runs(id) on delete cascade,
  agent_id text not null references public.agent_registry(id),
  status text not null default 'running' check(status in ('running','completed','failed')),
  response_text text not null default '',
  error_message text not null default '',
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists agent_run_steps_run_created_idx on public.agent_run_steps(run_id,created_at);

alter table public.agent_runs enable row level security;
alter table public.agent_run_steps enable row level security;
revoke all on public.agent_runs,public.agent_run_steps from anon,authenticated;
grant select on public.agent_runs,public.agent_run_steps to authenticated;
drop policy if exists "founders read own agent runs" on public.agent_runs;
create policy "founders read own agent runs" on public.agent_runs
for select to authenticated
using(public.current_member_role()='founder' and requested_by=auth.uid());
drop policy if exists "founders read agent run steps" on public.agent_run_steps;
create policy "founders read agent run steps" on public.agent_run_steps
for select to authenticated
using(public.current_member_role()='founder' and exists(
 select 1 from public.agent_runs r where r.id=agent_run_steps.run_id and r.requested_by=auth.uid()
));

create or replace function public.log_agent_run_change()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op='INSERT' then
    insert into public.audit_logs(actor_id,action,resource_type,resource_id,metadata)
    values(new.requested_by,'agent_run_created','agent_run',new.id::text,
      jsonb_build_object('status',new.status,'response_count',new.response_count,'provider_model',new.provider_model));
  elsif old.status is distinct from new.status then
    insert into public.audit_logs(actor_id,action,resource_type,resource_id,metadata)
    values(new.requested_by,'agent_run_status_changed','agent_run',new.id::text,
      jsonb_build_object('status',new.status,'response_count',new.response_count,'provider_model',new.provider_model));
  end if;
  return new;
end; $$;
drop trigger if exists agent_run_audit on public.agent_runs;
create trigger agent_run_audit after insert or update on public.agent_runs
for each row execute function public.log_agent_run_change();

commit;

-- Deploy supabase/functions/nexora-agent-orchestrator.
-- Set Edge Function secrets AI_PROVIDER_API_KEY and AI_PROVIDER_MODEL.
-- Optional: AI_PROVIDER_BASE_URL for an OpenAI-compatible API.
-- Enable runtime only after the function health check succeeds.
