-- 4G NEXORA GROUP — Migration 008: security hardening and foreign-key indexes
-- Run AFTER migrations 001–007. Safe to re-run.
-- Does not promote users, enable agents, or turn on AI Runtime.

begin;

-- Keep authorization helpers outside the exposed public API schema.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

do $move_helper$
begin
  if to_regprocedure('public.current_member_role()') is not null then
    execute 'alter function public.current_member_role() set schema private';
  end if;
  if to_regprocedure('private.current_member_role()') is null then
    raise exception 'current_member_role() helper is missing; confirm migration 002 ran successfully.';
  end if;
end;
$move_helper$;

alter function private.current_member_role() set search_path = '';
revoke all on function private.current_member_role() from public, anon;
grant execute on function private.current_member_role() to authenticated;

-- Wrap stable auth and membership helpers in scalar subqueries so Postgres can
-- cache their results once per statement instead of evaluating for every row.
do $policy_hardening$
declare
  p record;
  stmt text;
  expr text;
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check
    from pg_catalog.pg_policies
    where schemaname = 'public'
  loop
    stmt := format('alter policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);

    if p.qual is not null then
      expr := p.qual;
      if position('(select private.current_member_role())' in expr) = 0 then
        if position('public.current_member_role()' in expr) > 0 then
          expr := replace(expr, 'public.current_member_role()', 'private.current_member_role()');
        elsif position('private.current_member_role()' in expr) = 0 then
          expr := replace(expr, 'current_member_role()', 'private.current_member_role()');
        end if;
        expr := replace(expr, 'private.current_member_role()', '(select private.current_member_role())');
      end if;
      if position('(select auth.uid())' in expr) = 0 then
        expr := replace(expr, 'auth.uid()', '(select auth.uid())');
      end if;
      stmt := stmt || format(' using (%s)', expr);
    end if;

    if p.with_check is not null then
      expr := p.with_check;
      if position('(select private.current_member_role())' in expr) = 0 then
        if position('public.current_member_role()' in expr) > 0 then
          expr := replace(expr, 'public.current_member_role()', 'private.current_member_role()');
        elsif position('private.current_member_role()' in expr) = 0 then
          expr := replace(expr, 'current_member_role()', 'private.current_member_role()');
        end if;
        expr := replace(expr, 'private.current_member_role()', '(select private.current_member_role())');
      end if;
      if position('(select auth.uid())' in expr) = 0 then
        expr := replace(expr, 'auth.uid()', '(select auth.uid())');
      end if;
      stmt := stmt || format(' with check (%s)', expr);
    end if;

    execute stmt;
  end loop;
end;
$policy_hardening$;

-- These SECURITY DEFINER functions are used by database triggers, not as public RPCs.
revoke all on function public.handle_new_auth_user() from public, anon, authenticated;
revoke all on function public.log_agent_configuration_change() from public, anon, authenticated;
revoke all on function public.log_agent_run_change() from public, anon, authenticated;
revoke all on function public.log_approval_change() from public, anon, authenticated;
revoke all on function public.log_chat_message_event() from public, anon, authenticated;
revoke all on function public.log_knowledge_document_change() from public, anon, authenticated;
revoke all on function public.protect_agent_job_queue_update() from public, anon, authenticated;
revoke all on function public.protect_chat_message_sender() from public, anon, authenticated;
revoke all on function public.protect_founder_notification_update() from public, anon, authenticated;
revoke all on function public.rls_auto_enable() from public, anon, authenticated;

-- Remove ambient object lookup from SECURITY DEFINER trigger functions.
alter function public.handle_new_auth_user() set search_path = '';
alter function public.log_agent_configuration_change() set search_path = '';
alter function public.log_agent_run_change() set search_path = '';
alter function public.log_approval_change() set search_path = '';
alter function public.log_chat_message_event() set search_path = '';
alter function public.log_knowledge_document_change() set search_path = '';
alter function public.protect_agent_job_queue_update() set search_path = '';
alter function public.protect_chat_message_sender() set search_path = '';
alter function public.protect_founder_notification_update() set search_path = '';
alter function public.rls_auto_enable() set search_path = '';

-- Cover existing foreign keys with indexes for joins and delete/update checks.
create index if not exists agent_job_queue_channel_idx on public.agent_job_queue(channel_id);
create index if not exists agent_job_queue_run_idx on public.agent_job_queue(run_id);
create index if not exists agent_registry_division_idx on public.agent_registry(division);
create index if not exists agent_run_steps_agent_idx on public.agent_run_steps(agent_id);
create index if not exists agent_runs_channel_idx on public.agent_runs(channel_id);
create index if not exists agent_runtime_settings_updated_by_idx on public.agent_runtime_settings(updated_by);
create index if not exists approvals_decided_by_idx on public.approvals(decided_by);
create index if not exists approvals_requested_by_idx on public.approvals(requested_by);
create index if not exists approvals_task_id_idx on public.approvals(task_id);
create index if not exists audit_logs_actor_id_idx on public.audit_logs(actor_id);
create index if not exists chat_messages_sender_id_idx on public.chat_messages(sender_id);
create index if not exists founder_notifications_channel_idx on public.founder_notifications(channel_id);
create index if not exists founder_notifications_related_run_idx on public.founder_notifications(related_run_id);
create index if not exists knowledge_documents_created_by_idx on public.knowledge_documents(created_by);
create index if not exists knowledge_documents_updated_by_idx on public.knowledge_documents(updated_by);
create index if not exists tasks_assigned_agent_idx on public.tasks(assigned_agent);
create index if not exists tasks_created_by_idx on public.tasks(created_by);
create index if not exists tasks_division_id_idx on public.tasks(division_id);

commit;
