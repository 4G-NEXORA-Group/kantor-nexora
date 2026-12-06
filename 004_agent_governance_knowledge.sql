-- 4G NEXORA GROUP — Migration 004: agent governance and internal knowledge base
-- Run AFTER migrations 001, 002, and 003 in the Supabase SQL Editor.
-- This migration does not activate agent runtime or any external integrations.

begin;

-- Founder-only updates for agent configuration. Runtime remains disabled.
drop policy if exists "founder configures agents" on public.agent_registry;
create policy "founder configures agents" on public.agent_registry
for update to authenticated
using (public.current_member_role() = 'founder')
with check (public.current_member_role() = 'founder');
grant select, update on public.agent_registry to authenticated;

create or replace function public.log_agent_configuration_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.configuration is distinct from new.configuration then
    insert into public.audit_logs(actor_id, action, resource_type, resource_id, metadata)
    values (
      auth.uid(),
      'agent_configuration_updated',
      'agent',
      new.id,
      jsonb_build_object('agent_name', new.name, 'runtime_enabled', new.enabled)
    );
  end if;
  if new.enabled is distinct from old.enabled then
    raise exception 'Agent runtime is not available in this build. Keep enabled=false.';
  end if;
  return new;
end;
$$;

drop trigger if exists agent_governance_audit on public.agent_registry;
create trigger agent_governance_audit
before update on public.agent_registry
for each row execute function public.log_agent_configuration_change();

create table if not exists public.knowledge_documents (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  category text not null default 'Lainnya',
  content text not null check (length(trim(content)) > 0),
  tags text[] not null default '{}',
  source_url text not null default '',
  created_by uuid references public.profiles(id),
  updated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.knowledge_documents enable row level security;
revoke all on public.knowledge_documents from anon, authenticated;
grant select, insert, update, delete on public.knowledge_documents to authenticated;

drop policy if exists "founders read knowledge documents" on public.knowledge_documents;
create policy "founders read knowledge documents" on public.knowledge_documents
for select to authenticated
using (public.current_member_role() = 'founder');

drop policy if exists "founders create knowledge documents" on public.knowledge_documents;
create policy "founders create knowledge documents" on public.knowledge_documents
for insert to authenticated
with check (
  public.current_member_role() = 'founder'
  and created_by = auth.uid()
  and updated_by = auth.uid()
);

drop policy if exists "founders update knowledge documents" on public.knowledge_documents;
create policy "founders update knowledge documents" on public.knowledge_documents
for update to authenticated
using (public.current_member_role() = 'founder')
with check (
  public.current_member_role() = 'founder'
  and updated_by = auth.uid()
);

drop policy if exists "founders delete knowledge documents" on public.knowledge_documents;
create policy "founders delete knowledge documents" on public.knowledge_documents
for delete to authenticated
using (public.current_member_role() = 'founder');

drop trigger if exists knowledge_documents_set_updated_at on public.knowledge_documents;
create trigger knowledge_documents_set_updated_at
before update on public.knowledge_documents
for each row execute function public.set_updated_at();

create or replace function public.log_knowledge_document_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  action_name text;
  document_id text;
  document_title text;
begin
  if tg_op = 'INSERT' then
    action_name := 'knowledge_document_created';
    document_id := new.id::text;
    document_title := new.title;
  elsif tg_op = 'UPDATE' then
    action_name := 'knowledge_document_updated';
    document_id := new.id::text;
    document_title := new.title;
  else
    action_name := 'knowledge_document_deleted';
    document_id := old.id::text;
    document_title := old.title;
  end if;

  insert into public.audit_logs(actor_id, action, resource_type, resource_id, metadata)
  values (auth.uid(), action_name, 'knowledge_document', document_id, jsonb_build_object('title', document_title));

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists knowledge_documents_audit on public.knowledge_documents;
create trigger knowledge_documents_audit
after insert or update or delete on public.knowledge_documents
for each row execute function public.log_knowledge_document_change();

commit;
