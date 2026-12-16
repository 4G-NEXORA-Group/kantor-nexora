# Panduan Koneksi Provider AI — 4G NEXORA VHQ

**Tujuan:** menghubungkan AI Orchestrator ke model percakapan dengan biaya awal serendah mungkin.

## Provider pilot yang disarankan

Gunakan OpenRouter Free Models Router untuk pilot awal:
- Website API key: https://openrouter.ai/keys
- Daftar model gratis: https://openrouter.ai/collections/free-models
- Endpoint kompatibel OpenAI: `https://openrouter.ai/api/v1`
- Model router: `openrouter/free`

Model gratis cocok untuk uji coba, bukan jaminan operasi produksi. Ketersediaan model, batas permintaan, kecepatan, dan kebijakan provider dapat berubah. Jangan membeli kredit atau memilih layanan berbayar untuk tahap ini kecuali Founder sudah menyetujuinya.

## Langkah yang harus dilakukan Founder

### A. Buat API key

1. Buka https://openrouter.ai/keys.
2. Masuk atau buat akun OpenRouter.
3. Pilih pembuatan API key baru dan beri nama, misalnya `4G NEXORA VHQ`.
4. Salin API key yang ditampilkan.
5. Simpan sementara di password manager. **Jangan kirim API key ke chat, WhatsApp, GitHub, atau file frontend.**

### B. Simpan key sebagai Supabase Edge Function secret

Buka halaman secrets proyek:
https://supabase.com/dashboard/project/lkeerywtxyeobdpaymuu/functions/secrets

Tambahkan tiga pasangan Key/Value berikut:

| Key | Value |
|---|---|
| `AI_PROVIDER_API_KEY` | API key OpenRouter yang baru dibuat |
| `AI_PROVIDER_MODEL` | `openrouter/free` |
| `AI_PROVIDER_BASE_URL` | `https://openrouter.ai/api/v1` |

Lalu klik **Save**. Masukkan API key hanya pada kolom Value di halaman Supabase. Jangan letakkan key di GitHub Actions Variables, GitHub repository, atau kode website.

Dokumentasi resmi Supabase: https://supabase.com/docs/guides/functions/secrets

## Setelah secrets disimpan

- Tidak perlu mengubah kode atau mengirim API key ke ChatGPT.
- Supabase menyatakan secrets Edge Function tersedia bagi function tanpa perlu deployment ulang.
- Runtime tetap nonaktif sampai pengujian koneksi berhasil dan Founder menyetujui aktivasi pilot.
- Kembali ke percakapan ini dan beri tahu bahwa tiga secret sudah tersimpan. Selanjutnya koneksi akan diuji dan hanya satu agen yang dipilih untuk pilot awal.

## Keamanan

- API key provider hanya boleh berada di Supabase Edge Function Secrets.
- Jangan membagikan kata sandi akun OpenRouter atau Supabase.
- Jangan mengaktifkan seluruh 21 agen secara massal.
- Pertahankan `require_founder_approval = true`.
