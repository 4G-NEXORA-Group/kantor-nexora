# 4G NEXORA GROUP — Virtual Headquarters

Fondasi aplikasi kantor pusat digital 4G NEXORA Group. Build mencakup dashboard 2D, kantor virtual 3D enam lantai, direktori 15 specialist agents, 6 shared agents, Task Manager, Approval Center, Founder authentication foundation, database Supabase dengan mode demo saat koneksi belum dikonfigurasi, Agent Control Center, Knowledge Base, Executive Reports, dan NEXORA Team Chat dan AI Orchestrator.

## Yang tersedia di branch 3D

- Dashboard Founder/CEO (overview).
- **3D Virtual Office** dengan gedung enam lantai yang dapat diputar dan di-zoom.
- Pemilihan lantai dan panel rincian divisi/agen.
- Penempatan 15 specialist agents dan 6 shared agents pada lantai berdasarkan divisi.
- Direktori agen, pencarian, serta uraian misi dan kemampuan.
- Task Manager: mode demo browser atau database bersama ketika Supabase dikonfigurasi.
- Approval Center: membuat permintaan, melengkapi detail, checklist kelengkapan, konfirmasi keputusan, alasan penolakan, filter, dan audit trail lokal (demo) atau server-side (Supabase).
- Skema Supabase dan migrasi `001_virtual_hq_schema.sql`, `002_auth_and_security.sql`, serta `003_persistent_workspace.sql`, dan `004_agent_governance_knowledge.sql`, dan `005_private_team_chat.sql`, dan `006_agent_runtime.sql`, dan `007_agent_operations.sql`.
- Founder email/password login gate dan verifikasi role dari `profiles` (aktif setelah konfigurasi Supabase).
- **Build 04 — Agent Control Center:** konfigurasi mandat, tools yang diizinkan, larangan, dan aturan approval bagi 15 specialist agents + 6 shared agents. Runtime tetap nonaktif.
- **Build 05 — Knowledge Base:** tambah, cari, edit, dan hapus dokumentasi teks internal dengan kategori, tag, serta tautan referensi; penyimpanan Supabase setelah migrasi 004.
- **Build 06 — Executive Reports:** ringkasan metrik tugas dan approval serta ekspor CSV dari data yang tersedia.
- **Build 07 — NEXORA Team Chat:** ruang chat privat Kantor Pusat dan enam ruang divisi, riwayat pesan, Supabase Realtime, roster agen, dan kontrol Founder. Mode demo menyimpan pesan hanya pada browser.
- **Build 08 — AI Orchestrator:** backend Edge Function, pemanggilan provider OpenAI-compatible dari server, pemilihan 1–3 agen, catatan eksekusi, dan respons teks otomatis ke Team Chat. Runtime default nonaktif dan tanpa tools/tindakan eksternal.
- **Build 09 — Operations Center:** antrean job AI, prioritas, proses manual oleh Founder, pembatalan job yang belum berjalan, dan pusat notifikasi internal.
- RLS + database audit trigger pada `002_auth_and_security.sql`.
- Panduan setup Supabase di `SUPABASE_SETUP.md`.

## Status yang perlu dipahami

Aplikasi ini masih **fondasi workspace / prototype**, belum sistem otonom produksi. Status agen "BLUEPRINT" berarti peran sudah didefinisikan dan disimpan sebagai registry, bukan berarti agen sedang bekerja. Saat proyek Supabase dikonfigurasi dan migrasi 001–003 diterapkan, tugas, permintaan, detail, keputusan, dan audit history disimpan di database bersama; saat koneksi belum diaktifkan, website tetap menggunakan demo browser.

Belum tersedia:
- Supabase Auth login gate tersedia, tetapi kredensial dan proyek Supabase perusahaan belum dikonfigurasi.
- Integrasi persistent workspace tersedia di kode, tetapi belum aktif sampai database/migrasi dan GitHub repository variables disiapkan.
- Database Supabase yang sudah dihubungkan dan dimigrasikan.
- Runtime/orchestrator model AI dan worker latar belakang.
- Scheduler mandiri, task queue persisten, memori agen, dan audit trail aktif.
- Integrasi email, WhatsApp, pembayaran, layanan klien, maupun media sosial.
- Deployment hosting dan pemantauan 24/7.

## Menjalankan proyek

Memerlukan Node.js LTS dan npm.

```bash
npm install
npm run dev
```

Buka URL lokal yang ditampilkan Vite (umumnya `http://localhost:5173`).

Untuk memeriksa build produksi:

```bash
npm run build
npm run preview
```

## Teknologi

- React + TypeScript + Vite.
- Three.js melalui React Three Fiber dan Drei untuk lingkungan 3D.
- Lucide React untuk ikon.
- Supabase SQL draft sebagai titik awal database, belum diaktifkan.

## Peta file utama

- `App.tsx` — shell dashboard, Founder gate, dan sinkronisasi workspace.
- `ApprovalCenter.tsx` — pembuatan permintaan, checklist, konfirmasi keputusan, dan tampilan audit trail.
- `approvalData.ts` — tipe data dan contoh data demo.
- `workspaceRepository.ts` — query database untuk tugas, persetujuan, keputusan, dan riwayat audit.
- `AgentGovernance.tsx` — konfigurasi dan kontrol tata kelola 21 blueprint agen.
- `KnowledgeBase.tsx` — dokumentasi internal, pencarian, kategori, tag, dan referensi.
- `ExecutiveReports.tsx` — laporan metrik operasional dan ekspor CSV.
- `TeamChat.tsx` — percakapan grup internal Founder dan ruang divisi.
- `AgentOrchestrator.tsx` — kontrol runtime, pemilihan agen, instruksi Founder, dan riwayat eksekusi.
- `AgentOperations.tsx` — antrean job dan notification inbox Founder.
- `007_agent_operations.sql` — queue jobs dan Founder notifications.
- `supabase/functions/nexora-agent-orchestrator/index.ts` — server-side text-only AI orchestration.
- `006_agent_runtime.sql` — pengaturan runtime default-off, agent runs dan per-agent steps.
- `005_private_team_chat.sql` — tabel kanal/pesan, RLS Founder-only, guard pengirim, audit, dan Realtime.
- `VirtualHeadquarters3D.tsx` — gedung 3D, enam lantai, penempatan agen, dan detail lantai.
- `agentRegistry.ts` — blueprint 15 specialist agents dan 6 shared agents.
- `styles.css` — tema dan layout responsif.
- `001_virtual_hq_schema.sql` — draft skema inti Supabase.
- `002_auth_and_security.sql` — migrasi profil, role Founder, RLS, dan trigger audit.
- `003_persistent_workspace.sql` — field workspace, registry 21 blueprint disabled, dan validasi keputusan server-side.
- `004_agent_governance_knowledge.sql` — kebijakan konfigurasi agen oleh Founder, audit perubahan, serta tabel Knowledge Base internal.
- `supabaseClient.ts` / `FounderLogin.tsx` — koneksi browser dan login Founder.
- `SUPABASE_SETUP.md` — panduan konfigurasi Supabase.

## Arah implementasi

Tahap berikutnya adalah aktivasi Supabase milik perusahaan dan verifikasi migrasi, kemudian backend task queue, model AI runtime dan orchestrator, worker/scheduler, serta integrasi eksternal dengan approval-first governance. Aplikasi 24/7 memerlukan hosting dan layanan AI yang terus berjalan; biaya bergantung penyedia dan pemakaian.

## Keamanan

- Jangan commit file rahasia, password, token, atau API key.
- Jangan letakkan Supabase `service_role` key di frontend.
- Jangan memberi role Founder melalui self-registration.
- Review dan uji SQL pada proyek development sebelum produksi.
- Pembayaran, kontrak, pesan eksternal, publikasi dan perubahan sistem produksi wajib melewati persetujuan Founder.
