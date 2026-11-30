# 4G NEXORA GROUP — Virtual Headquarters (Build 01)

Starter project frontend untuk website dan dashboard Virtual Headquarters 2D 4G NEXORA GROUP.

## Kebutuhan
- Node.js versi LTS
- npm
- Git (opsional untuk sinkronisasi repository)

## Menjalankan di komputer
1. Ekstrak file ZIP.
2. Buka folder hasil ekstrak di VS Code.
3. Buka Terminal pada folder proyek.
4. Jalankan:

```bash
npm install
npm run dev
```

5. Buka alamat lokal yang ditampilkan Vite, biasanya `http://localhost:5173`.

## Membuat build
```bash
npm run build
npm run preview
```

## Isi utama
- `src/App.tsx` — UI website Virtual HQ.
- `src/agentRegistry.ts` — konfigurasi blueprint 15 specialist agents dan 6 shared agents.
- `src/styles.css` — tema dan layout responsif.
- `supabase/migrations/001_virtual_hq_schema.sql` — draft skema database.
- `docs/IMPLEMENTATION_STATUS.md` — ruang lingkup dan tahapan implementasi.

## Deploy gratis (opsi)
Frontend statis Vite dapat dipublikasikan melalui Cloudflare Pages atau GitHub Pages. Untuk Cloudflare Pages, hubungkan repository GitHub, gunakan build command `npm run build`, dan output directory `dist`.

## Catatan keamanan penting
- Jangan pernah mengirim password, token, atau API key rahasia ke chat.
- Jangan menaruh Supabase `service_role` key di frontend.
- Jangan memberi role Founder melalui input browser atau self-registration.
- Review dan uji SQL pada proyek development sebelum produksi.
- Build 01 belum memiliki backend, login, database aktif, atau AI agent runtime.
