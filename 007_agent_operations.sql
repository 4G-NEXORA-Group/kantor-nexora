-- Build 09: private manual AI job queue and Founder notifications. Run after migration 006.
begin;
create table if not exists public.agent_job_queue (
 id uuid primary key default gen_random_uuid(),
 title text not null check(length(trim(title)) between 1 and 140),
 channel_id text not null references public.chat_channels(id),
 prompt text not null check(length(trim(prompt)) between 1 and 4000),
 agent_ids text[] not null check(cardinality(agent_ids) between 1 and 3),
 priority text not null default 'normal' check(priority in ('low','normal','high','urgent')),
 status text not null default 'queued' check(status in ('queued','running','completed','failed','cancelled')),
 created_by uuid not null references public.profiles(id),
 run_id uuid references public.agent_runs(id) on delete set null,
 attempts integer not null default 0 check(attempts between 0 and 10),
 error_message text not null default '',
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 started_at timestamptz,completed_at timestamptz
);
create index if not exists agent_job_queue_owner_created_idx on public.agent_job_queue(created_by,created_at desc);
create index if not exists agent_job_queue_status_priority_idx on public.agent_job_queue(status,priority,created_at);
alter table public.agent_job_queue enable row level security;
revoke all on public.agent_job_queue from anon,authenticated;
grant select,insert,update on public.agent_job_queue to authenticated;
drop policy if exists "founders read own agent jobs" on public.agent_job_queue;
create policy "founders read own agent jobs" on public.agent_job_queue for select to authenticated using(public.current_member_role()='founder' and created_by=auth.uid());
drop policy if exists "founders enqueue agent jobs" on public.agent_job_queue;
create policy "founders enqueue agent jobs" on public.agent_job_queue for insert to authenticated with check(public.current_member_role()='founder' and created_by=auth.uid() and status='queued' and run_id is null and attempts=0);
drop policy if exists "founders cancel queued jobs" on public.agent_job_queue;
create policy "founders cancel queued jobs" on public.agent_job_queue for update to authenticated using(public.current_member_role()='founder' and created_by=auth.uid() and status='queued') with check(public.current_member_role()='founder' and created_by=auth.uid() and status='cancelled');

create or replace function public.protect_agent_job_queue_update()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if coalesce(auth.role(),'')='service_role' then return new; end if;
 if old.status<>'queued' or new.status<>'cancelled'
    or new.id is distinct from old.id or new.title is distinct from old.title
    or new.channel_id is distinct from old.channel_id or new.prompt is distinct from old.prompt
    or new.agent_ids is distinct from old.agent_ids or new.priority is distinct from old.priority
    or new.created_by is distinct from old.created_by or new.run_id is distinct from old.run_id
    or new.attempts is distinct from old.attempts or new.error_message is distinct from old.error_message
    or new.started_at is distinct from old.started_at or new.completed_at is distinct from old.completed_at then
  raise exception 'Founder can only cancel a job that is still queued.';
 end if; return new;
end; $$;
drop trigger if exists agent_job_queue_update_guard on public.agent_job_queue;
create trigger agent_job_queue_update_guard before update on public.agent_job_queue for each row execute function public.protect_agent_job_queue_update();
drop trigger if exists agent_job_queue_updated_at on public.agent_job_queue;
create trigger agent_job_queue_updated_at before update on public.agent_job_queue for each row execute function public.set_updated_at();

create table if not exists public.founder_notifications (
 id uuid primary key default gen_random_uuid(),
 recipient_id uuid not null references public.profiles(id) on delete cascade,
 notification_type text not null,title text not null,body text not null default '',
 channel_id text references public.chat_channels(id) on delete set null,
 related_run_id uuid references public.agent_runs(id) on delete set null,
 is_read boolean not null default false,created_at timestamptz not null default now()
);
create index if not exists founder_notifications_recipient_created_idx on public.founder_notifications(recipient_id,created_at desc);
alter table public.founder_notifications enable row level security;
revoke all on public.founder_notifications from anon,authenticated;
grant select,update on public.founder_notifications to authenticated;
drop policy if exists "founders read own notifications" on public.founder_notifications;
create policy "founders read own notifications" on public.founder_notifications for select to authenticated using(public.current_member_role()='founder' and recipient_id=auth.uid());
drop policy if exists "founders mark own notifications read" on public.founder_notifications;
create policy "founders mark own notifications read" on public.founder_notifications for update to authenticated using(public.current_member_role()='founder' and recipient_id=auth.uid()) with check(public.current_member_role()='founder' and recipient_id=auth.uid());
create or replace function public.protect_founder_notification_update()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if coalesce(auth.role(),'')='service_role' then return new; end if;
 if new.recipient_id is distinct from old.recipient_id or new.notification_type is distinct from old.notification_type
 or new.title is distinct from old.title or new.body is distinct from old.body or new.channel_id is distinct from old.channel_id
 or new.related_run_id is distinct from old.related_run_id or new.created_at is distinct from old.created_at
 or (old.is_read=true and new.is_read=false) then raise exception 'Founder can only mark own notifications as read.'; end if;
 return new;
end; $$;
drop trigger if exists founder_notification_update_guard on public.founder_notifications;
create trigger founder_notification_update_guard before update on public.founder_notifications for each row execute function public.protect_founder_notification_update();
do $$
begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='founder_notifications') then alter publication supabase_realtime add table public.founder_notifications; end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='agent_job_queue') then alter publication supabase_realtime add table public.agent_job_queue; end if;
 end if;
end; $$;
commit;
