# Supabase — Konfigurasi Aktual 4G NEXORA GROUP

Dokumen ini mencatat konfigurasi proyek perusahaan yang sudah tersambung. **Jangan membuat proyek Supabase kedua atau menjalankan ulang migrasi pada proyek aktif hanya untuk mengikuti panduan lama.**

## 1. Proyek yang digunakan

- **Nama:** 4G-NEXORA-VHQ
- **Project ref:** `lkeerywtxyeobdpaymuu`
- **Region:** Tokyo / Northeast Asia
- **Status saat pemeriksaan:** `ACTIVE_HEALTHY`
- **Dashboard:** https://supabase.com/dashboard/project/lkeerywtxyeobdpaymuu
- **API URL:** `https://lkeerywtxyeobdpaymuu.supabase.co`

## 2. Frontend dan autentikasi

Website GitHub Pages:
https://4g-nexora-group.github.io/kantor-nexora/

GitHub Actions repository variables `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY` sudah dibuat. Keduanya merupakan konfigurasi publik untuk frontend; jangan menggantinya dengan Supabase secret/service-role key.

Supabase Authentication → URL Configuration:
- Site URL: `https://4g-nexora-group.github.io/kantor-nexora/`
- Redirect URL yang diizinkan mencakup URL GitHub Pages di atas.

Login Founder menggunakan akun perusahaan yang sudah terdaftar. Profil database telah diverifikasi sebagai `role = 'founder'` dan `display_name = 'Founder / CEO'`. Jangan membuat akun Founder duplikat atau melakukan invite ulang untuk pemulihan kata sandi.

### Pemulihan kata sandi

Di halaman login website, pilih **Lupa password?**, masukkan email Founder, lalu buka tautan reset yang dikirim Supabase. Tentukan kata sandi baru pada halaman pemulihan. Jangan mengirim password melalui chat.

## 3. Database aktual

Empat belas tabel inti sudah tersedia dan seluruhnya memiliki Row Level Security (RLS) aktif:
- `profiles`
- `org_units`
- `agent_registry`
- `tasks`
- `approvals`
- `audit_logs`
- `knowledge_documents`
- `chat_channels`
- `chat_messages`
- `agent_runtime_settings`
- `agent_runs`
- `agent_run_steps`
- `agent_job_queue`
- `founder_notifications`

Data yang diverifikasi:
- 1 profil Founder.
- 21 profil agen.
- 7 kanal Team Chat.
- 1 baris pengaturan AI Runtime.
- 0 job antrean saat pemeriksaan.

Pengaturan keamanan:
- Semua 21 agen masih `enabled = false`.
- `runtime_enabled = false`.
- `require_founder_approval = true`.
- Maksimal 3 agen per proses.
- Batas 15 proses per jam.

**Jangan mengubah pengaturan ini sebelum koneksi model diuji dan Founder menyetujui pilot.**

## 4. Edge Function

Edge Function `nexora-agent-orchestrator` telah aktif di Supabase:
- Versi: 2.
- JWT verification: aktif.
- Menangani orkestrasi teks internal dan pemrosesan queue manual.
- Tidak memiliki tool untuk transaksi, pembayaran, publikasi, pengiriman pesan keluar, atau perubahan produksi.

## 5. Sambungkan provider AI (langkah manual berikutnya)

Ikuti panduan terpisah: [AI_PROVIDER_SETUP.md](./AI_PROVIDER_SETUP.md).

Tiga Edge Function Secrets yang diperlukan:
- `AI_PROVIDER_API_KEY`
- `AI_PROVIDER_MODEL`
- `AI_PROVIDER_BASE_URL`

Simpan secret hanya melalui halaman Supabase Edge Function Secrets:
https://supabase.com/dashboard/project/lkeerywtxyeobdpaymuu/functions/secrets

Jangan menaruh provider key di GitHub, repository, `VITE_*` variables, frontend, atau chat. Setelah secrets disimpan, tidak perlu deployment ulang menurut dokumentasi Supabase; kemudian uji health check dari workspace dengan runtime tetap nonaktif.

## 6. Jika membangun ulang di proyek Supabase baru

Bagian ini hanya untuk pemulihan total atau proyek baru—bukan untuk proyek aktif di atas. Jalankan berurutan di SQL Editor:

1. `001_virtual_hq_schema.sql`
2. `002_auth_and_security.sql`
3. `003_persistent_workspace.sql`
4. `004_agent_governance_knowledge.sql`
5. `005_private_team_chat.sql`
6. `006_agent_runtime.sql`
7. `007_agent_operations.sql`
8. `008_security_hardening.sql`

Setelah itu, buat akun Founder melalui Authentication → Users, lalu tetapkan role `founder` hanya pada akun Founder yang benar. Simpan database password dengan aman dan jangan pernah mengirimkannya melalui chat.

## 7. Batasan operasional

Saat ini tidak ada worker atau scheduler always-on. Founder menambahkan dan memproses job secara manual dari Operations Center. Belum ada operasi AI 24/7, WhatsApp, email eksternal, pembayaran, publikasi otomatis, atau persistent AI memory/RAG. Integrasi tambahan harus dibangun dan diuji bertahap dengan prinsip approval-first.
