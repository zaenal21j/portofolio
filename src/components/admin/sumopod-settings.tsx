'use client';

import { useState, type FormEvent } from 'react';
import { api, errorMessage } from '@/lib/api';
import { StatusLine } from '@/components/ui/status';
import { ResourceStatus, useResource } from './admin-ui';

type PaymentConfig = {
  enabled: boolean; mode: string; has_key: boolean; has_token: boolean; base_url: string;
  payments: { reference: string; amount: number; status: string; created_at: string }[];
};

export function SumopodSettings() {
  const resource = useResource<PaymentConfig>('admin/sumopod');
  if (!resource.data) return <ResourceStatus error={resource.error} reload={resource.reload} />;
  return <PaymentForm key={JSON.stringify(resource.data)} config={resource.data} reload={resource.reload} />;
}

function PaymentForm({ config, reload }: { config: PaymentConfig; reload: () => void }) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true); setError(''); setMessage('');
    try {
      await api('admin/sumopod', { method: 'PUT', body: {
        enabled: fields.has('enabled'), base_url: fields.get('base_url'),
        api_key: fields.get('api_key'), webhook_token: fields.get('webhook_token'),
      } });
      form.reset();
      setMessage('Konfigurasi tersimpan.');
      reload();
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }

  return <section className="admin-card manager">
    <h2>Sumopod Managed Payment</h2>
    <p>Status {config.enabled ? 'Aktif' : 'Belum aktif'} · Mode sandbox</p>
    <form className="admin-form" onSubmit={save}>
      {error && <StatusLine kind="error">{error}</StatusLine>}
      {message && <StatusLine kind="success">{message}</StatusLine>}
      <label>URL website HTTPS<input name="base_url" type="url" maxLength={500} defaultValue={config.base_url} placeholder="https://domain.com" /></label>
      <label>API key<input name="api_key" type="password" autoComplete="new-password" maxLength={500}
        placeholder={config.has_key ? 'Terpasang, kosongkan untuk mempertahankan' : 'Masukkan API key'} /></label>
      <label>Webhook token<input name="webhook_token" type="password" autoComplete="new-password" maxLength={500}
        placeholder={config.has_token ? 'Terpasang, kosongkan untuk mempertahankan' : 'Masukkan webhook token'} /></label>
      <label className="check-field"><input type="checkbox" name="enabled" defaultChecked={config.enabled} /> Aktifkan Sumopod</label>
      <p>Webhook URL {config.base_url ? config.base_url + '/api/payments/sumopod/webhook' : 'Tersedia setelah URL website disimpan.'}</p>
      <button className="admin-button primary" type="submit" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan konfigurasi'}</button>
    </form>
    <h3>Transaksi terakhir</h3>
    {config.payments.length ? <div className="table-wrap"><table><thead><tr><th>Referensi</th><th>Jumlah</th><th>Status</th><th>Tanggal</th></tr></thead>
      <tbody>{config.payments.map(payment => <tr key={payment.reference}><td>{payment.reference}</td>
        <td>Rp {Number(payment.amount).toLocaleString('id-ID')}</td><td>{payment.status}</td><td>{payment.created_at}</td></tr>)}</tbody>
    </table></div> : <p>Belum ada transaksi.</p>}
  </section>;
}
