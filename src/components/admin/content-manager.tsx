'use client';

import { EnglishFields, itemEnglish, readEnglish, testimonialEnglish } from './english-fields';
import { useState, type FormEvent } from 'react';
import { Box, Copy, Pencil, Plus, Save, Star, Trash2 } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { categories, type Category, type ImageRef, type Item, type OrderMode, type PageResult, type Testimonial } from '@/lib/types';
import { rupiah } from '@/lib/whatsapp';
import { Picture } from '@/components/ui/picture';
import { Stars } from '@/components/ui/stars';
import { StatusLine } from '@/components/ui/status';
import { AdminDialog, ConfirmDelete, DateText, MediaPicker, Pagination, Publication, ResourceStatus, SearchBox, fieldId, useResource } from './admin-ui';

export type ContentMode = 'items' | 'testimonials';
type Content = Item | Testimonial;
type Editor = { record?: Content; category?: Category };

export function ContentManager({ mode, category, create, onCreateHandled, initialSearch = '', notify }: {
  mode: ContentMode; category?: Category; create: boolean; onCreateHandled: () => void; initialSearch?: string; notify: (text: string) => void;
}) {
  const [search, setSearch] = useState(initialSearch);
  const [status, setStatus] = useState('');
  const [kind, setKind] = useState(category ?? '');
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<Editor>();
  const [copying, setCopying] = useState(false);
  const [copyError, setCopyError] = useState('');
  const [remove, setRemove] = useState<Content>();
  const activeEditor = editor ?? (create ? { category } : undefined);
  const isItem = mode === 'items';
  const label = isItem ? (category === 'service' ? 'layanan' : 'produk') : 'testimoni';
  const apiPath = 'admin/' + mode;
  const list = useResource<PageResult<Content>>(apiPath + '?' + new URLSearchParams({ q: search, status, category: kind, page: String(page) }));
  const Icon = isItem ? Box : Star;

  function closeEditor() {
    setEditor(undefined);
    onCreateHandled();
  }

  async function copyItem(item: Item) {
    if (copying) return;
    setCopying(true);
    setCopyError('');
    try {
      const copy = await api<Item>(apiPath + '/' + item.id + '/duplicate', { method: 'POST' });
      setEditor({ record: copy });
      list.reload();
      notify('Salinan tersimpan sebagai draf.');
    } catch (failure) {
      setCopyError(errorMessage(failure));
    } finally {
      setCopying(false);
    }
  }

  return <section className="admin-card manager">
    <header className="manager-heading"><Icon size={22} aria-hidden="true" /><div><h2>Kelola {label}</h2>
      <p>{isItem ? 'Kelola katalog produk dan layanan portofolio.' : 'Kelola ulasan dari klien atau pengguna.'}</p></div></header>
    <div className="admin-toolbar">
      <SearchBox value={search} onChange={value => { setSearch(value); setPage(1); }} label={'Cari ' + label} />
      {isItem && !category && <select aria-label="Kategori" value={kind} onChange={event => { setKind(event.target.value as Category | ''); setPage(1); }}>
        <option value="">Semua Kategori</option>{Object.entries(categories).map(([value, title]) => <option key={value} value={value}>{title}</option>)}</select>}
      <select aria-label="Status publikasi" value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}>
        <option value="">Semua Status</option><option value="published">Terbit</option><option value="draft">Draf</option></select>
      <button type="button" className="admin-button primary" onClick={() => setEditor({ category })}><Plus size={18} aria-hidden="true" />Tambah {label}</button>
    </div>
    {copyError && <StatusLine kind="error">{copyError}</StatusLine>}
    {list.data ? <>
      {list.data.rows.length ? <div className="table-wrap" tabIndex={0} aria-label={'Tabel ' + label}><table>
        <thead><tr><th scope="col">Nama</th><th scope="col">{isItem ? 'Kategori' : 'Rating'}</th><th scope="col">{isItem ? 'Harga' : 'Peran'}</th>
          <th scope="col">Status</th><th scope="col">Tanggal</th><th scope="col">Aksi</th></tr></thead>
        <tbody>{list.data.rows.map(row => <tr key={row.id}>
          <td><div className="table-name"><Picture image={row.image} profile={!isItem} sizes="48px" /><strong>{'title' in row ? row.title : row.name}</strong></div></td>
          <td>{'category' in row ? <span className={'admin-pill category-label ' + row.category}>{categories[row.category]}</span> : <Stars rating={row.rating} />}</td>
          <td>{'price' in row ? (row.hide_price ? 'Konsultasi harga' : rupiah(row.discount_price ?? row.price)) : row.role || '—'}</td><td><Publication status={row.status} /></td><td><DateText date={row.created_at} /></td>
          <td><div className="inline-actions">
            <button type="button" className="icon-button" onClick={() => setEditor({ record: row })} aria-label={'Edit ' + ('title' in row ? row.title : row.name)}><Pencil size={17} aria-hidden="true" /></button>
            {'title' in row && <button type="button" className="icon-button" disabled={copying}
              onClick={() => void copyItem(row)} title={'Salin ' + label} aria-label={'Salin ' + row.title}>
              <Copy size={17} aria-hidden="true" />
            </button>}
            <button type="button" className="icon-button icon-danger" onClick={() => setRemove(row)} aria-label={'Hapus ' + ('title' in row ? row.title : row.name)}><Trash2 size={17} aria-hidden="true" /></button>
          </div></td>
        </tr>)}</tbody>
      </table></div> : <StatusLine>Tidak ada {label} yang sesuai.</StatusLine>}
      <Pagination result={list.data} onPage={setPage} />
    </> : <ResourceStatus error={list.error} reload={list.reload} />}
    {activeEditor && <AdminDialog title={(activeEditor.record ? 'Edit ' : 'Tambah ') + label} close={closeEditor}>
      <ContentForm mode={mode} editor={activeEditor} notify={notify} onClose={closeEditor} onSaved={() => {
        notify(activeEditor.record ? 'Perubahan disimpan.' : 'Konten ditambahkan.'); closeEditor(); list.reload();
      }} />
    </AdminDialog>}
    {remove && <ConfirmDelete label={('title' in remove ? remove.title : remove.name)} onClose={() => setRemove(undefined)}
      onDelete={async () => { await api(apiPath + '/' + remove.id, { method: 'DELETE' }); notify('Konten dihapus.'); list.reload(); }} />}
  </section>;
}

function ContentForm({ mode, editor, notify, onClose, onSaved }: {
  mode: ContentMode; editor: Editor; notify: (text: string) => void; onClose: () => void; onSaved: () => void;
}) {
  const existing = editor.record;
  const item = existing && 'title' in existing ? existing : undefined;
  const quote = existing && 'name' in existing ? existing : undefined;
  const [image, setImage] = useState<ImageRef | null>(existing?.image ?? null);
  const [gallery, setGallery] = useState(item?.gallery ?? []);
  const [qris, setQris] = useState(item?.qris ?? null);
  const [demoAccounts, setDemoAccounts] = useState(item?.demo_accounts ?? []);
  const [hiddenPrice, setHiddenPrice] = useState(item?.hide_price ?? false);
  const [orderMode, setOrderMode] = useState<OrderMode>(item?.order_mode ?? (editor.category === 'service' ? 'consultation' : 'whatsapp'));
  const adLink = item?.status === 'published' ? new URL('/?iklan=' + item.id, window.location.origin).href : '';
  const [status, setStatus] = useState(existing?.status ?? 'draft');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [repo, setRepo] = useState('');
  const [token, setToken] = useState('');
  const [importing, setImporting] = useState(false);
  const [importNote, setImportNote] = useState('');
  const [title, setTitle] = useState(item?.title ?? '');
  const [description, setDescription] = useState(item?.description ?? '');
  const [technologies, setTechnologies] = useState(item?.technologies?.join('\n') ?? '');

  async function importGitHub() {
    setImporting(true); setError(''); setImportNote('');
    try {
      const result = await api<{ title: string; description: string; technologies: string; private: boolean }>(
        'admin/github-import', { method: 'POST', body: { repository: repo, token } });
      setTitle(result.title);
      setDescription(result.description);
      setTechnologies(result.technologies);
      setHiddenPrice(true);
      setStatus('draft');
      setImportNote(result.private ? 'Repositori privat dimuat. Tinjau informasi sebelum menerbitkan.' : 'Metadata GitHub dimuat. Lengkapi dan simpan proyek.');
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setToken(''); setImporting(false);
    }
  }

  const isItem = mode === 'items';
  const englishDefinitions = isItem ? itemEnglish : testimonialEnglish;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError('');
    const fields = new FormData(event.currentTarget);
    const body = {
      ...Object.fromEntries(fields), english: readEnglish(fields, englishDefinitions), media_id: fieldId(image),
      ...(isItem ? {
        show_in_catalog: fields.has('show_in_catalog'), show_in_slider: fields.has('show_in_slider'),
        demo_accounts: demoAccounts, gallery_ids: gallery.map(photo => photo.id), qris_media_id: fieldId(qris), hide_price: hiddenPrice, order_mode: orderMode } : {}),
    };
    try {
      await api('admin/' + mode + (existing ? '/' + existing.id : ''), { body, method: existing ? 'PUT' : 'POST' });
      onSaved();
    } catch (failure) { setError(errorMessage(failure)); setBusy(false); }
  }

  return <form className="admin-form" onSubmit={save}>
    <p className="muted">Status terbit membuat konten tampil di website.</p>
    {error && <StatusLine kind="error">{error}</StatusLine>}
    {isItem && !existing && <details className="admin-form-section">
      <summary>Tarik proyek dari GitHub</summary>
      <label>URL repositori<input value={repo} onChange={event => setRepo(event.target.value)} placeholder="https://github.com/pemilik/repositori" /></label>
      <label>Token GitHub untuk repositori privat<input type="password" autoComplete="off" value={token} onChange={event => setToken(event.target.value)} />
        <small>Gunakan token fine-grained untuk repositori yang dipilih. Token digunakan sekali dan dibersihkan setelah impor.</small></label>
      <button type="button" className="admin-button plain" disabled={busy || importing || !repo.trim()} onClick={() => void importGitHub()}>
        {importing ? 'Mengambil data…' : 'Ambil metadata'}
      </button>
      {importNote && <StatusLine kind="success">{importNote}</StatusLine>}
    </details>}
    <div className="admin-edit-grid">
      <MediaPicker label={isItem ? 'Gambar produk' : 'Avatar'} value={image} onChange={setImage} notify={notify} />
      <div className="admin-form">
        <div className="admin-fields">
          {isItem ? <>
            <label>Nama Produk<input name="title" required maxLength={150} value={title} onChange={event => setTitle(event.target.value)} /></label>
            <label>Kategori<select name="category" defaultValue={item?.category ?? editor.category ?? 'physical'}>
              {Object.entries(categories).map(([key, value]) => <option value={key} key={key}>{value}</option>)}
            </select></label>
            <label>Harga (IDR)<input name="price" type="number" min="0" max="2000000000" step="1" defaultValue={item?.price ?? 0} required /></label>
            <label>Harga diskon (IDR)<input name="discount_price" type="number" min="0" max="1999999999" step="1" defaultValue={item?.discount_price ?? ''} /></label>
            <label className="check-field"><input type="checkbox" checked={hiddenPrice} onChange={event => setHiddenPrice(event.target.checked)} /> Sembunyikan harga dan arahkan ke konsultasi</label>
          </> : <>
            <label>Nama<input name="name" required maxLength={120} defaultValue={quote?.name} /></label>
            <label>Perusahaan atau Peran<input name="role" maxLength={150} defaultValue={quote?.role} /></label>
            <label>Rating<select name="rating" defaultValue={quote?.rating ?? 5}>{[5, 4, 3, 2, 1].map(rating => <option key={rating}>{rating}</option>)}</select></label>
          </>}
          <label>Status<select name="status" value={status} onChange={event => setStatus(event.target.value === 'published' ? 'published' : 'draft')}>
            <option value="draft">Draf</option><option value="published">Terbit</option>
          </select></label>
        </div>
        {isItem ? <>
          <fieldset className="admin-form-section">
            <legend>Penempatan dan urutan</legend>
            <div className="admin-fields">
              <label className="check-field"><input type="checkbox" name="show_in_slider" defaultChecked={item?.show_in_slider ?? false} /> Tampil di slider utama</label>
              <label>Urutan slider<input type="number" name="slider_order" min={0} max={50} defaultValue={item?.slider_order ?? 0} required /><small>1 untuk slide pertama. 0 mengikuti urutan saat ini atau masuk di akhir.</small></label>
              <label className="check-field"><input type="checkbox" name="show_in_catalog" defaultChecked={item?.show_in_catalog ?? true} /> Tampil di katalog</label>
              <label>Urutan katalog<input type="number" name="catalog_order" min={0} max={99999} defaultValue={item?.catalog_order ?? 0} required /><small>Angka kecil tampil lebih dulu. 0 mengikuti urutan bawaan.</small></label>
            </div>
            <small>Pengaturan ini berlaku untuk produk berstatus Terbit.</small>
          </fieldset>
          <label>Deskripsi<textarea name="description" required rows={3} maxLength={2500} value={description} onChange={event => setDescription(event.target.value)} /></label>
          <label>Detail Produk atau Cakupan Layanan<textarea name="details" rows={3} maxLength={4000} defaultValue={item?.details} /></label>
        </> : <>
          <label>Ulasan<textarea name="review" required rows={4} maxLength={2500} defaultValue={quote?.review} /></label>
          {status === 'published' && <label className="check-field"><input type="checkbox" required name="verified" /> Testimoni ini berasal dari klien nyata dan telah diverifikasi.</label>}
        </>}
      </div>
    </div>
    <EnglishFields definitions={englishDefinitions} values={isItem ? item?.english : quote?.english} />
    {isItem && <>
      <fieldset className="admin-form-section"><legend>Galeri karya</legend>
        <div className="admin-fields">
          {gallery.map((photo, index) => <MediaPicker key={photo.id} label={'Foto ' + (index + 1)} value={photo} notify={notify}
            onChange={next => setGallery(current => next && current.some(entry => entry.id === next.id)
              ? current : current.flatMap(entry => entry.id === photo.id ? next ? [next] : [] : [entry]))} />)}
          {gallery.length < 8 && <MediaPicker label="Tambah foto galeri" value={null} notify={notify}
            onChange={next => { if (next) setGallery(current => current.some(entry => entry.id === next.id) ? current : [...current, next]); }} />}
        </div>
      </fieldset>
      <fieldset className="admin-form-section"><legend>Pemesanan dan pembayaran</legend><div className="admin-form">
        <label>Cara pemesanan<select value={hiddenPrice ? 'consultation' : orderMode} disabled={hiddenPrice}
          onChange={event => setOrderMode(event.target.value as OrderMode)}>
          <option value="whatsapp">Pesan via WhatsApp</option><option value="consultation">Konsultasi harga via WhatsApp</option><option value="qris">Bayar QRIS manual</option><option value="sumopod">Bayar QRIS Sumopod</option>
        </select></label>
        <label>Nomor WhatsApp khusus (opsional)<input type="tel" name="order_whatsapp" maxLength={15} pattern="[1-9][0-9]{7,14}" placeholder="628123456789" defaultValue={item?.order_whatsapp} />
          <small>Kosongkan untuk memakai nomor di Pengaturan.</small></label>
        <label>Isi pesan WhatsApp (opsional)<textarea name="order_message" rows={2} maxLength={500} defaultValue={item?.order_message} />
          <small>Gunakan {'{produk}'} untuk menyisipkan nama produk.</small></label>
        {!hiddenPrice && orderMode === 'qris' && <MediaPicker label="Gambar QRIS" value={qris} onChange={setQris} notify={notify} />}
      </div></fieldset>
      <fieldset className="admin-form-section"><legend>Teknologi dan demo</legend><div className="admin-form">
        <label>Teknologi (opsional)<textarea name="technologies" rows={3} maxLength={1500} value={technologies} onChange={event => setTechnologies(event.target.value)} />
          <small>Satu teknologi per baris, maksimal 25.</small></label>
        <label>Link demo (opsional)<input type="url" name="demo_url" maxLength={500} placeholder="https://" defaultValue={item?.demo_url} /></label>
        <div className="admin-fields">
          <label>Username demo<input name="demo_username" maxLength={120} defaultValue={item?.demo_username} /></label>
          <label>Password demo<input name="demo_password" maxLength={120} defaultValue={item?.demo_password} /></label>
        </div>
        <label>Cara membagikan akun<select name="demo_access" defaultValue={item?.demo_access ?? 'direct'}>
          <option value="direct">Tampilkan langsung</option><option value="email">Kirim via email</option>
        </select></label>
        {demoAccounts.map((account, index) => <div className="admin-fields" key={index}>
          {(['label', 'username', 'password'] as const).map(field => <label key={field}>
            {{ label: 'Peran akun', username: 'Username tambahan', password: 'Password tambahan' }[field]}
            <input value={account[field]} required={field !== 'label'} maxLength={field === 'label' ? 100 : 120}
              onChange={event => setDemoAccounts(rows => rows.map((row, pos) => pos === index ? { ...row, [field]: event.target.value } : row))} />
          </label>)}
          <button type="button" onClick={() => setDemoAccounts(rows => rows.filter((_, pos) => pos !== index))}>Hapus akun {index + 1}</button>
        </div>)}
        <button className="admin-button plain" type="button" disabled={demoAccounts.length >= 10}
          onClick={() => setDemoAccounts(rows => [...rows, { label: '', username: '', password: '' }])}>Tambah akun demo</button>
        <p className="muted">Gunakan akun khusus pengujian demo.</p>
      </div></fieldset>
      <fieldset className="admin-form-section"><legend>Link iklan</legend>
        {adLink ? <div className="admin-form"><label>Link produk<input value={adLink} readOnly onFocus={event => event.target.select()} /></label>
          <div className="inline-actions"><button type="button" className="admin-button plain" onClick={async () => {
            try { await navigator.clipboard.writeText(adLink); notify('Link iklan disalin.'); }
            catch { notify('Pilih dan salin link dari kolom.'); }
          }}>Salin link</button><a href={adLink} target="_blank" rel="noopener noreferrer">Buka pratinjau</a></div></div>
          : <p className="muted">Simpan sebagai Terbit untuk mendapatkan link iklan.</p>}
      </fieldset>
    </>}
    <div className="admin-form-actions"><button className="admin-button plain" type="button" onClick={onClose} disabled={busy}>Batal</button>
      <button className="admin-button primary" type="submit" disabled={busy}><Save size={17} aria-hidden="true" />{busy ? 'Menyimpan…' : 'Simpan Perubahan'}</button></div>
  </form>;
}
