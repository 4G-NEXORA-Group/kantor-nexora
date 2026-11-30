# 4G NEXORA GROUP — Build 01

## Yang tersedia
- Website frontend React + TypeScript + Vite.
- Dashboard Virtual Headquarters 2D pada route utama.
- Direktori 15 specialist agents beserta misi, kemampuan, dan kategori persetujuan.
- Daftar 6 shared agents.
- Overview organisasi dan metrik demo.
- Task Manager: menambah tugas sementara pada state browser.
- Approval Center: demo setuju/tolak untuk menampilkan alur governance.
- Draft skema awal Supabase pada `supabase/migrations/001_virtual_hq_schema.sql`.
- Tampilan responsif untuk desktop, tablet, dan ponsel.

## Batasan yang wajib diketahui
Build 01 adalah fondasi frontend dan blueprint. Ini **belum** merupakan sistem produksi:
- Belum ada login atau autentikasi Founder.
- Data tugas dan approval belum tersimpan ke database.
- Belum ada model AI/provider yang dihubungkan.
- Belum ada backend, Edge Functions, tool gateway, atau audit trail aktif.
- SQL belum diterapkan atau diaudit pada proyek Supabase.
- Belum ada deployment hosting.
- Virtual office 3D belum dibuat; Build 01 berfokus pada HQ 2D.

## Kebijakan kendali
Mode operasional yang direncanakan adalah approval-first. Agent boleh meneliti, menganalisis, menyusun draft, dan memberi rekomendasi. Tindakan eksternal, finansial, legal, publikasi, perubahan produksi, dan akses data sensitif memerlukan persetujuan Founder.

## Tahapan berikutnya
1. Unggah source ke repository GitHub.
2. Buat proyek Supabase uji coba.
3. Review SQL dan desain role/permission sebelum migrasi.
4. Implementasikan autentikasi, profil, dan proses Founder provisioning yang aman.
5. Implementasikan backend untuk task, approval, audit log, dan kontrol akses.
6. Hubungkan model AI melalui backend, bukan dari browser.
7. Tambahkan deployment preview, testing, backup, dan monitoring.
8. Rancang HQ 3D setelah fondasi 2D dan backend stabil.
