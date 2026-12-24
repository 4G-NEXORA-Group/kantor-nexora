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
- Founder-only Sales Inbox untuk permintaan pelanggan dari website global, CRM privat, status prospek, catatan tindak lanjut, kontrol otomasi, dan analisis 4G Sales AI event-driven.
- NEXORA Team Chat dengan tujuh kanal.
- AI Orchestrator dan Operations Center untuk tugas Founder, ditambah pemicu otomatis 4G Sales AI untuk permintaan pelanggan baru.

## Status backend terverifikasi

- Empat belas tabel inti Supabase tersedia; RLS aktif pada semuanya.
- Satu profil Founder dengan role `founder`.
- Dua puluh satu profil blueprint agen tersedia.
- Tujuh kanal Team Chat tersedia.
- Edge Function `nexora-agent-orchestrator` aktif versi 32 dengan JWT verification tetap aktif; `nexora-public-intake` aktif versi 4.
- AI Runtime aktif dengan `require_founder_approval = true`; 21 agen tercatat diizinkan. Maksimal 3 agen per proses.
- Kebijakan `require_founder_approval` tetap aktif dan maksimal tiga agen dapat dipilih per proses.
- Build frontend dan deployment GitHub Pages terakhir lulus.

Lihat [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md) untuk status teknis dan batasan terkini.

## Status otomasi AI

- Permintaan formulir baru secara event-driven memicu satu 4G Sales AI, jika toggle otomatisasi Founder aktif.
- Hanya konteks CRM yang disamarkan dikirim ke model; data kontak tidak masuk prompt.
- Batas otomatisasi awal: 5 analisis per jam. Hasil masuk kanal Commercial & Sales, memperbarui status CRM, dan membuat notifikasi Founder.
- Analisis ulang manual dari Sales Inbox ikut dikaitkan dengan status inquiry.
- Otomasi tidak mengirim email/WhatsApp, membuat penawaran final, menerima pembayaran, atau mempublikasikan konten.
- Uji submit formulir publik dengan hasil AI pertama masih perlu dikonfirmasi secara langsung; build/type-check lulus bukan bukti runtime AI sudah menyelesaikan permintaan pertama.

## Batasan yang masih berlaku

Aplikasi belum menjadi kantor otonom yang terus-menerus mengerjakan semua jenis pekerjaan 24/7. Otomasi yang aktif saat ini berbasis peristiwa: satu 4G Sales AI menganalisis formulir pelanggan baru saat fitur diaktifkan. Pekerjaan umum lainnya tetap dimulai oleh Founder. WhatsApp/email eksternal, pembayaran, publikasi, Client Portal, dan persistent AI memory belum aktif.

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

## Integrasi website global dan CRM — 24 Desember 2026

- Website global: https://4g-nexora-group.github.io/kantor-nexora/global-site/
- Form kontak memanggil Edge Function nexora-public-intake; permintaan disimpan ke CRM privat.
- Tabel CRM: crm_inquiries, crm_inquiry_contacts, dan crm_intake_rate_limits. Data kontak dan pesan asli disimpan terpisah dari ringkasan tersamarkan untuk AI. Penyaringan juga mendeteksi pola NIK/KTP/NPWP, 16 digit, alamat berlabel, dan pola rekening/secret secara best-effort.
- Sales Inbox hanya ditampilkan pada sesi Founder. Pengaturan `agent_automation_settings` mengaktifkan/mematikan otomatisasi dan membatasi hingga 5 analisis per jam.
- Formulir pelanggan baru secara otomatis memicu satu 4G Sales AI dengan konteks yang disamarkan. Hasil masuk ke kanal Commercial & Sales, status CRM diperbarui, dan Founder menerima notifikasi internal.
- Analisis manual tetap tersedia. Tidak ada pesan keluar, harga final, pembayaran, atau transaksi otomatis.
- Perlindungan dasar: allowlist origin website, validasi input, honeypot, request UUID/idempotency, payload maksimum 12 KB, dan batas 5 request per jaringan per 30 menit (HMAC hash alamat jaringan).
- Turnstile CAPTCHA belum dikonfigurasi. Submit form publik dan pemrosesan AI nyata belum diuji end-to-end; ada satu inquiry yang telah ada sebelumnya dan tidak disentuh oleh perubahan ini.
- Migrasi SQL sumber: 014_crm_public_intake_and_sales_inbox.sql.
- Edge Function sumber: supabase/functions/nexora-public-intake/index.ts.
- Rencana dan batasan lengkap: PUBLIC_WEBSITE_INTEGRATION_PLAN.md.
- WhatsApp: tautan undangan grup pribadi tidak dapat dipakai langsung untuk memasukkan bot. Groups API Meta memerlukan OBA dan grup yang dibuat lewat API; lihat [persyaratan resmi Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/groups/get-started).
