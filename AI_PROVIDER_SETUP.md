# 4G NEXORA GROUP — Multi-Provider AI Gateway

**Tujuan:** menghubungkan AI Employees ke beberapa provider melalui satu Supabase Edge Function. Gemini menjadi provider utama. API keys hanya disimpan sebagai Supabase Edge Function Secrets.

## Prinsip keamanan dan biaya

- Default provider adalah Gemini (AI_PRIMARY_PROVIDER=gemini).
- Tidak ada perpindahan provider otomatis.
- Provider tanpa API key atau nama model tidak dapat dipilih untuk eksekusi.
- Jangan aktifkan billing Google AI Studio atau menambahkan metode pembayaran untuk pilot gratis.
- Gemini Free Tier tidak tersedia untuk semua akun/proyek dan memiliki batas penggunaan. Periksa status kuota di Google AI Studio sebelum menjalankan uji coba. Jika akun meminta mengaktifkan billing untuk memakai API, berhenti dan jangan lanjutkan tanpa keputusan Founder.
- AI Runtime global saat audit 31 Desember 2026 tercatat ON, dengan `require_founder_approval=true`. Backend tetap membatasi eksekusi hanya ke tiga agen pilot. Izin per agen dan allowlist server adalah dua lapisan terpisah.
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
6. Periksa status AI Runtime dan persetujuan Founder sebelum pengujian. Audit 31 Desember 2026 menemukan runtime global ON; jangan menganggapnya OFF.
7. Tiga agen pilot yang sudah diberi izin oleh Founder adalah 4G Web Studio AI, 4G Media Studio AI, dan 4G Sales AI. Delapan belas agen lainnya tetap nonaktif.
8. Izin agen hanya membuat mereka eligible untuk dipanggil. Founder masih harus mengaktifkan AI Runtime secara terpisah sebelum menjalankan satu prompt uji.
9. Backend membaca provider/model dari konfigurasi masing-masing agen. Editor per agen dan persiapan routing Claude untuk 18 agen tersedia pada cabang pengembangan; konfigurasi ini belum otomatis diterapkan ke database sampai tombol Founder dijalankan.

## 5. Batasan pilot

- Maksimum tiga agen dalam satu proses dan maksimal lima belas proses per jam mengikuti konfigurasi database.
- Agen hanya menghasilkan teks internal; belum tersedia tools untuk pembayaran, publikasi, pengiriman pesan eksternal, atau perubahan sistem produksi.
- Jangan mengirim data pribadi, rahasia pemerintah, kredensial, API keys, atau data klien sensitif ke model pihak ketiga.
- Periksa setiap hasil AI sebelum dipakai untuk keputusan, proposal resmi, kontrak, atau pengadaan.
- Tiga agen pilot adalah Web Studio AI, Media Studio AI, dan Sales AI. Pada audit 31 Desember 2026 database masih menunjukkan seluruh 21 baris `enabled=true`, walau backend allowlist hanya menerima tiga ID pilot. Founder perlu mencabut izin 18 agen melalui Agent Governance. AI Runtime global saat audit ON; `require_founder_approval` tetap true.

## 6. Jika Gemini tidak menunjukkan kuota gratis

Jika AI Studio menunjukkan Free Tier tidak tersedia, meminta billing, atau menampilkan metode pembayaran sebagai syarat, jangan mengaktifkan billing. Laporkan pesan error tanpa menyertakan API key. Kita akan menguji jalur Local AI/NEXORA Worker atau mengevaluasi provider lain yang secara eksplisit memiliki akses gratis untuk akun tersebut.


## 7. Tahap multi-provider per agen

- Gemini adalah satu-satunya provider yang sudah dikonfigurasi dan diuji berhasil pada runtime saat audit.
- Gateway sudah mendukung pemetaan provider/model per agen. UI Governance di cabang `feature/founder-hq-ux-governance` menambahkan persiapan routing Claude untuk 18 agen nonpilot, tanpa mengaktifkan izinnya.
- Rencana model Claude awal untuk tugas rutin adalah `claude-haiku-5-5`. Jalur ini belum siap dieksekusi sampai API key Anthropic tersedia dan Founder menyetujui batas biaya.
- Tiga agen pilot tetap menggunakan Gemini. Tidak ada fallback otomatis.

## 8. Rencana routing Claude untuk 18 agen nonpilot

Founder memilih Anthropic Claude sebagai provider yang direncanakan untuk 18 agen di luar pilot. Konfigurasi yang disiapkan di Agent Governance adalah:

- Provider: `claude`
- Model awal: `claude-haiku-5-5` untuk tugas rutin dan hemat token.
- Status izin: tetap `enabled=false` / runtime OFF untuk seluruh 18 agen.
- Tidak ada fallback otomatis ke Gemini atau provider lain.
- Server saat ini tetap hanya mengizinkan `web`, `media`, dan `sales`; pemilihan provider tidak membuka izin eksekusi agen nonpilot.

**Penting tentang biaya:** Claude Free untuk chat di claude.ai bukan API key untuk aplikasi. Claude API tidak menyediakan free tier; penggunaan API ditagihkan berdasarkan token. Claude Code juga bukan fitur paket Free. Karena itu, penyiapan routing di aplikasi tidak memanggil API dan tidak menimbulkan biaya, tetapi eksekusi 18 agen melalui Claude tidak boleh dimulai sebelum Founder secara sadar membuat/menyediakan API key, menetapkan batas anggaran, dan menyetujui penggunaan berbayar.

Dokumentasi resmi:
- Harga Claude: https://www.anthropic.com/pricing
- API key Anthropic Console: https://console.anthropic.com/settings/keys
- Harga API Claude: https://platform.claude.com/docs/en/about-claude/pricing

Setelah keputusan biaya disetujui, simpan hanya dua secret berikut pada Supabase Edge Function Secrets (jangan di frontend atau GitHub):

| Secret | Value |
|---|---|
| `ANTHROPIC_API_KEY` | API key dari Anthropic Console |
| `ANTHROPIC_MODEL` | `claude-haiku-5-5` |

Pengujian awal nanti dilakukan pada satu agen nonpilot dalam sandbox/lingkup terisolasi setelah Founder menyetujui perluasan server allowlist. Jangan aktifkan 18 agen sekaligus. Lakukan pengujian bertahap, satu agen pada satu waktu, dengan batas biaya dan audit log.
