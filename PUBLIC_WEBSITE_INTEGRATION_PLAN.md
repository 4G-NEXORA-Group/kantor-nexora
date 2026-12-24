# 4G NEXORA — Rencana Integrasi Website Global dengan Virtual HQ

Status 24 Desember 2026: CRM privat, website intake, Founder Sales Inbox, dan pemicu event-driven 4G Sales AI sudah diterapkan. Setiap permintaan baru dapat memulai satu analisis internal otomatis apabila pengaturan Founder aktif; tidak ada komunikasi keluar otomatis.
Tujuan: menghubungkan website perusahaan global (dibangun terpisah, rencananya dari Emergent AI) dengan kantor AI internal tanpa membuka database atau kendali agen kepada pengunjung publik.

## Prinsip utama

1. Website global adalah kanal publik untuk profil perusahaan, katalog layanan, formulir permintaan, dan status layanan yang memang boleh dilihat pelanggan.
2. Virtual HQ tetap privat. Login Founder dan kebijakan Row Level Security (RLS) tetap menjadi batas akses.
3. Website publik tidak pernah menyimpan atau menerima Supabase service-role key, Gemini API key, secret webhook, atau kredensial internal.
4. Website publik tidak boleh memanggil tabel internal seperti `agent_registry`, `agent_runs`, `agent_run_steps`, `chat_messages`, `finance_transactions`, `profiles`, maupun `approvals` secara langsung.
5. AI hanya menyusun analisis, klasifikasi, rekomendasi, dan draft. Pengiriman balasan, perubahan status pesanan, penawaran final, transaksi, publikasi, dan keputusan yang mengikat tetap memerlukan persetujuan Founder.
6. Data pelanggan dan data keuangan dipisahkan. Informasi kontak pelanggan tidak boleh dikirim ke Gemini Free Tier. Agen hanya menerima konteks yang sudah dianonimkan.

## Arsitektur yang direkomendasikan

```text
Pelanggan
   |
   v
Website Global 4G NEXORA (publik / Emergent)
   |
   | HTTPS POST formulir layanan / pertanyaan
   v
Supabase Edge Function: nexora-public-intake
   |  - validasi payload dan consent
   |  - CAPTCHA / Turnstile dan rate limit
   |  - idempotency key untuk mencegah permintaan ganda
   |  - validasi origin dan batas ukuran pesan
   v
Tabel CRM privat: crm_inquiries (RLS, no anon access)
   |
   v
Virtual HQ — Sales Inbox (Founder login)
   |
   | Founder meninjau dan memilih tindakan
   v
4G Central AI -> 4G Sales AI / Web Studio AI / agen terkait
   |
   | konteks yang sudah disanitasi; tanpa nomor/email pelanggan
   v
Draft jawaban / klasifikasi / rekomendasi
   |
   v
Founder Approval Center
   |
   | Founder menyetujui secara eksplisit
   v
Kanal balasan yang dipilih (email / WhatsApp Business / portal)
   |
   v
Pelanggan
```

## Endpoint intake publik (usulan)

Nama: `POST /functions/v1/nexora-public-intake`

Endpoint sudah aktif pada Supabase: POST https://lkeerywtxyeobdpaymuu.supabase.co/functions/v1/nexora-public-intake. Verifikasi JWT dimatikan hanya untuk fungsi intake publik ini; fungsi AI orchestrator tetap mewajibkan JWT. Origin dibatasi ke https://4g-nexora-group.github.io.

Contoh payload yang disepakati sebagai rancangan awal:

```json
{
  "request_id": "uuid-generated-by-client",
  "request_type": "service_inquiry",
  "contact_name": "Nama kontak",
  "company_name": "Nama usaha",
  "contact_email": "alamat email",
  "contact_phone": "nomor yang diberikan secara sukarela",
  "service_interest": "website_company_profile",
  "message": "Ringkasan kebutuhan pelanggan",
  "privacy_consent": true,
  "captcha_token": "token hasil verifikasi anti-bot",
  "source_path": "/services/website"
}
```

Contoh respons publik (tidak membuka data internal):

```json
{
  "ok": true,
  "request_id": "uuid",
  "status": "received",
  "message": "Permintaan telah diterima. Tim kami akan meninjaunya."
}
```

Ketentuan payload:
- Validasi tipe permintaan, panjang teks, format email/telepon, consent, dan honeypot di server. Turnstile CAPTCHA belum dikonfigurasi.
- Rate limit aktif: maksimal 5 permintaan per alamat jaringan dalam 30 menit (alamat disimpan sebagai HMAC hash); UUID request menjadi idempotency key; honeypot dan audit juga aktif.
- CORS hanya mengizinkan domain website global yang sudah final; CORS bukan pengganti autentikasi atau CAPTCHA.
- Jawaban publik hanya berisi nomor penerimaan dan status umum. Jangan mengembalikan nama agen, prompt, konfigurasi, error internal, isi catatan Founder, atau data pelanggan lain.
- Jangan menerima unggahan dokumen sensitif pada tahap awal. Tambahkan upload terproteksi setelah kebutuhan dan kebijakan retensi ditetapkan.

## Penyimpanan CRM dan privasi

Tabel CRM produksi: `crm_inquiries` dan `crm_inquiry_contacts` sudah dibuat dengan RLS. Metadata analisis otomatis disimpan di `crm_inquiries`; pengaturan ON/OFF ada di `agent_automation_settings`.

Data kontak seperti nama, email, dan telepon disimpan terpisah dari konteks AI. Akses baca di Virtual HQ hanya untuk Founder sampai peran pengguna dan mandat divisi disetujui lebih lanjut. Website publik tidak mendapatkan hak SELECT atau UPDATE pada tabel ini.

Sebelum pesan dikirim ke model AI:
- Intake v6 menyamarkan nama dan perusahaan yang diberikan, email, nomor telepon, pola NIK/KTP/NPWP, pola 16 digit, label alamat/domisiIi, pola rekening, password, API key, token dan secret. Penyaringan pola bersifat best-effort, bukan jaminan mendeteksi semua PII.
- Kirim hanya kategori usaha, jenis layanan, ringkasan masalah, kisaran anggaran jika relevan, serta urgensi.
- Simpan data kontak hanya untuk tindak lanjut yang disetujui dan tentukan masa retensi/penghapusan sesuai kebijakan privasi perusahaan.
- Jangan kirim data pelanggan ke Gemini Free Tier. Gunakan ringkasan anonim atau tunggu persetujuan Founder untuk model/provider dengan ketentuan data yang sesuai.

## Pembagian peran agen (usulan)

| Agen | Tugas internal setelah permintaan ditinjau |
|---|---|
| 4G Central AI | Mengarahkan permintaan ke divisi yang benar, menentukan prioritas, dan menggabungkan hasil. |
| 4G Sales AI | Mengklasifikasikan prospek, kebutuhan, tingkat urgensi, serta membuat draft balasan/penawaran. |
| 4G Web Studio AI | Menganalisis kebutuhan website, menyusun ruang lingkup, estimasi, dan draft proposal. |
| 4G Media Studio AI | Menyusun materi merek/kreatif yang dibutuhkan untuk proyek yang disetujui. |
| CEO Assistant AI | Menyusun ringkasan untuk Founder dan pengingat keputusan. |
| Quality Assurance AI | Memeriksa kelengkapan brief, konsistensi proposal, dan hasil sebelum diserahkan. |

Agen lain hanya dilibatkan saat jenis permintaan memang sesuai mandat mereka; jangan mengirim semua permintaan pelanggan ke seluruh agen.

## Alur operasional saat ini

1. Pelanggan mengirim formulir pada website global.
2. `nexora-public-intake` memvalidasi consent, payload, origin, honeypot, rate limit, dan idempotency; lalu menyimpan kontak asli di tabel privat terpisah dari ringkasan yang disamarkan.
3. Saat pengaturan Founder `auto_sales_on_new_inquiry` aktif, intake menandai inquiry sebagai antrean dan memanggil Orchestrator melalui server-to-server menggunakan service-role JWT yang hanya berada di Edge Function.
4. Orchestrator memverifikasi jalur internal tersebut, membaca hanya `message_redacted` dan field kebutuhan yang diperlukan, mengunci status agar satu inquiry tidak diproses dua kali, lalu menjalankan satu agen `sales`.
5. Hasil 4G Sales AI masuk ke kanal Commercial & Sales dan status CRM diperbarui menjadi selesai/gagal. Founder menerima notifikasi internal.
6. Founder meninjau hasil, kontak pelanggan, serta prioritas di Sales Inbox. Founder tetap memutuskan komunikasi dan penawaran.
7. Email/WhatsApp eksternal, harga final, pembayaran, dan publikasi tidak dilakukan oleh otomatisasi ini.

## Status implementasi dan pekerjaan tertunda

- [x] Supabase CRM privat dibuat: `crm_inquiries`, `crm_inquiry_contacts`, `crm_intake_rate_limits`.
- [x] Kolom status AI dibuat: `not_started / queued / processing / completed / failed / skipped`, run ID, jumlah percobaan, dan pesan kesalahan.
- [x] Pengaturan Founder `agent_automation_settings` aktif dengan ON/OFF otomasi dan batas 5 analisis otomatis per jam.
- [x] Formulir publik memicu satu tugas 4G Sales AI secara event-driven; hanya ringkasan data yang disamarkan masuk ke konteks model.
- [x] Edge Function Orchestrator versi 32 aktif dengan JWT verification tetap aktif; endpoint intake versi 4 aktif dengan verifikasi Origin dan validasi sendiri.
- [x] Build React/Vite dan Deno type-check berhasil; deployment GitHub Pages berhasil.
- [ ] Uji submit form dari browser publik dan konfirmasi satu hasil AI nyata belum dilakukan. Tidak ada data pelanggan uji dibuat.
- [ ] Turnstile CAPTCHA belum dikonfigurasi.
- [ ] Integrasi Gmail/WhatsApp Business outbound dan Client Portal belum terhubung.

## Yang belum boleh diaktifkan

- Jangan menghubungkan browser publik langsung ke Supabase service role atau Gemini API.
- Jangan mengizinkan pelanggan mengirim prompt langsung ke agen.
- Jangan memberikan akses publik ke Team Chat, Finance, Agent Registry, run history, atau Approval Center.
- Jangan melakukan auto-reply, auto-quote, auto-payment, auto-publish, atau auto-order.
- Jangan menyalurkan data pelanggan ke Gemini Free Tier.
- Jangan mengaktifkan endpoint intake sebelum kode website global, domain, kebijakan privasi, serta proteksi anti-bot diperiksa.

## Kebutuhan dari Founder pada tahap integrasi nanti

Saat website Emergent sudah siap, berikan:
1. Source code lengkap atau ZIP proyek hasil ekspor Emergent.
2. Daftar halaman dan formulir yang ingin dihubungkan.
3. Domain final website global (jika sudah ditetapkan).
4. Penjelasan apakah website global memakai database/auth sendiri atau ingin memakai Supabase proyek HQ.

Jangan kirim API key, password, service-role key, maupun file rahasia ke chat atau repository. Rahasia akan dimasukkan langsung ke Supabase Edge Function Secrets saat diperlukan.

## WhatsApp: batas API resmi dan keputusan implementasi

Tautan undangan grup WhatsApp yang dibuat dari aplikasi pribadi tidak cukup untuk membuat bot bergabung atau membaca percakapan. Meta Groups API mensyaratkan nomor WhatsApp Cloud API dan Official Business Account (OBA), serta grup dibuat melalui Groups API dan anggota bergabung memakai invite link. Itu bukan jalur untuk memasukkan bot ke grup aplikasi yang sudah ada.

Dokumentasi Meta:
- [Groups API — Get started](https://developers.facebook.com/documentation/business-messaging/whatsapp/groups/get-started)
- [WhatsApp Business Platform overview](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview)

Opsi resmi ke depan adalah chat 1:1 dengan nomor WhatsApp Business Cloud API, atau grup baru yang dibuat via Groups API apabila akun 4G NEXORA memenuhi syarat OBA. Tidak menggunakan automasi WhatsApp Web/QR pihak ketiga yang berisiko mencuri sesi atau membuat akun diblokir. Belum ada token Meta/nomor WhatsApp Business yang diberikan atau disambungkan, jadi komunikasi WhatsApp belum aktif.
