# PRD: Sakuku, Aplikasi Keuangan Pribadi

Nama aplikasi: Sakuku
Status: draf 2, 30 Desember 2026
Pengguna: pemilik aplikasi, satu login, tanpa admin
Platform: web PWA, dipasang di iPhone dan Android

## 1. Masalah

Menabung sudah berjalan sejak tahun lalu, tetapi hasilnya sering habis untuk pembelian besar seperti ponsel dan monitor. Pembelian itu tidak punya pos sendiri, jadi uangnya diambil dari tabungan.

Aplikasi ini harus menjawab tiga pertanyaan:

1. Bulan ini masih boleh belanja berapa?
2. Barang yang diinginkan sudah terkumpul berapa, dan kapan bisa dibeli?
3. Bulan ini tabungan benar-benar bertambah atau tidak?

## 2. Ukuran keberhasilan

Dievaluasi setelah tiga bulan pemakaian.

| Ukuran | Target |
|---|---|
| Waktu mencatat pengeluaran biasa, dari aplikasi terbuka sampai tersimpan | ≤ 5 detik |
| Hari dengan minimal satu catatan | ≥ 25 hari per bulan |
| Pembelian besar yang dibayar dari dana keinginan | 100% |
| Dana darurat terpakai untuk keinginan | Rp0 |

## 3. Ruang lingkup

**Masuk MVP:** catat transaksi, anggaran per kategori, dana keinginan, ringkasan bulanan, transaksi berulang, login, dan ekspor CSV.

**Tidak masuk MVP:**

- Harga dan imbal hasil investasi. Portofolio tetap dicatat di spreadsheet "Manajemen portofolio"; aplikasi mencatat uang yang disetor, dan nilai terbarunya diisi manual lewat penyesuaian saldo.
- Sambungan langsung ke rekening bank dan impor mutasi. Notifikasi bank, baca struk, dan suara dikerjakan setelah Tahap 2, lihat F7, F8, dan F10.
- Banyak pengguna, pendaftaran, dan halaman admin.
- Level atau streak, dan harga investasi live.
- Banyak mata uang. Semua nilai dalam rupiah.
- Notifikasi push.

## 4. Fitur

### F1. Catat transaksi cepat

Ini halaman pertama yang terbuka.

Alur pengeluaran: ketik nominal, ketuk kategori, tersimpan. Tidak ada tombol simpan terpisah untuk alur ini.

- Numpad digambar di halaman, dengan tombol `000`. Jangan mengandalkan keyboard bawaan, karena iOS tidak selalu memunculkannya otomatis.
- Nilai awal: jenis pengeluaran, tanggal hari ini, dan akun yang terakhir dipakai. Ketiganya bisa diubah sebelum mengetuk kategori.
- Kategori diurutkan dari yang paling sering dipakai dalam 30 hari terakhir.
- Setelah tersimpan, muncul pesan berisi sisa anggaran kategori itu dan tombol **Urungkan** selama 5 detik.
- Catatan bersifat opsional dan bisa ditambahkan setelah tersimpan.
- Pemasukan memakai alur yang sama dengan kategori pemasukan. Transfer meminta akun asal dan tujuan, lalu tombol **Simpan**.

**Pengaman pembelian besar:** pengeluaran Rp500.000 ke atas yang belum terhubung ke dana keinginan memunculkan pilihan sebelum disimpan: ambil dari salah satu dana keinginan, atau catat sebagai pengeluaran biasa. Aplikasi mengingatkan, tidak melarang.

Kriteria terima:

- [x] Pengeluaran Rp25.000 tersimpan dengan paling banyak 4 ketukan (`2`, `5`, `000`, kategori).
- [x] Kategori tidak bisa diketuk selama nominal masih 0.
- [x] Mengetuk dua kali dengan cepat hanya membuat satu transaksi.
- [x] Jika penyimpanan gagal, nominal tetap ada di layar dan ada pesan yang jelas.
- [x] **Urungkan** menghapus transaksi dan mengembalikan sisa anggaran.

### F2. Anggaran per kategori

- Setiap kategori pengeluaran boleh punya batas per minggu atau per bulan. Minggu mulai hari Senin, dan sisanya tidak dibawa ke minggu berikutnya.
- Tiap kategori menampilkan sisa, batas, dan sisa jatah hari ini jika dihitung per hari. Jatah sehari = sisa anggaran di awal hari dibagi jumlah hari sampai akhir minggu atau bulan, termasuk hari ini, lalu dikurangi yang sudah terpakai hari ini. Yang dihitung hanya kategori yang punya batas dan pilihan **Hitung jatah per hari**-nya nyala, dan namanya disebut.
- Kategori yang dibuat di tengah minggu atau bulan paling banyak mendapat batas dibagi semua hari di jangka itu, supaya anggaran sebulan tidak menumpuk di hari-hari terakhir.
- **Hitung jatah per hari** cocok untuk belanja harian seperti makan dan transport. Kategori lain, misalnya pulsa, cukup menampilkan sisanya. Jika tidak ada yang nyala, angka utamanya sisa semua anggaran.
- Mengetuk kategori di `/anggaran` langsung membuka form ubahnya, dan kembali ke sana setelah disimpan. Kartu depan di `/ringkasan` bekerja sama untuk akun.
- **Pembagian per bulan** di Atur anggaran: pemasukan − anggaran − setoran dana = belum dibagi. Pemasukan diambil dari jadwal pemasukan yang berjalan; tanpa jadwal, dari bulan lalu, lalu bulan ini. Batas mingguan dikali 52 dibagi 12. Setoran dana darurat dianggap bagian dari setoran target aset.
- Status: normal, hampir habis (terpakai ≥ 80%), dan lewat batas (> 100%). Status hampir habis dan lewat batas ditulis dengan teks, tidak hanya warna. Status normal tidak ditulis supaya layarnya ringkas.
- Pengeluaran dari dana keinginan **tidak** mengurangi anggaran, karena uangnya sudah disisihkan sebelumnya.
- Perubahan batas berlaku untuk semua minggu dan bulan. Riwayat batas anggaran tidak disimpan di MVP.

Kriteria terima:

- [x] Batas Rp1.000.000 dan terpakai Rp800.000 menampilkan sisa Rp200.000 dengan status hampir habis.
- [x] Pengeluaran bertanda dana keinginan tidak mengubah sisa anggaran.
- [x] Batas Rp210.000 per minggu memberi jatah Rp30.000 di hari Senin. Setelah terpakai Rp20.000, sisa jatah hari itu Rp10.000, dan hari Selasa Rp31.666.
- [x] Batas mingguan mulai dari penuh lagi setiap Senin.
- [x] Batas Rp900.000 per bulan yang dibuat 30 Desember memberi jatah Rp29.032, bukan Rp450.000.
- [x] Gaji Rp5.000.000, anggaran Rp4.000.000, dan setoran Rp700.000 menampilkan belum dibagi Rp300.000.
- [x] Kategori yang tidak dihitung per hari tidak menambah jatah hari ini.

### F3. Dana keinginan

- Setiap dana punya nama, target, setoran per bulan, dan akun tempat uangnya disimpan. Beberapa dana boleh berada di satu akun.
- Dana darurat memakai struktur yang sama dengan jenis `emergency`. Dana ini tampil terpisah dan tidak muncul di pilihan pembelian besar.
- Menampilkan terkumpul, persentase, dan perkiraan bulan tercapai: `ceil((target − terkumpul) / setoran per bulan)`. Jika setoran kosong, perkiraan tidak ditampilkan.
- Jika jumlah semua dana di satu akun melebihi saldo akun itu, tampilkan peringatan.

Cara mencatat:

| Kejadian | Catatan |
|---|---|
| Menyetor | Transfer ke akun dana, ditandai dengan dana itu |
| Mencairkan untuk membeli | Transfer keluar **tanpa** tanda dana |
| Membeli barangnya | Pengeluaran dari akun mana pun, ditandai dengan dana itu |
| Membatalkan dana | Transfer keluar dari akun dana, ditandai dengan dana itu |

Pencairan tidak ditandai supaya dana tidak berkurang dua kali.

**Target aset:** satu target jangka panjang untuk seluruh tabungan, dengan jenis `assets`.

- Aset yang dihitung = saldo semua akun − saldo semua dana keinginan. Uang untuk belanja tidak dianggap sebagai kemajuan, jadi membeli barang dari dananya juga tidak memundurkan target.
- Dana darurat tetap dihitung sebagai aset.
- Dana keinginan yang minus dihitung sebagai 0, supaya belanja melebihi dana tetap terlihat menurunkan aset.
- Perkiraan bulan tercapai memakai rumus yang sama dan belum memperhitungkan imbal hasil investasi.
- Ditampilkan paling atas di `/dana`.

Kriteria terima:

- [x] Target Rp3.000.000, terkumpul Rp1.000.000, setoran Rp500.000 menampilkan "4 bulan lagi".
- [x] Mencairkan lalu membeli mengurangi dana tepat satu kali.
- [x] Setelah barang dibeli dari dananya, kemajuan target aset sama seperti sebelum uangnya dicairkan.
- [x] Pembelian besar yang dicatat sebagai pengeluaran biasa menurunkan kemajuan target aset.

### F4. Ringkasan bulanan

- **Pemasukan**: jumlah transaksi `income`.
- **Pengeluaran rutin**: jumlah `expense` tanpa dana keinginan.
- **Belanja dari dana**: jumlah `expense` dengan dana keinginan.
- **Rasio tabungan**: `(pemasukan − pengeluaran rutin) / pemasukan`. Jika pemasukan 0, tampilkan "–".
- **Perubahan bersih**: `pemasukan − semua pengeluaran`. Angka ini menunjukkan apakah tabungan benar-benar bertambah.
- Pengeluaran per kategori dan perbandingan dengan bulan sebelumnya.
- Transfer dan penyesuaian saldo tidak dihitung sebagai pemasukan atau pengeluaran.

Kriteria terima:

- [x] Pemasukan Rp5.000.000, pengeluaran rutin Rp3.500.000, dan belanja dari dana Rp2.000.000 menghasilkan rasio 30% dan perubahan bersih −Rp500.000.

### F5. Transaksi berulang

- Untuk gaji, langganan, dan investasi rutin (SIP). Frekuensi: mingguan, bulanan, tahunan.
- SIP dicatat sebagai transfer ke akun investasi, bukan pengeluaran.
- Dua mode: **otomatis** langsung tercatat, **konfirmasi** muncul di daftar tunggu untuk disetujui, diubah nominalnya, atau dilewati. Mode awal adalah konfirmasi.
- Tanggal 29–31 jatuh di hari terakhir pada bulan yang lebih pendek, lalu kembali ke tanggal asal di bulan berikutnya.
- Jika server sempat mati, semua jadwal yang terlewat tetap diproses dengan tanggal aslinya.

Kriteria terima:

- [x] Jadwal tanggal 31 menghasilkan 31 Januari, 28 Februari, 31 Maret 2027.
- [x] Menjalankan pemroses dua kali tidak membuat transaksi ganda.

### F6. Pendukung

- Riwayat transaksi: cari, saring, ubah, dan hapus.
- Kelola akun dan kategori. Akun, kategori, dan dana yang belum pernah dipakai bisa dihapus permanen dengan dua ketukan. Yang sudah dipakai diarsipkan, tidak dihapus. Yang diarsipkan hanya tampil di `/pengaturan/arsip` dan bisa dikembalikan, lengkap dengan batas dan catatannya.
- Penyesuaian saldo, misalnya untuk bunga reksa dana pasar uang.
- Ekspor semua transaksi ke CSV.
- Pilihan tampilan: ikuti perangkat, terang, atau gelap. Disimpan di perangkat itu saja.

### F7. Notifikasi bank dan e-wallet

PWA tidak bisa membaca notifikasi aplikasi lain, jadi HP yang meneruskannya ke server:

- **iPhone:** Pintasan dengan pemicu Notifikasi. Butuh iOS 27.
- **Android:** MacroDroid dengan pemicu notifikasi dan aksi HTTP POST.

Alurnya: notifikasi masuk, server membaca nominal, arah, dan nama toko, lalu hasilnya masuk daftar tunggu. Pilih kategori, lalu simpan. **Tidak ada yang tersimpan sebagai transaksi tanpa konfirmasi.**

- Yang dilewati: OTP, promo, pengingat tagihan, transaksi gagal atau tertunda, dan notifikasi tanpa nominal.
- Aplikasi, arah, dan nominal yang sama dalam 1 menit dianggap satu notifikasi.
- Uang keluar dan masuk yang sama dari dua akun berbeda dalam 15 menit ditawarkan sebagai satu transfer.
- Jika transaksi serupa sudah dicatat manual dalam 15 menit, tampilkan "Mungkin sudah dicatat".
- Akun terisi otomatis hanya jika tepat satu nama akun cocok dengan nama aplikasinya.
- Yang disimpan hanya nominal, arah, nama aplikasi, dan nama toko. Isi asli notifikasi tidak disimpan dan tidak ditulis ke log.
- Token untuk HP terpisah dari login. Token itu hanya bisa menambah daftar tunggu.
- Jika HP sedang tidak ada internet, notifikasinya bisa terlewat dan dicatat manual.

Kriteria terima:

- [ ] Notifikasi asli dari setiap bank dan e-wallet yang dipakai terbaca dengan nominal dan arah yang benar.
- [x] Notifikasi berisi saldo atau biaya admin tetap mengambil nominal transaksinya.
- [x] Notifikasi yang sama terkirim dua kali hanya muncul sekali.
- [x] Mengurungkan transaksi mengembalikannya ke daftar tunggu.

### F8. Baca struk

- Foto dari kamera atau galeri: struk belanja, bukti transfer, atau bukti QRIS.
- Mengisi total, nama toko, tanggal, dan saran kategori di form. Pengguna memeriksa, lalu mengetuk kategori untuk menyimpan.
- Foto dikecilkan di HP, dikirim ke AI lewat SumoPod, dan tidak disimpan di server.
- Tanggal di masa depan diabaikan. Jika total tidak terbaca, pengguna diminta memotret ulang atau mengetik.
- Satu struk menjadi satu transaksi. Pemecahan per barang dikerjakan nanti.
- Di Android, gambar juga bisa dibagikan ke aplikasi dari galeri. iPhone belum mendukung ini untuk PWA.

Kriteria terima:

- [ ] Total yang diambil adalah jumlah yang dibayar, bukan subtotal, uang tunai, atau kembalian.
- [ ] Jika layanan AI bermasalah, mencatat manual tetap berfungsi.
- [x] Pembelian Rp500.000 ke atas dari struk tetap melewati pengaman pembelian besar.

### F9. Gambaran total uang

Tampil di bagian atas `/ringkasan`: total saldo, kemajuan target aset, dana keinginan, dan grafik kekayaan bersih per bulan. Halaman yang pertama terbuka tetap `/`.

Ikon mata menyembunyikan angka di Ringkasan, Dana, Riwayat, Akun, dan Transaksi berulang sekaligus. Anggaran tetap tampil, karena itu batas buatan sendiri, bukan isi dompet. Pilihannya diingat di perangkat itu. Isian dan konfirmasi tetap menampilkan angkanya.

### F10. Catat dengan suara

- Tombol mikrofon di Catat. Di Android dan Chrome, aplikasi langsung mendengarkan. Di iPhone, pengguna memakai mikrofon di keyboard. Mengetik selalu bisa.
- HP yang mengubah suara menjadi teks. Rekaman suara tidak dikirim ke server aplikasi atau disimpan.
- Contoh: "kopi 25 ribu pakai GoPay", "gajian 5 juta", "transfer 50 ribu dari BCA ke GoPay", "bensin 50 ribu kemarin".
- Jika nominal, kategori, akun, dan tanggalnya jelas, transaksi langsung tersimpan dengan tombol **Urungkan**.
- Jika ada yang meragukan, hasilnya hanya mengisi layar. Pengguna memeriksa, lalu mengetuk kategori.
- Kalimat yang meragukan dikirim ke AI bersama nama akun dan kategori, tanpa saldo atau riwayat. Jawaban AI tidak pernah langsung disimpan. Tanpa kunci AI, fitur ini tetap jalan.

Kriteria terima:

- [x] Kalimat yang jelas tersimpan tanpa ketukan tambahan, dan bisa diurungkan.
- [x] Kalimat yang meragukan tidak tersimpan sebelum diperiksa.
- [x] Pengeluaran Rp500.000 ke atas tetap melewati pengaman pembelian besar.
- [x] Jika mikrofon ditolak atau AI bermasalah, mencatat tetap bisa.
- [ ] Ucapan asli di Android dan iPhone terbaca dengan benar.

## 5. Halaman

| Rute | Isi |
|---|---|
| `/` | Catat transaksi |
| `/tunggu` | Notifikasi dan jadwal yang menunggu konfirmasi |
| `/struk` | Baca struk |
| `/anggaran` | Jatah hari ini dan sisa anggaran per kategori |
| `/dana`, `/dana/baru`, `/dana/[id]` | Target aset, dana darurat, dan dana keinginan |
| `/ringkasan` | Gambaran total uang dan ringkasan bulanan |
| `/transaksi`, `/transaksi/[id]` | Riwayat, ubah, dan hapus |
| `/pengaturan` | Akun, kategori, transaksi berulang, arsip, catat otomatis, ekspor |
| `/login` | Masuk |

Catat, Anggaran, Dana, dan Ringkasan ada di navigasi bawah. Daftar tunggu dan struk dibuka dari Catat, riwayat dan pengaturan dari Ringkasan.

## 6. Kebutuhan teknis

**Stack:** SvelteKit (`adapter-node`), TypeScript, SQLite lewat `better-sqlite3`, dan Drizzle.

Alasannya: aplikasi ini dipakai satu orang di VPS yang berbagi dengan aplikasi lain. SQLite tidak membutuhkan proses database tambahan, dan backup-nya cukup satu file. Postgres baru perlu dipertimbangkan jika penggunanya banyak.

- **Login:** satu kata sandi. Hash disimpan di environment variable, sesi memakai cookie bertanda tangan `HttpOnly`, `Secure`, `SameSite=Lax`. Percobaan masuk dibatasi 5 kali per 15 menit.
- **Zona waktu:** Asia/Jakarta untuk "hari ini" dan batas bulan.
- **PWA:** bisa dipasang di layar utama iPhone dan Android, dan membuka langsung ke `/`.
- **Kecepatan:** halaman catat siap dipakai ≤ 2 detik di jaringan 4G.
- **Aksesibilitas:** target sentuh minimal 44×44 px, kontras teks WCAG AA.
- **Deploy:** Docker di Dokploy, satu replika, dengan volume permanen di `/data`.
- **Backup:** aplikasi membuat satu salinan per hari di `/data/backups` dan menyimpan 30 salinan terakhir. Salinan lengkap bisa diunduh dari `/pengaturan`, dan Volume Backups di Dokploy bisa membawanya ke luar VPS. `scripts/backup.mjs` untuk menjalankannya manual. Pemulihan harus diuji sebelum data asli dimasukkan.

## 7. Model data

Lima tabel, ditambah satu tabel daftar tunggu notifikasi saat F7 dikerjakan. Uang disimpan sebagai bilangan bulat rupiah, tanggal sebagai teks `YYYY-MM-DD`, dan ID sebagai UUID yang dibuat di klien.

```sql
PRAGMA foreign_keys = ON;

CREATE TABLE accounts (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL UNIQUE,
  type            TEXT NOT NULL CHECK (type IN ('cash','bank','ewallet','investment')),
  opening_balance INTEGER NOT NULL DEFAULT 0,
  archived_at     TEXT,
  created_at      TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE categories (
  id             TEXT PRIMARY KEY,
  name           TEXT NOT NULL,
  kind           TEXT NOT NULL CHECK (kind IN ('expense','income')),
  icon           TEXT,
  monthly_budget INTEGER CHECK (monthly_budget IS NULL OR (monthly_budget > 0 AND kind = 'expense')),
  budget_period  TEXT NOT NULL DEFAULT 'month' CHECK (budget_period IN ('month','week')), -- jangka untuk monthly_budget
  per_day         INTEGER NOT NULL DEFAULT 0 CHECK (per_day IN (0,1)), -- batas dibagi jadi jatah per hari
  archived_at    TEXT,
  created_at     TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (name, kind)
);

CREATE TABLE goals (
  id             TEXT PRIMARY KEY,
  name           TEXT NOT NULL,
  kind           TEXT NOT NULL DEFAULT 'wish' CHECK (kind IN ('wish','emergency','assets')),
  account_id     TEXT REFERENCES accounts(id),  -- kosong hanya untuk 'assets'
  target_amount  INTEGER NOT NULL CHECK (target_amount > 0),
  opening_amount INTEGER NOT NULL DEFAULT 0 CHECK (opening_amount >= 0),
  monthly_amount INTEGER CHECK (monthly_amount IS NULL OR monthly_amount > 0),
  archived_at    TEXT,
  created_at     TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((kind = 'assets') = (account_id IS NULL)),
  CHECK (kind <> 'assets' OR opening_amount = 0)
);

CREATE UNIQUE INDEX idx_goals_one_assets ON goals (kind) WHERE kind = 'assets' AND archived_at IS NULL;

CREATE TABLE recurring (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  type          TEXT NOT NULL CHECK (type IN ('expense','income','transfer')),
  amount        INTEGER NOT NULL CHECK (amount > 0),
  account_id    TEXT NOT NULL REFERENCES accounts(id),
  to_account_id TEXT REFERENCES accounts(id),
  category_id   TEXT REFERENCES categories(id),
  goal_id       TEXT REFERENCES goals(id),
  frequency     TEXT NOT NULL CHECK (frequency IN ('weekly','monthly','yearly')),
  start_date    TEXT NOT NULL,              -- jangkar tanggal, tidak pernah digeser
  next_date     TEXT NOT NULL,
  end_date      TEXT,
  auto_post     INTEGER NOT NULL DEFAULT 0 CHECK (auto_post IN (0,1)),
  paused_at     TEXT,
  created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (
    (type = 'transfer' AND to_account_id IS NOT NULL AND to_account_id <> account_id AND category_id IS NULL)
    OR (type IN ('expense','income') AND to_account_id IS NULL AND category_id IS NOT NULL)
  ),
  CHECK (goal_id IS NULL OR type IN ('expense','transfer'))
);

CREATE TABLE transactions (
  id             TEXT PRIMARY KEY,
  type           TEXT NOT NULL CHECK (type IN ('expense','income','transfer','adjustment')),
  amount         INTEGER NOT NULL,
  occurred_on    TEXT NOT NULL,
  account_id     TEXT NOT NULL REFERENCES accounts(id),
  to_account_id  TEXT REFERENCES accounts(id),
  category_id    TEXT REFERENCES categories(id),
  goal_id        TEXT REFERENCES goals(id),
  note           TEXT,
  recurring_id   TEXT REFERENCES recurring(id),
  recurring_date TEXT,
  created_at     TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (amount > 0 OR (type = 'adjustment' AND amount <> 0)),
  CHECK (
    (type = 'transfer' AND to_account_id IS NOT NULL AND to_account_id <> account_id AND category_id IS NULL)
    OR (type IN ('expense','income') AND to_account_id IS NULL AND category_id IS NOT NULL)
    OR (type = 'adjustment' AND to_account_id IS NULL AND category_id IS NULL)
  ),
  CHECK (goal_id IS NULL OR type IN ('expense','transfer')),
  CHECK ((recurring_id IS NULL) = (recurring_date IS NULL)),
  UNIQUE (recurring_id, recurring_date)
);

CREATE INDEX idx_tx_date     ON transactions (occurred_on DESC, created_at DESC);
CREATE INDEX idx_tx_category ON transactions (category_id, occurred_on);
CREATE INDEX idx_tx_account  ON transactions (account_id);
CREATE INDEX idx_tx_to       ON transactions (to_account_id) WHERE to_account_id IS NOT NULL;
CREATE INDEX idx_tx_goal     ON transactions (goal_id) WHERE goal_id IS NOT NULL;
```

Aturan yang dijaga di kode aplikasi, karena tidak bisa ditulis sebagai `CHECK`:

- Jenis kategori harus sama dengan jenis transaksi.
- Transfer yang ditandai dana harus masuk ke atau keluar dari akun dana itu.
- Dana berjenis `assets` tidak bisa dipakai untuk menandai transaksi.
- Akun, kategori, dan dana yang diarsipkan tidak bisa dipakai di transaksi baru.

**Saldo selalu dihitung, tidak disimpan:**

- Saldo akun = saldo awal + pemasukan − pengeluaran + transfer masuk − transfer keluar + penyesuaian.
- Saldo dana = saldo awal + transfer bertanda yang masuk ke akun dana − transfer bertanda yang keluar − pengeluaran bertanda.
- Aset untuk target = jumlah saldo semua akun − jumlah saldo dana `wish` (yang minus dihitung 0).

## 8. Tahapan

| Tahap | Isi | Selesai jika |
|---|---|---|
| 1. Fondasi | Proyek, skema, login, akun dan kategori, deploy, backup | Bisa masuk dari iPhone, data bertahan setelah deploy ulang, backup berhasil dipulihkan |
| 2. Catat | F1, riwayat, pasang di layar utama | Mulai dipakai setiap hari |
| 3. Otomatis | F7, F8, lalu F10 | Kriteria terima F7, F8, dan F10 lolos dengan notifikasi, struk, dan suara asli |
| 4. Kendali | F2 dan F3, termasuk pengaman pembelian besar | Kriteria terima F2 dan F3 lolos |
| 5. Rutin | F4, F5, F9, dan ekspor CSV | Satu bulan penuh tercatat dan ringkasannya cocok dengan saldo asli |
| Nanti | Catat saat offline, struk per barang, notifikasi pengingat | Diputuskan setelah tiga bulan pemakaian |

Status 30 Desember 2026: kode F1 sampai F10 selesai. Kriteria yang dicentang lolos di tes otomatis dengan data karangan. Yang belum: deploy di Dokploy, HP sungguhan, notifikasi asli, suara asli, dan struk dengan AI asli.

## 9. Yang sudah dan belum diputuskan

Sudah: bulan anggaran mulai tanggal 1. Gaji masuk di akhir bulan, jadi menjadi jatah bulan berikutnya. Database memakai SQLite. iPhone sudah iOS 27, tetapi transaksi lebih banyak di Android, jadi Android didahulukan.

Belum:

| Pertanyaan | Anggapan sementara |
|---|---|
| Setoran dana keinginan diambil dari jatah belanja atau tabungan? | Dipilih saat membuat dana. Pilihan tabungan mengurangi setoran target aset |
| Berapa batas "pembelian besar"? | Rp500.000 |
| Backup disalin ke mana? | Penyimpanan S3-compatible |
| Domain aplikasi? | Belum ada. Namanya sudah: Sakuku |
| Bank dan e-wallet apa saja yang dipakai? | Belum ada, butuh contoh notifikasi asli |
| Layanan AI apa? | SumoPod dengan `claude-haiku-5-5`, karena Gemini menolak lokasi VPS. Kunci dibuat terpisah untuk aplikasi ini |
| Ada cicilan yang perlu dipantau? | Tidak ada |
