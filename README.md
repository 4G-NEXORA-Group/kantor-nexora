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

- Supabase project `4G-NEXORA-VHQ` aktif; RLS CRM dan pengaturan otomasi Founder aktif.
- Satu akun Founder terdaftar dengan role `founder`.
- Dua puluh satu agen terdaftar dan diizinkan untuk penggunaan terkontrol; batas maksimum 3 agen dalam satu run. Ini bukan berarti 21 agen bekerja terus-menerus.
- AI Runtime aktif, Gemini menjadi provider pilot, dan `require_founder_approval = true`.
- `nexora-agent-orchestrator` aktif versi 33 (JWT verification ON); `nexora-public-intake` aktif versi 6.
- Build React/Vite dan Deno type-check berhasil pada kode otomasi terbaru; deployment GitHub Pages untuk dokumentasi akhir sedang diterbitkan.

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
- Turnstile CAPTCHA belum dikonfigurasi. Submit form publik dan pemrosesan AI nyata belum diuji end-to-end; ada satu inquiry pra-otomasi yang tidak diubah oleh implementasi ini.
- Migrasi otomasi AI: `supabase/migrations/20261224103000_crm_sales_ai_event_automation.sql`.
- Edge Function intake: `supabase/functions/nexora-public-intake/index.ts`.
- Edge Function orchestrator: `supabase/functions/nexora-agent-orchestrator/index.ts`.
- Rencana dan batasan lengkap: PUBLIC_WEBSITE_INTEGRATION_PLAN.md.
- WhatsApp: tautan undangan grup pribadi tidak dapat dipakai langsung untuk memasukkan bot. Groups API Meta memerlukan OBA dan grup yang dibuat lewat API; lihat [persyaratan resmi Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/groups/get-started).


## Claude + Ruflo — evaluasi dan pilot aman

Panduan terbaru terkait Claude Free/Pro, Ruflo v3.88.1, security advisories, ruOS free desktop, serta cara menjalankan pilot read-only tanpa mengubah production HQ: [RUFLO_CLAUDE_INTEGRATION_ASSESSMENT.md](./RUFLO_CLAUDE_INTEGRATION_ASSESSMENT.md).
