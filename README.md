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
- Ada 21 profil agen yang terdaftar. Fase pilot yang disetujui Founder dibatasi pada `web`, `media`, dan `sales`; Edge Function server-side menolak ID agen lain.
- Audit 31 Desember 2026 mendapati kolom `enabled` masih bernilai true pada 21 baris registry. Pencabutan izin administratif untuk 18 agen blueprint masih harus dijalankan melalui akun Founder pada Agent Governance; trigger database menolak perubahan tanpa peran Founder.
- AI Runtime aktif, `require_founder_approval = true`, maksimum 3 agen per run, dan batas 15 run per jam.
- `nexora-agent-orchestrator` aktif versi 43 (JWT verification ON); `nexora-public-intake` aktif versi 13 (endpoint publik dengan validasi origin dan payload).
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


## Status terbaru — 31 Desember 2026

- Edge Function Orchestrator versi 43 sudah menerapkan allowlist server-side untuk tiga agen pilot (`web`, `media`, `sales`) pada pemanggilan langsung dan pekerjaan antrean. Permintaan dengan agen di luar pilot ditolak; JWT verification tetap aktif.
- Project Supabase aktif. Pengaturan runtime: aktif, wajib persetujuan Founder, maksimal 3 agen per run, batas 15 run per jam.
- **Pekerjaan administratif yang masih tersisa:** 21 baris `agent_registry` terpantau `enabled = true`. Backend sudah mencegah 18 agen nonpilot dieksekusi, tetapi izin database untuk 18 agen harus dicabut melalui tombol **Batasi ke 3 Agent Pilot** di Agent Governance menggunakan sesi Founder. Perubahan SQL langsung ditolak oleh trigger keamanan dan tidak dilewati.
- Uji operasional yang terkonfirmasi: 4G Web Studio AI berhasil menghasilkan satu jawaban internal dan notifikasi Gmail otomatis diterima Founder. Uji 4G Media Studio AI sebelumnya gagal karena kapasitas provider dan belum diulang; uji manual khusus 4G Sales AI belum dikonfirmasi. Otomasi CRM Sales AI event-driven tetap hanya membuat analisis internal tersamarkan.
- Gmail relay dan email otomatis dari hasil Web Studio AI telah diuji berhasil. Tidak ada fallback provider otomatis.
- Motion Story website global telah diterbitkan di main. Pembaruan Founder HQ untuk scroll Android, Team Chat, kontrol governance, dan bunyi notifikasi baru berada pada PR #11 (draft), belum diterbitkan ke web Founder.
- Build check GitHub Actions pada commit `500c3de66f8bc6b198ca53a41efe51482464b440` berhasil. Build APK Android terbaru masih perlu menyelesaikan workflow dan pengujian instalasi di perangkat Founder.
- Repository dan GitHub Pages masih publik. APK debug dari GitHub Actions bukan pengganti distribusi privat/produksi; jangan menganggap source, URL, atau file build otomatis privat.

## Pekerjaan tersisa yang harus ditutup

1. Jalankan tombol **Batasi ke 3 Agent Pilot** dari Agent Governance dengan sesi Founder setelah versi UI PR #11 digunakan, lalu verifikasi tiga pilot tetap diizinkan dan 18 blueprint nonaktif.
2. Selesaikan build APK pada PR #11 dan uji scroll, navigasi, Team Chat, bunyi notifikasi, login, serta sesi Supabase pada ponsel Founder.
3. Jalankan uji Media Studio AI dan Sales AI satu per satu dengan prompt internal sintetis; periksa run log dan Gmail notification.
4. Uji formulir website global sampai hasil masuk Sales Inbox dan analisis Sales AI selesai. Tambahkan CAPTCHA/Turnstile sebelum membuka intake untuk trafik publik yang lebih luas.
5. Rencanakan private hosting / distribusi APK bertanda tangan sebelum menyebut Founder HQ sebagai aplikasi privat produksi. PR #11 harus tetap draft sampai pemeriksaan dan persetujuan Founder.
