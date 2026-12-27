'use client';

import { useState } from 'react';
import { CloudUpload, Crop, Images, Pencil, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import type { Media, PageResult } from '@/lib/types';
import { Picture } from '@/components/ui/picture';
import { StatusLine } from '@/components/ui/status';
import { AdminDialog, ConfirmDelete, MediaUpload, Pagination, ResourceStatus, SearchBox, useResource } from './admin-ui';

export function MediaManager({ create, onCreateHandled, initialSearch = '', notify }: {
  create: boolean; onCreateHandled: () => void; initialSearch?: string; notify: (text: string) => void;
}) {
  const [search, setSearch] = useState(initialSearch);
  const [mime, setMime] = useState('');
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<Media | 'new'>();
  const [cropSource, setCropSource] = useState<Media>();
  const [remove, setRemove] = useState<Media>();
  const result = useResource<PageResult<Media>>('admin/media?' + new URLSearchParams({ q: search, mime, page: String(page) }));
  const editing = editor ?? (create ? 'new' : undefined);

  function close() { setEditor(undefined); setCropSource(undefined); onCreateHandled(); }

  return <section className="admin-card manager">
    <header className="manager-heading"><Images size={22} aria-hidden="true" /><div><h2>Galeri Media</h2><p>Unggah dan kelola gambar untuk portofolio.</p></div></header>
    <div className="admin-toolbar"><SearchBox value={search} onChange={value => { setSearch(value); setPage(1); }} label="Cari media" />
      <select aria-label="Format media" value={mime} onChange={event => { setMime(event.target.value); setPage(1); }}>
        <option value="">Semua Format</option><option value="image/png">PNG</option><option value="image/jpeg">JPEG</option><option value="image/webp">WebP</option>
      </select>
      <button type="button" className="admin-button primary" onClick={() => setEditor('new')}><CloudUpload size={18} aria-hidden="true" />Unggah Media</button>
    </div>
    {result.data ? <>
      {result.data.rows.length ? <div className="admin-media-grid">{result.data.rows.map(image => <article className="media-tile" key={image.id}>
        <Picture image={image} sizes="240px" /><div className="media-tile-detail"><strong title={image.name}>{image.name}</strong>
          <div className="muted">{image.width} × {image.height} px · {Math.ceil(image.size / 1024)} KB</div><p title={image.alt}>{image.alt}</p>
          <footer><span className="admin-pill">{image.usage ? 'Dipakai ' + image.usage : 'Belum digunakan'}</span>
            <div className="inline-actions">
              <button type="button" className="icon-button" onClick={() => setEditor(image)} aria-label={'Edit ' + image.name}><Pencil size={16} aria-hidden="true" /></button>
              <button type="button" className="icon-button" onClick={() => setCropSource(image)} aria-label={'Crop ' + image.name}><Crop size={16} aria-hidden="true" /></button>
              <button type="button" className="icon-button icon-danger" onClick={() => setRemove(image)} disabled={image.usage > 0}
                title={image.usage > 0 ? 'Lepaskan gambar dari konten terlebih dahulu' : undefined} aria-label={'Hapus ' + image.name}><Trash2 size={16} aria-hidden="true" /></button>
            </div></footer>
        </div>
      </article>)}</div> : <StatusLine>Belum ada media yang sesuai.</StatusLine>}
      <Pagination result={result.data} onPage={setPage} />
    </> : <ResourceStatus error={result.error} reload={result.reload} />}
    {editing && <AdminDialog title={editing === 'new' ? 'Unggah Media' : 'Edit Media'} close={close}>
      <MediaUpload existing={editing === 'new' ? undefined : editing} onCancel={close} onSaved={() => { notify('Media disimpan.'); close(); result.reload(); }} />
    </AdminDialog>}
    {cropSource && <AdminDialog title="Crop Foto Galeri" close={close}>
      <MediaUpload cropSource={cropSource} onCancel={close} onSaved={(_, mode) => { notify(mode === 'replace' ? 'Hasil crop diterapkan pada gambar yang dipakai.' : 'Salinan crop disimpan ke galeri.'); close(); result.reload(); }} />
    </AdminDialog>}
    {remove && <ConfirmDelete label={remove.name} onClose={() => setRemove(undefined)} onDelete={async () => {
      await api('admin/media/' + remove.id, { method: 'DELETE' }); notify('Media dihapus.'); result.reload();
    }} />}
  </section>;
}
