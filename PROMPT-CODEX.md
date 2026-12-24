# Prompt utama untuk Codex — Portofolio + Admin Light Edition

Bertindak sebagai senior full-stack engineer dan UI/UX developer. Bangun atau revisi proyek portofolio hingga berfungsi, mengikuti `README-CODEX.md` dan seluruh gambar dalam `references/`. Periksa workspace dahulu; jangan menghapus pekerjaan yang sudah ada tanpa alasan. Jangan berhenti pada rencana. Seluruh UI menggunakan bahasa Indonesia.

## 1. Visual wajib
- Gunakan `references/public/01-beranda.png` sebagai master visual pengunjung: off-white, soft slate/sky blue, royal blue, teks navy, panel solid matte/satin, bevel dan shadow lembut. Tidak ada glassmorphism, backdrop blur, neon, pink, magenta, ungu atau ornamen metalik berlebihan.
- Gunakan `references/admin/00-overview-admin.png` sebagai master visual admin: off-white/light gray, sidebar terang, navy untuk teks, amber gold sebagai aksen utama, steel blue sebagai sekunder. Tabel dan form jelas; tidak perlu animasi dekoratif.
- Jangan jadikan screenshot sebagai background pengganti UI. Bangun komponen HTML/CSS nyata, responsif dan interaktif. Pakai satu foto profil yang konsisten, bukan identitas yang berbeda pada setiap mockup.
- Nama, nomor, harga dan testimoni pada gambar adalah dummy. Jangan gunakan kontak tersebut sebagai nomor sungguhan; gunakan konfigurasi yang mudah diganti. Jangan menayangkan testimoni fiktif sebagai asli; beri label contoh atau jangan publikasi hingga diverifikasi.

## 2. Stack dan struktur
Next.js 15+ App Router, React 19, TypeScript, Tailwind CSS v4, Framer Motion (`npm install framer-motion lucide-react`), Lucide React. Gunakan komponen modular, clean code, data bertipe dan API client reusable. Contoh struktur:
```
src/app/{page.tsx,layout.tsx,globals.css,admin/...}
src/components/{background,hero,slider,dock,modals,admin,ui}/
src/data/portfolioData.ts
src/lib/{api,whatsapp,validation}/
public/{profile.png,images/}
backend/{api,config,migrations}/
references/{public,admin}/
```
Gunakan `src/data/portfolioData.ts` untuk seed/fallback/demo, bukan sumber data produksi yang menghalangi perubahan admin. Pisahkan data contoh dan data produksi; bila API gagal, tampilkan status yang jelas alih-alih menganggap data demo sebagai data aktual.

## 3. Beranda (prioritas utama)
Desktop single screen, tanpa scroll vertikal pada viewport yang memadai. Dua kolom utama: sekitar 60% slider produk unggulan kiri dan 40% foto PNG kanan. Tidak boleh ada kolom ketiga, blok intro, slogan, headline perkenalan atau paragraf yang menyempitkan slider. Judul Produk Unggulan dan deskripsi satu baris sesuai master referensi boleh ada. Header ringkas; dock di bawah. Gunakan ruang kosong yang cukup.
Slider coverflow: satu kartu utama dengan preview kartu sebelah, tab Semua, Produk Fisik, Produk Digital, Jasa dengan layoutId indicator, drag/swipe, panah, dots sesuai jumlah item, autoplay yang pause saat hover, fokus, atau tab tidak aktif; manual navigation accessible. Produk berisi gambar, badge, judul, deskripsi, harga dan CTA `Pesan via WhatsApp` dengan pesan otomatis ter-encode. Tilt lembut maksimum sekitar 4–6 derajat dan nonaktif pada touch/reduced motion.
Profil memakai `/profile.png` (file dalam public/), floating ringan, cursor parallax, realistic soft drop-shadow, rim light putih/biru lembut, shimmer dibatasi pada siluet. Jika gambar kosong gunakan placeholder dan jangan tampilkan broken image.
Background opak off-white dengan wave/topography lines biru muda yang lembut, beberapa bentuk geometris solid, cursor spotlight menggunakan useMotionValue/useSpring, tanpa animasi filter berat. Desktop gunakan transform/opacity untuk animasi; target 60fps, bukan jaminan setiap perangkat.
Dock: Beranda, Tentang Saya, Katalog Karya, Layanan Jasa, Testimoni, Kontak. Lucide icons, keycap 3D solid, soft shadow, royal blue active state, spring hover dan tooltip, press scale .92. Mobile dock ringkas dan safe-area aware.

## 4. Panel pengunjung
Gunakan 02–06 di references/public. Solid modal/drawer menggunakan AnimatePresence dan stagger, tanpa reload. Escape/close jelas, focus management, dialog semantics, pengembalian fokus, scroll internal jika konten panjang. Dock aktif tetap terlihat dan dapat berpindah panel.
- Tentang Saya: profil, skill, pengalaman dan info yang dapat diedit.
- Katalog: grid, search, filter kategori, detail, WhatsApp, empty/loading/error state. Minimal dua fisik (kaos, topi), dua digital (template desain, UI kit), dua jasa (website, branding). Contoh layanan tambahan opsional; data konsisten di slider, katalog dan admin.
- Layanan: gambar, cakupan, harga mulai, CTA konsultasi.
- Testimoni: kartu avatar, rating dan ulasan; hanya terbitkan data nyata pada production.
- Kontak: nama, email, pilihan kebutuhan dan pesan, validasi; buka `https://wa.me/<nomor>?text=<pesan-ter-encode>` tanpa mengklaim pesan sudah terkirim. Gunakan nomor internasional tanpa plus atau spasi.
Responsive: tablet dan mobile boleh scroll agar konten tidak terpotong. Uji 1920x1080, 1440x900, 1280x720, 768x1024, 390x844, 360x800. Ukuran target sentuh sekitar 44px; keyboard, visible focus dan kontras memadai; prefers-reduced-motion.

## 5. Admin panel nyata (bukan sekadar mockup)
Route statis `/admin/` dan `/admin/login/`. Jika backend belum dikonfigurasi, tampilkan pesan setup, bukan login palsu. Sidebar responsif, topbar ringkas, breadcrumb, tabel dengan pencarian/filter/pagination, form tambah/edit, konfirmasi hapus, loading/error/empty state, notifikasi sukses hanya sesudah API mengonfirmasi, dan link Lihat Website. Gunakan overview admin untuk style; potongan 02–04 sebagai contoh detail. Halaman tanpa screenshot harus mengikuti sistem desain yang sama.
- Login: email/username, password, show password, error yang aman, logout, session expiry.
- Dashboard: hitung produk, kategori, jasa, testimoni dari database; grafik berdasarkan data aktual atau hilangkan jika tidak ada historinya. Aksi cepat tambah produk/jasa/testimoni/upload.
- Profil & identitas: nama, deskripsi, foto PNG, skill, pengalaman, tautan sosial.
- Produk fisik/digital/jasa: CRUD bersama, kategori, harga IDR, deskripsi, gambar, status draft/published, detail layanan. Validasi server-side.
- Slider unggulan: pilih item, ubah urutan drag/reorder dan status aktif, interval autoplay.
- Testimoni: CRUD nama, peran, avatar, rating 1–5, ulasan, status publikasi.
- Media: upload PNG/JPEG/WebP, preview, ukuran, ganti/hapus dengan pemeriksaan penggunaan, alt text. PNG profil mempertahankan transparansi.
- Pengaturan website: nama brand, logo, nomor WhatsApp, email, sosial, SEO, pengaturan animasi dan warna terbatas pada tema terang.
- Keamanan: perubahan password dengan verifikasi password lama, logout, dan audit log untuk perubahan konten penting. Tidak ada kredensial hard-coded.

## 6. Backend cPanel
Next.js static export tidak punya server runtime; buat backend REST PHP yang kompatibel dengan shared hosting dan MySQL/MariaDB, same-origin `/api/`, PDO prepared statements, migration SQL dan dokumentasi konfigurasi. Hindari API routes Next.js, Server Actions dan SSR dinamis. Data publik diambil client-side dari endpoint public read-only (mis. `/api/public/portfolio`); semua mutasi memerlukan autentikasi dan otorisasi server-side. Data yang dipublikasikan admin tampil tanpa rebuild dengan fetch/caching yang sesuai. Gunakan cache invalidation atau refresh yang terdokumentasi.
- Endpoint login/logout/session dan CRUD admin, upload, pengaturan, reorder; gunakan routing PHP yang didokumentasikan dan bisa dipakai pada Apache/cPanel.
- Password hashing `password_hash`/`password_verify`, session ID regeneration, cookies Secure/HttpOnly/SameSite, CSRF protection pada mutasi, rate limit login, authorization tiap endpoint, input validation, output escaping, no leaking stack traces.
- Upload validasi MIME aktual, ukuran dan dimensi, ekstensi allowlist, nama random, larang eksekusi PHP pada folder upload; jangan menerima SVG/script tanpa sanitasi. Gunakan query parameterized, foreign key bila sesuai dan transaksi untuk reorder. Jangan simpan kredensial di repo, folder out atau public_html; konfigurasi di luar webroot.
- Buat admin pertama melalui script/setup yang aman dan nonaktifkan setelah digunakan. Jangan hardcode password demo. Frontend route guard hanya UX, bukan mekanisme keamanan.

## 7. Build dan deployment
`next.config.ts` wajib:
```ts
import type { NextConfig } from 'next';
const nextConfig: NextConfig = { output: 'export', images: { unoptimized: true }, trailingSlash: true };
export default nextConfig;
```
Gunakan asset lokal yang dioptimasi dan jangan depend pada font remote saat build jika dapat dihindari. Tidak menggunakan fitur dinamis yang menggagalkan export. Jalankan install, typecheck, lint (ESLint CLI sesuai versi), tests, `npm run build`, verifikasi `out/index.html` dan `out/admin/index.html`. Uji API lokal menggunakan PHP + MySQL jika tersedia; jika tidak, dokumentasikan yang belum diuji, jangan klaim lulus. Uji visual browser bila lingkungan mendukung; perbaiki layout berdasarkan master gambar. Berikan README instalasi, penggantian gambar, skema database, setup admin, environment, cara deploy isi `out/` ke `public_html/`, API ke `/api/`, upload persistence, backup, SSL dan smoke test.

Mulai dari audit workspace dan referensi, implementasikan foundation, hero, dock, panel publik, admin dan backend, integrasi dan pengujian. Prioritas: beranda sesuai gambar yang sudah dipilih; tidak ada intro sempit. Jangan berhenti hanya pada rencana atau desain statis. Laporkan pemeriksaan yang benar-benar dijalankan serta keterbatasan yang tersisa.
