import type { ReactNode } from 'react';

type Field = [name: string, label: string, maxLength: number, rows?: number];

export const itemEnglish: Field[] = [
  ['title', 'Nama produk', 150], ['description', 'Deskripsi', 2500, 3], ['details', 'Detail', 4000, 3],
  ['technologies', 'Teknologi (satu per baris)', 2050, 3],
  ['order_message', 'Pesan WhatsApp (gunakan {product} untuk nama produk)', 500, 2],
];
export const testimonialEnglish: Field[] = [['role', 'Perusahaan atau Peran', 150], ['review', 'Ulasan', 2500, 4]];
export const profileEnglish: Field[] = [
  ['name', 'Nama', 120], ['location', 'Domisili', 120], ['experience', 'Durasi pengalaman', 120],
  ['availability', 'Status', 120], ['description', 'Deskripsi', 4000, 4], ['skills', 'Keahlian (satu per baris)', 2430, 4],
];
export const settingsEnglish: Field[] = [['featured_title', 'Judul slider beranda', 100], ['brand', 'Nama brand', 80], ['seo_title', 'Judul halaman', 110], ['seo_description', 'Deskripsi SEO', 250, 3]];

export function readEnglish(fields: FormData, definitions: Field[]) {
  return Object.fromEntries(definitions.map(([name]) => {
    const value = String(fields.get('en_' + name) ?? '').trim();
    return [name, name === 'skills' || name === 'technologies' ? englishLines(value) : value];
  }));
}

export function englishLines(value: string) {
  return value.split('\n').map(line => line.trim()).filter(Boolean);
}

export function EnglishFields({ definitions, values, children }: {
  definitions: Field[]; values?: object; children?: ReactNode;
}) {
  const entries = (values ?? {}) as Record<string, unknown>;
  return <fieldset className="admin-form-section"><legend>Terjemahan Inggris (opsional)</legend>
    <p className="muted">Kolom yang kosong tetap menampilkan teks bahasa Indonesia.</p>
    <div className="admin-fields">{definitions.map(([name, label, maxLength, rows]) => {
      const raw = entries[name];
      const value = Array.isArray(raw) ? raw.join('\n') : typeof raw === 'string' ? raw : '';
      return <label key={name}>{label}{rows
        ? <textarea lang="en" name={'en_' + name} maxLength={maxLength} rows={rows} defaultValue={value} />
        : <input lang="en" name={'en_' + name} maxLength={maxLength} defaultValue={value} />}</label>;
    })}</div>
    {children}
  </fieldset>;
}
