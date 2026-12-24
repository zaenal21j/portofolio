import type { Category, Item, Portfolio } from '@/lib/types';
import demoEnglish from './demo-english.json';

const examples: [keyof typeof demoEnglish.items, Category, number, string, string, string][] = [
  ['Kaos Premium Custom', 'physical', 99000, 'Kaos cotton combed yang nyaman dipakai dan tahan lama.', 'kaos', 'Pilihan ukuran S–XXL. Desain dapat disesuaikan.'],
  ['Paket Template Desain Grafis', 'digital', 149000, 'Kumpulan template desain profesional untuk kebutuhan promosi, bisnis, dan media sosial.', 'template', 'Template untuk feed, story, poster, dan promosi digital.'],
  ['Jasa Pembuatan Website', 'service', 2500000, 'Pembuatan website modern, responsif, dan profesional.', 'website', 'Konsultasi, desain responsif, pengembangan, dan panduan penggunaan.'],
  ['Topi Custom Bordir', 'physical', 85000, 'Topi berbahan twill dengan detail bordir sesuai desain Anda.', 'topi', 'Tali belakang dapat disetel. Tersedia pilihan warna dan posisi bordir.'],
  ['UI Kit Website Modern', 'digital', 199000, 'Komponen antarmuka untuk mempercepat pengerjaan desain website.', 'uikit', 'Komponen, pola halaman, dan panduan penggunaan dalam Figma.'],
  ['Jasa Desain Branding', 'service', 750000, 'Identitas visual untuk usaha, produk, dan media promosi.', 'branding', 'Logo, palet warna, tipografi, dan panduan identitas visual.'],
];

const items: Item[] = examples.map(([title, category, price, description, image, details], index) => ({
  id: index + 1, title, category, price, description, details, media_id: null, status: 'published', created_at: '',
  english: demoEnglish.items[title],
  image: { id: 0, url: '/images/' + image + '.webp', alt: title, alt_en: demoEnglish.items[title].title, mime: 'image/webp' },
}));

export const demoPortfolio: Portfolio = {
  settings: { brand: 'Portofolio Profesional', whatsapp: '', email: '', socials: {}, seo_title: '',
    seo_description: '', english: { brand: 'Professional Portfolio' }, animation: true, tone: 'royal', slider_interval: 6500, logo_id: null, logo: null },
  profile: { name: 'Kreator Digital', location: '', description: 'Desain grafis, pengembangan produk digital, dan pembuatan website.',
    experience: '3+ tahun', availability: 'Tersedia untuk proyek baru', skills: ['Desain Grafis', 'UI/UX Design', 'Pembuatan Website', 'Editing Konten'],
    history: [{ title: 'Freelance Creative Designer', period: '2022 – sekarang' }, { title: 'Web Developer Freelance', period: '2021 – 2022' }],
    english: { ...demoEnglish.profile, description: 'Graphic design, digital product development, and website development.' },
    socials: {}, photo_id: null, photo: { id: 0, url: '/profile.png', alt: 'Potret profil contoh', alt_en: demoEnglish.profileAlt, mime: 'image/png' } },
  items, featured: [2, 3, 4, 1], testimonials: [],
};
