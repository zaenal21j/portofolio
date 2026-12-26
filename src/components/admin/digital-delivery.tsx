'use client';

import { useState, type FormEvent } from 'react';
import { api, errorMessage } from '@/lib/api';
import { StatusLine } from '@/components/ui/status';
import { ResourceStatus, useResource } from './admin-ui';

type Product = { id: number; title: string; product_url: string | null; message: string | null };
type Order = { id: number; reference: string; status: string; amount: number; email: string; title: string; mode: string; email_status: string };
type Delivery = { ready: boolean; products: Product[]; orders: Order[] };
const path = 'admin/digital-delivery';
const emailLabels: Record<string, string> = { pending: 'Menunggu', sending: 'Sedang dikirim', sent: 'Diterima layanan email', failed: 'Gagal dikirim' };

export function DigitalDelivery() {
  const resource = useResource<Delivery>(path);
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ error?: string; success?: string }>({});
  const data = resource.data;
  if (!data) return <ResourceStatus error={resource.error} reload={resource.reload} />;
  const product = data.products.find(value => String(value.id) === selected);

  async function action(endpoint: string, method: 'PUT' | 'POST', body: object) {
    if (busy) return;
    setBusy(true);
    setFeedback({});
    try {
      const result = await api<{ email_status?: string }>(endpoint, { method, body });
      setFeedback(result.email_status === 'failed' ? { error: 'Pembayaran tercatat lunas, tetapi email gagal dikirim. Coba kirim ulang.' }
        : { success: result.email_status ? emailLabels[result.email_status] : 'Pengaturan produk disimpan.' });
      resource.reload();
    } catch (failure) {
      setFeedback({ error: errorMessage(failure) });
    } finally { setBusy(false); }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void action(path, 'PUT', { item_id: Number(selected), ...Object.fromEntries(new FormData(event.currentTarget)) });
  }

  return <section className="admin-card manager">
    <h2>Pengiriman produk digital</h2>
    {!data.ready && <StatusLine kind="error">Layanan email belum dikonfigurasi di server.</StatusLine>}
    {feedback.error && <StatusLine kind="error">{feedback.error}</StatusLine>}
    {feedback.success && <StatusLine kind="success">{feedback.success}</StatusLine>}
    <label className="field-label">Produk digital<select value={selected} disabled={busy} onChange={event => setSelected(event.target.value)}>
      <option value="">Pilih produk</option>
      {data.products.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
    </select></label>
    {product && <form key={product.id} className="admin-form" onSubmit={save}>
      <label>Link produk untuk pembeli<input name="product_url" type="url" maxLength={1500} defaultValue={product.product_url ?? ''} />
        <small>Kosongkan untuk menonaktifkan pengiriman email produk ini.</small></label>
      <label>Pesan email<textarea name="message" rows={4} maxLength={4000} defaultValue={product.message ?? ''} /></label>
      <button type="submit" className="admin-button primary" disabled={busy}>Simpan pengiriman</button>
    </form>}
    <h3>Pesanan digital terbaru</h3>
    {data.orders.length ? <div className="table-wrap"><table>
      <thead><tr><th>Pesanan</th><th>Pelanggan</th><th>Jumlah</th><th>Pembayaran</th><th>Email</th><th>Tindakan</th></tr></thead>
      <tbody>{data.orders.map(order => <tr key={order.id}>
        <td>{order.title}<br /><small>{order.reference}</small></td><td>{order.email}</td>
        <td>Rp {Number(order.amount).toLocaleString('id-ID')}</td>
        <td>{order.mode === 'manual' ? 'QRIS manual' : 'Sumopod'} · {order.status === 'paid' ? 'Lunas' : order.status}</td>
        <td>{emailLabels[order.email_status]}</td>
        <td>{((order.mode === 'manual' && order.status === 'pending') ||
          (order.status === 'paid' && ['failed', 'pending'].includes(order.email_status))) &&
          <button type="button" className="admin-button plain" disabled={busy} onClick={() => {
            if (order.status !== 'paid' && !window.confirm('Pastikan dana sudah masuk dan jumlah pembayaran sesuai. Verifikasi pembayaran ini?')) return;
            void action(path + '/verify', 'POST', { payment_id: Number(order.id) });
          }}>{order.status === 'paid' ? 'Kirim ulang' : 'Verifikasi dan kirim'}</button>}</td>
      </tr>)}</tbody>
    </table></div> : <p>Belum ada pesanan digital.</p>}
  </section>;
}
