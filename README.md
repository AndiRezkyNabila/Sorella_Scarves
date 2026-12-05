# Sorella Scarves

Sorella Scarves adalah toko hijab dengan rekomendasi berdasarkan anggaran per hijab, acara, karakter bahan, dan warna. Pembeli juga bisa menyaring katalog berdasarkan bentuk hijab. Katalog dan rekomendasi bisa dibuka tanpa login; setelah checkout, pembeli dan admin mengikuti pesanan dari pembayaran simulasi sampai barang diterima.

## Menjalankan

Gunakan Node.js 22.13 atau lebih baru agar SQLite bawaan tersedia. Untuk mengambil proyek dari GitHub:

```sh
git clone https://github.com/AndiRezkyNabila/Sorella-Scarves.git
cd Sorella-Scarves
```

Di folder proyek yang berisi `package.json`, pasang dependensi lalu jalankan toko:

```sh
npm ci
npm start
```

Buka URL toko yang tercetak di terminal (default http://127.0.0.1:3100). Jika port sibuk, aplikasi memakai port lokal yang tersedia. Ctrl+C menghentikan kedua proses. Setelah dependensi terpasang, demo tidak memerlukan internet. Jalankan `npm test` untuk tes aturan rekomendasi dan API.

## Akun untuk demo

- Pembeli: pilih **Masuk > Daftar pembeli**. Pendaftaran langsung memulai sesi. Untuk keluar, klik nama akun lalu **Keluar**. Setelah memilih warna di detail produk, login tidak menghilangkan pilihan tersebut.
- Admin: buka terminal lain di folder proyek dan jalankan `npm run admin`. Perintah ini membuat `admin@sorella.test` dengan kata sandi acak yang ditampilkan sekali. Simpan secara pribadi; jangan masukkan ke laporan atau Git. Perintah tidak akan mengganti kredensial admin yang sudah ada. Masuk lewat tombol **Masuk** di toko. Halaman `/admin` membuka antrean **Perlu dikirim** (semua pesanan lunas, terlama dulu); pilih **Pesanan terbaru** untuk melihat 50 transaksi terakhir dari semua status.
- Akun dan sesi disimpan di `data/accounts.sqlite3`, di luar folder publik dan diabaikan Git. `SORELLA_DB` dapat menunjuk database demo lain; gunakan nilai yang sama untuk server dan perintah admin. Kata sandi disimpan sebagai hash scrypt dengan salt acak, token sesi disimpan sebagai hash, dan cookie sesi berlaku tujuh hari. Logout mencabut sesi di server.
- Kaitan modul: **materi 1** memisahkan aturan akun dan penanganan HTTP; **materi 5** ditunjukkan dengan pembatasan akses berbasis peran; **materi 6** terlihat pada alur browser, layanan akun, dan penyimpanan SQLite. Login tidak membutuhkan microservice ketiga.

## Susunan folder

| Lokasi | Isi |
| --- | --- |
| `public/` | Halaman toko; CSS di `css/`, interaksi browser di `js/`, dan empat gambar lokal di `images/`. |
| `server/catalog.mjs` | Data awal tiga produk demo dan pilihan foto lokal. Data awal tidak menimpa perubahan admin saat aplikasi dijalankan kembali. |
| `server/catalog-store.mjs`, `server/admin-catalog.mjs` | Penyimpanan katalog SQLite, stok per warna, dan API khusus admin. Katalog, checkout, dan rekomendasi membaca data toko yang sama. |
| `server/recommendations.mjs` | Builder kriteria, Facade pencarian, dan strategi urutan paling cocok/termurah. |
| `server/apps.mjs` | HTTP toko dan rekomendasi. Keduanya dijalankan sebagai proses terpisah oleh `server/start.mjs`. |
| `server/accounts.mjs`, `server/auth.mjs` | Penyimpanan akun dan sesi serta pemeriksaan akses halaman dan API admin. |
| `server/orders.mjs`, `server/checkout.mjs` | Transaksi pesanan, perhitungan stok tersedia dan API checkout pembeli. |
| `server/views/` | Halaman admin yang tidak disajikan sebagai file publik. |
| `tests/` | Tes batas harga, stok, ranking, validasi, serta katalog saat rekomendasi tidak tersedia. |

## Pemetaan materi 1-7

| Pertemuan | Keputusan desain | Bukti yang bisa ditunjukkan |
| --- | --- | --- |
| 1. Arsitektur dan SOLID | Tanggung jawab akun dipisahkan dari rekomendasi (SRP). `RecommendationFacade` menerima fungsi `loadCatalog` lewat konstruktor, sehingga aturan rekomendasi tidak bergantung langsung pada HTTP atau SQLite (DIP). | Bandingkan pemuatan katalog lewat HTTP di [server/apps.mjs](server/apps.mjs) dengan katalog contoh yang disuntikkan di [tests/recommendations.test.mjs](tests/recommendations.test.mjs). |
| 2. Creational: Builder | `CriteriaBuilder` menyusun kriteria bertahap dari pilihan yang diisi; nilai yang tidak valid ditolak sebelum pencarian. | Pada [server/recommendations.mjs](server/recommendations.mjs), ikuti `budget()`, `option()`, lalu `build()`. Di layar, coba anggaran saja, lalu tambahkan acara. |
| 3. Structural: Facade | Pemanggil cukup menjalankan `facade.search(criteria)`. Pemuatan katalog, penyaringan stok/harga, pemberian alasan, dan pengurutan berada di balik operasi itu. | Pilih Sage saat Sage pada Segi Empat Voal habis: hasil menjelaskan alternatif Hitam. Satu hasil sudah berisi alasan dan warna untuk ditampilkan; browser tidak menentukan alternatifnya sendiri. |
| 4. Behavioral: Strategy | Strategi `match` dan `price` adalah dua fungsi pembanding yang dapat dipertukarkan. Mengganti strategi mengubah urutan, bukan batas harga atau aturan stok. | Bandingkan **Paling cocok** dan **Harga terendah** dengan kriteria yang sama, seperti langkah demo di bawah. Implementasinya memakai fungsi JavaScript, bukan dua kelas terpisah. |
| 5. Atribut kualitas dan kebutuhan nonfungsional | Keandalan punya hasil terukur: ketika dua pembeli bersamaan meminta seluruh stok tersisa, tepat satu pesanan berhasil. Keamanan: hanya admin boleh mengubah katalog dan hanya pemilik boleh mengonfirmasi penerimaan. | [tests/api.test.mjs](tests/api.test.mjs) memeriksa hasil checkout `201` dan `409` serta akses antarperan. [tests/orders.test.mjs](tests/orders.test.mjs) menguji batas 20 menit tanpa harus menunggu 20 menit sungguhan. |
| 6. Layered dan client-server | Browser mengirim permintaan; server memeriksa sesi dan input, lalu aturan pesanan menentukan apakah stok bisa ditahan dalam transaksi SQLite. Lapisan logis tidak harus menjadi proses terpisah. | Telusuri klik **Buat pesanan** dari [public/js/orders.js](public/js/orders.js), ke [server/checkout.mjs](server/checkout.mjs), lalu `Orders.create()` di [server/orders.mjs](server/orders.mjs). |
| 7. SOA dan microservices | Layanan toko dan rekomendasi berjalan pada dua proses Node.js dan bertukar JSON lewat HTTP. Toko memiliki data; rekomendasi tidak menulis stok atau membuka database toko. | [server/start.mjs](server/start.mjs) menjalankan kedua proses. Tes API menghentikan layanan rekomendasi: rekomendasi mengembalikan `503`, tetapi katalog tetap `200`. Pemisahan ini menambah satu panggilan jaringan; sistem tidak menggunakan ESB atau service discovery dinamis. |

### Alur satu permintaan rekomendasi

```mermaid
sequenceDiagram
	participant B as Browser pembeli
	participant T as Layanan toko
	participant R as Layanan rekomendasi
	participant D as SQLite toko
	B->>T: GET /api/recommendations dengan preferensi
	T->>R: GET /recommendations
	R->>T: GET /api/catalog
	T->>D: Baca model aktif dan stok tersedia per warna
	D-->>T: Data katalog dan ketersediaan
	T-->>R: Katalog JSON
	R-->>T: Produk terurut, alasan, alternatif warna
	T-->>B: Hasil rekomendasi
```

## Demo UTS: satu pesanan, dua peran

Siapkan akun pembeli dan admin di dua profil browser berbeda. Contoh angka berikut memakai katalog awal: Segi Empat Voal Rp70.000 (2 Hitam, 0 Sage), Pashmina Harian Rp55.000, dan Voal Premium Rp85.000. Jika data toko sudah berubah dan ingin berlatih dari kondisi awal, **jangan hapus database utama**. Buka terminal baru di folder proyek untuk menjalankan demo terpisah:

```sh
export SORELLA_DB="$(mktemp -d)/demo.sqlite3"
npm run admin
npm start
```

Buka **URL toko yang tercetak di terminal demo**; port bisa berbeda dari toko utama. Gunakan URL yang sama untuk kedua peran. Kata sandi dari perintah admin hanya untuk database demo tersebut.

1. **Tunjukkan cara memilih, bukan hanya hasil.** Pada Rekomendasi, isi Kuliah, Mudah dibentuk, harga maksimal `75000`, dan **biarkan warna kosong**. Segi Empat Voal tampil pertama pada **Paling cocok**; Pashmina Harian tampil pertama pada **Harga terendah**. Voal Premium tidak muncul pada keduanya. Lalu pilih Sage dan terapkan: Segi Empat Voal menawarkan Hitam sebagai alternatif, tidak otomatis memilihkannya.
2. **Buat satu pesanan.** Pilih sendiri 1 Voal Hitam, masuk sebagai pembeli, dan isi alamat contoh. Tunjukkan Rp70.000 + ongkir Rp10.000 = **Rp80.000** sebelum menekan **Buat pesanan**. Catat nomor pesanan. Sebelum membayar, perbarui **Katalog & stok** di jendela admin: Hitam berubah dari 2 tersedia menjadi **1 tersedia dan 1 ditahan**.
3. **Selesaikan dengan dua peran.** Pembeli menekan **Simulasikan pembayaran**. Admin membuka **Perlu dikirim**, memperbarui daftar, dan menandai nomor pesanan tadi **Dikirim**. Setelah pembeli memperbarui **Pesanan saya** dan menekan **Konfirmasi diterima**, kedua pihak dapat melihat **Selesai**. Stok Hitam tetap 1, bukan dikurangi sekali lagi.
4. **Tutup dengan bukti yang sulit diperagakan manual.** Dari terminal lain di folder proyek, jalankan `npm test`. Tunjukkan tes dua pembeli memperebutkan stok, batas waktu kedaluwarsa, serta katalog yang tetap tersedia setelah layanan rekomendasi berhenti. Tes menggunakan data sementara, bukan transaksi demo yang baru dibuat.

## Rincian fitur

Pilih Rekomendasi, acara Kuliah, karakter Mudah dibentuk, warna Sage, dan batas Rp75.000 per hijab. Voal Premium tersaring karena harganya Rp85.000. Pashmina Harian memiliki Sage tersedia. Segi Empat Voal menawarkan Hitam sebagai alternatif, tanpa memilihkannya otomatis. Urutan paling cocok menghitung kecocokan acara, karakter, dan warna yang tersedia; jika seri, yang lebih murah dahulu.

### Checkout dan reservasi stok

1. Pilih warna tersedia, masuk sebagai pembeli, lalu **Lanjut ke checkout**. Isi jumlah dan alamat kirim. Ongkir Rp10.000 per pesanan, bukan per hijab. Dua Voal Hitam @ Rp70.000 berjumlah Rp150.000 termasuk pengiriman.
2. **Buat pesanan** mencatat harga, nama produk, warna, jumlah, alamat, ongkir, dan batas 20 menit berdasarkan jam server dalam transaksi SQLite. Nomor pesanan tidak berarti pembayaran sudah diterima. Mengirim ulang permintaan dengan kunci yang sama tidak membuat pesanan kedua.
3. Buka **Pesanan saya** untuk simulasi pembayaran atau pembatalan. Stok tersedia adalah stok awal dikurangi unit yang lunas dan unit yang masih dalam reservasi. Pada detik batas 20 menit, reservasi tidak lagi dihitung dan pembayaran ditolak, meskipun tab ditutup atau server baru menyala kembali. Pembayaran tidak mengurangi stok dua kali.
4. Uji keandalan (materi 5): `node --test tests/orders.test.mjs tests/api.test.mjs` memeriksa dua pembeli bersamaan, deadline dengan jam uji, pembatalan, akses antar-akun, dan kondisi setelah database dibuka kembali. Materi 6 terlihat pada alur browser, API checkout, aturan pesanan, lalu SQLite. Rekomendasi membaca ketersediaan terkini melalui API katalog (materi 7).

Browser meminta `GET /api/catalog` atau `GET /api/recommendations` lewat layanan toko. Untuk rekomendasi, toko meneruskan permintaan ke proses rekomendasi; proses itu membaca katalog lewat HTTP, bukan mengimpor data toko. Jika rekomendasi berhenti, katalog tetap dapat dibuka.

### Dari lunas sampai selesai

1. Setelah pembayaran simulasi, admin membuka **Perlu dikirim**, memeriksa warna dan alamat di detail pesanan, lalu menekan **Tandai dikirim** saat paket diserahkan ke kurir. Pesanan keluar dari antrean dan dapat dilihat di **Pesanan terbaru**.
2. Pembeli membuka **Pesanan saya** (tekan **Perbarui** jika halaman sudah terbuka). Setelah paket diterima, buka detail pesanan berstatus **Dikirim** dan tekan **Konfirmasi diterima**. Status berubah menjadi **Selesai** untuk kedua peran.
3. Waktu kirim dan terima disimpan di SQLite. Pengiriman dan penerimaan tidak mengubah harga, status pembayaran, atau stok. Untuk demo dua peran bersamaan, gunakan dua profil browser atau satu jendela privat agar cookie sesi tidak berbagi.

### Katalog dan stok per warna

1. Masuk sebagai admin, buka **Katalog & stok**, lalu pilih **Tambah produk** atau ikon pensil pada model. Atur nama, harga per hijab, bentuk, bahan, deskripsi, acara, karakter bahan, dan varian. Demo memakai warna Hitam dan Sage. Foto bersifat opsional dan dipilih dari aset lokal sesuai warna.
2. **Tersedia** berarti jumlah unit yang bisa dipesan saat ini. **Ditahan** dihitung dari pesanan yang masih menunggu pembayaran, bukan angka yang diketik admin. Contoh: dari 2 Hitam, pembeli memesan 1. Dasbor menampilkan 1 tersedia dan 1 ditahan. Jika tersedia diubah menjadi 4, yang ditahan tetap 1. Saat pesanan itu dibatalkan, tersedia menjadi 5. Pesanan lunas tidak dikembalikan menjadi stok.
3. Untuk demo harga, ubah Segi Empat Voal dari Rp70.000 menjadi Rp78.000, lalu jalankan kembali rekomendasi dengan batas Rp75.000. Produk tersebut tersaring. Pesanan lama tetap Rp70.000; checkout yang masih menampilkan harga sebelumnya harus meninjau total baru sebelum konfirmasi. Kembalikan harga setelah demo bila perlu.
4. Hilangkan centang **Tampil di katalog pembeli** untuk menonaktifkan model tanpa menghapus riwayat transaksinya. Centang kembali untuk mengaktifkannya. Bila stok yang sedang diedit atau revisi produk berubah, simpan ditolak tanpa perubahan parsial; pilih **Muat data terbaru** sebelum mengedit ulang.

Banner dan tiga foto produk disediakan pengguna untuk demo. Gambar produk diekspor ke JPG 800 piksel tanpa memotong kain. Pastikan izin foto banner sebelum publikasi di internet. Ikon Lucide disajikan secara lokal dari dependensi `lucide-static`.