import { AdminTheme } from '@/components/admin/admin-theme';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminTheme>{children}</AdminTheme>;
}
