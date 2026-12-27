'use client';

import { api, errorMessage } from '@/lib/api';
import { StatusLine } from '@/components/ui/status';
import { useState } from 'react';
import { ResourceStatus, useResource } from './admin-ui';

type Group = { label: string | null; total: number };
type VisitorStats = {
  totals: { visits: number; unique_ips: number };
  countries: Group[];
  devices: Group[];
  rows: { id: number; visited_at: string; ip: string; country: string | null; device: string; browser: string; source_host: string }[];
};

const timezone = 'Asia/Jakarta';
const displayDate = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone });
const countries = new Intl.DisplayNames(['id'], { type: 'region', fallback: 'none' });
const number = new Intl.NumberFormat('id-ID');

function countryName(code: string | null) {
  return (code && countries.of(code)) || 'Tidak diketahui';
}

function dateRange(days: number) {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: timezone }).format(new Date());
  const start = new Date(today + 'T00:00:00Z');
  start.setUTCDate(start.getUTCDate() - days + 1);
  return { from: start.toISOString().slice(0, 10), to: today };
}

export function VisitorStatsPanel() {
  const [range, setRange] = useState(() => dateRange(7));
  const [enabling, setEnabling] = useState(false);
  const [setupError, setSetupError] = useState('');
  const [page, setPage] = useState(1);
  const resource = useResource<VisitorStats>('admin/visitor-stats?' + new URLSearchParams({ ...range, page: String(page) }));
  const data = resource.data;
  const pages = Math.max(1, Math.ceil(Number(data?.totals.visits ?? 0) / 30));

  function apply(next: typeof range) {
    setRange(next);
    setPage(1);
  }

  return <section className="admin-card manager">
    <h2>Statistik Pengunjung</h2>
    <p>Data hingga 90 hari. Waktu ditampilkan dalam WIB. Negara dan perangkat merupakan perkiraan.</p>
    <div className="admin-toolbar">
      {[1, 7, 30].map(days => <button key={days} type="button" className="admin-button plain" onClick={() => apply(dateRange(days))}>
        {days === 1 ? 'Hari ini' : days + ' hari terakhir'}
      </button>)}
    </div>
    <form key={range.from + '/' + range.to} className="admin-toolbar" onSubmit={event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      apply({ from: String(fields.get('from')), to: String(fields.get('to')) });
    }}>
      <label className="field-label">Dari tanggal<input type="date" name="from" defaultValue={range.from} required /></label>
      <label className="field-label">Sampai tanggal<input type="date" name="to" defaultValue={range.to} required /></label>
      <button type="submit" className="admin-button primary">Terapkan filter</button>
    </form>
    {setupError && <StatusLine kind="error">{setupError}</StatusLine>}
    {!data && resource.error?.includes('008-visitor-stats.sql') && <button type="button" className="admin-button primary" disabled={enabling} onClick={async () => {
      setEnabling(true);
      setSetupError('');
      try {
        await api('admin/visitor-stats/enable', { method: 'POST' });
        resource.reload();
      } catch (failure) {
        setSetupError(errorMessage(failure));
      } finally {
        setEnabling(false);
      }
    }}>{enabling ? 'Menyiapkan statistik…' : 'Aktifkan Statistik Pengunjung'}</button>}
    {!data ? <ResourceStatus error={resource.error} reload={resource.reload} /> : <>
      <div className="admin-fields">
        <section className="admin-form-section"><h3>Kunjungan</h3><strong>{number.format(data.totals.visits)}</strong></section>
        <section className="admin-form-section"><h3>IP unik</h3><strong>{number.format(data.totals.unique_ips)}</strong></section>
        <section className="admin-form-section"><h3>Negara asal</h3>
          {data.countries.length ? <ul>{data.countries.map(group => <li key={group.label ?? 'unknown'}>{countryName(group.label)} · {number.format(group.total)}</li>)}</ul> : <p>Belum ada data.</p>}
        </section>
        <section className="admin-form-section"><h3>Perangkat</h3>
          {data.devices.length ? <ul>{data.devices.map(group => <li key={group.label}>{group.label} · {number.format(group.total)}</li>)}</ul> : <p>Belum ada data.</p>}
        </section>
      </div>
      <h3>Riwayat kunjungan</h3>
      {data.rows.length ? <div className="table-wrap" tabIndex={0} aria-label="Riwayat kunjungan">
        <table><thead><tr>{['Waktu', 'Alamat IP', 'Negara', 'Perangkat', 'Browser', 'Sumber'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{data.rows.map(row => <tr key={row.id}>
            <td>{displayDate.format(new Date(row.visited_at.replace(' ', 'T') + 'Z'))}</td>
            <td><code>{row.ip}</code></td><td>{countryName(row.country)}</td><td>{row.device}</td>
            <td>{row.browser}</td><td>{row.source_host || 'Langsung / tidak diketahui'}</td>
          </tr>)}</tbody></table>
      </div> : <p>Belum ada kunjungan dalam rentang ini.</p>}
      {pages > 1 && <div className="admin-toolbar">
        <button className="admin-button plain" disabled={page <= 1} onClick={() => setPage(page - 1)}>Sebelumnya</button>
        <span>Halaman {page} dari {pages}</span>
        <button className="admin-button plain" disabled={page >= pages} onClick={() => setPage(page + 1)}>Berikutnya</button>
      </div>}
    </>}
  </section>;
}
