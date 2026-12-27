'use client';

import { useEffect, useId, useRef, useState, type PointerEvent, type FormEvent, type ReactNode } from 'react';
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
      {upload ? <MediaUpload png={png} cropSource={cropSource} onCancel={() => { setCropSource(undefined); setUpload(false); }} onSaved={(media, mode) => {
        if (!mode || (mode === 'replace' && value?.id === media.id)) onChange(media);
        setOpen(false);
        notify(mode === 'replace' ? 'Hasil crop diterapkan pada gambar yang dipakai.' : mode === 'copy' ? 'Salinan crop disimpan ke galeri.' : 'Gambar diunggah ke galeri.');
      }} /> : <>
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

type CropSaveMode = 'replace' | 'copy';

export function MediaUpload({ existing, cropSource, png = false, onSaved, onCancel }: {
  existing?: Media; cropSource?: ImageRef; png?: boolean; onSaved: (file: Media, mode?: CropSaveMode) => void; onCancel: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState('');
  const [autoUpload, setAutoUpload] = useState(!existing && !cropSource);
  const [crop, setCrop] = useState(Boolean(cropSource));
  const [saveMode, setSaveMode] = useState<CropSaveMode>('copy');
  const canReplaceCrop = Boolean(cropSource && cropSource.id > 0);
  const sourceUrl = preview || cropSource?.url;
  const [ratio, setRatio] = useState<keyof typeof cropRatios | 'original' | 'free'>('original');
  const [frame, setFrame] = useState({ x: 0, y: 0, w: 1, h: 1 });
  const [loadedSource, setLoadedSource] = useState<string>();
  const image = useRef<HTMLImageElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ x: number; y: number; frame: typeof frame; resize: boolean } | null>(null);
  const cropReady = loadedSource === sourceUrl;

  function resetFrame(next: typeof ratio, photo: HTMLImageElement) {
    const ratioInImage = next === 'free' || next === 'original'
      ? 1 : cropRatios[next] * photo.naturalHeight / photo.naturalWidth;
    const w = Math.min(1, ratioInImage);
    const h = Math.min(1, 1 / ratioInImage);
    setFrame({ x: (1 - w) / 2, y: (1 - h) / 2, w, h });
  }

  function startGesture(event: PointerEvent<HTMLButtonElement>, resize: boolean) {
    if (event.button !== 0 || busy) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = { x: event.clientX, y: event.clientY, frame, resize };
  }

  function moveGesture(event: PointerEvent<HTMLButtonElement>) {
    const start = gesture.current;
    const bounds = stage.current?.getBoundingClientRect();
    if (!start || !bounds?.width || !bounds.height) return;
    const dx = (event.clientX - start.x) / bounds.width;
    const dy = (event.clientY - start.y) / bounds.height;
    const { x, y, w, h } = start.frame;
    if (!start.resize) {
      setFrame({ x: Math.max(0, Math.min(1 - w, x + dx)), y: Math.max(0, Math.min(1 - h, y + dy)), w, h });
    } else if (ratio === 'free') {
      setFrame({ x, y, w: Math.max(.03, Math.min(1 - x, w + dx)), h: Math.max(.03, Math.min(1 - y, h + dy)) });
    } else {
      const change = Math.abs(dx / w) >= Math.abs(dy / h) ? dx / w : dy / h;
      const scale = Math.min((1 - x) / w, (1 - y) / h, Math.max(.08, 1 + change));
      setFrame({ x, y, w: w * scale, h: h * scale });
    }
  }

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function uploadFile(payload: FormData, mode?: CropSaveMode) {
    const file = payload.get('file');
    if (file instanceof File && file.size === 0) payload.delete('file');
    if (file instanceof File && file.size > 5 * 1024 * 1024) { setError('Ukuran gambar maksimal 5 MB.'); setBusy(false); return; }
    setBusy(true); setError('');
    try {
      const mediaId = mode === 'replace' ? cropSource?.id : existing?.id;
      const result = await api<Media>('admin/media' + (mediaId ? '/' + mediaId : ''), { method: 'POST', body: payload });
      onSaved(result, mode);
    } catch (failure) { setError(errorMessage(failure)); setBusy(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (busy) return;
    const payload = new FormData(event.currentTarget);
    const mode = cropSource ? (canReplaceCrop ? saveMode : 'copy') : undefined;
    if (crop && sourceUrl) {
      const photo = image.current;
      if (!photo || !cropReady) return;
      const output = document.createElement('canvas');
      const width = frame.w * photo.naturalWidth;
      const height = frame.h * photo.naturalHeight;
      const scale = Math.min(1, 1200 / Math.max(width, height));
      output.width = Math.round(width * scale);
      output.height = Math.round(height * scale);
      const context = output.getContext('2d');
      if (!context) { setError('Crop gambar tidak tersedia di browser ini.'); return; }
      if (Math.min(output.width, output.height) < 32) {
        setError('Hasil crop terlalu kecil. Kurangi zoom atau pilih rasio lain.');
        return;
      }
      context.drawImage(photo, frame.x * photo.naturalWidth, frame.y * photo.naturalHeight,
        width, height, 0, 0, output.width, output.height);
      setBusy(true);
      const mime = png || (mode === 'replace' && cropSource?.mime === 'image/png') ? 'image/png' : 'image/webp';
      const blob = await new Promise<Blob | null>(resolve => output.toBlob(resolve, mime, .9));
      if (!blob) { setError('Crop gambar gagal. Silakan coba lagi.'); setBusy(false); return; }
      payload.set('file', blob, blob.type === 'image/webp' ? 'gambar-crop.webp' : 'gambar-crop.png');
    }
    await uploadFile(payload, mode);
  }

  return <form className="admin-form" onSubmit={submit}>
    {error && <StatusLine kind="error">{error}</StatusLine>}
    {!cropSource && <label className="check-field"><input type="checkbox" checked={crop} disabled={busy}
      onChange={event => { setLoadedSource(undefined); setCrop(event.target.checked); }} /> Crop gambar sebelum unggah</label>}
    {crop && sourceUrl && <fieldset className="admin-form-section" disabled={busy}>
      <legend>Pratinjau crop</legend>
      <label>Rasio foto<select value={ratio} onChange={event => {
        const next = event.target.value as typeof ratio;
        setRatio(next);
        if (image.current && cropReady) resetFrame(next, image.current);
      }}>
        <option value="original">Rasio asli</option>
        <option value="free">Bebas</option>
        {Object.keys(cropRatios).map(value => <option key={value}>{value}</option>)}
      </select></label>
      <small>Geser bingkai untuk memindahkan area crop. Tarik sudut kanan bawah untuk mengubah ukurannya.</small>
      <div className="media-crop-preview">
        <div className="media-crop-stage" ref={stage}>
          {/* The crop stage follows the intrinsic dimensions of the source image. */}
          <img key={sourceUrl} className="media-crop-source" src={sourceUrl} alt="Foto untuk crop" draggable={false}
            onLoad={event => { image.current = event.currentTarget; resetFrame(ratio, event.currentTarget); setLoadedSource(sourceUrl); }}
            onError={() => { setLoadedSource(undefined); setError('Foto gagal dimuat untuk crop.'); }} />
          {cropReady && <div className="media-crop-frame" style={{
            left: frame.x * 100 + '%', top: frame.y * 100 + '%', width: frame.w * 100 + '%', height: frame.h * 100 + '%',
          }}>
            <button type="button" className="media-crop-move" aria-label="Geser bingkai crop"
              onPointerDown={event => startGesture(event, false)} onPointerMove={moveGesture} onLostPointerCapture={() => { gesture.current = null; }}
              onKeyDown={event => {
                const dx = event.key === 'ArrowRight' ? .02 : event.key === 'ArrowLeft' ? -.02 : 0;
                const dy = event.key === 'ArrowDown' ? .02 : event.key === 'ArrowUp' ? -.02 : 0;
                if (!dx && !dy) return;
                event.preventDefault();
                setFrame(current => ({ ...current, x: Math.max(0, Math.min(1 - current.w, current.x + dx)),
                  y: Math.max(0, Math.min(1 - current.h, current.y + dy)) }));
              }} />
            <button type="button" className="media-crop-resize" aria-label="Ubah ukuran bingkai crop"
              onPointerDown={event => startGesture(event, true)} onPointerMove={moveGesture} onLostPointerCapture={() => { gesture.current = null; }} />
          </div>}
        </div>
      </div>
    </fieldset>}
    {(!crop || !preview) && (preview || existing) && <Picture className="media-preview" image={preview ? { id: 0, url: preview, alt: 'Pratinjau gambar', mime: '' } : existing} />}
    {!cropSource && <label>{existing ? 'File pengganti (opsional)' : 'Pilih file'} <input type="file" name="file" required={!existing}
      accept={png ? 'image/png' : 'image/png,image/jpeg,image/webp'}
      disabled={busy} onChange={event => {
        const file = event.target.files?.[0];
        setLoadedSource(undefined); setError('');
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
    {canReplaceCrop && <fieldset className="admin-form-section" disabled={busy}>
      <legend>Simpan hasil crop</legend>
      <label className="check-field"><input type="radio" name="crop-save-mode" checked={saveMode === 'replace'}
        onChange={() => setSaveMode('replace')} aria-describedby="crop-replace-help" /> Terapkan ke gambar yang dipakai</label>
      <small id="crop-replace-help">Mengganti gambar di semua produk dan halaman yang memakai media ini.</small>
      <label className="check-field"><input type="radio" name="crop-save-mode" checked={saveMode === 'copy'}
        onChange={() => setSaveMode('copy')} aria-describedby="crop-copy-help" /> Simpan sebagai media baru</label>
      <small id="crop-copy-help">Membuat salinan di Galeri / Media dan mempertahankan gambar asli.</small>
    </fieldset>}
    <div className="admin-form-actions"><button className="admin-button plain" type="button" onClick={onCancel} disabled={busy}>Batal</button>
      <button className="admin-button primary" type="submit" disabled={busy || Boolean(crop && sourceUrl && !cropReady)}><CloudUpload size={17} aria-hidden="true" />{busy ? 'Menyimpan…' : cropSource ? (canReplaceCrop && saveMode === 'replace' ? 'Terapkan Crop' : 'Simpan Salinan Crop') : 'Simpan Media'}</button></div>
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
