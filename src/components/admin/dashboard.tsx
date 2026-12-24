'use client';

import { Box, BarChart3, BriefcaseBusiness, CloudUpload, Headphones, Layers, Laptop, Star, Zap } from 'lucide-react';
import type { Category, Dashboard as DashboardData } from '@/lib/types';
import { categories } from '@/lib/types';
import { Picture } from '@/components/ui/picture';
import { Stars } from '@/components/ui/stars';
import { StatusLine } from '@/components/ui/status';
import { DateText, Publication, ResourceStatus, useResource } from './admin-ui';

const stats = [
  { key: 'items', label: 'Total Produk', icon: Layers, tone: 'accent' },
  { key: 'physical', label: 'Produk Fisik', icon: Box, tone: 'blue' },
  { key: 'digital', label: 'Produk Digital', icon: Laptop, tone: 'blue' },
  { key: 'service', label: 'Layanan Jasa', icon: Headphones, tone: 'accent' },
] as const;

function Chart({ activity }: { activity: DashboardData['activity'] }) {
  const max = Math.max(1, ...activity.map(entry => entry.count));
  const months = activity.map(entry => new Intl.DateTimeFormat('id-ID', { month: 'short', timeZone: 'UTC' }).format(new Date(entry.month + '-01T00:00:00Z')));
  const points = activity.map((entry, index) => [35 + index * 66, 160 - entry.count / max * 125]);
  return <div className="dashboard-chart">
    <svg viewBox="0 0 405 186" role="img" aria-label={'Produk per bulan: ' + activity.map((entry, index) => months[index] + ' ' + entry.count).join(', ')}>
      {[35, 66, 97, 128, 160].map(y => <line key={y} x1="35" y1={y} x2="365" y2={y} stroke="#d4dce6" strokeDasharray="4 4" />)}
      <path d={'M35 160 L' + points.map(point => point.join(' ')).join(' L') + ' L365 160 Z'} fill="var(--accent-surface)" />
      <path d={'M' + points.map(point => point.join(' ')).join(' L')} fill="none" stroke="var(--blue)" strokeWidth="3" />
      {points.map(([x, y], index) => <g key={activity[index].month}><circle cx={x} cy={y} r="4" stroke="var(--blue)" strokeWidth="2.5" fill="#fff"><title>{activity[index].count} produk</title></circle>
        {activity[index].count > 0 && <text x={x} y={y - 11} textAnchor="middle" fill="var(--blue-dark)" fontSize="12" fontWeight="700">{activity[index].count}</text>}
        <text x={x} y="180" textAnchor="middle" fill="#52637a" fontSize="12">{months[index]}</text></g>)}
    </svg>
  </div>;
}

export function Dashboard({ onNewItem, onNewTestimonial, onUpload, onItems, onTestimonials }: {
  onNewItem: (category?: Category) => void; onNewTestimonial: () => void; onUpload: () => void;
  onItems: () => void; onTestimonials: () => void;
}) {
  const { data, error, reload } = useResource<DashboardData>('admin/dashboard');
  if (!data) return <ResourceStatus error={error} reload={reload} />;
  const anyActivity = data.activity.some(month => month.count);
  return <div className="dashboard">
    <div className="stat-grid">{stats.map(({ key, label, icon: Icon, tone }) => <article className={'stat-card ' + tone} key={key}>
      <span className="stat-icon"><Icon size={23} aria-hidden="true" /></span>
      <div><h2>{label}</h2><strong>{data.counts[key]}</strong></div><Icon className="stat-watermark" size={38} aria-hidden="true" />
    </article>)}</div>
    <div className="dashboard-middle">
      <section className="admin-card dashboard-section"><header><BarChart3 aria-hidden="true" /><div><h2>Statistik Konten</h2><p>Produk dan layanan yang dibuat dalam enam bulan terakhir.</p></div></header>
        {anyActivity ? <Chart activity={data.activity} /> : <div className="chart-empty"><StatusLine>Grafik tersedia setelah produk atau layanan ditambahkan.</StatusLine></div>}
        <div className="dashboard-summary">
          <span><b>{data.counts.categories}</b> kategori terisi</span><span><b>{data.counts.testimonials}</b> testimoni</span><span><b>{data.counts.media}</b> media</span>
        </div>
      </section>
      <section className="admin-card dashboard-section"><header><Zap aria-hidden="true" /><div><h2>Aksi Cepat</h2><p>Tambah konten dari dashboard.</p></div></header>
        <div className="quick-actions">
          <button type="button" className="admin-button primary" onClick={() => onNewItem()}><Box size={20} aria-hidden="true" />Tambah Produk</button>
          <button type="button" className="admin-button secondary" onClick={() => onNewItem('service')}><Headphones size={20} aria-hidden="true" />Tambah Layanan</button>
          <button type="button" className="admin-button quick-light" onClick={onNewTestimonial}><Star size={20} aria-hidden="true" />Tambah Testimoni</button>
          <button type="button" className="admin-button quick-blue" onClick={onUpload}><CloudUpload size={20} aria-hidden="true" />Unggah Media</button>
        </div>
      </section>
    </div>
    <div className="dashboard-bottom">
      <section className="admin-card dashboard-section"><header><BriefcaseBusiness aria-hidden="true" /><div><h2>Produk Terbaru</h2><p>Produk atau karya yang baru ditambahkan.</p></div>
        <button type="button" className="admin-text-link" onClick={onItems}>Lihat Semua</button></header>
        {data.items.length ? <ul className="dashboard-list">{data.items.map(item => <li key={item.id}>
          <Picture image={item.image} sizes="70px" /><div><strong>{item.title}</strong><div className="dashboard-meta"><span className="admin-pill category-label">{categories[item.category]}</span><DateText date={item.created_at} /></div></div>
          <Publication status={item.status} />
        </li>)}</ul> : <StatusLine>Belum ada produk.</StatusLine>}
      </section>
      <section className="admin-card dashboard-section"><header><Star aria-hidden="true" /><div><h2>Testimoni Terbaru</h2><p>Ulasan terbaru di basis data.</p></div>
        <button type="button" className="admin-text-link" onClick={onTestimonials}>Lihat Semua</button></header>
        {data.testimonials.length ? <ul className="dashboard-list recent-testimonials">{data.testimonials.map(item => <li key={item.id}>
          <Picture image={item.image} profile sizes="48px" /><div><strong>{item.name}</strong><div className="dashboard-meta">{item.role}</div><blockquote>{item.review}</blockquote></div>
          <div><Stars rating={item.rating} /><div className="dashboard-meta"><DateText date={item.created_at} /></div></div>
        </li>)}</ul> : <StatusLine>Belum ada testimoni.</StatusLine>}
      </section>
    </div>
  </div>;
}
