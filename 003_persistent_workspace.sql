-- 4G NEXORA GROUP — Migration 003: persistent workspace fields and agent directory seed
-- Run AFTER migrations 001 and 002 in Supabase SQL Editor.

begin;

-- Add stable division metadata to tasks so Task Manager records survive reloads
-- and can be grouped by organization unit.
alter table public.tasks
  add column if not exists division_id text references public.org_units(id);

update public.tasks
set division_id = 'hq'
where division_id is null;

alter table public.tasks
  alter column division_id set default 'hq',
  alter column division_id set not null;

-- Additional request context used by the Founder Approval Center.
alter table public.approvals
  add column if not exists requester_label text not null default '4G Central AI',
  add column if not exists summary text not null default '',
  add column if not exists risk_level text not null default 'Tinggi',
  add column if not exists updated_at timestamptz not null default now();

-- Seed the 15 specialist agents and 6 shared roles as disabled blueprints.
-- A directory entry is not an active AI worker.
insert into public.agent_registry (id, name, division, role_title, mission, enabled) values
('central', '4G Central AI', 'hq', 'Chief AI Orchestrator', 'Mengorkestrasi seluruh divisi, prioritas, dan alur kerja lintas unit.', false),
('web', '4G Web Studio AI', 'digital', 'Website Product Lead', 'Menganalisis kebutuhan klien dan menyiapkan website, proposal, serta pemeliharaan.', false),
('media', '4G Media Studio AI', 'digital', 'Creative Director', 'Mengembangkan konsep visual, konten, dan materi komunikasi merek.', false),
('sales', '4G Sales AI', 'commercial', 'Sales Strategist', 'Membantu prospek, analisis peluang, penawaran, dan tindak lanjut pelanggan.', false),
('automation', '4G Automation AI', 'technology', 'Automation Architect', 'Merancang alur otomatisasi dan integrasi proses operasional.', false),
('systems', '4G AI Systems', 'technology', 'Chief AI Systems Architect', 'Merancang arsitektur sistem, keamanan, dan standar teknis AI.', false),
('saas', '4G SaaS', 'product', 'SaaS Product Manager', 'Mengelola ide, validasi, roadmap, dan spesifikasi produk SaaS.', false),
('cloud', '4G Cloud AI', 'technology', 'Cloud Operations Lead', 'Mengevaluasi hosting, deployment, backup, dan biaya infrastruktur.', false),
('academy', '4G Academy AI', 'knowledge', 'Learning & Development Lead', 'Menyusun modul, SOP, pelatihan, dan pusat pengetahuan internal.', false),
('property', '4G Property', 'ventures', 'Property Business Analyst', 'Mendukung riset pasar dan administrasi peluang bisnis properti.', false),
('fnb', '4G F&B', 'ventures', 'F&B Business Operator', 'Mendukung pengembangan konsep, menu, biaya, dan operasional F&B.', false),
('ride', '4G Ride & Travel', 'ventures', 'Mobility Business Planner', 'Mendukung konsep layanan mobilitas, perjalanan, dan operasional terkait.', false),
('student', '4G Student Digital Solutions', 'digital', 'Education Solutions Lead', 'Membuat solusi digital dan materi produktivitas untuk pelajar/mahasiswa.', false),
('business', '4G Business Solutions', 'commercial', 'Business Consultant', 'Menyusun solusi digital dan operasional untuk UMKM dan perusahaan.', false),
('commerce', '4G Digital Commerce Solutions', 'commercial', 'Commerce Strategist', 'Mendukung strategi toko online, katalog, dan operasional perdagangan digital.', false),
('shared_ceo_assistant', 'CEO Assistant AI', 'hq', 'Executive Assistant', 'Mendukung prioritas Founder, briefing, dan persiapan keputusan.', false),
('shared_operations_manager', 'Operations Manager AI', 'hq', 'Operations Manager', 'Mendukung koordinasi operasional dan pelaporan lintas divisi.', false),
('shared_finance_controller', 'Finance Controller AI', 'commercial', 'Finance Controller', 'Mendukung analisis anggaran dan kontrol finansial tanpa melakukan transaksi.', false),
('shared_qa', 'Quality Assurance AI', 'technology', 'Quality Assurance Lead', 'Mendukung pemeriksaan kualitas, pengujian, dan pencatatan temuan.', false),
('shared_research', 'Research Analyst AI', 'knowledge', 'Research Analyst', 'Mendukung riset, verifikasi informasi, dan rangkuman temuan.', false),
('shared_security', 'Security & Compliance AI', 'technology', 'Security & Compliance Lead', 'Mendukung pemeriksaan kontrol akses, keamanan, dan kepatuhan.', false)
on conflict (id) do update set
  name = excluded.name,
  division = excluded.division,
  role_title = excluded.role_title,
  mission = excluded.mission;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists tasks_set_updated_at on public.tasks;
create trigger tasks_set_updated_at
before update on public.tasks
for each row execute function public.set_updated_at();

drop trigger if exists approvals_set_updated_at on public.approvals;
create trigger approvals_set_updated_at
before update on public.approvals
for each row execute function public.set_updated_at();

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
      'status', new.status,
      'requester_label', new.requester_label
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
      'new_status', new.status,
      'decision_note', new.decision_note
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

-- Re-apply the decision policy so decided records cannot be edited a second time.
drop policy if exists "founder decides approvals" on public.approvals;
create policy "founder decides approvals" on public.approvals
for update to authenticated
using (
  public.current_member_role() = 'founder'
  and status = 'pending'
)
with check (public.current_member_role() = 'founder');

-- Enforce the approval checklist on the database, not just in the browser UI.
create or replace function public.validate_approval_update()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  detail jsonb;
  amount_text text;
begin
  if old.status <> 'pending' then
    raise exception 'This approval request has already been decided.';
  end if;

  if new.status = 'approved' then
    detail := coalesce(new.details, '{}'::jsonb);

    if new.category = 'Publikasi eksternal' then
      if coalesce(detail ->> 'draftUrl', '') !~* '^https?://' then
        raise exception 'A valid content draft URL is required before approval.';
      end if;
      if length(trim(coalesce(detail ->> 'channel', ''))) = 0 then
        raise exception 'A publication channel is required before approval.';
      end if;
      if length(trim(coalesce(detail ->> 'targetAudience', ''))) = 0 then
        raise exception 'A target audience is required before approval.';
      end if;
      if length(trim(coalesce(detail ->> 'plannedPublishAt', ''))) = 0 then
        raise exception 'A planned publication date is required before approval.';
      end if;
      if coalesce(detail ->> 'rightsConfirmed', 'false') <> 'true' then
        raise exception 'Asset usage rights must be confirmed before approval.';
      end if;
    elsif new.category = 'Pengeluaran' then
      if length(trim(coalesce(detail ->> 'provider', ''))) = 0 then
        raise exception 'A service provider is required before approval.';
      end if;
      amount_text := regexp_replace(coalesce(detail ->> 'budgetAmount', ''), '[^0-9]', '', 'g');
      if amount_text = '' or amount_text::numeric <= 0 then
        raise exception 'A positive service cost is required before approval.';
      end if;
      if length(trim(coalesce(detail ->> 'billingCycle', ''))) = 0 then
        raise exception 'A billing period is required before approval.';
      end if;
      if length(trim(coalesce(detail ->> 'purpose', ''))) = 0 then
        raise exception 'A business purpose is required before approval.';
      end if;
      if coalesce(detail ->> 'quotationUrl', '') !~* '^https?://' then
        raise exception 'A valid price quotation URL is required before approval.';
      end if;
    else
      raise exception 'Unknown approval category.';
    end if;
  elsif new.status = 'rejected' then
    if length(trim(coalesce(new.decision_note, ''))) < 10 then
      raise exception 'A rejection reason of at least 10 characters is required.';
    end if;
  elsif new.status not in ('pending', 'withdrawn') then
    raise exception 'Unsupported approval status transition.';
  end if;

  if new.status in ('approved', 'rejected') then
    if new.decided_by is distinct from auth.uid() then
      raise exception 'Decision actor must match the signed-in Founder.';
    end if;
    if new.decided_at is null then
      raise exception 'A decision timestamp is required.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists approvals_validate_decision on public.approvals;
create trigger approvals_validate_decision
before update on public.approvals
for each row execute function public.validate_approval_update();

commit;

-- All seeded agent_registry entries remain enabled = false.
-- Enabling an AI agent must wait until its runtime, scope, budget, monitoring,
-- and approval policy are implemented and explicitly authorized by the Founder.
