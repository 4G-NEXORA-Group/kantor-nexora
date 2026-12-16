# 4G NEXORA GROUP — Virtual Headquarters

Website kantor digital 4G NEXORA Group. Proyek sudah terhubung ke Supabase perusahaan dan di-deploy melalui GitHub Pages.

- **Website:** https://4g-nexora-group.github.io/kantor-nexora/
- **Repository:** https://github.com/4G-NEXORA-Group/kantor-nexora
- **Supabase Dashboard:** https://supabase.com/dashboard/project/lkeerywtxyeobdpaymuu
- **Status proyek Supabase saat verifikasi:** ACTIVE_HEALTHY

## Fitur yang tersedia

- Dashboard Founder/CEO dan login Founder.
- Pemulihan kata sandi melalui email serta pembuatan kata sandi baru.
- Virtual Headquarters 3D enam lantai.
- Direktori 15 specialist agents dan 6 shared agents.
- Agent Governance / Control Center.
- Task Manager dan Approval Center.
- Knowledge Base internal.
- Executive Reports dan ekspor CSV.
- NEXORA Team Chat dengan tujuh kanal.
- AI Orchestrator dan Operations Center untuk pekerjaan AI yang dijalankan secara manual.

## Status backend terverifikasi

- Empat belas tabel inti Supabase tersedia; RLS aktif pada semuanya.
- Satu profil Founder dengan role `founder`.
- Dua puluh satu profil blueprint agen tersedia.
- Tujuh kanal Team Chat tersedia.
- Edge Function `nexora-agent-orchestrator` aktif, versi 2, dan JWT verification aktif.
- AI Runtime masih nonaktif; semua agen masih dinonaktifkan.
- Kebijakan `require_founder_approval` tetap aktif dan maksimal tiga agen dapat dipilih per proses.
- Build frontend dan deployment GitHub Pages terakhir lulus.

Lihat [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md) untuk status teknis dan batasan terkini.

## Tahap berikutnya

Koneksi provider AI belum dinyatakan siap sampai secrets disimpan di Supabase dan health check berhasil. Ikuti [AI_PROVIDER_SETUP.md](./AI_PROVIDER_SETUP.md). Runtime tetap nonaktif sampai Founder menyetujui pilot terbatas.

## Batasan yang masih berlaku

Aplikasi belum berjalan sebagai kantor otonom 24/7. Pekerjaan AI diproses saat Founder memulai job. Scheduler/worker always-on, WhatsApp, pengiriman email eksternal, pembayaran, publikasi, integrasi layanan klien, dan persistent AI memory belum diaktifkan.

Agen pada versi ini hanya menghasilkan teks untuk analisis, rekomendasi, dan draft internal. Mereka tidak memiliki tools untuk melakukan transaksi, menerbitkan konten, mengirim pesan keluar, atau mengubah sistem produksi.

## Menjalankan secara lokal

Memerlukan Node.js LTS dan npm.

```bash
npm install
npm run dev
```

Untuk menguji build produksi:

```bash
npm run build
npm run preview
```

## Teknologi

- React + TypeScript + Vite.
- Three.js melalui React Three Fiber dan Drei.
- Supabase Auth, PostgreSQL, RLS, Realtime, dan Edge Functions.
- Lucide React.

## Keamanan

- Jangan commit password, token, atau API key.
- Jangan letakkan provider API key atau Supabase secret/service-role key di frontend.
- Provider secret hanya disimpan melalui Supabase Edge Function Secrets.
- Jangan mengaktifkan semua agen sekaligus.
- Tindakan finansial, legal, publikasi, pesan eksternal, akses data sensitif, dan perubahan produksi tetap memerlukan persetujuan Founder.
