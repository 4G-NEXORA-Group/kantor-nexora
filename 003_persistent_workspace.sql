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

commit;

-- All seeded agent_registry entries remain enabled = false.
-- Enabling an AI agent must wait until its runtime, scope, budget, monitoring,
-- and approval policy are implemented and explicitly authorized by the Founder.
