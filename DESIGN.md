# DESIGN.md

Arah visual aplikasi. Baca sebelum membuat atau mengubah tampilan. Jika bertentangan dengan `PRD.md` soal perilaku, ikuti PRD.

## Rasa

Terang, lega, dan hidup. Bukan dashboard: tidak kaku, tidak penuh kotak. Biru cerah di atas menyatu mulus ke putih, angka duduk langsung di atasnya, dan satu tombol biru untuk tindakan utama. Referensi diambil rasanya, bukan disalin layout-nya.

## Mobile

- Frame 393x852. Margin layar 16, gap antar elemen 12.
- Satu layar = satu pertanyaan utama.
- Angka utama paling atas, sisanya pendukung.
- Maksimal 1 chart besar per layar.
- Tombol utama ada di area jempol.
- Tab bar 4 item, pakai ikon + label.
- Status bar jangan dihilangkan. Di PWA artinya: jangan pakai mode layar penuh, dan beri ruang `env(safe-area-inset-top)`. Status bar di gambar desain hanya contoh, tidak dibuat di kode.

## Desktop

Mulai lebar 900 px:

- Tab bar pindah ke samping kiri sebagai panel kaca, dan tampil di semua layar kecuali login.
- Hero memenuhi lebar jendela. Isi layar maksimal 640 px di tengah.
- Catat, Anggaran, Dana, dan Ringkasan memakai dua kolom (maksimal 1000 px): angka dan grafik di kiri, list atau tombol angka di kanan dalam satu panel kaca yang hampir padat (`card` 90%), supaya teksnya terbaca di atas biru tua.
- Lembar bawah menjadi jendela di tengah, lebar 440.

## Hero

- Layar list dan form (tanpa `dua`) memakai `hero-pendek`: birunya selesai di sekitar 240 px, supaya judul putih ada di biru dan semua teks gelap ada di bagian terang.
- Tiap layar punya 1 hero gradien di atas. Biru pekatnya berhenti di sekitar 30% tinggi layar, lalu memudar halus ke putih sampai 570 px. Teks gelap tidak boleh ada di atas biru pekat. Angka gradien terbaru ada di `src/app.css`. Tidak ada garis batas.
- Birunya biru langit cerah, dari `#1B65F5` ke `#3AA3FC` ke `#67C0FF`. Jangan digeser ke nila atau navy.
- Glow putih di pojok kanan atas, ditambah semburat lavender tipis di sisi kiri tengah.
- Grain halus di atas gradien. Kalau grain langsung terlihat sebagai tekstur, itu terlalu kuat.
- Angka dan chart utama duduk langsung di atas gradien, tanpa kartu.
- Chart utama mengikuti cerita layarnya: garis untuk Ringkasan, jalan menuju bendera untuk Dana, setengah lingkaran untuk Anggaran.

```css
:root {
  --hero: radial-gradient(230px 210px at 393px -10px, rgba(235,235,255,0.34), rgba(235,235,255,0)), radial-gradient(200px 190px at 0px 410px, rgba(222,206,255,0.42), rgba(222,206,255,0)), linear-gradient(#1B65F5 0px, #1D69F8 196px, #3AA3FC 300px, #48B2FC 362px, #67C0FF 428px, #93D1FF 496px, #CFEBFF 566px, #FFFFFF 640px);
}
@media (prefers-color-scheme: dark) {
  :root {
    --hero: radial-gradient(230px 210px at 393px -10px, rgba(235,235,255,0.14), rgba(235,235,255,0)), radial-gradient(200px 190px at 0px 410px, rgba(190,170,255,0.1), rgba(190,170,255,0)), linear-gradient(#0D3FA6 0px, #0F4AB2 196px, #15589F 300px, #174E86 362px, #183F66 428px, #19304A 496px, #18222E 566px, #17191E 640px);
  }
}
/* tinggi hero 640px. grain: feTurbulence fractalNoise, baseFrequency 0.85, opacity 0.2, mix-blend-mode overlay */
```

Di kode, buat grain sebagai satu gambar kecil yang diulang, bukan filter SVG langsung, supaya HP tidak berat saat menggulir.

## Di bawah hero

- List biasa dengan garis tipis atau jarak. Bukan kartu.
- Maksimal 1 kartu per layar, dan hanya untuk benda yang memang melayang: notifikasi, struk, sorotan, atau status.
- Pengecualian: akun di Ringkasan dan halaman Akun memakai kartu bertumpuk seperti dompet. Tiap akun punya warna sendiri (`kartu-1` sampai `kartu-6`, teks putih), akun pertama paling depan. Warna ini hanya untuk kartu akun; sisanya tetap biru. Bahannya kaca berwarna (`kaca-kartu`, 90%), dan pantulannya tidak boleh mengenai teks. Kartu depan memakai proporsi kartu asli, dengan chip, simbol nirsentuh, dan motif timbul yang pudar di belakang teks. Jangan memakai logo bank. Geser kartu depan, atau ketuk kartu di belakang, untuk menggantinya. Urutannya diingat di perangkat itu. Ketuk kartu depan untuk membuka akunnya.
- Elemen melayang boleh miring, maksimal 3 derajat. Isian, tombol, dan list tidak pernah miring.
- Chip, lembar bawah, dan pesan singkat tidak dihitung sebagai kartu.

## Kaca

Gaya kaca seperti iOS: permukaan tembus, tepi terang tipis, dan kilau di sisi atas. Yang tembus hanya permukaan, bukan teksnya.

| Token | Terang | Gelap | Dipakai untuk |
|---|---|---|---|
| `kaca` | `rgba(255,255,255,.58)` | `rgba(38,46,62,.55)` | Kartu, bulatan kategori, chip di bagian terang |
| `kaca-tebal` | `rgba(255,255,255,.80)` | `rgba(35,38,45,.80)` | Tab bar dan lembar bawah |
| `kaca-tombol` | `rgba(29,102,238,.07)` | `rgba(255,255,255,.07)` | Tombol angka |
| `kaca-aktif` | `rgba(29,102,238,.13)` | `rgba(255,255,255,.13)` | Tab aktif, tombol angka yang ditekan |
| `tepi` | `rgba(255,255,255,.75)` | `rgba(255,255,255,.16)` | Tepi kaca |
| `tepi-hero` | `rgba(255,255,255,.34)` | `rgba(255,255,255,.18)` | Tepi tombol dan chip di atas hero |

- `backdrop-filter` hanya untuk yang menutupi isi lain: tab bar, lembar bawah, pesan singkat, dan kartu akun yang bertumpuk. Di atas gradien polos efeknya tidak terlihat dan hanya membebani HP.
- Di Catat, tombol mikrofon ada di sebelah tanggal dan akun, seukuran keduanya.
- Di Catat, tombol angka duduk di satu panel kaca dan nominalnya diberi kursor berkedip.
- List tetap tanpa kaca. Tombol utama tetap padat.
- Warna status di atas kaca selalu di dalam pil `card`. Peringatan memakai dasar `card` yang padat.
- Kalau pengguna mematikan transparansi di HP, kaca menjadi padat.

## Pertanyaan tiap layar

| Layar | Pertanyaan | Angka utama |
|---|---|---|
| Catat | Berapa, dan untuk apa? | Nominal yang diketik |
| Daftar tunggu | Ini belanja apa? | Nominal satu transaksi |
| Hasil struk | Benar segini? | Total struk |
| Anggaran | Hari ini masih boleh keluar berapa? | Sisa jatah hari ini |
| Dana | Sudah sejauh mana? | Aset menuju target |
| Ringkasan | Uangku sekarang berapa? | Total saldo |
| Riwayat | Minggu ini uangku keluar ke mana? | Total keluar minggu ini |
| Buat dana | Kapan barang ini bisa kebeli? | Jumlah bulan |
| Pengaturan | Pencatatan otomatisnya sudah jalan? | Jumlah yang aktif |

## Warna

Semua warna lewat token. Jangan menulis kode warna langsung di komponen. Mode gelap memakai layout yang sama persis; yang berubah hanya nilai token.

| Token | Terang | Gelap | Dipakai untuk |
|---|---|---|---|
| `bg` | `#FFFFFF` | `#17191E` | Dasar layar |
| `card` | `#FFFFFF` | `#23262D` | Kartu |
| `ink` | `#0C2350` | `#F1F3F6` | Teks utama |
| `ink2` | `#2F4470` | `#CDD3DC` | Teks sekunder |
| `line` | `rgba(12,35,80,.10)` | `rgba(255,255,255,.11)` | Garis list |
| `blue` | `#1D66EE` | `#86AEFF` | Progres, geser, ikon solid, chip terpilih di bagian terang |
| `tile` | `#E4EEFF` | `#2B3547` | Bulatan ikon |
| `field` | `#EDF3FD` | `#23262D` | Kolom cari |
| `track` | `#DCE4F0` | `#3D434E` | Ruas kosong |
| `btn` | `#1D66EE` | `#1D66EE` | Tombol utama |
| `btn-ink` | `#FFFFFF` | `#FFFFFF` | Teks tombol utama. Di halaman masuk dibalik jadi tombol putih, karena latarnya biru |
| `chip-on` | `#FFFFFF` | `#FFFFFF` | Chip aktif |
| `chip-on-ink` | `#0C2350` | `#0C2350` | Teks chip aktif |
| `chip` | `rgba(8,40,120,.58)` | `rgba(255,255,255,.14)` | Chip tidak aktif |
| `pill` | `rgba(8,40,120,.32)` | `rgba(6,20,60,.40)` | Info di bawah angka |
| `ok` | `#0B7A4B` | `#63D69D` | Aktif, uang masuk |
| `warn` | `#9A5200` | `#F3B568` | Perlu perhatian |
| `bad` | `#A81E30` | `#FF8D96` | Lewat batas, keluar |
| `tab` | `#50648C` | `#A3ABB8` | Tab tidak aktif |

**Mode gelap**

- Latar abu gelap netral, bukan hitam pekat.
- Kartu sedikit lebih terang dari latar.
- Hero tetap biru dengan terang yang diturunkan, lalu menyatu ke latar gelap.
- Tombol utama tetap biru. Chip aktif putih dengan teks gelap.
- Bawaannya mengikuti perangkat, dan bisa dipilih di Pengaturan. Tulis warna dengan `light-dark()`, bukan `@media (prefers-color-scheme)`, supaya pilihan itu berlaku.
- Pasang `color-scheme` sesuai mode, supaya isian dan geseran bawaan ikut menyesuaikan.

**Kontras**

- Semua teks minimal 4,5:1 terhadap warna tepat di belakangnya, termasuk teks sekunder, tulisan contoh di isian, dan teks di atas gradien.
- Di atas gradien, ukur di titik yang paling terang di belakang teks, bukan di rata-ratanya.
- Teks putih kecil hanya di 196 px teratas. Di bawah itu, saat birunya mulai cerah, pakai `ink` atau `ink2`, atau taruh di atas chip.
- `ink2` baru boleh dipakai mulai 300 px dari atas. Di antara 196 dan 300 px pakai `ink`.
- Warna status (`ok`, `warn`, `bad`, `blue`) tidak terbaca di atas gradien terang. Di list yang bisa jatuh di atas hero, nominal tetap `ink`, dan statusnya ditulis di dalam pil `card`.
- Status selalu ditulis, tidak hanya diberi warna.

## Teks

**Huruf (dikunci):**

- Judul dan angka utama (display, headline, title): **Schibsted Grotesk**
- Isi (body, sub, caption): **Geist**
- `tabular-nums` hanya untuk Geist, supaya nominal di list lurus. Jangan dipakai di Schibsted Grotesk, karena titik ribuannya jadi renggang.
- Simpan file font di aplikasi, jangan ambil dari server lain, supaya cepat dan tetap tampil saat sinyal buruk.

Ada 6 token umum, ditambah `jumbo` khusus nominal di Catat. Ukuran lain tidak boleh dipakai, termasuk di status, isian, dan pesan kosong.

| Token | Ukuran/tinggi baris | Tebal | Dipakai untuk |
|---|---|---|---|
| jumbo | 56/60 | 500 | Nominal di Catat. Turun ke display mulai Rp100.000.000 dan di layar pendek |
| display | 40/44 | 500 | 1 angka utama per layar |
| headline | 26/30 | 600 | Judul layar |
| title | 18/24 | 600 | Judul section. Tebal 400 untuk satuan di sebelah angka utama |
| body | 16/22 | 400 atau 600 | Isi list dan tombol |
| sub | 14/20 | 400 atau 600 | Info sekunder, chip |
| caption | 12/16 | 500 | Tab bar dan label chart |

- Kontras diambil dari ketebalan: nama dan nilai 600, keterangan 400. Kalau sesuatu kurang menonjol, tebalkan atau tipiskan; jangan ubah ukurannya.
- Hanya 3 ketebalan: 400, 500, 600.
- Angka utama sengaja tidak tebal, karena ukurannya sudah cukup.

## Kit komponen

Layar disusun hanya dari kit ini. Kalau butuh bentuk baru, tambahkan sebagai varian di kit, jangan dibuat langsung di layar. Contohnya ada di halaman "Kit komponen" di kanvas desain.

| Komponen | Isi | Aturan |
|---|---|---|
| Header | Tombol kembali atau maksimal 2 tombol ikon, judul layar | Satu per layar, di atas hero |
| Hero angka | Keterangan, angka, satuan, info pendukung | Satu per layar, langsung di atas gradien |
| Baris aksi | Tombol biru, tindakan kedua | Di area jempol. Tindakan kedua hanya teks |
| Insight card | Satu temuan, progres beruas, baris list | Tegak. Judulnya kalimat, bukan label |
| Chip filter | 2 sampai 4 pilihan | Di atas hero, yang terpilih putih. Di bagian layar yang terang, yang terpilih `blue` dengan teks `bg`, supaya tidak menyaingi tombol utama |
| Baris list | Varian: judul, baris, tautan, pilihan, isian, geser, cari | Tinggi minimal 52, garis tipis, tanpa kartu |
| Tab bar | 4 ikon dan label | Kapsul kaca yang melayang, tab aktif diberi latar `kaca-aktif` |
| Kartu melayang | Keterangan dan satu nilai | Miring maksimal 3 derajat |
| Grafik garis | Garis, titik menyala, kartu nilai | Maksimal satu per layar, langsung di atas gradien |
| Progres beruas | Keterangan, persen, 25 ruas | Untuk target dan dana |

Satu layar memakai Insight card **atau** Kartu melayang, tidak keduanya. Layar yang dibuka dari layar lain memakai tombol kembali, tanpa tab bar. Progres memakai ruas-ruas, bukan batang polos.

**Isian:** kolom kaca setinggi 60, radius 18. Label (sub) di atas, nilai (body 600) di bawahnya, rata kiri. Saat dipilih, tepinya `blue` dengan cincin tipis. Pilihan ya atau tidak memakai sakelar.

**Fokus dan hover:** garis fokus 2 px, biru di bagian terang dan putih di atas hero, selalu mengikuti bentuk membulat elemennya. Tidak pernah hitam atau kotak. Di perangkat dengan mouse, semua yang bisa diklik berubah sedikit saat disorot.

**Tanggal:** kalender sendiri di dalam lembar, bahasa Indonesia, mulai Senin, dengan tombol Hari ini dan Kemarin. Hari ini diberi titik, yang terpilih bulatan biru.

**Dropdown:** panel padat membulat, sejajar dan selebar kolomnya, huruf setebal nilai isian, dengan centang di pilihan aktif, dari CSS `appearance: base-select`. iPhone memakai pilihan bawaannya.

**Lembar:** selalu punya tombol tutup di kanan atas, dan fokus awal ada di sana supaya keyboard tidak langsung muncul. Lembar suara di iPhone dikecualikan, karena butuh mikrofon di keyboard.

## Ikon (dikunci)

Satu keluarga: **Phosphor** (`@phosphor-icons/core`, lisensi MIT). Jangan dicampur dengan keluarga lain, dan jangan pakai emoji.

| Versi | Dipakai untuk |
|---|---|
| Garis (`regular`) | Navigasi, tombol, tab yang tidak aktif |
| Solid (`fill`) | Ikon di dalam bulatan (kategori, dana, status) dan tab aktif |

Tab aktif memakai gambar yang sama dengan versi garisnya, hanya diisi. Ikon baru diambil dari Phosphor, tidak digambar sendiri.

## Grafik garis

Dipakai di Ringkasan.

- Garis putih 2,5 px, datar lalu naik, dengan isian putih yang memudar ke bawah.
- Titik terakhir menyala, dengan garis tipis turun ke sumbu.
- Nilainya di kartu kecil dekat titik itu. Kartu ini tidak dihitung dalam batas 1 kartu per layar.
- Label sumbu memakai caption, tanpa garis kisi.

## Progres

Pakai 25 ruas kecil, bukan batang polos. Satu ruas sama dengan 4%.

## Bar chart (dikunci)

Belum dipakai di layar mana pun. Kalau nanti dibutuhkan:


- Satu warna saja: `#082A8C`, dari muda ke tua. Batang terbaru yang paling pekat.
- Untuk 6 batang, kepekatannya 16%, 28%, 42%, 58%, 76%, 100%.
- Hanya batang terbaru yang diberi angka.
- Merah dan oranye bukan warna grafik. Keduanya hanya penanda status di anggaran.

## Bentuk

- Radius: kartu 26, kartu melayang 22, lembar bawah 34, tombol, chip, dan tab bar bulat penuh.
- Bayangan lembut dan lebar, hanya untuk permukaan kaca: `0 10px 28px rgba(14, 60, 170, 0.12)`.

## Hindari

- Bayangan tebal, garis warna di sisi kartu, dan gradasi ungu.
- Menaruh tiap bagian di kartunya sendiri, atau kartu di dalam kartu.
- Grid kotak seperti dashboard.
- Dua tombol utama dalam satu layar.
- Keterangan yang mengulang angka di sebelahnya.
