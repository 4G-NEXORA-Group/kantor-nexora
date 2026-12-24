-- 2026-12-24: event-driven Sales AI automation for new CRM inquiries.
-- Automatic model calls receive only the redacted inquiry fields, never customer contact details.

alter table public.crm_inquiries
  add column if not exists ai_analysis_status text not null default 'not_started',
  add column if not exists ai_run_id uuid references public.agent_runs(id) on delete set null,
  add column if not exists ai_error text not null default '',
  add column if not exists ai_attempts integer not null default 0,
  add column if not exists ai_requested_at timestamptz,
  add column if not exists ai_completed_at timestamptz;

alter table public.crm_inquiries
  add constraint crm_inquiries_ai_analysis_status_check
  check (ai_analysis_status = any (array['not_started','queued','processing','completed','failed','skipped']));

alter table public.crm_inquiries
  add constraint crm_inquiries_ai_attempts_check
  check (ai_attempts between 0 and 3);

alter table public.crm_inquiries
  add constraint crm_inquiries_ai_error_length_check
  check (length(ai_error) <= 800);

create index if not exists crm_inquiries_ai_queue_idx
  on public.crm_inquiries (ai_analysis_status, created_at)
  where ai_analysis_status in ('queued','failed');

create table if not exists public.agent_automation_settings (
  id boolean primary key default true check (id = true),
  auto_sales_on_new_inquiry boolean not null default true,
  max_sales_ai_per_hour integer not null default 5 check (max_sales_ai_per_hour between 1 and 15),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.agent_automation_settings (id,auto_sales_on_new_inquiry,max_sales_ai_per_hour)
values (true,true,5)
on conflict (id) do nothing;

alter table public.agent_automation_settings enable row level security;
revoke all on public.agent_automation_settings from anon;
revoke all on public.agent_automation_settings from authenticated;
grant select,update on public.agent_automation_settings to authenticated;

drop policy if exists "founders read agent automation settings" on public.agent_automation_settings;
create policy "founders read agent automation settings"
  on public.agent_automation_settings for select to authenticated
  using ((select private.current_member_role()) = 'founder'::public.member_role);

drop policy if exists "founders update agent automation settings" on public.agent_automation_settings;
create policy "founders update agent automation settings"
  on public.agent_automation_settings for update to authenticated
  using ((select private.current_member_role()) = 'founder'::public.member_role)
  with check (
    (select private.current_member_role()) = 'founder'::public.member_role
    and updated_by = (select auth.uid())
  );

comment on column public.crm_inquiries.ai_analysis_status is
  'State of the internal Sales AI draft analysis. No external communication is sent automatically.';
comment on column public.crm_inquiries.ai_run_id is
  'Internal agent run associated with the CRM inquiry.';
comment on table public.agent_automation_settings is
  'Founder-only controls and rate limits for event-driven internal agent automation.';
