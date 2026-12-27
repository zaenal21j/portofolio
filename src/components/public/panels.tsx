'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, AtSign, BriefcaseBusiness, CalendarDays, Check, Code2, Copy, Github, Instagram, Linkedin, Mail, MapPin, MessageCircle, Music2, PencilRuler, Quote, Search, Settings, Target, UserRound, Youtube } from 'lucide-react';
import { Picture } from '@/components/ui/picture';
import { Stars } from '@/components/ui/stars';
import { StatusLine } from '@/components/ui/status';
import { api } from '@/lib/api';
import { publicError, useLanguage, type Message } from '@/lib/language';
import type { Item, Portfolio, Profile, Settings as WebsiteSettings, Socials, Testimonial } from '@/lib/types';
import { contactMessage, validContact } from '@/lib/validation';
import { whatsappUrl } from '@/lib/whatsapp';
import { CategoryBadge, CategoryFilter, type Filter } from './slider';
import { GalleryPopup, ItemOrder, ItemPrice } from './item-actions';
import { ProfilePortrait } from './profile-portrait';

const socialIcons = { instagram: Instagram, youtube: Youtube, tiktok: Music2, linkedin: Linkedin, github: Github };
const socialNames = { instagram: 'Instagram', youtube: 'YouTube', tiktok: 'TikTok', linkedin: 'LinkedIn', github: 'GitHub' };

function SocialLinks({ socials }: { socials: Socials }) {
  return <div className="social-links">{Object.entries(socialIcons).map(([key, Icon]) => {
    const network = key as keyof Socials;
    const url = socials[network];
    return url && <a key={key} className="key" aria-label={socialNames[network]} href={url} target="_blank" rel="noopener noreferrer"><Icon size={19} aria-hidden="true" /></a>;
  })}</div>;
}

export function About({ profile, animate }: { profile: Profile; animate: boolean }) {
  const { t } = useLanguage();
  const attributes = [
    { label: t('Nama'), value: profile.name, icon: UserRound },
    { label: t('Domisili'), value: profile.location, icon: MapPin },
    { label: t('Pengalaman'), value: profile.experience, icon: CalendarDays },
    { label: t('Status'), value: profile.availability, icon: Target },
  ];
  return <div className="about-grid">
    <ProfilePortrait key={profile.photo?.url} photo={profile.photo} animate={animate} />
    <div><h3>{t('Profil Singkat')}</h3>{profile.description && <p className="preserve-lines">{profile.description}</p>}
      <dl className="profile-facts">{attributes.map(({ label, value, icon: Icon }) => value &&
        <div key={label}><dt><Icon size={17} aria-hidden="true" />{label}</dt><dd>{value}</dd></div>)}</dl>
      <SocialLinks socials={profile.socials} />
    </div>
    <div className="about-aside">
      <h3><Settings size={19} aria-hidden="true" /> {t('Keahlian')}</h3>
      {profile.skills.length ? <ul className="skill-list">{profile.skills.map((skill, index) => {
        const Icon = index % 2 ? Code2 : PencilRuler;
        return <li className="key" key={skill}><Icon size={16} aria-hidden="true" />{skill}</li>;
      })}</ul> : <p>{t('Keahlian belum ditambahkan.')}</p>}
      <h3><BriefcaseBusiness size={19} aria-hidden="true" /> {t('Pengalaman')}</h3>
      {profile.history.length ? <ol className="timeline">{profile.history.map((entry, index) =>
        <li key={index}><strong>{entry.title}</strong><span>{entry.period}</span></li>)}</ol> : <p>{t('Pengalaman belum ditambahkan.')}</p>}
    </div>
  </div>;
}

function ItemCard({ item, index, number, animate, onDetail, service = false }: {
  item: Item; index: number; number: string; animate: boolean; onDetail: (item: Item) => void; service?: boolean;
}) {
  const { t } = useLanguage();
  return <motion.article className="public-card item-card" initial={animate ? { opacity: 0, y: 10 } : false}
    animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index, 8) * .035, duration: .22 }}>
    <button type="button" className="item-image-button" onClick={() => onDetail(item)} aria-label={t('Detail') + ' ' + item.title}>
      <Picture image={item.image} className="item-image" />{!service && <CategoryBadge category={item.category} />}
    </button>
    <div className="item-copy">
      <h3><button type="button" onClick={() => onDetail(item)}>{item.title}</button></h3>
      {service && <><p>{item.description}</p>{item.details && <p className="service-scope">{item.details}</p>}</>}
      <div className="item-actions"><ItemPrice item={item} />
        <ItemOrder item={item} number={number} /></div>
    </div>
  </motion.article>;
}

export function Catalog({ data, services = false, animate, onDetail }: {
  data: Portfolio; services?: boolean; animate: boolean; onDetail: (item: Item) => void;
}) {
  const { language, t } = useLanguage();
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const query = search.trim().toLocaleLowerCase(language);
  const catalog = data.items.filter(item => item.show_in_catalog !== false)
    .sort((a, b) => (a.catalog_order || Infinity) - (b.catalog_order || Infinity));
  const items = (services ? data.items : catalog).filter(item => services ? item.category === 'service' :
    (filter === 'all' || item.category === filter) && [item.title, item.description, item.details].some(value => value.toLocaleLowerCase(language).includes(query)));

  return <>
    {!services && <div className="catalog-controls">
      <CategoryFilter items={catalog} filter={filter} onChange={setFilter} animate={animate} scope="catalog-category" />
      <label className="catalog-search"><Search size={18} aria-hidden="true" />
        <input type="search" aria-label={t('Cari produk, karya, atau layanan')} value={search} onChange={e => setSearch(e.target.value)}
          placeholder={t('Cari produk, karya, atau layanan') + '…'} />
      </label>
    </div>}
    {items.length ? <div className={'item-grid ' + (services ? 'service-grid' : '')}>
      {items.map((item, index) => <ItemCard key={item.id} item={item} index={index} service={services}
        number={data.settings.whatsapp} animate={animate} onDetail={onDetail} />)}
    </div> : <StatusLine>{t(services ? 'Belum ada layanan yang dipublikasikan.' : 'Tidak ada karya yang sesuai dengan pencarian Anda.')}</StatusLine>}
  </>;
}

function DemoCredential({ label, value }: { label: string; value: string }) {
  const { t } = useLanguage();
  const [feedback, setFeedback] = useState<Message>();
  async function copy() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const field = document.createElement('textarea');
        field.value = value;
        field.style.position = 'fixed';
        field.style.opacity = '0';
        document.body.appendChild(field);
        field.select();
        const copied = document.execCommand('copy');
        field.remove();
        if (!copied) throw new Error('Copy failed');
      }
      setFeedback('Tersalin');
    } catch {
      setFeedback('Gagal menyalin');
    }
  }
  return <div className="demo-credential">
    <dt>{label}</dt>
    <dd><code>{value}</code><button type="button" onClick={() => void copy()} aria-label={t('Salin') + ' ' + label}>
      {feedback === 'Tersalin' ? <Check size={16} /> : <Copy size={16} />} {t('Salin')}
    </button><span className="copy-feedback" role="status">{feedback && t(feedback)}</span></dd>
  </div>;
}

function DemoRequestForm({ itemId }: { itemId: number }) {
  const { language, t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ sent: true } | { error: unknown }>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const email = new FormData(event.currentTarget).get('email');
    setBusy(true);
    setResult(undefined);
    try {
      await api('public/demo-access', { method: 'POST', body: { item_id: itemId, email, language } });
      setResult({ sent: true });
    } catch (error) {
      setResult({ error });
    } finally {
      setBusy(false);
    }
  }

  return <section className="detail-demo">
    <h4>Demo</h4>
    <form className="contact-form" onSubmit={submit}>
      <label>{t('Email untuk menerima akun demo')}
        <input name="email" autoComplete="email" required type="email" maxLength={180} />
      </label>
      <button className="public-button blue-button" type="submit" disabled={busy}>
        {t(busy ? 'Menyiapkan…' : 'Kirim akun demo lewat email')}
      </button>
      {result && <p role="status">{'sent' in result
        ? t('Email akses demo sudah dikirim. Cek kotak masuk dan folder spam.')
        : publicError(result.error, language)}</p>}
    </form>
  </section>;
}

export function ItemDetail({ item, number, onBack, animate }: {
  item: Item; number: string; onBack?: () => void; animate: boolean;
}) {
  const { t } = useLanguage();
  const [slide, setSlide] = useState(0);
  const photos = [...(item.image ? [item.image] : []), ...(item.gallery ?? []).filter(photo => photo.id !== item.image?.id)];
  const photo = photos[slide] ?? photos[0];
  function move(step: number) { setSlide(current => (current + step + photos.length) % photos.length); }
  useEffect(() => {
    if (!animate || photos.length < 2) return;
    const timer = window.setInterval(() => {
      if (!document.hidden && !document.querySelector('.image-popup[open]')) {
        setSlide(current => (current + 1) % photos.length);
      }
    }, 6000);
    return () => window.clearInterval(timer);
  }, [animate, photos.length]);

  return <div className="item-detail">
    {onBack && <button type="button" className="key detail-back" onClick={onBack}><ArrowLeft size={17} aria-hidden="true" /> {t('Kembali')}</button>}
    <div className="detail-grid">
      <div className="detail-gallery">
        {photo ? <GalleryPopup images={photos} index={slide} title={item.title} animate={animate}>
          <Picture key={photo.id} image={photo} className="detail-picture photo-enter" sizes="(max-width: 700px) 85vw, 500px" />
        </GalleryPopup> : <Picture className="detail-picture" />}
        {photos.length > 1 && <div className="gallery-controls">
          <button className="round-key" type="button" aria-label={t('Foto sebelumnya')} onClick={() => move(-1)}><ArrowLeft size={17} /></button>
          <span aria-live="polite">{slide + 1} / {photos.length}</span>
          <button className="round-key" type="button" aria-label={t('Foto berikutnya')} onClick={() => move(1)}><ArrowRight size={17} /></button>
        </div>}
        {photos.length > 1 && <div className="gallery-thumbnails" aria-label={t('Pilih foto galeri')}>
          {photos.map((image, index) => <button key={image.id} type="button" aria-label={t('Foto') + ' ' + (index + 1)}
            aria-current={photo.id === image.id ? 'true' : undefined} onClick={() => setSlide(index)}><Picture image={image} sizes="64px" /></button>)}
        </div>}
      </div>
      <div className="detail-copy"><CategoryBadge category={item.category} /><h3>{item.title}</h3><p className="preserve-lines">{item.description}</p>
        {item.details && <p className="preserve-lines">{item.details}</p>}
        <ItemPrice item={item} />
        <ItemOrder item={item} number={number} />
        {!!item.technologies?.length && <section><h4>{t('Teknologi yang digunakan')}</h4>
          <ul className="skill-list">{item.technologies.map(tech => <li key={tech} className="key">{tech}</li>)}</ul>
        </section>}
        {item.demo_email_available && <DemoRequestForm itemId={item.id} />}
        {item.demo_access !== 'email' && item.demo_url && <section className="detail-demo"><h4>Demo</h4>
          <a className="key" href={item.demo_url} target="_blank" rel="noopener noreferrer">{t('Buka demo')} <ArrowRight size={16} /></a>
          {(item.demo_username || item.demo_password) && <dl>
            {item.demo_username && <DemoCredential label="Username" value={item.demo_username} />}
            {item.demo_password && <DemoCredential label="Password" value={item.demo_password} />}
          </dl>}
          {item.demo_accounts?.map((account, index) => <div key={index}>
            <strong>{account.label || (t('Akun demo') + ' ' + (index + 1))}</strong>
            <dl><DemoCredential label="Username" value={account.username} />
              <DemoCredential label="Password" value={account.password} /></dl>
          </div>)}
        </section>}
      </div>
    </div>
  </div>;
}

export function Testimonials({ testimonials, animate }: { testimonials: Testimonial[]; animate: boolean }) {
  const { t } = useLanguage();
  if (!testimonials.length) return <StatusLine>{t('Belum ada testimoni yang dipublikasikan.')}</StatusLine>;
  return <div className="item-grid testimonial-grid">{testimonials.map((item, index) =>
    <motion.article key={item.id} className="public-card testimonial-card" initial={animate ? { opacity: 0, y: 10 } : false}
      animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index, 8) * .04, duration: .22 }}>
      <header><Picture image={item.image} profile sizes="48px" />
        <div><h3>{item.name}</h3><p>{item.role}</p><Stars rating={item.rating} /></div>
        <Quote className="quote-mark" size={29} aria-hidden="true" />
      </header>
      <blockquote className="preserve-lines">{item.review}</blockquote>
    </motion.article>)}</div>;
}

export function Contact({ profile, settings, items }: { profile: Profile; settings: WebsiteSettings; items: Item[] }) {
  const { language, t } = useLanguage();
  const [feedback, setFeedback] = useState<Message>();
  const ready = Boolean(whatsappUrl(settings.whatsapp, ''));
  const socials = { ...profile.socials, ...settings.socials };

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const topic = data.get('need');
    const need = topic === 'other' ? t('Lainnya') : items.find(item => String(item.id) === topic)?.title ?? '';
    const form = { name: String(data.get('name')), email: String(data.get('email')), need, message: String(data.get('message')) };
    if (!validContact(form.name, form.email, form.need, form.message)) {
      setFeedback('Lengkapi semua kolom. Pesan minimal 10 karakter.'); return;
    }
    const url = whatsappUrl(settings.whatsapp, contactMessage(form, language));
    if (!url) { setFeedback('Nomor WhatsApp belum tersedia.'); return; }
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.click();
    setFeedback('Lanjutkan pengiriman pesan di WhatsApp.');
  }

  return <div className="contact-grid">
    <form className="public-card contact-form" onSubmit={submit}>
      <h3>{t('Kirim Pesan')}</h3>
      <div className="contact-fields">
        <label>{t('Nama Lengkap')} <input name="name" autoComplete="name" required minLength={2} maxLength={100} placeholder={t('Masukkan nama Anda')} /></label>
        <label>Email <input name="email" type="email" autoComplete="email" required maxLength={180} placeholder={t('Masukkan email Anda')} /></label>
      </div>
      <label>{t('Pilih Kebutuhan')} <select name="need" required defaultValue=""><option value="" disabled>{t('Pilih kebutuhan Anda')}</option>
        {items.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}<option value="other">{t('Lainnya')}</option>
      </select></label>
      <label>{t('Pesan')} <textarea name="message" rows={4} required minLength={10} maxLength={1500} placeholder={t('Tulis pesan atau detail kebutuhan Anda…')} /></label>
      <button className="public-button blue-button" type="submit" disabled={!ready}><MessageCircle size={18} aria-hidden="true" />{t('Buka WhatsApp')}<ArrowRight size={16} aria-hidden="true" /></button>
      {!ready && <p className="form-note">{t('Nomor WhatsApp belum tersedia.')}</p>}
      {feedback && <p className="form-note" role="status">{t(feedback)}</p>}
    </form>
    <aside className="contact-info">
      <div className="public-card"><h3><AtSign size={18} aria-hidden="true" /> {t('Informasi Kontak')}</h3>
        <dl>
          {ready && <div><MessageCircle aria-hidden="true" /><dt>WhatsApp</dt><dd><a href={'https://wa.me/' + settings.whatsapp} target="_blank" rel="noopener noreferrer">+{settings.whatsapp}</a></dd></div>}
          {settings.email && <div><Mail aria-hidden="true" /><dt>Email</dt><dd><a href={'mailto:' + settings.email}>{settings.email}</a></dd></div>}
          {profile.location && <div><MapPin aria-hidden="true" /><dt>{t('Lokasi')}</dt><dd>{profile.location}</dd></div>}
        </dl>
        {!ready && !settings.email && !profile.location && <p>{t('Informasi kontak belum ditambahkan.')}</p>}
      </div>
      {Object.values(socials).some(Boolean) && <div className="public-card"><h3>{t('Media Sosial')}</h3><SocialLinks socials={socials} /></div>}
    </aside>
  </div>;
}
