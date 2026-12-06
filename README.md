# 4G NEXORA GROUP — Virtual Headquarters

Fondasi aplikasi kantor pusat digital 4G NEXORA Group. Build saat ini mencakup dashboard 2D, kantor virtual 3D enam lantai, direktori 15 specialist agents, 6 shared agents, pengelolaan tugas demo, pusat persetujuan, dan draft skema Supabase.

## Yang tersedia di branch 3D

- Dashboard Founder/CEO (overview).
- **3D Virtual Office** dengan gedung enam lantai yang dapat diputar dan di-zoom.
- Pemilihan lantai dan panel rincian divisi/agen.
- Penempatan 15 specialist agents dan 6 shared agents pada lantai berdasarkan divisi.
- Direktori agen, pencarian, serta uraian misi dan kemampuan.
- Task Manager dalam mode demo browser.
- Approval Center dengan detail permintaan, checklist kelengkapan, penguncian persetujuan untuk permintaan yang belum lengkap, konfirmasi keputusan dua tahap, alasan penolakan, filter, dan riwayat audit lokal.
- Draft skema Supabase di `001_virtual_hq_schema.sql`.
- Founder email/password login gate dan verifikasi role dari `profiles` (aktif setelah konfigurasi Supabase).
- RLS + database audit trigger pada `002_auth_and_security.sql`.
- Panduan setup Supabase di `SUPABASE_SETUP.md`.

## Status yang perlu dipahami

Aplikasi ini masih **prototype frontend / blueprint**, belum sistem operasional produksi. Status agen "BLUEPRINT" berarti peran sudah didefinisikan, bukan berarti agen sedang bekerja. Data tugas masih berupa state sesi browser. Data Approval Center dan riwayatnya disimpan secara lokal pada browser yang digunakan; tidak tersinkron ke perangkat lain, tidak memiliki autentikasi Founder, dan belum dijalankan oleh backend.

Belum tersedia:
- Supabase Auth login gate tersedia, tetapi kredensial dan proyek Supabase perusahaan belum dikonfigurasi.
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

- `App.tsx` — shell dashboard, navigasi, dan penyimpanan lokal demo.
- `ApprovalCenter.tsx` — pemeriksaan permintaan, checklist, konfirmasi keputusan, dan tampilan audit trail.
- `approvalData.ts` — tipe data, contoh permintaan, dan kunci penyimpanan Approval Center.
- `VirtualHeadquarters3D.tsx` — gedung 3D, enam lantai, penempatan agen, dan detail lantai.
- `agentRegistry.ts` — blueprint 15 specialist agents dan 6 shared agents.
- `styles.css` — tema dan layout responsif.
- `001_virtual_hq_schema.sql` — draft skema inti Supabase.
- `002_auth_and_security.sql` — migrasi profil, role Founder, RLS, dan trigger audit.
- `supabaseClient.ts` / `FounderLogin.tsx` — koneksi browser dan login Founder.
- `SUPABASE_SETUP.md` — panduan konfigurasi Supabase.

## Arah implementasi

Tahap berikutnya adalah autentikasi Founder, database dan audit log, backend task queue, model AI runtime dan orchestrator, worker/scheduler, lalu integrasi eksternal dengan approval-first governance. Aplikasi 24/7 memerlukan hosting dan layanan AI yang terus berjalan; biaya bergantung penyedia dan pemakaian.

## Keamanan

- Jangan commit file rahasia, password, token, atau API key.
- Jangan letakkan Supabase `service_role` key di frontend.
- Jangan memberi role Founder melalui self-registration.
- Review dan uji SQL pada proyek development sebelum produksi.
- Pembayaran, kontrak, pesan eksternal, publikasi dan perubahan sistem produksi wajib melewati persetujuan Founder.
