# 4G NEXORA — Rencana Integrasi Website Global dengan Virtual HQ

Status: tahap awal aktif pada 24 Desember 2026 — CRM privat, Edge Function intake publik, dan Sales Inbox Founder telah diterapkan. Integrasi tombol AI manual tersedia; pengiriman keluar dan CAPTCHA lanjutan belum diaktifkan.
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

Tabel masa depan: `crm_inquiries` (belum dibuat).

Data kontak seperti nama, email, dan telepon disimpan terpisah dari konteks AI. Akses baca di Virtual HQ hanya untuk Founder sampai peran pengguna dan mandat divisi disetujui lebih lanjut. Website publik tidak mendapatkan hak SELECT atau UPDATE pada tabel ini.

Sebelum pesan dikirim ke model AI:
- Hilangkan nama, email, nomor telepon, nomor identitas, nomor rekening, alamat rinci, dan informasi rahasia.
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

## Alur operasional

1. Pelanggan mengirim formulir di website global.
2. Edge Function memvalidasi, mencegah spam, lalu menyimpan permintaan ke CRM privat.
3. Founder melihat permintaan baru pada Sales Inbox di Virtual HQ.
4. Founder menentukan apakah permintaan layak dianalisis AI.
5. Sistem membuat konteks yang sudah dianonimkan dan mengirim tugas hanya kepada agen terkait.
6. Agen membuat klasifikasi, pertanyaan klarifikasi, rekomendasi, atau draft penawaran.
7. Founder meninjau draft di Approval Center.
8. Setelah disetujui, pesan dikirim melalui kanal yang dipilih dan diintegrasikan secara eksplisit.
9. Status komunikasi dan audit dicatat untuk ditinjau.

## Tahapan implementasi ketika kode Emergent dikirim

**Tahap A — Audit kode website global**
- Inventaris halaman, formulir kontak, katalog layanan, login/akun, database, environment variables, build system, dan deployment.
- Identifikasi apakah Emergent membuat backend sendiri atau memakai Supabase.
- Jangan menimpa database maupun mengubah autentikasi tanpa memetakan sistem yang sudah ada.

**Tahap B — Kontrak data**
- Cocokkan formulir yang benar-benar ada dengan skema `crm_inquiries`.
- Tetapkan kategori permintaan, consent, validasi, status, retensi, dan aturan data pelanggan.
- Tentukan domain final serta origin yang boleh mengakses intake endpoint.

**Tahap C — Intake aman**
- Buat Edge Function publik yang hanya menerima permintaan pelanggan.
- Buat tabel CRM privat dengan RLS ketat; tidak ada akses langsung dari anon/public.
- Uji validasi, CAPTCHA, rate limit, deduplikasi, dan audit.

**Tahap D — Sales Inbox di Virtual HQ**
- Tampilkan daftar permintaan, detail terbatas, status, dan tombol buat tugas analisis.
- Pisahkan data kontak dari teks yang dikirim ke model AI.
- Tambahkan pemetaan agen dan antrean tugas dengan batas maksimal 1–3 agen.

**Tahap E — Approval dan komunikasi**
- Simpan draft jawaban dan proposal.
- Tambahkan integrasi email/WhatsApp hanya setelah kanal dan provider dipilih Founder.
- Tidak ada pengiriman otomatis, publikasi, transaksi, atau perubahan pesanan tanpa persetujuan.

**Tahap F — Uji end-to-end dan rilis**
- Uji dari form publik sampai CRM, Sales Inbox, agen, draft, approval, dan kanal balasan.
- Uji akses tanpa login, role non-Founder, spam, duplikasi, dan kebocoran data.
- Rilis koneksi setelah Founder menyetujui hasil uji.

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
