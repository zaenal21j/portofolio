'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Picture } from '@/components/ui/picture';
import type { ImageRef, Item } from '@/lib/types';
import { rupiah } from '@/lib/whatsapp';
import { WhatsApp } from './visuals';
import { api } from '@/lib/api';
import { publicError, useLanguage, type Message } from '@/lib/language';

export function ItemPrice({ item }: { item: Item }) {
  const { language, t } = useLanguage();
  if (item.hide_price) return <strong className="item-price">{t('Konsultasi harga')}</strong>;
  return <strong className="item-price">
    {item.category === 'service' && t('Mulai') + ' '}
    {item.discount_price != null && <del>{rupiah(item.price, language)}</del>}
    {rupiah(item.discount_price ?? item.price, language)}
  </strong>;
}

export function ImagePopup({ image, title, children, triggerClass = 'public-button blue-button', triggerLabel }: {
  image: ImageRef; title: string; children: ReactNode; triggerClass?: string; triggerLabel?: string;
}) {
  const { t } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" className={triggerClass} aria-label={triggerLabel} onClick={() => dialog.current?.showModal()}>{children}</button>
    <dialog className="image-popup" ref={dialog} aria-label={title} onKeyDown={event => event.stopPropagation()}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div>
        <header><h3>{title}</h3><button type="button" className="round-key" aria-label={t('Tutup gambar')} onClick={() => dialog.current?.close()}><X size={20} /></button></header>
        <Picture image={image} sizes="85vw" />
      </div>
    </dialog>
  </>;
}

export function GalleryPopup({ images, index, title, children, animate }: {
  images: ImageRef[]; index: number; title: string; children: ReactNode; animate: boolean;
}) {
  const { t } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const [current, setCurrent] = useState(index);
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(true);
  function move(step: number) {
    setCurrent(previous => (previous + step + images.length) % images.length);
  }
  useEffect(() => {
    if (!animate || !open || !playing || images.length < 2) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setCurrent(previous => (previous + 1) % images.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [animate, open, playing, images.length]);
  return <>
    <button type="button" className="gallery-open" aria-label={t('Perbesar foto galeri')} onClick={() => {
      setCurrent(index); setPlaying(true); dialog.current?.showModal(); setOpen(true);
    }}>{children}</button>
    <dialog className="image-popup gallery-popup" ref={dialog} aria-label={title} onClose={() => setOpen(false)}
      onKeyDown={event => {
        event.stopPropagation();
        if (event.key === 'ArrowLeft') move(-1);
        if (event.key === 'ArrowRight') move(1);
      }} onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div>
        <header><h3>{title}</h3><button type="button" className="round-key" aria-label={t('Tutup gambar')} onClick={() => dialog.current?.close()}><X size={20} /></button></header>
        <div className="popup-stage">
          <Picture key={current} image={images[current] ?? images[0]} className="photo-enter" sizes="85vw" />
          {images.length > 1 && <>
            <button type="button" className="round-key popup-prev" aria-label={t('Foto sebelumnya')} onClick={() => move(-1)}><ChevronLeft size={20} /></button>
            <button type="button" className="round-key popup-next" aria-label={t('Foto berikutnya')} onClick={() => move(1)}><ChevronRight size={20} /></button>
          </>}
        </div>
        {images.length > 1 && <footer className="popup-footer">
          <span>{current + 1} / {images.length}</span>
          <div className="gallery-thumbnails">{images.map((image, position) =>
            <button type="button" key={image.id} aria-label={t('Foto') + ' ' + (position + 1)}
              aria-current={current === position ? 'true' : undefined} onClick={() => setCurrent(position)}>
              <Picture image={image} sizes="64px" />
            </button>)}</div>
          {animate && <button type="button" className="gallery-play" onClick={() => setPlaying(value => !value)}>{t(playing ? 'Jeda otomatis' : 'Putar otomatis')}</button>}
        </footer>}
      </div>
    </dialog>
  </>;
}

export function ItemOrder({ item, number }: { item: Item; number: string }) {
  const { t } = useLanguage();
  if (!item.hide_price && item.digital_delivery && (item.order_mode === 'sumopod' || (item.order_mode === 'qris' && item.qris))) {
    return <DigitalCheckout key={item.id} item={item} />;
  }
  if (!item.hide_price && item.order_mode === 'sumopod') {
    return <SumopodButton item={item} />;
  }
  if (!item.hide_price && item.order_mode === 'qris' && item.qris) {
    return <ImagePopup image={item.qris} title={t('Bayar dengan QRIS')}>{t('Bayar QRIS')}</ImagePopup>;
  }
  return <WhatsApp item={item} number={number} />;
}

function DigitalCheckout({ item }: { item: Item }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef({ email: '', key: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [manual, setManual] = useState<{ reference: string; amount: number }>();
  const automatic = item.order_mode === 'sumopod';

  async function checkout(email: string) {
    if (busy) return;
    if (request.current.email !== email) request.current = { email, key: crypto.randomUUID().replaceAll('-', '') };
    setBusy(true);
    setError('');
    const body = { item_id: item.id, request_key: request.current.key, email };
    try {
      if (automatic) {
        const payment = await api<{ status: string; checkout_url: string | null; access_key: string }>(
          'payments/sumopod/create', { method: 'POST', body });
        if (payment.status === 'pending' && payment.checkout_url) window.location.assign(payment.checkout_url);
        else if (payment.status === 'paid') window.location.assign('/?pembayaran=' + payment.access_key);
        else setError('Pembayaran sedang diproses. Coba buka checkout lagi setelah beberapa saat.');
      } else {
        setManual(await api<{ reference: string; amount: number }>('public/manual-checkout', { method: 'POST', body }));
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Checkout belum berhasil.');
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button type="button" className="public-button blue-button" onClick={() => dialog.current?.showModal()}>Bayar QRIS</button>
    <dialog ref={dialog} className="image-popup" aria-label="Checkout produk digital" onKeyDown={event => event.stopPropagation()}>
      <div className="digital-checkout">
        <header><h3>{item.title}</h3><button type="button" className="round-key" aria-label="Tutup checkout"
          onClick={() => dialog.current?.close()}><X size={20} /></button></header>
        {manual ? <>
          <p>Bayar {rupiah(manual.amount)} melalui QRIS berikut.</p>
          <p>Simpan bukti pembayaran dan sampaikan referensi <strong>{manual.reference}</strong> kepada pengelola untuk verifikasi.</p>
          <Picture image={item.qris} sizes="320px" className="digital-checkout-qris" />
          <p>Link produk dikirim ke {request.current.email} setelah pembayaran diverifikasi.</p>
        </> : <form onSubmit={event => {
          event.preventDefault();
          void checkout(String(new FormData(event.currentTarget).get('email')).trim());
        }}>
          <label>Email penerima produk<input type="email" name="email" autoComplete="email" maxLength={180} required /></label>
          <p>Link produk dikirim setelah pembayaran terverifikasi.</p>
          {error && <p role="alert">{error}</p>}
          <button type="submit" className="public-button blue-button" disabled={busy}>{busy ? 'Menyiapkan…' : 'Lanjut bayar'}</button>
        </form>}
      </div>
    </dialog>
  </>;
}

function SumopodButton({ item }: { item: Item }) {
  const { language, t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ error: unknown }>();
  const [review, setReview] = useState(false);
  const requestKey = useRef('');
  async function pay() {
    if (busy) return;
    setBusy(true);
    setFailure(undefined);
    setReview(false);
    requestKey.current ||= crypto.randomUUID().replaceAll('-', '');
    try {
      const result = await api<{ status: string; access_key: string; checkout_url: string | null }>(
        'payments/sumopod/create', { method: 'POST', body: { item_id: item.id, request_key: requestKey.current } });
      if (result.status === 'pending' && result.checkout_url) window.location.assign(result.checkout_url);
      else if (result.status === 'paid') window.location.assign('/?pembayaran=' + result.access_key + '&lang=' + language);
      else setReview(true);
    } catch (error) { setFailure({ error }); }
    finally { setBusy(false); }
  }
  return <div className="gateway-action">
    <button type="button" className="public-button blue-button" disabled={busy} onClick={() => void pay()}>
      {t(busy ? 'Menyiapkan…' : 'Bayar QRIS Sumopod')}
    </button>
    {(failure || review) && <p role="alert">{failure ? publicError(failure.error, language) :
      t('Pembayaran sedang diperiksa. Hubungi pengelola sebelum mencoba lagi.')}</p>}
  </div>;
}

export function PaymentStatus({ accessKey, languageControl }: { accessKey: string; languageControl: ReactNode }) {
  const { language, t } = useLanguage();
  const [status, setStatus] = useState('');
  const [failure, setFailure] = useState<{ error: unknown }>();
  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      try {
        const result = await api<{ status: string }>('payments/sumopod/status?key=' + encodeURIComponent(accessKey), { signal: controller.signal });
        setStatus(result.status);
        setFailure(undefined);
      } catch (error) {
        if (!controller.signal.aborted) setFailure({ error });
      }
    }
    void refresh();
    const timer = window.setInterval(() => void refresh(), 10000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [accessKey]);
  const labels: Record<string, Message> = { paid: 'Pembayaran berhasil', pending: 'Menunggu pembayaran',
    failed: 'Pembayaran gagal', expired: 'Pembayaran kedaluwarsa', review: 'Pembayaran perlu diperiksa pengelola',
    creating: 'Menyiapkan pembayaran', dispatching: 'Menyiapkan pembayaran' };
  return <main className="portfolio-site ad-site tone-royal"><div className="ad-frame">
    <header className="ad-heading">{languageControl}</header>
    <section className="public-card ad-product"><h1>{t('Status pembayaran')}</h1>
      <p role="status">{failure ? publicError(failure.error, language) : t(labels[status] ?? 'Memuat status…')}</p>
      <a className="public-button blue-button" href="/">{t('Kembali ke beranda')}</a>
    </section>
  </div></main>;
}
