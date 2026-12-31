# AGENTS.md

Panduan untuk coding agent di repo ini. Aplikasi pencatatan keuangan pribadi, satu pengguna, dipakai dari Android dan iPhone.

Baca `PRD.md` sebelum mengerjakan fitur. PRD menentukan **apa** yang dibuat, file ini menentukan **bagaimana**, dan `DESIGN.md` menentukan **tampilannya**. Baca `DESIGN.md` sebelum menyentuh UI. Jika ketiganya bertentangan atau PRD tidak menjawab, tanyakan; jangan menebak.

## Stack

- SvelteKit dengan `adapter-node`, TypeScript `strict`
- SQLite lewat `better-sqlite3`, Drizzle ORM dan drizzle-kit
- Vitest untuk logika, Playwright untuk alur di layar
- Docker, deploy di Dokploy

Proyek ini memakai **SvelteKit 3**, yang berbeda dari versi 2:

- Impor dari `#lib/...` dengan akhiran `.js`, bukan `$lib`.
- Environment variable dideklarasikan di `src/env.ts` dan diimpor dari `$app/env/private`. `dev` ada di `$app/env`.
- Konfigurasi ada di `vite.config.ts`; tidak ada `svelte.config.js`.
- Form memakai `{@attach enhance()}`, bukan `use:enhance`. Kelas bersyarat memakai `class={[...]}`, bukan `class:`.
- Tipe `Handle` dan `ServerInit` diimpor dari `@sveltejs/kit/hooks`.

Untuk hal lain, cek tipe di `node_modules/@sveltejs/kit/types` atau dokumentasi resmi.

## Perintah

Semuanya harus jalan di Windows dan Linux.

```
npm run dev          # server lokal
npm run check        # svelte-check dan TypeScript
npm run test         # Vitest
npm run test:e2e     # Playwright, viewport iPhone (butuh `npm run build` dulu)
npm run build        # build produksi
npm run db:generate  # buat migrasi dari perubahan skema
npm run db:migrate   # jalankan migrasi (server juga menjalankannya saat mulai)
npm run password     # buat .env: hash kata sandi, SESSION_SECRET, INBOX_TOKEN
npm run backup       # salin database ke folder backups
```

## Struktur

```
src/lib/domain/        fungsi murni: uang, tanggal, anggaran, dana, jadwal
src/lib/server/db/     skema Drizzle dan koneksi
src/lib/server/transactions.ts  query dan penyimpanan transaksi
src/lib/server/recurring.ts, detections.ts, queue.ts  jadwal, notifikasi, daftar tunggu
src/lib/server/ai.ts, receipt.ts  panggilan AI lewat SumoPod, baca struk
src/lib/domain/voice.ts  membaca kalimat dari suara
src/lib/server/auth.ts login dan sesi
src/lib/components/    komponen UI
src/routes/            halaman dan form action
drizzle/               file migrasi
```

Perhitungan ada di `domain/`, tanpa akses database dan tanpa Svelte, supaya mudah dites. Rute hanya memvalidasi input, memanggil query, dan mengembalikan hasil.

## Aturan yang tidak boleh dilanggar

**Uang**
- Bilangan bulat rupiah. Jangan pakai float, dan jangan simpan string berformat.
- Format hanya saat ditampilkan, lewat satu fungsi `formatRupiah()`.
- `amount` selalu positif; arah ditentukan oleh `type`. Pengecualian hanya `adjustment`.

**Saldo**
- Saldo akun dan dana selalu dihitung dari transaksi. Jangan tambahkan kolom saldo.
- Transfer dan penyesuaian bukan pemasukan atau pengeluaran.
- Pengeluaran dengan `goal_id` tidak mengurangi anggaran kategori.

**Tanggal**
- `occurred_on` adalah teks `YYYY-MM-DD` menurut Asia/Jakarta.
- Jangan pakai `new Date().toISOString().slice(0, 10)` untuk "hari ini". Itu UTC, jadi antara pukul 00.00 dan 07.00 WIB hasilnya masih kemarin.
- Batas bulan hanya dihitung lewat satu fungsi `periodFor(date)`, supaya nanti bisa diganti ke tanggal gajian.

**Transaksi berulang**
- Hitung jadwal berikutnya dari `start_date`, bukan dari `next_date`. Kalau tidak, tanggal 31 akan bergeser permanen menjadi 28.
- Menyimpan transaksi dan memajukan `next_date` harus dalam satu transaksi database.
- Andalkan `UNIQUE (recurring_id, recurring_date)` untuk mencegah catatan ganda.

**Database**
- Saat koneksi dibuka: `foreign_keys = ON`, `journal_mode = WAL`, `busy_timeout = 5000`.
- ID berupa UUID dari klien. Kiriman ulang dengan ID dan isi yang sama dianggap berhasil, bukan error.
- Perubahan skema selalu lewat migrasi baru. Jangan ubah migrasi yang sudah pernah di-deploy.
- Setelah membuat migrasi, periksa bahwa `CHECK`, `UNIQUE`, dan partial index dari PRD ikut tertulis di SQL-nya.
- Akun, kategori, dan dana yang sudah dipakai catatan lain hanya boleh diarsipkan. Yang belum pernah dipakai boleh dihapus, lewat `removeUnused()`.

**Keamanan**
- Semua rute butuh login kecuali `/login`, `/healthz`, dan aset statis. `/api/inbox` memakai `INBOX_TOKEN`, dan hanya boleh menambah daftar tunggu. Periksa di `hooks.server.ts`.
- Validasi semua input di server, walaupun klien sudah memeriksa.
- Jangan tulis nominal, catatan, atau kata sandi ke log.
- Jangan commit `.env`, file database, hasil ekspor, atau data keuangan asli. Tes memakai data karangan.
- Service worker hanya menyimpan aset statis, bukan halaman atau respons berisi data keuangan.

## UI

- Bahasa Indonesia, kalimat pendek. Rancang untuk lebar 393 px dulu.
- Target sentuh minimal 44×44 px. Hormati `env(safe-area-inset-bottom)`.
- Status tidak boleh hanya dibedakan dengan warna.
- Setiap halaman punya tampilan kosong, memuat, dan gagal.
- Halaman `/` adalah prioritas. Jangan tambahkan langkah, dialog, atau pustaka berat ke alur catat tanpa persetujuan. Dialog yang ada hanya pengaman pembelian besar, serta lembar suara dan kalender yang baru muncul kalau tombolnya diketuk.

## Cara kerja

1. Kerjakan satu tahap PRD dalam satu waktu, dan satu fitur per perubahan.
2. Untuk logika di `domain/`, tulis tes dulu. Kriteria terima dan contoh angka di PRD adalah kasus tes wajib.
3. Pilih solusi paling sederhana yang memenuhi kriteria. Jangan buat fitur dari daftar "Tidak masuk MVP" atau "Nanti".
4. Tanyakan sebelum menambah dependensi, tabel, atau kolom.
5. Jika keputusan mengubah perilaku yang tertulis di PRD, perbarui PRD di perubahan yang sama.

## Selesai berarti

- [ ] Kriteria terima fitur di PRD lolos
- [ ] `check`, `test`, dan `build` lolos; `test:e2e` juga jika UI berubah
- [ ] Migrasi berhasil di database kosong dan di database yang sudah berisi data
- [ ] Tampilan diperiksa di lebar 393 px, terang dan gelap

Laporkan apa yang benar-benar dijalankan dan hasilnya. Jika ada yang belum dites, sebutkan.

## Deploy

- Satu replika saja, karena SQLite tidak aman dipakai beberapa kontainer sekaligus. Matikan versi lama sebelum versi baru menyala.
- Volume permanen di `/data`, database di `/data/app.db`.
- Migrasi berjalan saat kontainer mulai, sebelum server menerima permintaan.
- `/healthz` memeriksa bahwa database bisa dibaca.
- Backup harian dibuat server lewat `src/lib/server/backup.ts`, sebelum migrasi dan diperiksa tiap jam.
- Backup memakai `VACUUM INTO` atau backup API SQLite. Jangan menyalin `app.db` langsung saat aplikasi berjalan, karena data di file WAL bisa tertinggal.

Environment variable:

| Nama | Isi |
|---|---|
| `DATABASE_PATH` | `/data/app.db` |
| `APP_PASSWORD_HASH` | hash scrypt dari kata sandi |
| `SESSION_SECRET` | minimal 32 byte acak |
| `INBOX_TOKEN` | token notifikasi, minimal 32 karakter, boleh kosong |
| `AI_API_KEY` | kunci SumoPod untuk struk dan ucapan yang rumit, boleh kosong |
| `AI_MODEL`, `AI_BASE_URL` | boleh kosong; bawaannya `claude-haiku-5-5` di `https://ai.sumopod.com/v1` |
| `BODY_SIZE_LIMIT` | `5M`, supaya foto struk diterima |
| `ORIGIN` | alamat publik aplikasi, dengan `https://` |
| `TZ` | `Asia/Jakarta` |
