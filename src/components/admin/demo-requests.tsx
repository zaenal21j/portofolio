'use client';

import { DateText, ResourceStatus, useResource } from './admin-ui';

type DemoRequest = {
  id: number;
  project_title: string;
  email: string;
  status: 'pending' | 'sent' | 'failed';
  created_at: string;
};

export function DemoRequests() {
  const resource = useResource<DemoRequest[]>('admin/demo-requests');
  const labels = { pending: 'Diproses', sent: 'Diterima server email', failed: 'Gagal' };
  if (!resource.data) return <ResourceStatus error={resource.error} reload={resource.reload} />;
  return <section className="admin-card manager">
    <header className="manager-heading"><h2>100 permintaan terbaru</h2></header>
    {resource.data.length ? <div className="table-wrap"><table>
      <thead><tr><th>Proyek</th><th>Email</th><th>Status</th><th>Waktu</th></tr></thead>
      <tbody>{resource.data.map(row => <tr key={row.id}>
        <td>{row.project_title}</td><td>{row.email}</td><td>{labels[row.status]}</td>
        <td><DateText date={row.created_at} /></td>
      </tr>)}</tbody>
    </table></div> : <p>Belum ada permintaan akun demo.</p>}
  </section>;
}
