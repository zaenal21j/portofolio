'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { ApiError, errorMessage } from './api';

export type Language = 'id' | 'en';

const english = {
  'Akun demo': 'Demo account',
  'Email untuk menerima akun demo': 'Email address for demo access',
  'Kirim akun demo lewat email': 'Email me the demo accounts',
  'Email akses demo sudah dikirim. Cek kotak masuk dan folder spam.': 'Demo access was sent. Check your inbox and spam folder.',
  'Beranda': 'Home',
  'Tentang Saya': 'About Me',
  'Katalog Karya': 'Portfolio',
  'Layanan Jasa': 'Services',
  'Testimoni': 'Testimonials',
  'Kontak': 'Contact',
  'Navigasi portofolio': 'Portfolio navigation',
  'Filter kategori': 'Category filter',
  'Semua': 'All',
  'Produk Fisik': 'Physical Products',
  'Produk Digital': 'Digital Products',
  'Jasa': 'Services',
  'karusel': 'carousel',
  'Produk Unggulan': 'Featured Products',
  'Pilihan terbaik dari koleksi produk, karya digital, dan layanan jasa saya.': 'Explore selected products, digital work, and professional services.',
  'Pilih': 'Select',
  'Detail': 'View',
  'dari': 'of',
  'Produk sebelumnya': 'Previous product',
  'Produk berikutnya': 'Next product',
  'Pilih slide': 'Select slide',
  'Memuat produk unggulan…': 'Loading featured products…',
  'Belum ada produk unggulan di kategori ini.': 'No featured products in this category yet.',
  'Buka Tentang Saya': 'Open About Me',
  'Foto profil belum tersedia': 'Profile photo unavailable',
  'Gambar belum tersedia': 'Image unavailable',
  'Portofolio Profesional': 'Professional Portfolio',
  'Pratinjau contoh': 'Sample preview',
  'Coba lagi': 'Try again',
  'Tutup contoh': 'Close preview',
  'Lihat contoh': 'View sample',
  'Nyalakan animasi': 'Resume animation',
  'Jeda animasi': 'Pause animation',
  'Detail Karya': 'Work Details',
  'Tutup panel': 'Close panel',
  'Konten pratinjau menggunakan data contoh.': 'This preview uses sample content.',
  'Memuat konten…': 'Loading content…',
  'Produk tidak ditemukan atau belum diterbitkan.': 'This product was not found or has not been published.',
  'Memuat produk…': 'Loading product…',
  'Koleksi produk fisik, karya digital, dan layanan jasa.': 'A collection of physical products, digital work, and professional services.',
  'Nama': 'Name',
  'Domisili': 'Based in',
  'Pengalaman': 'Experience',
  'Status': 'Availability',
  'Profil Singkat': 'Profile',
  'Keahlian': 'Skills',
  'Keahlian belum ditambahkan.': 'No skills have been added yet.',
  'Pengalaman belum ditambahkan.': 'No experience has been added yet.',
  'Cari produk, karya, atau layanan': 'Search products, work, or services',
  'Belum ada layanan yang dipublikasikan.': 'No services have been published yet.',
  'Tidak ada karya yang sesuai dengan pencarian Anda.': 'No results match your search.',
  'Tersalin': 'Copied',
  'Gagal menyalin': 'Could not copy',
  'Salin': 'Copy',
  'Kembali': 'Back',
  'Foto sebelumnya': 'Previous photo',
  'Foto berikutnya': 'Next photo',
  'Pilih foto galeri': 'Select a gallery photo',
  'Foto': 'Photo',
  'Teknologi yang digunakan': 'Technologies used',
  'Buka demo': 'Open demo',
  'Belum ada testimoni yang dipublikasikan.': 'No testimonials have been published yet.',
  'Lengkapi semua kolom. Pesan minimal 10 karakter.': 'Complete all fields. Your message must be at least 10 characters.',
  'Nomor WhatsApp belum tersedia.': 'The WhatsApp number is unavailable.',
  'Lanjutkan pengiriman pesan di WhatsApp.': 'Continue sending your message in WhatsApp.',
  'Kirim Pesan': 'Send a Message',
  'Nama Lengkap': 'Full Name',
  'Masukkan nama Anda': 'Enter your name',
  'Masukkan email Anda': 'Enter your email',
  'Pilih Kebutuhan': 'Select a Topic',
  'Pilih kebutuhan Anda': 'Choose a topic',
  'Lainnya': 'Other',
  'Pesan': 'Message',
  'Tulis pesan atau detail kebutuhan Anda…': 'Write your message or describe what you need…',
  'Buka WhatsApp': 'Open WhatsApp',
  'Informasi Kontak': 'Contact Information',
  'Lokasi': 'Location',
  'Informasi kontak belum ditambahkan.': 'Contact information has not been added yet.',
  'Media Sosial': 'Social Media',
  'Konsultasi harga': 'Request a quote',
  'Mulai': 'From',
  'Tutup gambar': 'Close image',
  'Perbesar foto galeri': 'Enlarge gallery photo',
  'Jeda otomatis': 'Pause slideshow',
  'Putar otomatis': 'Play slideshow',
  'Bayar dengan QRIS': 'Pay with QRIS',
  'Bayar QRIS': 'Pay via QRIS',
  'Bayar QRIS Sumopod': 'Pay via Sumopod QRIS',
  'Menyiapkan…': 'Preparing…',
  'Pembayaran sedang diperiksa. Hubungi pengelola sebelum mencoba lagi.': 'Your payment is under review. Contact the site owner before trying again.',
  'Status pembayaran': 'Payment Status',
  'Pembayaran berhasil': 'Payment successful',
  'Menunggu pembayaran': 'Awaiting payment',
  'Pembayaran gagal': 'Payment failed',
  'Pembayaran kedaluwarsa': 'Payment expired',
  'Pembayaran perlu diperiksa pengelola': 'Payment requires review',
  'Menyiapkan pembayaran': 'Preparing payment',
  'Memuat status…': 'Loading payment status…',
  'Kembali ke beranda': 'Back to home',
  'Konsultasi via WhatsApp': 'Consult via WhatsApp',
  'Pesan via WhatsApp': 'Order via WhatsApp',
  'Nomor WhatsApp belum diatur': 'The WhatsApp number has not been configured',
} as const;

export type Message = keyof typeof english;
const LanguageContext = createContext<Language>('id');
export const LanguageProvider = ({ language, children }: { language: Language; children: ReactNode }) =>
  <LanguageContext.Provider value={language}>{children}</LanguageContext.Provider>;

export function translate(language: Language, message: Message): string {
  return language === 'en' ? english[message] : message;
}

export function useLanguage() {
  const language = useContext(LanguageContext);
  return { language, t: (message: Message) => translate(language, message) };
}

export function publicError(error: unknown, language: Language) {
  if (language === 'id') return errorMessage(error);
  if (error instanceof ApiError) {
    if (error.code === 'NOT_FOUND') return 'The requested information could not be found.';
    if (error.code === 'PAYMENT_UNAVAILABLE') return 'This payment option is currently unavailable.';
    if (error.code === 'SETUP_REQUIRED') return 'The portfolio service has not been set up.';
    if (error.status === 429) return 'Too many requests. Please try again later.';
  }
  return 'Unable to complete the request. Please try again.';
}
