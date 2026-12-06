-- 4G NEXORA GROUP — Migration 002: Founder authentication and row-level security
-- Run AFTER 001_virtual_hq_schema.sql in a Supabase development project.
-- No client-side service_role key is required or permitted.

begin;

-- Create a profile for all existing Auth users; new users are handled by a trigger.
insert into public.profiles (id, display_name, role)
select
  u.id,
  coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), split_part(u.email, '@', 1), ''),
  'viewer'::public.member_role
from auth.users as u
on conflict (id) do nothing;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, role)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1), ''),
    'viewer'::public.member_role
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_create_profile on auth.users;
create trigger on_auth_user_created_create_profile
after insert on auth.users
for each row execute function public.handle_new_auth_user();

-- A tightly-scoped helper avoids recursive profile policies.
create or replace function public.current_member_role()
returns public.member_role
language sql
stable
security definer
set search_path = public
as $$
  select p.role
  from public.profiles as p
  where p.id = auth.uid()
  limit 1;
$$;

revoke all on function public.current_member_role() from public;
grant execute on function public.current_member_role() to authenticated;

-- Rebuild the policies explicitly so re-running this migration is safe.
drop policy if exists "read own profile" on public.profiles;
drop policy if exists "members read org units" on public.org_units;
drop policy if exists "members read agent registry" on public.agent_registry;
drop policy if exists "members read tasks" on public.tasks;
drop policy if exists "operators create tasks" on public.tasks;
drop policy if exists "operators update tasks" on public.tasks;
drop policy if exists "founders delete tasks" on public.tasks;
drop policy if exists "members read approvals" on public.approvals;
drop policy if exists "operators create approvals" on public.approvals;
drop policy if exists "founder decides approvals" on public.approvals;
drop policy if exists "founder reads audit logs" on public.audit_logs;

alter table public.profiles enable row level security;
alter table public.org_units enable row level security;
alter table public.agent_registry enable row level security;
alter table public.tasks enable row level security;
alter table public.approvals enable row level security;
alter table public.audit_logs enable row level security;

-- Users can read their own profile. Founder may inspect the team directory.
create policy "read own profile" on public.profiles
for select to authenticated
using (id = auth.uid() or public.current_member_role() = 'founder');

-- Authenticated team members may read non-sensitive organization metadata.
create policy "members read org units" on public.org_units
for select to authenticated
using (public.current_member_role() is not null);

create policy "members read agent registry" on public.agent_registry
for select to authenticated
using (public.current_member_role() is not null);

-- Task permissions: members may read; operator/admin/founder may create and update;
-- only admin/founder may delete. created_by must be the signed-in user.
create policy "members read tasks" on public.tasks
for select to authenticated
using (public.current_member_role() is not null);

create policy "operators create tasks" on public.tasks
for insert to authenticated
with check (
  public.current_member_role() in ('founder', 'admin', 'operator')
  and created_by = auth.uid()
);

create policy "operators update tasks" on public.tasks
for update to authenticated
using (public.current_member_role() in ('founder', 'admin', 'operator'))
with check (public.current_member_role() in ('founder', 'admin', 'operator'));

create policy "founders delete tasks" on public.tasks
for delete to authenticated
using (public.current_member_role() in ('founder', 'admin'));

-- Approval requests may be seen by Founder/admin or by their requester.
-- Authorized operators can submit; ONLY Founder can approve/reject/update them.
create policy "members read approvals" on public.approvals
for select to authenticated
using (
  public.current_member_role() in ('founder', 'admin')
  or requested_by = auth.uid()
);

create policy "operators create approvals" on public.approvals
for insert to authenticated
with check (
  public.current_member_role() in ('founder', 'admin', 'operator')
  and requested_by = auth.uid()
);

create policy "founder decides approvals" on public.approvals
for update to authenticated
using (public.current_member_role() = 'founder')
with check (public.current_member_role() = 'founder');

-- Audit history is read-only to Founder. Writes are produced only by database triggers.
create policy "founder reads audit logs" on public.audit_logs
for select to authenticated
using (public.current_member_role() = 'founder');

revoke all on public.profiles, public.org_units, public.agent_registry, public.tasks, public.approvals, public.audit_logs from anon, authenticated;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles, public.org_units, public.agent_registry to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, update on public.approvals to authenticated;
grant select on public.audit_logs to authenticated;

create or replace function public.log_approval_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  event_name text;
  audit_metadata jsonb;
begin
  if tg_op = 'INSERT' then
    event_name := 'approval_created';
    audit_metadata := jsonb_build_object(
      'category', new.category,
      'status', new.status
    );
  else
    if old.status is distinct from new.status then
      event_name := 'approval_decision_or_status_change';
    else
      event_name := 'approval_details_updated';
    end if;
    audit_metadata := jsonb_build_object(
      'category', new.category,
      'old_status', old.status,
      'new_status', new.status
    );
  end if;

  insert into public.audit_logs (actor_id, action, resource_type, resource_id, metadata)
  values (auth.uid(), event_name, 'approval', new.id::text, audit_metadata);

  return new;
end;
$$;

drop trigger if exists approval_audit_trail on public.approvals;
create trigger approval_audit_trail
after insert or update on public.approvals
for each row execute function public.log_approval_change();

commit;

-- IMPORTANT: New Auth users are created with role='viewer'.
-- After inviting/creating the Founder account in Supabase Auth, promote that exact
-- account manually in the SQL Editor. Never allow role changes from the browser:
--
-- update public.profiles
-- set role = 'founder', display_name = 'Founder / CEO'
-- where id = (select id from auth.users where email = 'FOUNDER_EMAIL');
--
-- Verify that exactly one profile was promoted:
-- select p.id, u.email, p.display_name, p.role
-- from public.profiles p join auth.users u on u.id = p.id
-- where p.role = 'founder';
