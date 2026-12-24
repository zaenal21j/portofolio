# Portofolio Profesional — Final Light Edition

Paket referensi desain pengunjung + admin untuk Codex. Bukan source code atau build aplikasi. Semua gambar adalah mockup; nama, kontak, harga, statistik, foto dan testimoni hanya contoh, bukan informasi faktual tentang pemilik atau klien.

## Mulai
1. Ekstrak ZIP ke folder proyek, pertahankan struktur `references/`.
2. Buka folder tersebut di Codex. Jika proyek lama sudah ada, gunakan folder yang sama dan pertahankan source code yang masih relevan.
3. Kirim seluruh isi `PROMPT-CODEX.md` ke Codex dan minta membaca berkas ini serta referensi gambar.
4. Evaluasi Beranda lebih dulu; sesudah cocok, lanjutkan seluruh modal, admin dan build.

## Prioritas referensi
- `references/public/01-beranda.png`: master visual pengunjung yang sudah dipilih. Dua kolom saja, slider di kiri dan profil di kanan; tidak ada intro, slogan atau headline perkenalan yang memakan ruang. Judul Produk Unggulan boleh ada.
- `references/public/00-overview-modal.png` dan 02–06: acuan modal lainnya, berasal dari satu kolase yang dipotong menjadi gambar terpisah. Resolusi asli lebih rendah dari Beranda; jangan menganggapnya detail pixel-perfect.
- `references/admin/00-overview-admin.png` dan 01–04: acuan dashboard dan contoh CRUD tema terang; tiga contoh CRUD merupakan potongan gambar overview, bukan halaman HD independen.
- Tampilan login, media, profil, slider, pengaturan dan keamanan admin belum mempunyai gambar khusus; gunakan spesifikasi di prompt dengan gaya admin yang sama.
- Abaikan semua mockup gelap/neon lama. Jika ada konflik, beranda terbaru menentukan gaya pengunjung; overview admin menentukan gaya admin; prompt menentukan perilaku dan arsitektur.

## Design tokens (nilai usulan, bukan sampling warna eksak)
| Token | Pengunjung | Admin |
|---|---|---|
| Background | #EEF4FC | #F6F8FA |
| Surface | #F8FAFC | #FFFFFF |
| Text | #102340 | #102340 |
| Muted text | #475569 | #475569 |
| Border | #D7E2F0 | #DCE3EB |
| Primary | #2563EB | #B7791F |
| Secondary | #DCEBFC | #365D79 |
| Active text | #FFFFFF | #FFFFFF atau #102340 sesuai kontras |
| Success | #15803D | #15803D |

Solid matte/satin; soft bevel dan shadow yang realistis, radius 16–24px untuk kartu, 12–18px tombol, dekorasi wave biru minimal. Gunakan gradient lembut hanya untuk pencahayaan dan kedalaman pada permukaan yang tetap opak; tanpa neon, transparansi kaca, pink, magenta, ungu, atau glow berlebihan. Font sans-serif modern (mis. system stack atau font lokal berlisensi). Foto PNG transparan hanya latar gambar, bukan kartu.

## Deployment
Frontend Next.js static export (`out/`) tetap statis. Admin yang benar-benar bisa menyimpan data membutuhkan backend PHP + MySQL/MariaDB yang terpisah; konfigurasi hosting harus mendukungnya. Upload isi `out/` ke `public_html/`, API PHP ke `public_html/api/`, dan konfigurasi rahasia di luar webroot. Jangan overwrite API atau upload saat update frontend. Gunakan HTTPS, instal skema database, buat admin pertama secara aman, lalu uji akses dan CRUD. Jangan pernah deploy kredensial contoh.
