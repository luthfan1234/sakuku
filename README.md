# Sakuku

Pencatatan keuangan pribadi untuk satu orang. Fitur ada di `PRD.md`, aturan kode di `AGENTS.md`.

## Jalankan di komputer

Butuh Node 22.17 atau lebih baru.

```
npm install
npm run password
```

Perintah kedua meminta kata sandi untuk aplikasi, lalu membuat file `.env`. Setelah itu:

```
npm run dev
```

Buka alamat yang muncul, masuk, lalu buat akun dan kategori. Untuk membaca struk, isi juga `AI_API_KEY` di `.env` dengan kunci dari SumoPod. Catat dengan suara jalan tanpa kunci; kuncinya hanya membantu membaca kalimat yang rumit.

## Tes

```
npm run check
npm run test
npm run build
npx playwright install chromium    # sekali saja
npm run test:e2e
```

## Deploy di Dokploy

1. Buat **Application** dari repo ini dengan build type **Dockerfile**.
2. Di **Environment**, isi:

   ```
   APP_PASSWORD_HASH=...      # dari npm run password, jangan pakai hasil yang sama dengan lokal
   SESSION_SECRET=...
   INBOX_TOKEN=...            # untuk notifikasi otomatis
   AI_API_KEY=...             # opsional, kunci SumoPod untuk struk dan ucapan yang rumit
   ORIGIN=https://alamat-aplikasimu
   ```

   Untuk hasil baru, jalankan `npm run password` lagi. Kalau `.env` sudah ada, hasilnya hanya ditampilkan.

3. Di **Advanced → Volumes**, tambahkan **Volume Mount** dengan path `/data`. Tanpa ini semua data hilang setiap deploy. Jangan pakai Bind Mount, karena aplikasi berjalan sebagai pengguna `node` dan bisa ditolak saat menulis.
4. Biarkan replika tetap 1. Di **Swarm Settings → Update Config**, atur supaya versi lama berhenti dulu:

   ```json
   { "Parallelism": 1, "Order": "stop-first" }
   ```

5. Di **Domains**, arahkan domain ke port `3000` dan aktifkan HTTPS. Login butuh HTTPS.
6. Setelah menyala, catat satu transaksi, deploy ulang, lalu pastikan transaksinya masih ada.

Di iPhone, buka alamatnya di Safari, lalu **Bagikan → Tambah ke Layar Utama**. Di Android, buka di Chrome, lalu **Instal aplikasi**.

## Catat otomatis

Butuh alamat HTTPS yang bisa dibuka dari HP, jadi kerjakan setelah deploy. Langkah MacroDroid dan Pintasan, lengkap dengan tombol salin, ada di **Pengaturan → Catat otomatis**.

Kalau ada notifikasi bank yang tidak terbaca, tambahkan kalimatnya (nama dan nomornya disamarkan) ke `tests/domain.test.ts`, lalu sesuaikan `src/lib/domain/notification.ts`.

Untuk struk, buat kunci di SumoPod khusus untuk aplikasi ini, lalu isi `AI_API_KEY`. Foto struk dan ucapan yang rumit dikirim ke sana.

## Backup

Dua jadwal di Dokploy:

| Fitur | Jadwal | Isi |
|---|---|---|
| Schedules | `0 2 * * *` | `node scripts/backup.mjs` |
| Volume Backups | `30 2 * * *` | volume `/data`, ke penyimpanan S3 |

Aplikasi sudah membuat salinan utuh di `/data/backups` tiap hari dan menyimpan 30 yang terakhir, jadi baris Schedules boleh dilewati. Volume Backups membawanya ke luar VPS. Periksa zona waktu server saat mengisi jamnya.

Saat memulihkan, pakai file dari `backups/`, bukan `app.db` di dalam arsip, karena `app.db` disalin saat aplikasi masih berjalan:

1. Hentikan aplikasi dan pulihkan volumenya.
2. Hapus `app.db`, `app.db-wal`, dan `app.db-shm`.
3. Salin `backups/app-TANGGAL.db` menjadi `app.db`, lalu nyalakan lagi.

Coba pemulihan ini sekali sebelum mengisi data asli.
