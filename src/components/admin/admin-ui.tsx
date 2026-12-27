'use client';

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronLeft, ChevronRight, CloudUpload, Search, X } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import type { ImageRef, Media, PageResult, Socials } from '@/lib/types';
import { Picture } from '@/components/ui/picture';
import { StatusLine } from '@/components/ui/status';
import { useAdminTheme } from './admin-theme';

export function useResource<T>(path: string) {
  const [state, setState] = useState<{ path: string; data?: T; error?: string }>({ path: '' });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api<T>(path, { signal: controller.signal }).then(data => {
      if (!controller.signal.aborted) setState({ path, data });
    }).catch(failure => {
      if (!controller.signal.aborted) setState({ path, error: errorMessage(failure) });
    });
    return () => controller.abort();
  }, [path, revision]);

  function reload() {
    setState({ path: '' });
    setRevision(value => value + 1);
  }
  return {
    data: state.path === path ? state.data : undefined,
    error: state.path === path ? state.error : undefined,
    reload,
  };
}

export function ResourceStatus({ error, reload }: { error?: string; reload: () => void }) {
  return error ? <StatusLine kind="error">{error} <button type="button" className="admin-text-link" onClick={reload}>Coba lagi</button></StatusLine>
    : <StatusLine kind="loading">Memuat data…</StatusLine>;
}

export function AdminDialog({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const { tone } = useAdminTheme();
  const ref = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement as HTMLElement | null;
    dialog?.showModal();
    return () => {
      dialog?.close();
      previous?.focus();
    };
  }, []);
  return createPortal(<dialog ref={ref} className={'admin-dialog tone-' + tone} aria-labelledby={headingId} onCancel={event => { event.preventDefault(); close(); }}>
    <header><h2 id={headingId}>{title}</h2><button type="button" className="icon-button" aria-label="Tutup" onClick={close}><X size={20} aria-hidden="true" /></button></header>
    <div className="admin-dialog-body">{children}</div>
  </dialog>, document.body);
}

export function ConfirmDelete({ label, onDelete, onClose }: { label: string; onDelete: () => Promise<void>; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function remove() {
    setError(''); setBusy(true);
    try { await onDelete(); onClose(); }
    catch (failure) { setError(errorMessage(failure)); setBusy(false); }
  }
  return <AdminDialog title="Konfirmasi hapus" close={() => { if (!busy) onClose(); }}>
    <p>Hapus {label}?</p>
    {error && <StatusLine kind="error">{error}</StatusLine>}
    <div className="admin-form-actions"><button type="button" className="admin-button plain" disabled={busy} onClick={onClose}>Batal</button>
      <button type="button" className="admin-button danger" disabled={busy} onClick={remove}>{busy ? 'Menghapus…' : 'Hapus'}</button></div>
  </AdminDialog>;
}

export function Pagination({ result, onPage }: { result: PageResult<unknown>; onPage: (page: number) => void }) {
  return <div className="admin-pagination">
    <span>{result.total} data · Halaman {result.page} dari {result.pages}</span>
    <div><button type="button" className="icon-button" aria-label="Halaman sebelumnya" onClick={() => onPage(result.page - 1)} disabled={result.page <= 1}><ChevronLeft size={18} aria-hidden="true" /></button>
      <button type="button" className="icon-button" aria-label="Halaman berikutnya" onClick={() => onPage(result.page + 1)} disabled={result.page >= result.pages}><ChevronRight size={18} aria-hidden="true" /></button></div>
  </div>;
}

export function SearchBox({ value, onChange, label = 'Cari data' }: { value: string; onChange: (value: string) => void; label?: string }) {
  return <label className="admin-search"><Search size={18} aria-hidden="true" /><input type="search"
    aria-label={label} value={value} maxLength={150} onChange={event => onChange(event.target.value)} placeholder={label + '…'} /></label>;
}

export function DateText({ date }: { date: string }) {
  const parsed = new Date(date.replace(' ', 'T') + 'Z');
  return <>{Number.isNaN(parsed.valueOf()) ? '—' : new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' }).format(parsed)}</>;
}

export function Publication({ status }: { status: 'draft' | 'published' }) {
  return <span className={'admin-pill ' + status}>{status === 'published' ? 'Terbit' : 'Draf'}</span>;
}

export function MediaPicker({ label, value, onChange, png = false, notify }: {
  label: string; value: ImageRef | null; onChange: (image: ImageRef | null) => void; png?: boolean; notify: (text: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [upload, setUpload] = useState(false);
  const [cropSource, setCropSource] = useState<ImageRef>();
  const resource = useResource<PageResult<Media>>(open && !upload
    ? 'admin/media?' + new URLSearchParams({ q: search, page: String(page), ...(png ? { mime: 'image/png' } : {}) })
    : '');
  return <div className="media-picker">
    <span className="field-label">{label}</span>
    <Picture className="media-preview" image={value} sizes="220px" />
    {value && <span className="muted media-alt">{value.alt}</span>}
    <div className="inline-actions"><button className="admin-button plain" type="button" onClick={() => { setCropSource(undefined); setUpload(false); setOpen(true); }}>{value ? 'Ganti gambar' : 'Pilih gambar'}</button>
      {value && <button className="admin-button plain" type="button" onClick={() => { setCropSource(value); setUpload(true); setOpen(true); }}>Crop foto</button>}
      {value && <button className="admin-button plain" type="button" onClick={() => onChange(null)}>Lepas</button>}</div>
    {open && <AdminDialog title={cropSource ? 'Crop foto' : upload ? 'Unggah gambar' : 'Pilih gambar dari galeri'} close={() => setOpen(false)}>
      {upload ? <MediaUpload png={png} cropSource={cropSource} onCancel={() => { setCropSource(undefined); setUpload(false); }} onSaved={media => { onChange(media); setOpen(false); notify('Gambar diunggah ke galeri.'); }} /> : <>
        <div className="admin-toolbar"><SearchBox value={search} onChange={value => { setSearch(value); setPage(1); }} label="Cari media" />
          <button type="button" className="admin-button primary" onClick={() => setUpload(true)}><CloudUpload size={17} aria-hidden="true" />Unggah</button>
        </div>
        {resource.data ? <>
          {resource.data.rows.length ? <div className="picker-grid">{resource.data.rows.map(media => <div key={media.id}><button type="button" className="picker-tile w-full"
            onClick={() => { onChange(media); setOpen(false); }}><Picture image={media} sizes="160px" /><span>{media.alt}</span>
            {value?.id === media.id && <Check size={16} aria-label="Dipilih" />}</button><button type="button" className="admin-button plain" aria-label={'Crop foto '+ media.alt} onClick={() => { setCropSource(media); setUpload(true); }}>Crop foto</button></div>)}</div> : <StatusLine>Belum ada gambar yang sesuai.</StatusLine>}
          <Pagination result={resource.data} onPage={setPage} />
        </> : <ResourceStatus error={resource.error} reload={resource.reload} />}
      </>}
    </AdminDialog>}
  </div>;
}

const cropRatios = { '1:1': 1, '4:3': 4 / 3, '16:9': 16 / 9, '3:2': 3 / 2, '4:5': 4 / 5, '9:16': 9 / 16 };

export function MediaUpload({ existing, cropSource, png = false, onSaved, onCancel }: {
  existing?: Media; cropSource?: ImageRef; png?: boolean; onSaved: (file: Media) => void; onCancel: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState('');
  const [autoUpload, setAutoUpload] = useState(!existing && !cropSource);
  const [crop, setCrop] = useState(Boolean(cropSource));
  const sourceUrl = preview || cropSource?.url;
  const [ratio, setRatio] = useState<keyof typeof cropRatios | "original">("original");
  const [horizontal, setHorizontal] = useState(50);
  const [vertical, setVertical] = useState(50);
  const [zoom, setZoom] = useState(100);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [cropReady, setCropReady] = useState(false);

  useEffect(() => {
    const output = canvas.current;
    if (!crop || !sourceUrl || !output) return;
    const context = output.getContext('2d');
    if (!context) return;
    const source = new Image();
    source.onload = () => {
      const aspect = ratio === 'original' ? source.naturalWidth / source.naturalHeight : cropRatios[ratio];
      const width = Math.min(source.naturalWidth, source.naturalHeight * aspect) * 100 / zoom;
      const height = width / aspect;
      const scale = Math.min(1, 1200 / Math.max(width, height));
      output.width = Math.max(1, Math.round(width * scale));
      output.height = Math.max(1, Math.round(height * scale));
      context.drawImage(source, (source.naturalWidth - width) * horizontal / 100,
        (source.naturalHeight - height) * vertical / 100, width, height, 0, 0, output.width, output.height);
      setCropReady(true);
    };
    source.onerror = () => setError('Gambar tidak dapat dibuka untuk crop.');
    source.src = sourceUrl;
    return () => { source.onload = null; source.onerror = null; };
  }, [crop, sourceUrl, horizontal, vertical, zoom, ratio]);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function uploadFile(payload: FormData) {
    const file = payload.get('file');
    if (file instanceof File && file.size === 0) payload.delete('file');
    if (file instanceof File && file.size > 5 * 1024 * 1024) { setError('Ukuran gambar maksimal 5 MB.'); setBusy(false); return; }
    setBusy(true); setError('');
    try {
      const result = await api<Media>('admin/media' + (existing ? '/' + existing.id : ''), { method: 'POST', body: payload });
      onSaved(result);
    } catch (failure) { setError(errorMessage(failure)); setBusy(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.stopPropagation();
    const payload = new FormData(event.currentTarget);
    if (crop && sourceUrl) {
      const output = canvas.current;
      if (!output || !cropReady) return;
      if (Math.min(output.width, output.height) < 32) {
        setError('Hasil crop terlalu kecil. Kurangi zoom atau pilih rasio lain.');
        return;
      }
      setBusy(true);
      const blob = await new Promise<Blob | null>(resolve => output.toBlob(resolve, png ? 'image/png' : 'image/webp', .9));
      if (!blob) { setError('Crop gambar gagal. Silakan coba lagi.'); setBusy(false); return; }
      payload.set('file', blob, blob.type === 'image/webp' ? 'gambar-crop.webp' : 'gambar-crop.png');
    }
    await uploadFile(payload);
  }

  return <form className="admin-form" onSubmit={submit}>
    {error && <StatusLine kind="error">{error}</StatusLine>}
    {!cropSource && <label className="check-field"><input type="checkbox" checked={crop} disabled={busy}
      onChange={event => { setCropReady(false); setCrop(event.target.checked); }} /> Crop gambar sebelum unggah</label>}
    {crop && sourceUrl && <fieldset className="admin-form-section" disabled={busy}>
      <legend>Pratinjau crop</legend>
      <div className="media-crop-layout">
      <div className="media-crop-preview"><canvas ref={canvas} aria-label="Hasil crop" /></div>
      <div className="media-crop-controls">
      <label>Rasio foto<select value={ratio} onChange={event => {
        const nextRatio = event.target.value as typeof ratio;
        if (nextRatio !== ratio) {
          setCropReady(false);
          setError('');
          setRatio(nextRatio);
        }
      }}>
        <option value="original">Rasio asli</option>
        {Object.keys(cropRatios).map(value => <option key={value}>{value}</option>)}
      </select></label>
      <label>Perbesar <input type="range" min={100} max={300} value={zoom}
        onChange={event => { setCropReady(false); setZoom(Number(event.target.value)); }} /></label>
      <label>Posisi horizontal <input type="range" min={0} max={100} value={horizontal}
        onChange={event => { setCropReady(false); setHorizontal(Number(event.target.value)); }} /></label>
      <label>Posisi vertikal <input type="range" min={0} max={100} value={vertical}
        onChange={event => { setCropReady(false); setVertical(Number(event.target.value)); }} /></label>
      </div></div>
    </fieldset>}
    {(!crop || !preview) && (preview || existing) && <Picture className="media-preview" image={preview ? { id: 0, url: preview, alt: 'Pratinjau gambar', mime: '' } : existing} />}
    {!cropSource && <label>{existing ? 'File pengganti (opsional)' : 'Pilih file'} <input type="file" name="file" required={!existing}
      accept={png ? 'image/png' : 'image/png,image/jpeg,image/webp'}
      disabled={busy} onChange={event => {
        const file = event.target.files?.[0];
        setCropReady(false); setHorizontal(50); setVertical(50); setZoom(100); setError('');
        setPreview(file ? URL.createObjectURL(file) : '');
        if (file && autoUpload && !existing && !crop) {
          const payload = new FormData();
          payload.set('file', file);
          const englishAlt = event.currentTarget.form?.elements.namedItem('alt_en');
          if (englishAlt instanceof HTMLInputElement) payload.set('alt_en', englishAlt.value);
          payload.set('alt', file.name.replace(/\.[^.]+$/, '').replaceAll(/[_-]/g, ' ').slice(0, 200) || 'Gambar');
          void uploadFile(payload);
        }
      }} />
      <small>{png ? 'PNG' : 'PNG, JPEG, atau WebP'} · maksimal 5 MB</small></label>}
    {!existing && !crop && <label className="check-field"><input type="checkbox" checked={autoUpload} onChange={event => setAutoUpload(event.target.checked)} /> Unggah otomatis saat memilih file</label>}
    <label>Teks alternatif <input name="alt" required maxLength={200} defaultValue={existing?.alt ?? cropSource?.alt ?? (cropSource ? 'Foto produk' : '')} placeholder="Jelaskan isi gambar" /></label>
    <label>Teks alternatif Inggris (opsional)<input lang="en" name="alt_en" maxLength={200} defaultValue={existing?.alt_en ?? cropSource?.alt_en} /></label>
    <div className="admin-form-actions"><button className="admin-button plain" type="button" onClick={onCancel} disabled={busy}>Batal</button>
      <button className="admin-button primary" type="submit" disabled={busy || Boolean(crop && sourceUrl && !cropReady)}><CloudUpload size={17} aria-hidden="true" />{busy ? 'Menyimpan…' : cropSource ? 'Simpan Salinan Crop' : 'Simpan Media'}</button></div>
  </form>;
}

const socialFields = { instagram: 'Instagram', youtube: 'YouTube', tiktok: 'TikTok', linkedin: 'LinkedIn', github: 'GitHub' } as const;

export function SocialFields({ socials }: { socials: Socials }) {
  return <fieldset className="admin-form-section"><legend>Media Sosial</legend><div className="admin-fields">
    {Object.entries(socialFields).map(([key, label]) => <label key={key}>{label}<input type="url" name={key}
      placeholder="https://" maxLength={300} defaultValue={socials[key as keyof Socials]} /></label>)}
  </div></fieldset>;
}

export function readSocials(fields: FormData): Socials {
  return Object.fromEntries(Object.keys(socialFields).map(key => [key, String(fields.get(key) ?? '')]));
}

export function fieldId(image: ImageRef | null) { return image?.id ?? null; }
