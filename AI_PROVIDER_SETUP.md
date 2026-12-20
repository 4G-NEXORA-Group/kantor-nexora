# 4G NEXORA GROUP — Multi-Provider AI Gateway

**Tujuan:** menghubungkan AI Employees ke beberapa provider melalui satu Supabase Edge Function. Gemini menjadi provider utama. API keys hanya disimpan sebagai Supabase Edge Function Secrets.

## Prinsip keamanan dan biaya

- Default provider adalah Gemini (AI_PRIMARY_PROVIDER=gemini).
- Tidak ada perpindahan provider otomatis.
- Provider tanpa API key atau nama model tidak dapat dipilih untuk eksekusi.
- Jangan aktifkan billing Google AI Studio atau menambahkan metode pembayaran untuk pilot gratis.
- Gemini Free Tier tidak tersedia untuk semua akun/proyek dan memiliki batas penggunaan. Periksa status kuota di Google AI Studio sebelum menjalankan uji coba. Jika akun meminta mengaktifkan billing untuk memakai API, berhenti dan jangan lanjutkan tanpa keputusan Founder.
- Runtime tetap OFF sampai Founder menyelesaikan health check dan mengaktifkan uji pilot.
- API key jangan pernah dimasukkan ke browser, GitHub, Team Chat, dokumen publik, atau percakapan ini.

## 1. Provider utama — Gemini

Buka Google AI Studio: https://aistudio.google.com/api-keys

Buat API key dan periksa halaman Usage / Rate limits. Jangan mengaktifkan billing untuk pilot tanpa persetujuan Founder.

Simpan secret berikut di Supabase:

| Secret | Value |
|---|---|
| AI_PRIMARY_PROVIDER | gemini |
| GEMINI_API_KEY | API key dari Google AI Studio |
| GEMINI_MODEL | gemini-3.8-flash |

Model default di kode adalah gemini-3.8-flash, sesuai contoh resmi Google untuk autentikasi Interactions API menggunakan API key. Gateway menggunakan endpoint /v1beta/interactions dan store:false agar state interaksi provider tidak disimpan. Google menyatakan gemini-helium tersedia bagi pelanggan enterprise terverifikasi di wilayah tertentu, sehingga model tersebut tidak dipakai sebagai default untuk pilot AI Studio. Riwayat percakapan aplikasi tetap disimpan di Supabase dan dikirim sebagai konteks terbatas.

## 2. Halaman penyimpanan secrets Supabase

https://supabase.com/dashboard/project/lkeerywtxyeobdpaymuu/functions/secrets

Tambahkan secret di bagian Edge Function Secrets, kemudian klik Save.

Untuk pilot pertama, cukup atur tiga secret Gemini di atas. Jangan mengisi key ke website atau GitHub Actions Variables.

## 3. Provider lain — hanya diaktifkan bila dibutuhkan

Provider berikut didukung oleh gateway dan dapat ditambahkan secara bertahap:

| Provider | Secrets |
|---|---|
| OpenAI / GPT | OPENAI_API_KEY, OPENAI_MODEL; opsional OPENAI_BASE_URL |
| Anthropic Claude | ANTHROPIC_API_KEY, ANTHROPIC_MODEL |
| Perplexity | PERPLEXITY_API_KEY, opsional PERPLEXITY_MODEL (default sonar) |
| Meta Llama melalui OpenRouter | OPENROUTER_API_KEY, META_LLAMA_MODEL; opsional OPENROUTER_BASE_URL |
| OpenRouter umum | OPENROUTER_API_KEY, OPENROUTER_MODEL; opsional OPENROUTER_BASE_URL |

Catatan:
- Meta AI konsumen bukan API yang dapat langsung dipanggil dari aplikasi perusahaan. Pilihan Meta pada gateway ini adalah model Meta Llama melalui OpenRouter, bukan mengendalikan aplikasi Meta AI.
- OpenAI, Claude, Perplexity, dan OpenRouter dapat menimbulkan biaya. Jangan memasukkan key mereka atau memilih provider tersebut kecuali Founder menyetujui biaya dan batas penggunaannya.
- Tidak semua model/provider memiliki kebijakan kuota gratis.
- Local AI/Ollama belum dipanggil langsung oleh Edge Function karena laptop lokal tidak dapat diakses secara aman dari Supabase cloud. Jalur itu membutuhkan NEXORA Worker terpisah.

## 4. Health check dan pengujian

1. Simpan secrets Gemini pada Supabase.
2. Buka website 4G NEXORA dan masuk sebagai Founder.
3. Buka AI Orchestrator.
4. Klik refresh pada panel kontrol Founder.
5. Pastikan Google Gemini muncul sebagai TERKONFIGURASI dan model ditampilkan.
6. Pastikan AI Runtime masih OFF sebelum semua pemeriksaan selesai.
7. Aktifkan hanya satu agen pilot melalui Agent Control Center: 4G Web Studio AI. Saat runtime belum disetujui, jangan jalankan tugas.
8. Setelah health check berhasil, Founder dapat mengaktifkan runtime dan mengirim satu prompt uji sederhana.

## 5. Batasan pilot

- Maksimum tiga agen dalam satu proses dan maksimal lima belas proses per jam mengikuti konfigurasi database.
- Agen hanya menghasilkan teks internal; belum tersedia tools untuk pembayaran, publikasi, pengiriman pesan eksternal, atau perubahan sistem produksi.
- Jangan mengirim data pribadi, rahasia pemerintah, kredensial, API keys, atau data klien sensitif ke model pihak ketiga.
- Periksa setiap hasil AI sebelum dipakai untuk keputusan, proposal resmi, kontrak, atau pengadaan.
- Runtime dan seluruh profil agen tetap nonaktif sampai Founder menyetujui aktivasi pilot.

## 6. Jika Gemini tidak menunjukkan kuota gratis

Jika AI Studio menunjukkan Free Tier tidak tersedia, meminta billing, atau menampilkan metode pembayaran sebagai syarat, jangan mengaktifkan billing. Laporkan pesan error tanpa menyertakan API key. Kita akan menguji jalur Local AI/NEXORA Worker atau mengevaluasi provider lain yang secara eksplisit memiliki akses gratis untuk akun tersebut.
