'use client';

import { useSiteLogo } from '@/components/ui/site-logo';
import { Picture } from '@/components/ui/picture';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowUpRight, BookOpen, Box, BriefcaseBusiness, ChevronRight, Headphones, House, Images, Layers, LockKeyhole, LogOut, Menu, Monitor, Search, Settings, Star, UserRound, X } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import type { Category, Session } from '@/lib/types';
import { StatusLine } from '@/components/ui/status';
import { DemoRequests } from './demo-requests';
import { AdminGuide } from './guide';
import { Dashboard } from './dashboard';
import { ContentManager } from './content-manager';
import { MediaManager } from './media-manager';
import { ProfileManager, SecurityManager, SettingsManager, SliderManager } from './configuration';
import { VisitorStatsPanel } from './visitor-stats';
import { DigitalDelivery } from './digital-delivery';
import { SumopodSettings } from './sumopod-settings';

const sections = {
  dashboard: { label: 'Dashboard', icon: House, description: 'Kelola seluruh konten portofolio dari satu tempat.' },
  profile: { label: 'Profil & Identitas', icon: UserRound, description: 'Perbarui informasi profil dan foto portofolio.' },
  items: { label: 'Produk & Karya', icon: Layers, description: 'Kelola produk fisik, produk digital, dan layanan.' },
  physical: { label: 'Produk Fisik', icon: Box, description: 'Kelola koleksi produk fisik.' },
  digital: { label: 'Produk Digital', icon: Monitor, description: 'Kelola koleksi produk digital.' },
  service: { label: 'Layanan Jasa', icon: Headphones, description: 'Kelola harga dan cakupan layanan.' },
  featured: { label: 'Slider Unggulan', icon: Images, description: 'Pilih produk unggulan yang tampil di beranda.' },
  testimonials: { label: 'Testimoni', icon: Star, description: 'Kelola ulasan dan pengalaman klien.' },
  media: { label: 'Galeri / Media', icon: Images, description: 'Atur aset yang dipakai pada portofolio.' },
  visitors: { label: 'Statistik Pengunjung', icon: UserRound, description: 'Pantau kunjungan, negara asal, dan perangkat.' },
  settings: { label: 'Pengaturan', icon: Settings, description: 'Kelola identitas website dan preferensi tampilan.' },
  payments: { label: 'Pembayaran', icon: LockKeyhole, description: 'Konfigurasi Sumopod dan pantau transaksi.' },
  demoRequests: { label: 'Permintaan Demo', icon: Monitor, description: 'Riwayat permintaan akun demo lewat email.' },
  guide: { label: 'Panduan', icon: BookOpen, description: 'Temukan langkah praktis untuk mengelola portofolio.' },
  security: { label: 'Keamanan', icon: LockKeyhole, description: 'Kelola kata sandi dan lihat riwayat perubahan.' },
} as const;

type Section = keyof typeof sections;

const navigationGroups = [
  { label: 'Ringkasan', entries: ['dashboard', 'visitors'] },
  { label: 'Produk dan layanan', entries: ['items', 'physical', 'digital', 'service'] },
  { label: 'Konten website', entries: ['profile', 'featured', 'media', 'testimonials'] },
  { label: 'Transaksi dan permintaan', entries: ['payments', 'demoRequests'] },
  { label: 'Pengaturan dan akun', entries: ['settings', 'security', 'guide'] },
] as const satisfies readonly { label: string; entries: readonly Section[] }[];


function sectionFromHash(): Section {
  const hash = location.hash.slice(1);
  return Object.hasOwn(sections, hash) ? hash as Section : 'dashboard';
}

export function AdminPanel() {
  const logo = useSiteLogo();
  const [session, setSession] = useState<Session>();
  const [sessionError, setSessionError] = useState('');
  const [revision, setRevision] = useState(0);
  const [section, setSection] = useState<Section>('dashboard');
  const [mobile, setMobile] = useState(false);
  const [notice, setNotice] = useState('');
  const [pageError, setPageError] = useState('');
  const [create, setCreate] = useState(false);
  const [search, setSearch] = useState('');
  const [initialSearch, setInitialSearch] = useState('');
  const [searchRevision, setSearchRevision] = useState(0);
  const [logoutBusy, setLogoutBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api<Session>('auth/session', { signal: controller.signal }).then(result => {
      if (result.user) setSession(result);
      else location.replace('/admin/login/');
    }).catch(failure => { if (!controller.signal.aborted) setSessionError(errorMessage(failure)); });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    function change() { setSection(sectionFromHash()); setCreate(false); setInitialSearch(''); setMobile(false); }
    change();
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);

  useEffect(() => {
    const expired = () => location.replace('/admin/login/?expired=1');
    window.addEventListener('portfolio:session-expired', expired);
    return () => window.removeEventListener('portfolio:session-expired', expired);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(''), 4500);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const notify = useCallback((message: string) => setNotice(message), []);

  function navigate(next: Section, open = false, query = '') {
    setSection(next); setMobile(false); setCreate(open); setInitialSearch(query); setPageError('');
    history.pushState(null, '', next === 'dashboard' ? '/admin/' : '#' + next);
  }

  function find(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const phrase = search.trim();
    setSearchRevision(value => value + 1);
    navigate(section === 'testimonials' || section === 'media' ? section : 'items', false, phrase);
  }

  async function logout() {
    setLogoutBusy(true); setPageError('');
    try { await api('auth/logout', { method: 'POST' }); location.replace('/admin/login/'); }
    catch (failure) { setPageError(errorMessage(failure)); setLogoutBusy(false); }
  }

  if (!session?.user) return <main className="admin-theme login-screen">
    <section className="admin-card login-card"><h1>Portofolio Admin</h1>
      {sessionError ? <><StatusLine kind="error">{sessionError}</StatusLine>
        <button type="button" className="admin-button plain" onClick={() => { setSessionError(''); setRevision(value => value + 1); }}>Periksa ulang</button></>
        : <StatusLine kind="loading">Memeriksa sesi admin…</StatusLine>}
      <a className="admin-text-link" href="/">Lihat Website</a>
    </section>
  </main>;

  const info = sections[section];
  const isItem = ['items', 'physical', 'digital', 'service'].includes(section);
  const category = section === 'physical' || section === 'digital' || section === 'service' ? section : undefined;

  return <div className="admin-theme admin-shell">
    {mobile && <button className="admin-nav-scrim" aria-label="Tutup menu" onClick={() => setMobile(false)} />}
    <aside id="admin-sidebar" className={'admin-sidebar ' + (mobile ? 'sidebar-open' : '')} aria-label="Sidebar admin"
      onKeyDown={event => { if (event.key === 'Escape') { setMobile(false); document.getElementById('admin-menu-toggle')?.focus(); } }}>
      <div className="admin-brand">{logo ? <Picture image={logo} className="admin-identity-logo" sizes="48px" /> : <BriefcaseBusiness size={29} aria-hidden="true" />}<div><strong>Portofolio Admin</strong><small>Kelola Konten Portofolio</small></div>
        <button type="button" className="icon-button sidebar-close" aria-label="Tutup sidebar" onClick={() => setMobile(false)}><X size={18} aria-hidden="true" /></button></div>
      <nav aria-label="Navigasi admin">
        {navigationGroups.map(group => <div key={group.label} className="admin-nav-group" role="group" aria-label={group.label}>
          <p className="admin-nav-label">{group.label}</p>
          {group.entries.map(value => {
            const { icon: Icon, label } = sections[value];
            return <button key={value} type="button" aria-current={section === value ? 'page' : undefined} onClick={() => navigate(value)}>
              <Icon size={19} aria-hidden="true" /><span>{label}</span>
            </button>;
          })}
        </div>)}
      </nav>
      <div className="sidebar-waves" aria-hidden="true" />
    </aside>
    <main className="admin-main">
      <header className="admin-topbar">
        <button type="button" className="icon-button admin-menu-toggle" id="admin-menu-toggle" aria-label="Buka menu" aria-controls="admin-sidebar" aria-expanded={mobile} onClick={() => setMobile(value => !value)}><Menu size={22} aria-hidden="true" /></button>
        <div className="admin-page-title"><h1>{section === 'dashboard' ? 'Dashboard Admin' : info.label}</h1><p>{info.description}</p></div>
        <form className="admin-search top-search" onSubmit={find}>
          <Search size={18} aria-hidden="true" /><input type="search" placeholder="Cari produk, layanan, atau media…" value={search}
            onChange={event => setSearch(event.target.value)} maxLength={150} aria-label="Cari konten admin" />
        </form>
        <a className="admin-button plain view-site" href="/" target="_blank" rel="noopener noreferrer">Lihat Website<ArrowUpRight size={16} aria-hidden="true" /></a>
        <details className="admin-account">
          <summary aria-label="Menu akun"><span className="account-avatar"><UserRound size={19} aria-hidden="true" /></span><span>{session.user.username}</span></summary>
          <div className="account-menu"><span>{session.user.email}</span><button type="button" className="admin-button plain" disabled={logoutBusy}
            onClick={logout}><LogOut size={17} aria-hidden="true" />{logoutBusy ? 'Memproses…' : 'Keluar'}</button></div>
        </details>
      </header>
      <div className="admin-content">
        <nav className="admin-breadcrumb" aria-label="Jejak navigasi">
          <button type="button" onClick={() => navigate('dashboard')}>Admin</button><ChevronRight size={14} aria-hidden="true" /><span aria-current="page">{info.label}</span>
        </nav>
        <div key={section} className="admin-feature-enter">
          {pageError && <StatusLine kind="error">{pageError}</StatusLine>}
          {section === 'dashboard' && <Dashboard onNewItem={(kind?: Category) => navigate(kind ?? 'items', true)}
            onNewTestimonial={() => navigate('testimonials', true)} onUpload={() => navigate('media', true)}
            onItems={() => navigate('items')} onTestimonials={() => navigate('testimonials')} />}
          {(isItem || section === 'testimonials') && <ContentManager key={section + searchRevision}
            mode={isItem ? 'items' : 'testimonials'} category={category} create={create} onCreateHandled={() => setCreate(false)}
            initialSearch={initialSearch} notify={notify} />}
          {section === 'media' && <MediaManager key={section + searchRevision} create={create} onCreateHandled={() => setCreate(false)} initialSearch={initialSearch} notify={notify} />}
          {section === 'profile' && <ProfileManager notify={notify} />}
          {section === 'featured' && <SliderManager notify={notify} />}
          {section === 'settings' && <SettingsManager notify={notify} />}
          {section === 'guide' && <AdminGuide />}
          {section === 'visitors' && <VisitorStatsPanel />}
          {section === 'payments' && <div className="settings-stack"><DigitalDelivery /><SumopodSettings /></div>}
          {section === 'demoRequests' && <DemoRequests />}
          {section === 'security' && <SecurityManager notify={notify} email={session.user.email} onEmailChanged={email =>
            setSession(current => current?.user ? { ...current, user: { ...current.user, email } } : current)} />}
        </div>
      </div>
      {notice && <div className="admin-toast"><StatusLine kind="success">{notice}</StatusLine><button className="icon-button" type="button"
        aria-label="Tutup notifikasi" onClick={() => setNotice('')}><X size={17} aria-hidden="true" /></button></div>}
    </main>
  </div>;
}
