import type { Metadata } from 'next';
import { AdminPanel } from '@/components/admin/admin-panel';

export const metadata: Metadata = { title: 'Dashboard Admin | Portofolio', robots: 'noindex, nofollow' };

export default function AdminPage() {
  return <AdminPanel />;
}
