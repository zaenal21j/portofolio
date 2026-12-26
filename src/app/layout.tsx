import { SiteLogoProvider } from '@/components/ui/site-logo';
import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Portofolio Profesional',
  description: 'Koleksi produk fisik, karya digital, dan layanan jasa.',
  icons: { icon: '/icon.svg' },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id"><body><SiteLogoProvider>{children}</SiteLogoProvider></body></html>;
}
