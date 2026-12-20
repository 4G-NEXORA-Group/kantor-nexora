-- 4G NEXORA GROUP — Migration 010: minimum backend privileges for agent orchestration
-- Run AFTER migrations 001–009.
-- Grants only the table operations used by the protected Edge Function.
-- Does not grant access to anon/authenticated and does not disable RLS.

begin;

grant select on table public.chat_channels, public.agent_registry to service_role;
grant select, insert, update on table public.agent_runs to service_role;
grant select, insert on table public.chat_messages to service_role;
grant insert, update on table public.agent_run_steps to service_role;
grant select, update on table public.agent_job_queue to service_role;
grant insert on table public.founder_notifications to service_role;

commit;
