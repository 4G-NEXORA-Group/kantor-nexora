-- 4G NEXORA GROUP — Migration 011: allow orchestrator to inspect inserted agent steps
-- Required because the Edge Function inserts step rows with RETURNING representation
-- before updating the step after the provider responds.
-- Least privilege: service_role only; RLS remains enabled; no frontend role receives access.

begin;
grant select on table public.agent_run_steps to service_role;
commit;
