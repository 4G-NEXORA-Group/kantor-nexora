-- 4G NEXORA GROUP — Migration 014: public inquiry intake and Founder-only CRM inbox.
-- Applied to the production Supabase project. Public access is routed only through
-- the Edge Function; browser roles cannot read or write CRM records.

begin;

create table if not exists public.crm_inquiries (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique,
  request_type text not null default 'service_inquiry'
    check (request_type in ('service_inquiry','general_question')),
  service_interest text not null check (length(trim(service_interest)) between 2 and 150),
  budget_range text not null default 'Belum ditentukan' check (length(budget_range) between 1 and 80),
  message_redacted text not null check (length(trim(message_redacted)) between 10 and 1500),
  source_path text not null default '/' check (length(source_path) between 1 and 200 and left(source_path,1) = '/'),
  status text not null default 'new'
    check (status in ('new','reviewing','waiting_customer','qualified','proposal_draft','won','lost','closed')),
  priority text not null default 'normal' check (priority in ('normal','high','urgent')),
  internal_note text not null default '' check (length(internal_note) <= 2000),
  privacy_consent_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.crm_inquiry_contacts (
  inquiry_id uuid primary key references public.crm_inquiries(id) on delete cascade,
  contact_name text not null check (length(trim(contact_name)) between 2 and 80),
  company_name text not null default '' check (length(company_name) <= 100),
  contact_email text not null default '' check (length(contact_email) <= 120),
  contact_phone text not null default '' check (length(contact_phone) <= 30),
  raw_message text not null check (length(trim(raw_message)) between 10 and 1500),
  consent_version text not null default '2026-12-24-v1',
  created_at timestamptz not null default now(),
  check (contact_email <> '' or contact_phone <> '')
);

create table if not exists public.crm_intake_rate_limits (
  ip_hash text primary key check (length(ip_hash) = 64),
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0 check (request_count >= 0),
  updated_at timestamptz not null default now()
);

create index if not exists crm_inquiries_created_at_idx on public.crm_inquiries(created_at desc);
create index if not exists crm_inquiries_status_created_idx on public.crm_inquiries(status, created_at desc);
create index if not exists crm_inquiries_service_idx on public.crm_inquiries(service_interest);
create index if not exists crm_contacts_name_idx on public.crm_inquiry_contacts(contact_name);

alter table public.crm_inquiries enable row level security;
alter table public.crm_inquiry_contacts enable row level security;
alter table public.crm_intake_rate_limits enable row level security;

revoke all on public.crm_inquiries from public, anon, authenticated;
revoke all on public.crm_inquiry_contacts from public, anon, authenticated;
revoke all on public.crm_intake_rate_limits from public, anon, authenticated;

grant select, update (status, priority, internal_note, reviewed_at, reviewed_by)
  on public.crm_inquiries to authenticated;
grant select on public.crm_inquiry_contacts to authenticated;
grant select, insert, update, delete on public.crm_inquiries to service_role;
grant select, insert, update, delete on public.crm_inquiry_contacts to service_role;
grant select, insert, update, delete on public.crm_intake_rate_limits to service_role;

drop policy if exists "founders read crm inquiries" on public.crm_inquiries;
create policy "founders read crm inquiries" on public.crm_inquiries
  for select to authenticated using ((select private.current_member_role()) = 'founder');
drop policy if exists "founders update crm inquiries" on public.crm_inquiries;
create policy "founders update crm inquiries" on public.crm_inquiries
  for update to authenticated
  using ((select private.current_member_role()) = 'founder')
  with check ((select private.current_member_role()) = 'founder');
drop policy if exists "founders read crm inquiry contacts" on public.crm_inquiry_contacts;
create policy "founders read crm inquiry contacts" on public.crm_inquiry_contacts
  for select to authenticated using ((select private.current_member_role()) = 'founder');

create or replace function public.set_crm_inquiry_updated_at()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.set_crm_inquiry_updated_at() from public, anon, authenticated;
drop trigger if exists crm_inquiry_updated_at on public.crm_inquiries;
create trigger crm_inquiry_updated_at before update on public.crm_inquiries
for each row execute function public.set_crm_inquiry_updated_at();

create or replace function public.log_crm_inquiry_change()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare event_name text;
begin
  event_name := case when tg_op = 'INSERT' then 'crm_inquiry_created' else 'crm_inquiry_updated' end;
  insert into public.audit_logs (actor_id, action, resource_type, resource_id, metadata)
  values (auth.uid(), event_name, 'crm_inquiry', new.id::text,
    jsonb_build_object('request_type',new.request_type,'service_interest',new.service_interest,'status',new.status,'priority',new.priority));
  return new;
end;
$$;
revoke all on function public.log_crm_inquiry_change() from public, anon, authenticated;
drop trigger if exists crm_inquiry_audit_trail on public.crm_inquiries;
create trigger crm_inquiry_audit_trail after insert or update on public.crm_inquiries
for each row execute function public.log_crm_inquiry_change();

create or replace function public.notify_founders_of_crm_inquiry()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.founder_notifications (recipient_id, notification_type, title, body, channel_id)
  select p.id, 'crm_inquiry_received', 'Permintaan pelanggan baru',
    'Permintaan baru untuk layanan ' || new.service_interest || ' masuk ke Sales Inbox.',
    'commercial'
  from public.profiles p where p.role = 'founder';
  return new;
end;
$$;
revoke all on function public.notify_founders_of_crm_inquiry() from public, anon, authenticated;
drop trigger if exists crm_inquiry_founder_notification on public.crm_inquiries;
create trigger crm_inquiry_founder_notification after insert on public.crm_inquiries
for each row execute function public.notify_founders_of_crm_inquiry();

create or replace function public.claim_crm_intake_slot(p_ip_hash text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare current_count integer;
begin
  if p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$' then return false; end if;
  insert into public.crm_intake_rate_limits (ip_hash, window_started_at, request_count, updated_at)
  values (p_ip_hash, now(), 1, now())
  on conflict (ip_hash) do update
  set window_started_at = case
      when public.crm_intake_rate_limits.window_started_at <= now() - interval '30 minutes'
      then now() else public.crm_intake_rate_limits.window_started_at end,
    request_count = case
      when public.crm_intake_rate_limits.window_started_at <= now() - interval '30 minutes'
      then 1 else public.crm_intake_rate_limits.request_count + 1 end,
    updated_at = now()
  returning request_count into current_count;
  return current_count <= 5;
end;
$$;
revoke all on function public.claim_crm_intake_slot(text) from public, anon, authenticated;
grant execute on function public.claim_crm_intake_slot(text) to service_role;

create or replace function public.store_crm_public_inquiry(
  p_request_id uuid,p_request_type text,p_service_interest text,p_budget_range text,
  p_message_redacted text,p_source_path text,p_contact_name text,p_company_name text,
  p_contact_email text,p_contact_phone text,p_raw_message text
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare inquiry_id uuid;
begin
  if p_request_type not in ('service_inquiry','general_question')
     or length(trim(coalesce(p_service_interest,''))) not between 2 and 150
     or length(coalesce(p_budget_range,'')) not between 1 and 80
     or length(trim(coalesce(p_message_redacted,''))) not between 10 and 1500
     or length(coalesce(p_source_path,'')) not between 1 and 200 or left(p_source_path,1) <> '/'
     or length(trim(coalesce(p_contact_name,''))) not between 2 and 80
     or length(coalesce(p_company_name,'')) > 100 or length(coalesce(p_contact_email,'')) > 120
     or length(coalesce(p_contact_phone,'')) > 30
     or length(trim(coalesce(p_raw_message,''))) not between 10 and 1500
     or (coalesce(p_contact_email,'') = '' and coalesce(p_contact_phone,'') = '') then
    raise exception 'Invalid public inquiry payload.';
  end if;
  insert into public.crm_inquiries (request_id,request_type,service_interest,budget_range,message_redacted,source_path)
  values (p_request_id,p_request_type,p_service_interest,p_budget_range,p_message_redacted,p_source_path)
  on conflict (request_id) do nothing returning id into inquiry_id;
  if inquiry_id is null then
    select id into inquiry_id from public.crm_inquiries where request_id = p_request_id;
    return inquiry_id;
  end if;
  insert into public.crm_inquiry_contacts (inquiry_id,contact_name,company_name,contact_email,contact_phone,raw_message,consent_version)
  values (inquiry_id,p_contact_name,coalesce(p_company_name,''),coalesce(p_contact_email,''),coalesce(p_contact_phone,''),p_raw_message,'2026-12-24-v1');
  return inquiry_id;
end;
$$;
revoke all on function public.store_crm_public_inquiry(uuid,text,text,text,text,text,text,text,text,text,text)
  from public, anon, authenticated;
grant execute on function public.store_crm_public_inquiry(uuid,text,text,text,text,text,text,text,text,text,text)
  to service_role;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='crm_inquiries') then
    alter publication supabase_realtime add table public.crm_inquiries;
  end if;
end;
$$;

commit;
