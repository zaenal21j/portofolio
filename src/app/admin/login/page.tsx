import type { Metadata } from 'next';
import { AdminLogin } from '@/components/admin/admin-login';

export const metadata: Metadata = { title: 'Masuk Admin | Portofolio', robots: 'noindex, nofollow' };

export default function LoginPage() {
  return <AdminLogin />;
}
