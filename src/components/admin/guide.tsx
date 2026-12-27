'use client';

import { useState } from 'react';

const tabs = ['Ringkasan', 'Tutorial', 'Penjelasan'] as const;

const overview = [
  ['Produk & Karya', 'Tambah, edit, atau salin produk dan tentukan tempat tampilnya.', 'items'],
  ['Slider Unggulan', 'Atur susunan produk di beranda.', 'featured'],
  ['Galeri / Media', 'Unggah, potong, dan kelola gambar.', 'media'],
  ['Pembayaran', 'Kelola QRIS, transaksi, dan pengiriman produk digital.', 'payments'],
  ['Permintaan Demo', 'Lihat riwayat permintaan akun demo lewat email.', 'demoRequests'],
  ['Statistik Pengunjung', 'Lihat kunjungan dan gunakan filter tanggal.', 'visitors'],
  ['Profil & Identitas', 'Perbarui foto dan informasi pemilik portofolio.', 'profile'],
  ['Pengaturan', 'Ubah identitas dan tampilan website.', 'settings'],
  ['Keamanan', 'Kelola akun admin dan riwayat perubahan.', 'security'],
] as const;

const tutorials = [
  ['Tambah atau salin produk', [
    'Buka Produk & Karya. Klik Tambah produk atau ikon Salin di baris produk yang sudah ada.',
    'Lengkapi nama, kategori, deskripsi, harga, dan gambar. Hasil salinan dibuka langsung sebagai draf.',
    'Di Penempatan dan urutan, aktifkan Slider Utama atau Katalog sesuai kebutuhan. Ubah status menjadi Terbit, lalu simpan.',
  ]],
  ['Atur urutan produk', [
    'Di formulir produk, isi Urutan slider untuk memilih posisi di beranda. Gunakan 1 untuk posisi pertama atau 0 untuk mengikuti posisi saat ini.',
    'Di Urutan katalog, angka kecil tampil lebih dulu. Gunakan 0 untuk mengikuti urutan bawaan.',
    'Buka Slider Unggulan untuk melihat dan mengatur susunan slide bersama-sama.',
  ]],
  ['Crop gambar', [
    'Klik Crop foto pada produk atau ikon Crop di Galeri / Media.',
    'Pilih rasio. Untuk rasio Bebas, tarik sudut kanan bawah untuk mengubah ukuran, lalu seret bagian dalam bingkai untuk memindahkannya.',
    'Pilih Terapkan ke gambar yang dipakai untuk memperbarui semua pemakaian, atau Simpan sebagai media baru untuk membuat salinan.',
  ]],
  ['Bagikan akun demo', [
    'Di produk, isi tautan demo dan akun uji yang boleh dibagikan.',
    'Pilih tampil langsung atau kirim melalui email, lalu simpan.',
    'Untuk mode email, cek riwayat permintaan di menu Permintaan Demo.',
  ]],
  ['Atur pengiriman produk digital', [
    'Buka Pembayaran dan isi tautan produk serta pesan yang akan diterima pembeli.',
    'Gunakan Sumopod untuk QRIS otomatis, atau verifikasi transaksi manual dari admin.',
    'Cek status pengiriman email pada daftar transaksi.',
  ]],
  ['Cek statistik pengunjung', [
    'Buka Statistik Pengunjung. Jika diminta, aktifkan pencatatan terlebih dahulu.',
    'Pilih rentang waktu cepat atau masukkan tanggal awal dan akhir, lalu klik Terapkan filter.',
    'Lihat IP, negara, perangkat, dan waktu kunjungan pada daftar.',
  ]],
] as const;

const explanations = [
  ['Draf dan Terbit', 'Draf tersimpan di admin. Produk berstatus Terbit dapat muncul di website sesuai pilihan penempatannya.'],
  ['Slider dan Katalog', 'Slider menampilkan produk unggulan di beranda. Katalog menyediakan daftar yang bisa dicari dan difilter. Saklar keduanya diatur secara terpisah.'],
  ['Konsultasi harga', 'Opsi Sembunyikan harga mengarahkan pengunjung ke konsultasi. Isi nomor dan pesan WhatsApp sesuai kebutuhan produk.'],
  ['Gambar bersama', 'Produk dan galeri dapat memakai file media yang sama. Terapkan Crop memperbarui file di semua tempat yang memakainya.'],
  ['Akun demo dan tautan produk', 'Akun demo memberi akses untuk mencoba aplikasi. Tautan produk digital dikirim melalui email setelah pembayaran dikonfirmasi.'],
  ['Data pengunjung', 'Waktu kunjungan ditampilkan dalam WIB di admin. Negara dan jenis perangkat merupakan perkiraan berdasarkan informasi yang tersedia.'],
] as const;

export function AdminGuide() {
  const [active, setActive] = useState(0);

  return <section className="admin-card manager admin-guide">
    <div className="guide-tabs" role="tablist" aria-label="Panduan admin">
      {tabs.map((tab, index) => <button key={tab} type="button" role="tab" id={'guide-tab-' + index}
        aria-selected={active === index} aria-controls="guide-panel" tabIndex={active === index ? 0 : -1}
        className={'admin-button ' + (active === index ? 'primary' : 'plain')} onClick={() => setActive(index)}
        onKeyDown={event => {
          const directions = { ArrowLeft: (index + 2) % 3, ArrowRight: (index + 1) % 3, Home: 0, End: 2 };
          if (!Object.hasOwn(directions, event.key)) return;
          const next = directions[event.key as keyof typeof directions];
          event.preventDefault();
          setActive(next);
          document.getElementById('guide-tab-' + next)?.focus();
        }}>{tab}</button>)}
    </div>
    <div id="guide-panel" role="tabpanel" aria-labelledby={'guide-tab-' + active} tabIndex={0}>
      {active === 0 && <ul className="guide-overview">
        {overview.map(([title, description, section]) => <li key={section}>
          <a href={'#' + section}>{title}</a><p>{description}</p>
        </li>)}
      </ul>}
      {active === 1 && tutorials.map(([title, steps]) => <details key={title}>
        <summary>{title}</summary>
        <ol>{steps.map(step => <li key={step}>{step}</li>)}</ol>
      </details>)}
      {active === 2 && <dl>{explanations.map(([title, description]) => <div key={title}>
        <dt>{title}</dt><dd>{description}</dd>
      </div>)}</dl>}
    </div>
  </section>;
}
