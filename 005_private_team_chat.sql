-- 4G NEXORA GROUP — Migration 005: private internal team chat
-- Run AFTER migrations 001–004 in the Supabase SQL Editor.
-- Founder-only access is intentional until employee accounts and agent runtime exist.
begin;
create table if not exists public.chat_channels (
 id text primary key,name text not null,description text not null default '',
 category text not null default 'GENERAL',sort_order integer not null default 0,
 created_at timestamptz not null default now()
);
insert into public.chat_channels(id,name,description,category,sort_order) values
('hq','Kantor Pusat','Ruang koordinasi utama CEO dan seluruh divisi 4G NEXORA Group.','HEADQUARTERS',1),
('central','Central Command','Koordinasi Founder, 4G Central AI, dan fungsi eksekutif bersama.','EXECUTIVE',2),
('digital','Digital Studio','Kolaborasi layanan website, media, dan solusi digital.','DIGITAL',3),
('technology','Technology & Systems','Koordinasi engineering, automasi, cloud, QA, dan keamanan sistem.','TECHNOLOGY',4),
('commercial','Commercial & Sales','Diskusi prospek, penawaran, konsultasi bisnis, dan perdagangan digital.','COMMERCIAL',5),
('ventures','Business Ventures','Ruang kerja unit SaaS, properti, F&B, dan mobilitas.','VENTURES',6),
('knowledge','Knowledge & Intelligence','Dokumentasi, academy, riset, quality assurance, dan kepatuhan.','KNOWLEDGE',7)
on conflict(id) do update set name=excluded.name,description=excluded.description,category=excluded.category,sort_order=excluded.sort_order;
create table if not exists public.chat_messages (
 id uuid primary key default gen_random_uuid(),
 channel_id text not null references public.chat_channels(id) on delete cascade,
 sender_type text not null check(sender_type in ('founder','agent','system')),
 sender_id uuid references public.profiles(id) on delete set null,
 sender_name text not null default '',
 content text not null check(length(trim(content)) between 1 and 4000),
 created_at timestamptz not null default now()
);
create index if not exists chat_messages_channel_created_idx on public.chat_messages(channel_id,created_at);
alter table public.chat_channels enable row level security;
alter table public.chat_messages enable row level security;
revoke all on public.chat_channels,public.chat_messages from anon,authenticated;
grant select on public.chat_channels to authenticated;
grant select,insert on public.chat_messages to authenticated;
drop policy if exists "founders read chat channels" on public.chat_channels;
create policy "founders read chat channels" on public.chat_channels for select to authenticated using(public.current_member_role()='founder');
drop policy if exists "founders read chat messages" on public.chat_messages;
create policy "founders read chat messages" on public.chat_messages for select to authenticated using(public.current_member_role()='founder');
drop policy if exists "founders send own chat messages" on public.chat_messages;
create policy "founders send own chat messages" on public.chat_messages for insert to authenticated
with check(public.current_member_role()='founder' and sender_type='founder' and sender_id=auth.uid());
create or replace function public.protect_chat_message_sender()
returns trigger language plpgsql security definer set search_path=public as $$
declare profile_name text;
begin
 if new.sender_type='founder' then
  if new.sender_id is distinct from auth.uid() then raise exception 'Chat sender must match the signed-in Founder.'; end if;
  select coalesce(nullif(display_name,''),'Founder / CEO') into profile_name from public.profiles where id=auth.uid();
  new.sender_name:=coalesce(profile_name,'Founder / CEO');
 else
  if coalesce(auth.role(),'')<>'service_role' then raise exception 'Only the trusted server may create agent or system messages.'; end if;
 end if;
 return new;
end; $$;
drop trigger if exists chat_message_sender_guard on public.chat_messages;
create trigger chat_message_sender_guard before insert on public.chat_messages for each row execute function public.protect_chat_message_sender();
create or replace function public.log_chat_message_event()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into public.audit_logs(actor_id,action,resource_type,resource_id,metadata)
 values(auth.uid(),'chat_message_sent','chat_message',new.id::text,jsonb_build_object('channel_id',new.channel_id,'sender_type',new.sender_type));
 return new;
end; $$;
drop trigger if exists chat_message_audit on public.chat_messages;
create trigger chat_message_audit after insert on public.chat_messages for each row execute function public.log_chat_message_event();
do $$
begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime')
 and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='chat_messages') then
  alter publication supabase_realtime add table public.chat_messages;
 end if;
end; $$;
commit;
