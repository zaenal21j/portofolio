# Portofolio Profesional

Website pengunjung dengan slider produk dan panel modal, serta admin yang mengelola isi dari MySQL atau MariaDB. Tampilan pengunjung mengikuti beranda referensi terbaru. Situs publik dan panel admin memakai tema terang dengan satu palet warna bersama.

## Persyaratan

- Build lokal dengan Node.js 22.18+ dan npm. Paket cPanel dibuat dengan perintah `zip`.
- Hosting dengan domain atau subdomain yang menunjuk ke document root khusus, Apache dan `mod_rewrite`, PHP 8.2+ dengan PDO MySQL, mbstring, fileinfo, session, dan GD yang mendukung PNG, JPEG, dan WebP.
- MySQL 8.0+ atau MariaDB 10.6+. Database aplikasi menggunakan InnoDB dan UTF-8. Siapkan direktori privat di luar document root yang dapat ditulis PHP.
- Untuk file 5 MB, atur `upload_max_filesize=5M`, `post_max_size=8M` atau lebih, dan `memory_limit` minimal 128 MB. Aktifkan HTTPS.

## Menjalankan secara lokal

Dari root proyek:

```sh
npm ci
npm run typecheck
npm run lint
npm test
npm run build
```

Buat database kosong dan impor `backend/migrations/001-initial.sql`. Salin `backend/config/config.example.php` ke lokasi di luar `out/`, isi kredensial MySQL dan path absolut direktori media lokal, lalu beri akses pada pengguna yang menjalankan PHP. Gunakan `secure_cookies => false` hanya untuk HTTP loopback. Jalankan:

```sh
export PORTFOLIO_CONFIG=/path/private/portfolio-config.php
php backend/tools/create-admin.php
php -S 127.0.0.1:8080 -t out backend/tools/router.php
```

Buka `http://127.0.0.1:8080/` dan `http://127.0.0.1:8080/admin/login/`. Gunakan `npm run build` lagi sesudah perubahan kode frontend. Pada instalasi kosong, isi profil dan katalog lewat admin. Pengaturan WA dan testimoni dimulai kosong.

Untuk pratinjau lokal dengan gambar contoh dan dua item per kategori, jalankan `php backend/tools/seed-demo.php --contoh` sebelum mengisi katalog atau profil sungguhan. Seed menandai brand sebagai **Contoh**, memasang enam produk/layanan yang bisa diedit, dan memasukkan empat slide. Foto contoh adalah potret sintetis, sedangkan kontak dan testimoni tetap kosong. Saat API gagal dan dataset nyata belum tersedia, tombol **Lihat contoh** memungkinkan pengguna memilih pratinjau lokal yang diberi label.

## Deployment ke shared hosting cPanel

1. Jalankan `npm run build`, lalu `npm run package:cpanel`. Periksa `out/index.html`, `out/admin/index.html`, dan `out/admin/login/index.html`. Static export memakai direktori per rute. [Dokumentasi Next.js](https://nextjs.org/docs/app/guides/static-exports)
2. Pilih PHP untuk domain lewat **MultiPHP Manager**. Pastikan sertifikat domain valid di **SSL/TLS Status** dan arahkan HTTP ke HTTPS di cPanel atau konfigurasi domain. [MultiPHP Manager](https://docs.cpanel.net/cpanel/software/multiphp-manager-for-cpanel/), [SSL/TLS Status](https://docs.cpanel.net/cpanel/security/ssl-tls-status/)
3. Buat database dan pengguna pada **Database Wizard**. Impor `private-files/001-initial.sql` ke database kosong lewat phpMyAdmin. DSN harus memakai nama database dan username lengkap sebagaimana ditampilkan cPanel. Gunakan hak baca/tulis yang diperlukan pada database proyek. [Database Wizard](https://docs.cpanel.net/cpanel/databases/database-wizard/)
4. Ekstrak ZIP lewat **File Manager**. Pindahkan **isi** direktori `public_html/` ke document root domain, termasuk `_next/`, `api/`, dan kedua `.htaccess`. Tempatkan `private-files/` di luar document root. Jika root domain sudah berisi aplikasi lain, gunakan subdomain dengan root sendiri. Rute frontend dan API menggunakan path absolut dari root domain. [File Manager](https://docs.cpanel.net/cpanel/files/file-manager/)
5. Salin `portfolio-config.example.php` menjadi `portfolio-config.php` di direktori **tepat satu tingkat di atas** document root (misalnya `/home/akun/portfolio-config.php` untuk `/home/akun/public_html`). Alternatifnya, set `PORTFOLIO_CONFIG` ke path absolut lewat environment PHP. Isi DSN, user, password, dan `storage_dir`. Pertahankan `secure_cookies => true`. Atur file privat dan direktori agar hanya akun dan proses PHP yang dapat mengaksesnya, misalnya `0600` dan `0700` saat PHP berjalan sebagai akun yang sama.
6. Buat admin pertama dari cPanel Terminal atau SSH. File CLI berada di luar document root. Ganti path sesuai domain:

   ```sh
   PORTFOLIO_API_DIR=/home/akun/public_html/api php /home/akun/private-files/create-admin.php
   ```

   Masukkan username, email, dan kata sandi unik saat diminta. Setup CLI dan setup HTTPS menolak pembuatan admin berikutnya setelah admin pertama tersedia.

   **Jika Terminal/SSH tidak tersedia**, buat token minimal 32 byte dengan CSPRNG di mesin lokal dan simpan hanya hash SHA-256-nya pada `setup_token_hash`. Dari mesin lokal, buat file JSON sementara berizin 0600 berisi atribut `token`, `username`, `email`, dan `password`. Kirim sebagai JSON melalui HTTPS ke endpoint satu kali:

   ```sh
   curl --fail-with-body -H 'Content-Type: application/json' \
     --data-binary @/path/private/setup-request.json \
     https://domain-anda.example/api/setup/first-admin
   ```

   Respons sukses berisi `created: true`. Kosongkan `setup_token_hash` dan hapus file permintaan setelah berhasil. Endpoint mengharuskan HTTPS terlihat oleh PHP. Jika hosting memakai proxy yang tidak meneruskan status TLS ke PHP, gunakan jalur CLI dan biarkan endpoint setup nonaktif.
7. Buka situs dan masuk ke admin. Unggah foto PNG profil, isi identitas dan kontak, tambah produk, lalu pilih slide. Gunakan nomor WhatsApp internasional tanpa tanda tambah atau spasi. Terbitkan testimoni yang telah diverifikasi. Ganti aset contoh bila seed digunakan.

### Smoke test dan pemeliharaan

- Buka `/`, `/admin/login/`, `/admin/`, dan `/api/public/portfolio` melalui HTTPS. Pastikan endpoint publik memberi JSON dan akses `/api/admin/dashboard` tanpa sesi menghasilkan 401.
- Masuk, unggah gambar, buat produk berstatus draf, lalu pastikan produk belum muncul di katalog. Terbitkan, masukkan ke Slider Unggulan, dan muat ulang beranda. Verifikasi gambar serta URL WhatsApp. Uji logout dan akses ulang admin.
- Rilis frontend berikutnya cukup menyalin isi `out/`. Pertahankan API, folder media privat, database, konfigurasi, dan aturan hosting yang sudah dipasang. Cadangkan database dan folder media pada waktu yang berdekatan agar referensinya konsisten. Simpan cadangan di lokasi privat dan uji pemulihan.
- Untuk mengganti tema situs publik dan panel admin, buka **Pengaturan → Tema Warna**, pilih Biru Royal, Biru Slate, atau Biru Langit, lalu simpan.
- API memakai `Cache-Control: no-store`. Setelah menyimpan perubahan admin, muat ulang tab pengunjung yang sudah terbuka. File media yang diganti mendapat URL baru. Form kontak membuka WhatsApp dengan pesan terisi untuk dikirim pengguna.
- Untuk potret, unggah PNG transparan dari **Galeri / Media** atau pemilih gambar di **Profil & Identitas**. File `public/profile.png` hanya untuk pratinjau contoh. Logo dipilih di Pengaturan. Judul dan deskripsi SEO admin diterapkan saat browser memuat data. Metadata HTML mentah untuk crawler non-JavaScript berasal dari `src/app/layout.tsx` saat export, sehingga perubahan metadata HTML mentah memerlukan build frontend.

## Database dan API

| Tabel | Isi |
| --- | --- |
| `admins` | Akun admin, hash kata sandi, versi sesi |
| `items` | Katalog fisik, digital, dan jasa dengan status publikasi |
| `featured` | Urutan dan status slide, terhubung ke item |
| `profile`, `settings` | Profil, kontak, tema, logo, dan interval slider |
| `testimonials` | Ulasan dan status publikasi |
| `media` | Metadata dan kunci gambar di direktori privat |
| `audit_log`, `login_limits` | Riwayat perubahan dan pembatasan login |

Apache mengarahkan `/api/*` ke `api/index.php`. Respons sukses berupa `{"data":...}` dan kegagalan berupa `{"error":{"code":"...","message":"..."}}`.

| Rute | Metode |
| --- | --- |
| `/api/public/portfolio`, `/api/public/theme`, `/api/media/{id}/{file_key}` | GET |
| `/api/auth/session` | GET |
| `/api/auth/login`, `/api/auth/logout` | POST |
| `/api/admin/items`, `/api/admin/testimonials` | GET, POST; tambah `/{id}` untuk GET, PUT, DELETE |
| `/api/admin/profile`, `/api/admin/settings`, `/api/admin/featured` | GET, PUT |
| `/api/admin/media` | GET, POST multipart (`file`, `alt`); tambah `/{id}` untuk POST penggantian atau DELETE |
| `/api/admin/dashboard`, `/api/admin/audit` | GET |
| `/api/admin/password` | POST |

Gunakan token dari sesi/login sebagai header `X-CSRF-Token` pada mutasi dan kirim cookie sesi dari origin yang sama. Sesi admin kedaluwarsa setelah 30 menit tanpa aktivitas atau maksimal 12 jam. Mengubah kata sandi memutus sesi lain. Media hanya disajikan oleh PHP. File sumber disimpan di luar webroot setelah validasi dan pengodean ulang, termasuk alpha untuk PNG.

## Tes integrasi dan browser

Jalankan terhadap instalasi uji dengan admin berusername `qaadmin` dan seed contoh. Simpan kata sandi uji dalam file privat. Tes mengubah pengaturan dan membuat konten sementara di database uji.

```sh
export PORTFOLIO_TEST_URL=http://127.0.0.1:8080
export PORTFOLIO_TEST_PASSWORD_FILE=/path/private/test-password
npm run test:api
npx playwright install chromium
npm run test:e2e
```

Tes browser memakai enam ukuran viewport yang diminta dalam spesifikasi. Tangkapan layar tersedia di `test-results/` atau lokasi `PORTFOLIO_SCREENSHOT_DIR`. Atur `PORTFOLIO_CHROME_CHANNEL=chrome` jika memakai Chrome terpasang. API dan halaman login tanpa konfigurasi juga dapat diperiksa dengan menjalankan router tanpa `PORTFOLIO_CONFIG`.

### Detail karya dan link iklan

Untuk database yang sudah dipasang sebelum fitur detail karya, cadangkan data lalu impor `private-files/002-upgrade-item-details.sql` satu kali sebelum mengganti file aplikasi. Instalasi baru cukup memakai `001-initial.sql`.

Di editor produk atau layanan, pilih foto galeri, cara pemesanan, harga diskon, teknologi, dan akun demo. QRIS menggunakan gambar yang diunggah sendiri dan pembayaran diperiksa secara manual. Akun demo terlihat oleh pengunjung. Produk yang sudah terbit memiliki link `/?iklan=ID` di editor untuk membuka detail langsung.

### Sumopod Managed Payment

Aktifkan ekstensi PHP cURL. Isi `payment_encryption_key` dengan kunci acak privat minimal 32 karakter di `portfolio-config.php`. Buka Admin → Pembayaran untuk menyimpan API key, webhook token, URL HTTPS dan status. Kredensial disimpan dengan enkripsi AES-256-GCM. Daftarkan `https://domain-anda/api/payments/sumopod/webhook` pada Managed Payment → Settings → Webhook dengan token yang sama. Verifikasi menggunakan Save & Test. Matikan Charge fee to customer di dashboard jika harga yang ditampilkan harus sama dengan tagihan. Pilih Bayar QRIS Sumopod pada editor produk. Status transaksi tersedia di Pembayaran.

Untuk database lama, cadangkan database lalu impor `003-sumopod.sql` satu kali. Instalasi baru menggunakan 001. Integrasi ini mendukung sandbox. Mode live memerlukan verifikasi akses dan endpoint live dari Sumopod. Webhook membutuhkan domain publik HTTPS. Transaksi berstatus review perlu diperiksa di dashboard Sumopod sebelum pelanggan mencoba lagi.

Untuk database sebelum pengaturan admin Sumopod, impor `004-payment-settings.sql` satu kali.

Untuk database yang sudah terpasang sebelum fitur bahasa Inggris, impor `005-english-content.sql` satu kali. Pada pemasangan baru, struktur ini sudah ada di `001-initial.sql`.

Pengunjung bisa memilih **ID** atau **EN** dari beranda dan setiap panel publik. Pilihan disimpan di browser dan tautan dapat membawa pilihan melalui `?lang=en`. Terjemahan konten dapat diisi di admin pada bagian **Terjemahan Inggris (opsional)** di Profil, Pengaturan Website, Produk/Layanan, dan Testimoni. Teks alternatif gambar bisa diisi di Galeri Media. Kolom Inggris yang kosong mengikuti isi bahasa Indonesia.

## Deployment di Vercel

Impor repository dari GitHub dan gunakan `main` sebagai Production Branch. Konfigurasi `vercel.json` memilih Singapura (`sin1`) untuk fungsi Vercel dan membangun versi statis. File statis disajikan melalui jaringan Vercel.

Konten publik Vercel berasal dari `public/portfolio-content/index.json` dan gambar di direktori yang sama. Perbarui snapshot dan push ke `main` untuk merilis perubahan konten. Mode ini mendukung katalog dan galeri publik. Admin, pembayaran, dan penyimpanan perubahan dari browser memerlukan backend PHP/MySQL.

## Akun demo langsung atau via email

Untuk database yang sudah terpasang, impor `006-demo-access.sql`. Instalasi baru sudah memakai skema ini melalui `001-initial.sql`.

Di admin **Produk & Karya**, buka bagian **Teknologi dan demo**. Masukkan URL HTTPS, isi akun utama bila diperlukan, dan gunakan **Tambah akun demo** untuk menambahkan peran lain. Pilih **Tampilkan langsung** untuk menampilkan akses di detail proyek atau **Kirim via email** untuk mengirim link dan semua akun proyek yang dipilih. Gunakan akun pengujian dengan akses terbatas.

Mode email memerlukan backend PHP/MySQL aktif dan alamat pengirim yang disetujui hosting pada `demo_mail_from` di konfigurasi privat. PHP `mail()` memakai sistem pengiriman hosting. Uji pesan ke kotak masuk yang Anda kuasai karena status diterima server email belum menjamin pesan tiba di kotak masuk. Admin dapat melihat 100 permintaan terakhir melalui **Permintaan Demo**.

Build statis saat ini memakai snapshot publik. Untuk mengaktifkan fitur di hosting, pasang backend dan migrasi, siapkan pengirim email, lalu jalankan build tanpa `NEXT_PUBLIC_PORTFOLIO_STATIC=true` pada hosting tersebut. Simpan link dan kredensial mode email di database backend.

Workflow ICON juga dapat menerbitkan API PHP. Atur variabel repository GitHub Actions `ICON_BACKEND_ENABLED=true` setelah database, skema, konfigurasi privat, dan penyimpanan siap. Untuk versi statis, biarkan variabel kosong. Migrasi database dijalankan terpisah dari unggah file.

### Login admin dengan Google

Buat OAuth Client bertipe Web application di Google Cloud dan daftarkan redirect URI
`https://premiumweb.my.id/api/auth/google/callback`. Buka Admin → Pengaturan → SSO Google, isi Client ID dan Client Secret, lalu aktifkan login Google. PHP memerlukan ekstensi cURL.
Jika aplikasi Google masih dalam mode Testing, tambahkan akun Gmail admin sebagai
test user. Tombol Google muncul sesudah konfigurasi lengkap. Email Gmail yang
terverifikasi harus cocok dengan admin aktif yang sudah terdaftar. Form kata sandi
tetap tersedia.

### Pengiriman produk digital

Impor `backend/migrations/007-digital-delivery.sql` ke MySQL hosting. Tambahkan
`delivery_mail.from` dan `delivery_mail.api_key` pada konfigurasi PHP privat.
Gunakan alamat pengirim yang sudah diotorisasi oleh Resend. Kredensial pengiriman
harus berada di luar document root dan repositori.

Di **Admin → Pembayaran → Pengiriman produk digital**, pilih produk dan simpan
link HTTPS serta pesan email. Pastikan metode pembayaran produk adalah **QRIS
Sumopod** atau **QRIS manual**. Checkout meminta email pelanggan untuk produk
yang memiliki konfigurasi pengiriman.

Untuk Sumopod, webhook pembayaran yang berhasil memicu email otomatis.
Integrasi Sumopod saat ini berjalan dalam mode sandbox. Untuk QRIS manual,
cocokkan referensi dan jumlah dengan transaksi masuk sebelum menekan
**Verifikasi dan kirim**. Gunakan satu transaksi masuk untuk satu pesanan.
Jika layanan email gagal, tombol **Kirim ulang** tersedia untuk pesanan lunas.
Status email diterima layanan berarti API penyedia sudah menerima pesan.
