# Evaluasi dan jalur integrasi Claude + Ruflo untuk 4G NEXORA

Tanggal pemeriksaan: 26 Desember 2026

## 1. Hasil identifikasi

Dua tautan Facebook Reels yang diberikan tidak dapat dibuka oleh alat browser pada sesi ini karena halaman meminta akses Facebook. Karena itu, dokumen ini mengevaluasi produk yang paling mungkin dimaksud dari nama "Claude AI" dan "Ruflo", berdasarkan dokumentasi resmi pengembang, bukan mengklaim telah menonton penuh kedua video.

- **Claude** adalah model/asisten AI buatan Anthropic.
- **Claude Code** adalah agen coding yang dapat membaca dan mengubah repo serta menjalankan perintah.
- **Ruflo** bukan model AI. Ini adalah agent harness/orchestrator open-source yang menambahkan swarm, agen khusus, memori, hooks, MCP tools, dan worker di atas model/harness seperti Claude Code, Codex, atau provider lokal.
- **ruOS** adalah desktop agen dari ekosistem Cognitum/RuvNet yang menyertakan Ruflo dan dapat dikendalikan oleh ChatGPT/Claude lewat remote MCP.

## 2. Gratis atau tidak?

### Claude

- Claude Free berharga US$0, tetapi penggunaan chat terbatas.
- Claude Code **tidak termasuk** paket Free pada tabel harga resmi saat pemeriksaan.
- Claude Code tersedia mulai Pro. Harga resmi saat ini menunjukkan US$20 per bulan, atau US$17/bulan jika dibayar tahunan (US$200 di muka, sebelum pajak).
- Claude API adalah jalur developer tersendiri dan penggunaan API dapat dikenakan biaya berdasarkan token. Jangan menambahkan API key ke HQ tanpa persetujuan Founder.

Sumber resmi:
- https://claude.com/pricing
- https://code.claude.com/docs/en/overview
- https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan

### Ruflo

- Proyek Ruflo memakai lisensi MIT (perangkat lunak open-source).
- Versi GitHub terbaru yang diperiksa: **v3.88.1**, dirilis 22 Desember 2026.
- Ruflo tidak menyediakan model AI gratis dengan sendirinya. Ia tetap memerlukan model/provider, misalnya Claude Code berlangganan, Codex, atau model lokal seperti Ollama.
- Dukungan Ollama memungkinkan percobaan dengan model lokal tanpa biaya token API; kualitas dan kecepatan bergantung pada perangkat, model, RAM, dan GPU.

Sumber resmi:
- https://github.com/ruvnet/ruflo
- https://github.com/ruvnet/ruflo/releases/tag/v3.88.1
- https://github.com/ruvnet/ruflo/blob/main/LICENSE

## 3. Keamanan Ruflo dan cara pemasangan yang dipilih

GitHub Security Advisories Ruflo mencatat kerentanan pada versi lama, antara lain:
- Akses baca/tulis file lintas folder pada beberapa MCP tools; diperbaiki mulai 3.80.3.
- Resolusi fallback npx dari folder repo yang dibuka; diperbaiki mulai 3.80.3.
- Eksekusi kode paket lokal oleh pemeriksaan versi saat startup; diperbaiki mulai 3.80.1.
- File repo yang tidak tepercaya dapat masuk ke konteks model sebagai memory; diperbaiki pada 3.71.4.
- MCP bridge lama tanpa token dapat dikendalikan dari halaman web; diperbaiki pada 3.71.4.

Ruflo v3.88.1 menambahkan isolasi npm lebih lanjut pada init/doctor/eject dan menyarankan audit asal/provenance. Ini lebih baik daripada versi lama, tetapi bukan jaminan keamanan mutlak.

Sumber:
- https://github.com/ruvnet/ruflo/security
- https://github.com/ruvnet/ruflo/security/advisories/GHSA-824f-vf3p-849w
- https://github.com/ruvnet/ruflo/security/advisories/GHSA-ccc6-8rp2-chc3
- https://github.com/ruvnet/ruflo/security/advisories/GHSA-v68m-49gm-5hgw
- https://github.com/ruvnet/ruflo/security/advisories/GHSA-rx87-v2fr-76xf
- https://github.com/ruvnet/ruflo/security/advisories/GHSA-8jjw-xqg5-7pvx

**Keputusan keamanan:** jangan menjalankan init/hook/daemon Ruflo langsung di root repo Virtual HQ atau di Supabase production. Pilot harus berada di desktop atau workspace terpisah, versi dipin minimal v3.88.1, default read-only/ask, dengan izin repo minimum. Jangan pernah memberi akses service-role Supabase, file .env, token provider, atau secret ke MCP/desktop eksperimen.

## 4. Jalur biaya nol yang direkomendasikan untuk uji pertama: ruOS + ChatGPT

Situs ruOS menyatakan desktop mereka sudah menyertakan Ruflo, Claude Code, Codex, dan VS Code. ChatGPT dapat dikoneksikan melalui MCP, sementara akun gratis menyediakan satu desktop, sesi pendek, dan kuota harian tanpa kartu. Aktivasi free account memerlukan kode undangan/aktivasi.

- Desktop: https://ruos.cognitum.one/
- Aktivasi akun gratis: https://ruos.cognitum.one/launch
- MCP endpoint yang ditunjukkan resmi: https://ruos.cognitum.one/mcp
- Kebijakan privasi: https://ruos.cognitum.one/privacy/

Langkah setelah pemilik akun memperoleh akses:
1. Buka ruOS dan daftar/aktifkan akun gratis menggunakan kode undangan yang disediakan penyedia jika diminta.
2. Di ChatGPT, buka Settings → Apps & Connectors → Create (jika opsi tersedia pada akun), masukkan endpoint MCP di atas, lalu selesaikan OAuth.
3. Mulai dengan permintaan read-only: minta Ruflo memeriksa struktur repo, dependency, dan test; jangan izinkan perubahan file atau perintah terminal pada tahap pertama.
4. Jika diperlukan uji coding, gunakan clone/workspace eksperimen terpisah dan review diff sebelum merge.

Catatan: ruOS adalah layanan pihak ketiga dan desktop gratis memiliki kuota/idle policy. Kebijakan privasinya menyatakan task content yang diminta serta data layar/interaksi yang diperlukan diproses untuk tugas. Jangan masukkan kata sandi, API key, kode MFA, NIK/NPWP, data pasien, atau data pelanggan rahasia.

## 5. Alternatif lokal di ASUS

Ruflo dapat dijalankan dari Windows melalui Node.js 20+ dan npm; dokumentasi memberi jalur \`npx ruflo@latest init wizard\`. Untuk 4G NEXORA, jangan memakai \`latest\` tanpa pemeriksaan: pin versi yang diperiksa (v3.88.1) dan jalankan hanya di folder sandbox terpisah setelah pemeriksaan paket/dependencies.

- Jika menggunakan Claude Code, paket Claude Pro/Max/Ultra atau akses provider yang disetujui dibutuhkan; Claude Free tidak mencakup Claude Code.
- Jika ingin nol biaya model, provider lokal seperti Ollama dapat dievaluasi. ASUS tercatat memiliki RAM 32 GB, tetapi GPU/VRAM belum diverifikasi. Jangan memilih model besar sebelum perangkat diperiksa.

## 6. Batas integrasi ke Virtual HQ

Virtual HQ saat ini adalah aplikasi web statis di GitHub Pages + backend Supabase Edge Functions. Ruflo adalah proses CLI/MCP yang perlu berjalan pada desktop/host yang hidup. Ia tidak bisa sekadar ditambahkan sebagai file frontend atau Edge Function dan langsung menjadi worker permanen.

Integrasi produksi nanti memerlukan:
- host/worker terpisah yang menjalankan Ruflo secara persisten;
- endpoint MCP/HTTP yang diautentikasi dan dibatasi jaringan;
- token khusus dengan scope minimum, tidak menggunakan Supabase service-role;
- antrean tugas antara Supabase dan worker, retry, audit log, biaya/kuota, dan tombol stop;
- approval Founder untuk perubahan repo, deploy, pengiriman pesan, transaksi, dan tindakan eksternal.

Belum ada worker Ruflo yang dipasang atau tersambung ke HQ produksi. Tidak ada provider Anthropic/API key berbayar yang ditambahkan, dan tidak ada kode produksi yang diubah oleh evaluasi ini.

## 7. Status saat ini

- Evaluasi sumber: selesai.
- Identifikasi produk: Claude + Ruflo, dengan ruOS sebagai opsi desktop gratis yang relevan.
- Instalasi lokal/ruOS: menunggu aktivasi akun atau akses komputer pemilik.
- Uji keamanan read-only: belum dijalankan.
- Integrasi Ruflo ke HQ produksi: belum diaktifkan.
- Pengeluaran berbayar: tidak ada yang diaktifkan.
