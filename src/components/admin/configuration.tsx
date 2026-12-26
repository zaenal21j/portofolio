'use client';

import { publishSiteLogo } from '@/components/ui/site-logo';

import { useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, GripVertical, LockKeyhole, Plus, Save, Trash2 } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { categories, tones, type Audit, type Featured, type ImageRef, type Item, type PageResult, type Profile, type Settings, type Tone } from '@/lib/types';
import { StatusLine } from '@/components/ui/status';
import { DateText, MediaPicker, Pagination, Publication, ResourceStatus, SearchBox, SocialFields, fieldId, readSocials, useResource } from './admin-ui';
import { EnglishFields, englishLines, profileEnglish, readEnglish, settingsEnglish } from './english-fields';
import { useAdminTheme } from './admin-theme';

type Notify = (message: string) => void;

function useSave(path: string, notify: Notify, method = 'PUT') {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function save<T>(body: object, message: string): Promise<T | undefined> {
    setBusy(true); setError('');
    try {
      const result = await api<T>(path, { method, body });
      notify(message);
      return result;
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }
  return { error, busy, save, setError };
}

function SaveButton({ busy, children = 'Simpan Perubahan' }: { busy: boolean; children?: React.ReactNode }) {
  return <button type="submit" className="admin-button primary" disabled={busy}><Save size={17} aria-hidden="true" />{busy ? 'Menyimpan…' : children}</button>;
}

export function ProfileManager({ notify }: { notify: Notify }) {
  const resource = useResource<Profile>('admin/profile');
  return resource.data ? <ProfileForm profile={resource.data} notify={notify} /> : <ResourceStatus error={resource.error} reload={resource.reload} />;
}

function ProfileForm({ profile, notify }: { profile: Profile; notify: Notify }) {
  const [photo, setPhoto] = useState<ImageRef | null>(profile.photo);
  const [history, setHistory] = useState(profile.history.map((entry, index) => ({ ...entry, key: index })));
  const [historyKey, setHistoryKey] = useState(profile.history.length);
  const save = useSave('admin/profile', notify);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const historyEn = englishLines(String(fields.get('en_history') ?? '')).map(line => line.split('|').map(part => part.trim()));
    if (historyEn.some(parts => parts.length !== 2 || !parts[0] || !parts[1])) {
      save.setError('Tulis pengalaman Inggris dengan format Judul | Periode, satu pengalaman per baris.');
      return;
    }
    await save.save({
      ...Object.fromEntries(fields), english: { ...readEnglish(fields, profileEnglish), history: historyEn.map(([title, period]) => ({ title, period })) },
      photo_id: fieldId(photo), socials: readSocials(fields),
      skills: String(fields.get('skills')).split('\n').map(value => value.trim()).filter(Boolean),
      history: history.map(({ title, period }) => ({ title, period })),
    }, 'Profil disimpan.');
  }

  return <section className="admin-card manager">
    <header className="manager-heading"><div><h2>Profil & Identitas</h2><p>Informasi untuk panel Tentang Saya dan foto beranda.</p></div></header>
    <form className="admin-form" onSubmit={submit}>
      {save.error && <StatusLine kind="error">{save.error}</StatusLine>}
      <div className="admin-edit-grid">
        <MediaPicker label="Foto Profil (PNG)" value={photo} onChange={setPhoto} png notify={notify} />
        <div className="admin-form">
          <div className="admin-fields">
            <label>Nama<input name="name" required maxLength={120} defaultValue={profile.name} /></label>
            <label>Domisili<input name="location" maxLength={120} defaultValue={profile.location} /></label>
            <label>Durasi Pengalaman<input name="experience" maxLength={120} defaultValue={profile.experience} placeholder="Contoh 3+ tahun" /></label>
            <label>Status<input name="availability" maxLength={120} defaultValue={profile.availability} placeholder="Tersedia untuk proyek baru" /></label>
          </div>
          <label>Deskripsi<textarea name="description" maxLength={4000} rows={4} defaultValue={profile.description} /></label>
          <label>Keahlian<textarea name="skills" rows={4} maxLength={2430} defaultValue={profile.skills.join('\n')} /><small>Satu keahlian per baris.</small></label>
        </div>
      </div>
      <fieldset className="admin-form-section"><legend>Pengalaman</legend>
        <div className="history-editor">{history.map(entry => <div key={entry.key} className="history-row">
          <label>Judul<input value={entry.title} maxLength={120} required onChange={e => setHistory(rows => rows.map(row => row.key === entry.key ? { ...row, title: e.target.value } : row))} /></label>
          <label>Periode<input value={entry.period} maxLength={60} required onChange={e => setHistory(rows => rows.map(row => row.key === entry.key ? { ...row, period: e.target.value } : row))} /></label>
          <button className="icon-button icon-danger" type="button" aria-label="Hapus pengalaman" onClick={() => setHistory(rows => rows.filter(row => row.key !== entry.key))}><Trash2 size={17} aria-hidden="true" /></button>
        </div>)}</div>
        <button type="button" className="admin-button plain" disabled={history.length >= 30} onClick={() => { setHistory(rows => [...rows, { key: historyKey, title: '', period: '' }]); setHistoryKey(value => value + 1); }}><Plus size={17} aria-hidden="true" />Tambah Pengalaman</button>
      </fieldset>
      <EnglishFields definitions={profileEnglish} values={profile.english}>
        <label>Pengalaman (Judul | Periode)<textarea lang="en" name="en_history" rows={4} maxLength={5520}
          defaultValue={profile.english?.history?.map(entry => entry.title + ' | ' + entry.period).join('\n')} />
          <small>Satu pengalaman per baris.</small></label>
      </EnglishFields>
      <SocialFields socials={profile.socials} />
      <div className="admin-form-actions"><SaveButton busy={save.busy} /></div>
    </form>
  </section>;
}

export function SettingsManager({ notify }: { notify: Notify }) {
  const resource = useResource<Settings>('admin/settings');
  return resource.data ? <div className="settings-stack"><SettingsForm settings={resource.data} notify={notify} /><GoogleLoginSettings notify={notify} /></div> : <ResourceStatus error={resource.error} reload={resource.reload} />;
}

type GoogleLoginSettings = { enabled: boolean; client_id: string; has_secret: boolean; redirect_uri: string };

function GoogleLoginSettings({ notify }: { notify: Notify }) {
  const resource = useResource<GoogleLoginSettings>('admin/google-login');
  const [saved, setSaved] = useState<GoogleLoginSettings>();
  const settings = saved ?? resource.data;
  const save = useSave('admin/google-login', notify);
  if (!settings) return <ResourceStatus error={resource.error} reload={resource.reload} />;

  return <form className="admin-card admin-form" onSubmit={async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const result = await save.save<GoogleLoginSettings>({
      enabled: fields.has('enabled'),
      client_id: fields.get('client_id'),
      client_secret: fields.get('client_secret'),
    }, 'Pengaturan SSO Google disimpan.');
    if (result) {
      setSaved(result);
      const secret = form.elements.namedItem('client_secret');
      if (secret instanceof HTMLInputElement) secret.value = '';
    }
  }}>
    <fieldset className="admin-form-section" disabled={save.busy}>
      <legend>SSO Google</legend>
      <label className="check-field"><input type="checkbox" name="enabled" defaultChecked={settings.enabled} /> Aktifkan login Google</label>
      <label>Client ID<input name="client_id" defaultValue={settings.client_id} maxLength={250} autoComplete="off" /></label>
      <label>Client Secret<input type="password" name="client_secret" maxLength={512} autoComplete="new-password"
        placeholder={settings.has_secret ? 'Tersimpan. Isi hanya jika ingin mengganti.' : 'Masukkan Client Secret'} /></label>
      <label>Redirect URI<input readOnly value={settings.redirect_uri} /><small>Daftarkan alamat ini di Google Cloud untuk OAuth Client bertipe Web application.</small></label>
      {save.error && <StatusLine kind="error">{save.error}</StatusLine>}
      <SaveButton busy={save.busy}>Simpan SSO Google</SaveButton>
    </fieldset>
  </form>;
}

function SettingsForm({ settings, notify }: { settings: Settings; notify: Notify }) {
  const [logo, setLogo] = useState<ImageRef | null>(settings.logo);
  const [selectedTone, setSelectedTone] = useState(settings.tone);
  const { updateTheme } = useAdminTheme();
  const save = useSave('admin/settings', notify);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const result = await save.save<Settings>({
      ...Object.fromEntries(fields), english: readEnglish(fields, settingsEnglish), socials: readSocials(fields), animation: fields.has('animation'), logo_id: fieldId(logo),
    }, 'Pengaturan disimpan.');
    if (result) {
      updateTheme(result.tone);
      publishSiteLogo(result.logo);
    }
  }
  return <section className="admin-card manager">
    <header className="manager-heading"><div><h2>Pengaturan Website</h2><p>Identitas brand, informasi kontak, dan preferensi tema.</p></div></header>
    <form className="admin-form" onSubmit={submit}>
      {save.error && <StatusLine kind="error">{save.error}</StatusLine>}
      <div className="admin-edit-grid">
        <MediaPicker label="Logo" value={logo} onChange={setLogo} notify={notify} />
        <div className="admin-form">
          <div className="admin-fields">
            <label>Nama Brand<input name="brand" required maxLength={80} defaultValue={settings.brand} /></label>
            <label>Judul Slider Beranda<input name="featured_title" maxLength={100} defaultValue={settings.featured_title} placeholder="Produk Unggulan" /><small>Kosongkan untuk memakai judul bawaan.</small></label>
            <label>Nomor WhatsApp<input name="whatsapp" inputMode="tel" pattern="[1-9][0-9]{7,14}" maxLength={15} defaultValue={settings.whatsapp} /><small>Nomor internasional tanpa tambah atau spasi.</small></label>
            <label>Email<input name="email" type="email" maxLength={180} defaultValue={settings.email} /></label>
            <label>Tema Warna <span className="theme-picker">
              <select name="tone" value={selectedTone} onChange={event => setSelectedTone(event.target.value as Tone)}>
                {Object.entries(tones).map(([tone, label]) => <option value={tone} key={tone}>{label}</option>)}
              </select>
              <span className={'theme-swatch tone-' + selectedTone} aria-hidden="true" />
            </span><small>Berlaku untuk situs publik dan admin setelah disimpan.</small></label>
          </div>
          <label className="check-field"><input name="animation" type="checkbox" defaultChecked={settings.animation} /> Aktifkan animasi dan autoplay</label>
        </div>
      </div>
      <fieldset className="admin-form-section"><legend>SEO</legend>
        <label>Judul Halaman<input name="seo_title" maxLength={110} defaultValue={settings.seo_title} /></label>
        <label>Deskripsi SEO<textarea name="seo_description" rows={3} maxLength={250} defaultValue={settings.seo_description} /></label>
      </fieldset>
      <EnglishFields definitions={settingsEnglish} values={settings.english} />
      <SocialFields socials={settings.socials} />
      <div className="admin-form-actions"><SaveButton busy={save.busy} /></div>
    </form>
  </section>;
}

type FeaturedData = { slides: Featured[]; interval: number; items: Pick<Item, 'id' | 'title' | 'category' | 'status'>[] };

export function SliderManager({ notify }: { notify: Notify }) {
  const resource = useResource<FeaturedData>('admin/featured');
  return resource.data ? <SliderForm data={resource.data} notify={notify} /> : <ResourceStatus error={resource.error} reload={resource.reload} />;
}

function SliderForm({ data, notify }: { data: FeaturedData; notify: Notify }) {
  const [slides, setSlides] = useState(data.slides);
  const [interval, setInterval] = useState(data.interval);
  const [itemId, setItemId] = useState('');
  const [drag, setDrag] = useState<number>();
  const save = useSave('admin/featured', notify);
  const available = data.items.filter(item => !slides.some(row => row.item_id === item.id));

  function reorder(source: number, destination: number) {
    if (source === destination || destination < 0 || destination >= slides.length) return;
    setSlides(rows => {
      const next = [...rows];
      const [row] = next.splice(source, 1);
      next.splice(destination, 0, row);
      return next;
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = await save.save<FeaturedData>({ interval, slides }, 'Slider disimpan.');
    if (result) { setSlides(result.slides); setInterval(result.interval); }
  }

  return <section className="admin-card manager">
    <header className="manager-heading"><div><h2>Slider Unggulan</h2><p>Atur urutan produk dengan menyeret pegangan atau memakai tombol naik dan turun.</p></div></header>
    <form className="admin-form" onSubmit={submit}>
      {save.error && <StatusLine kind="error">{save.error}</StatusLine>}
      <label className="interval-field">Interval autoplay (milidetik)<input type="number" value={interval || ''} required min={2500} max={20000}
        onChange={event => setInterval(Number(event.target.value))} /></label>
      <div className="admin-toolbar"><select aria-label="Produk untuk ditambahkan" value={itemId} onChange={event => setItemId(event.target.value)}>
        <option value="">Pilih produk atau layanan</option>
        {available.map(item => <option value={item.id} key={item.id}>{item.title}{item.status === 'draft' ? ' (Draf)' : ''}</option>)}</select>
        <button className="admin-button plain" type="button" disabled={!itemId || slides.length >= 50} onClick={() => {
          setSlides(rows => [...rows, { item_id: Number(itemId), active: true }]); setItemId('');
        }}><Plus size={17} aria-hidden="true" />Tambah ke Slider</button></div>
      {slides.length ? <ol className="reorder-list">{slides.map((slide, index) => {
        const item = data.items.find(entry => entry.id === slide.item_id);
        return <li key={slide.item_id} className={drag === index ? 'dragging' : ''} onDragOver={event => event.preventDefault()}
          onDrop={event => { event.preventDefault(); if (drag !== undefined) reorder(drag, index); setDrag(undefined); }}>
          <span className="drag-handle" draggable onDragStart={event => { event.dataTransfer.setData('text/plain', String(index)); setDrag(index); }}
            onDragEnd={() => setDrag(undefined)} title="Seret untuk mengubah urutan"><GripVertical size={22} aria-hidden="true" /></span>
          <div><strong>{item?.title ?? 'Produk dihapus'}</strong><div className="muted">{item ? categories[item.category] : ''}{item && <Publication status={item.status} />}</div></div>
          <label className="check-field"><input type="checkbox" checked={slide.active} onChange={event => setSlides(rows => rows.map(row =>
            row.item_id === slide.item_id ? { ...row, active: event.target.checked } : row))} />Aktif</label>
          <div className="inline-actions">
            <button className="icon-button" type="button" aria-label={'Naikkan ' + item?.title} disabled={index === 0} onClick={() => reorder(index, index - 1)}><ArrowUp size={17} aria-hidden="true" /></button>
            <button className="icon-button" type="button" aria-label={'Turunkan ' + item?.title} disabled={index === slides.length - 1} onClick={() => reorder(index, index + 1)}><ArrowDown size={17} aria-hidden="true" /></button>
            <button className="icon-button icon-danger" type="button" aria-label={'Keluarkan ' + item?.title} onClick={() => setSlides(rows => rows.filter(row => row.item_id !== slide.item_id))}><Trash2 size={17} aria-hidden="true" /></button>
          </div>
        </li>;
      })}</ol> : <StatusLine>Belum ada produk di slider.</StatusLine>}
      <p className="muted">Slide tampil di beranda jika aktif dan produknya berstatus terbit.</p>
      <div className="admin-form-actions"><SaveButton busy={save.busy} /></div>
    </form>
  </section>;
}

const actions: Record<string, string> = { create: 'Tambah', update: 'Perbarui', replace: 'Ganti gambar', reorder: 'Atur slider', delete: 'Hapus', password: 'Ubah kata sandi', logout: 'Keluar' };
const entities: Record<string, string> = { items: 'Produk & Karya', testimonials: 'Testimoni', featured: 'Slider', media: 'Media', profile: 'Profil', settings: 'Pengaturan', security: 'Keamanan' };

export function SecurityManager({ notify, email, onEmailChanged }: { notify: Notify; email: string; onEmailChanged: (email: string) => void }) {
  const save = useSave('admin/password', notify, 'POST');
  const emailSave = useSave('admin/email', notify, 'POST');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const audit = useResource<PageResult<Audit>>('admin/audit?' + new URLSearchParams({ q: search, page: String(page) }));
  async function password(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    if (fields.get('password') !== fields.get('confirmation')) { save.setError('Konfirmasi kata sandi tidak sama.'); return; }
    if (await save.save({ current_password: fields.get('current_password'), password: fields.get('password') }, 'Kata sandi diperbarui.')) {
      form.reset(); audit.reload();
    }
  }
  return <div className="settings-stack">
    <section className="admin-card manager"><header className="manager-heading"><LockKeyhole size={22} aria-hidden="true" /><div><h2>Ubah Kata Sandi</h2><p>Gunakan kata sandi baru sepanjang 12–72 byte.</p></div></header>
      <form className="admin-form" onSubmit={password}>
        {save.error && <StatusLine kind="error">{save.error}</StatusLine>}
        <div className="admin-fields">
          <label>Kata Sandi Lama<input name="current_password" type="password" autoComplete="current-password" required /></label>
          <label>Kata Sandi Baru<input name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={72} /></label>
          <label>Konfirmasi Kata Sandi Baru<input name="confirmation" type="password" autoComplete="new-password" required minLength={12} maxLength={72} /></label>
        </div>
        <div className="admin-form-actions"><SaveButton busy={save.busy}>Ubah Kata Sandi</SaveButton></div>
      </form>
    </section>
    <section className="admin-card manager">
      <header className="manager-heading"><div><h2>Ubah Email Login</h2>
        <p>Email login saat ini <strong>{email}</strong>. Jika memakai Google SSO, akun Google harus cocok dengan email baru.</p>
      </div></header>
      <form className="admin-form" onSubmit={async event => {
        event.preventDefault();
        const form = event.currentTarget;
        const result = await emailSave.save<{ email: string }>(Object.fromEntries(new FormData(form)), 'Email login diperbarui.');
        if (result) { onEmailChanged(result.email); form.reset(); audit.reload(); }
      }}>
        {emailSave.error && <StatusLine kind="error">{emailSave.error}</StatusLine>}
        <label>Email Login Baru<input name="email" type="email" autoComplete="email" maxLength={180} required /></label>
        <label>Kata Sandi Saat Ini<input name="current_password" type="password" autoComplete="current-password" maxLength={1024} required /></label>
        <div className="admin-form-actions"><SaveButton busy={emailSave.busy}>Ubah Email Login</SaveButton></div>
      </form>
    </section>
    <section className="admin-card manager"><header className="manager-heading"><div><h2>Log Audit</h2><p>Riwayat perubahan konten dan aktivitas keamanan.</p></div></header>
      <div className="admin-toolbar"><SearchBox value={search} onChange={value => { setSearch(value); setPage(1); }} label="Cari aktivitas" /></div>
      {audit.data ? <>{audit.data.rows.length ? <div className="table-wrap" tabIndex={0} aria-label="Tabel log audit"><table>
        <thead><tr><th scope="col">Admin</th><th scope="col">Aksi</th><th scope="col">Bagian</th><th scope="col">Data</th><th scope="col">Tanggal</th></tr></thead>
        <tbody>{audit.data.rows.map(row => <tr key={row.id}><td>{row.actor}</td><td>{actions[row.action] ?? row.action}</td><td>{entities[row.entity] ?? row.entity}</td><td>{row.label}</td><td><DateText date={row.created_at} /></td></tr>)}</tbody>
      </table></div> : <StatusLine>Belum ada aktivitas yang sesuai.</StatusLine>}
      <Pagination result={audit.data} onPage={setPage} /></> : <ResourceStatus error={audit.error} reload={audit.reload} />}
    </section>
  </div>;
}
