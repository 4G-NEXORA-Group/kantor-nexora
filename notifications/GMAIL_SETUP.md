# Koneksi Gmail Founder — 4G NEXORA Group

Pengiriman email memakai Google Apps Script milik Founder. Kata sandi Gmail tidak dimasukkan ke website atau Supabase. Pesan agen tetap masuk ke Team Chat; email menjadi pemberitahuan dan tautan kembali ke ruang chat.

## 1. Buat webhook Gmail
1. Login ke Gmail yang akan menerima notifikasi.
2. Buka https://script.google.com/ lalu buat proyek baru bernama **4G NEXORA Gmail Notifications**.
3. Ganti isi `Code.gs` dengan kode pada file ini: [Code.gs](./Code.gs).
4. Di fungsi `setFounderEmail()`, ganti `FOUNDER_GMAIL_ADDRESS` dengan email yang persis sama dengan akun login Founder.
5. Simpan, pilih fungsi `setFounderEmail`, tekan Run, lalu izinkan akses pengiriman email.
6. Pilih fungsi `generateNexoraWebhookToken`, tekan Run, lalu salin token dari **Execution log**. Jaga token ini tetap rahasia.
7. Pilih **Deploy → New deployment → Web app**. Atur **Execute as: Me** dan **Who has access: Anyone**, lalu Deploy dan izinkan otorisasi.
8. Salin URL Web App yang berakhiran `/exec`.

Web App dapat dijangkau dari internet, tetapi setiap permintaan harus membawa token rahasia. Script hanya mengirim email ke alamat `FOUNDER_EMAIL` yang telah ditetapkan.

## 2. Tambahkan dua Supabase Edge Function Secrets
Buka https://supabase.com/dashboard/project/lkeerywtxyeobdpaymuu/functions/secrets lalu tambahkan:
- `FOUNDER_GMAIL_WEBHOOK_URL` = URL Web App `/exec`.
- `FOUNDER_GMAIL_WEBHOOK_TOKEN` = token dari Execution log.

Jangan masukkan secret ke GitHub, browser, atau Team Chat. Jangan gunakan password Gmail.

## 3. Tes di kantor digital
1. Buka Operations Center.
2. Status Notifikasi Gmail akan menjadi **TERHUBUNG** setelah kedua secret disimpan.
3. Tekan **Uji kirim Gmail**.
4. Periksa Inbox dan Spam.

Setelah tes berhasil, setiap pesan agen yang disimpan ke Team Chat akan memicu email. Email berisi nama agen, ruang grup, isi pesan, dan tautan kembali ke kantor.

## Catatan
- Bunyi realtime di browser/PWA aktif setelah Founder menekan tombol speaker di bilah atas. Browser mewajibkan interaksi pengguna sebelum mengizinkan audio.
- Email dikirim server-side; kantor tidak perlu tetap terbuka untuk menerima email.
- Jika deploy ulang Apps Script, perbarui URL secret di Supabase.
- Kuota Gmail/Apps Script mengikuti batas akun Google. Pesan tetap tersimpan di Team Chat meskipun email gagal.
