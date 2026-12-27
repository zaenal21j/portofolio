'use client';

import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { Pause, Play, X } from 'lucide-react';
import { api } from '@/lib/api';
import { LanguageProvider, publicError, translate, useLanguage, type Language } from '@/lib/language';
import { englishPortfolio } from '@/lib/translated-content';
import { demoPortfolio } from '@/data/portfolioData';
import { subscribeTheme } from '@/lib/theme';
import type { Item, Portfolio } from '@/lib/types';
import { StatusLine } from '@/components/ui/status';
import { Dock, pages, type PublicPage } from './dock';
import { Slider } from './slider';
import { Brand } from './visuals';
import { DepthScene, useScenePointer } from './depth-scene';
import { ProfilePortrait } from './profile-portrait';
import { About, Catalog, Contact, ItemDetail, Testimonials } from './panels';
import { PaymentStatus } from './item-actions';

const motionQuery = '(prefers-reduced-motion: reduce)';
function subscribeMotion(callback: () => void) {
  const preference = window.matchMedia(motionQuery);
  preference.addEventListener('change', callback);
  return () => preference.removeEventListener('change', callback);
}
const subscribeAd = () => () => {};
const adProductId = () => new URLSearchParams(window.location.search).get('iklan');
const paymentAccessKey = () => new URLSearchParams(window.location.search).get('pembayaran');
const emptyQueryValue = () => null;
const prefersReducedMotion = () => window.matchMedia(motionQuery).matches;

const languageKey = 'portfolio-language';

export function PortfolioSite() {
  const [language, setLanguage] = useState<Language>('id');
  useEffect(() => {
    const explicit = new URLSearchParams(window.location.search).get('lang');
    if (explicit === 'en' || explicit === 'id') {
      setLanguage(explicit);
      try { window.localStorage.setItem(languageKey, explicit); } catch {}
      return;
    }
    try {
      if (window.localStorage.getItem(languageKey) === 'en') setLanguage('en');
    } catch {}
  }, []);

  useEffect(() => {
    const previous = document.documentElement.lang;
    document.documentElement.lang = language;
    return () => { document.documentElement.lang = previous; };
  }, [language]);

  function changeLanguage(next: Language) {
    setLanguage(next);
    try { window.localStorage.setItem(languageKey, next); } catch {}
    const url = new URL(window.location.href);
    url.searchParams.set('lang', next);
    window.history.replaceState(window.history.state, '', url);
  }

  return <LanguageProvider language={language}><Portfolio changeLanguage={changeLanguage} /></LanguageProvider>;
}

function LanguageSwitch({ onChange }: { onChange: (language: Language) => void }) {
  const { language } = useLanguage();
  return <div role="group" aria-label={language === 'en' ? 'Select language' : 'Pilih bahasa'} className="language-switch">
    <button type="button" lang="id" aria-label="Bahasa Indonesia" aria-pressed={language === 'id'} onClick={() => onChange('id')}>ID</button>
    <button type="button" lang="en" aria-label="English" aria-pressed={language === 'en'} onClick={() => onChange('en')}>EN</button>
  </div>;
}

function Portfolio({ changeLanguage }: { changeLanguage: (language: Language) => void }) {
  const { language, t } = useLanguage();
  const adId = useSyncExternalStore(subscribeAd, adProductId, emptyQueryValue);
  const paymentKey = useSyncExternalStore(subscribeAd, paymentAccessKey, emptyQueryValue);
  const [data, setData] = useState<Portfolio>();
  const [failure, setFailure] = useState<{ error: unknown }>();
  const error = failure ? publicError(failure.error, language) : '';
  const [demo, setDemo] = useState(false);
  const [page, setPage] = useState<PublicPage>('home');
  const [detailId, setDetail] = useState<number>();
  const [request, setRequest] = useState(0);
  const [motionPaused, setMotionPaused] = useState(false);
  const scope = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const origin = useRef<HTMLElement | null>(null);
  const detailOrigin = useRef<HTMLElement | null>(null);
  const restoreDetail = useRef(false);
  const reducedMotion = useSyncExternalStore(subscribeMotion, prefersReducedMotion, () => false);
  const rawData = demo ? demoPortfolio : data;
  const visibleData = useMemo(() => rawData && language === 'en' ? englishPortfolio(rawData) : rawData, [language, rawData]);
  const detail = visibleData?.items.find(item => item.id === detailId);
  const settings = visibleData?.settings;
  const motionAvailable = (settings?.animation ?? true) && !reducedMotion;
  const animate = motionAvailable && !motionPaused;
  const isOpen = page !== 'home' || Boolean(detail);
  const activePage = page === 'home' && detail ? 'catalog' : page;
  const { x, y, move, reset } = useScenePointer(animate && !isOpen);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    const load = process.env.NEXT_PUBLIC_PORTFOLIO_STATIC === 'true'
      ? fetch('/portfolio-content/index.json', options).then(response => {
        if (!response.ok) throw new Error('Portfolio content unavailable');
        return response.json() as Promise<Portfolio>;
      })
      : api<Portfolio>(request === 0 ? 'public/portfolio?visit=1' : 'public/portfolio', options);
    load.then(result => {
      setData(result); setFailure(undefined); setDemo(false);
    }).catch(error => { if (!controller.signal.aborted) setFailure({ error }); });
    return () => controller.abort();
  }, [request]);

  useEffect(() => subscribeTheme(tone => {
    setData(current => current ? { ...current, settings: { ...current.settings, tone } } : current);
  }), []);

  useEffect(() => {
    const brand = settings?.brand ?? 'Premiumweb';
    const product = visibleData?.items.find(item => String(item.id) === adId);
    document.title = product ? product.title + ' | ' + brand : settings?.seo_title || brand;
    const description = document.querySelector('meta[name="description"]');
    description?.setAttribute('content', product?.description || settings?.seo_description ||
      translate(language, 'Koleksi produk fisik, karya digital, dan layanan jasa.'));
  }, [adId, language, settings, visibleData]);

  useEffect(() => {
    if (isOpen) {
      if (restoreDetail.current) {
        restoreDetail.current = false;
        const previous = detailOrigin.current;
        (previous?.isConnected ? previous : title.current)?.focus();
      } else title.current?.focus();
    } else if (origin.current) {
      if (origin.current.isConnected) origin.current.focus();
      else scope.current?.querySelector<HTMLElement>('[data-dock="home"]')?.focus();
      origin.current = null;
    }
  }, [isOpen, page, detailId]);

  useEffect(() => {
    if (!isOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [isOpen]);

  const select = useCallback((nextPage: PublicPage, trigger?: HTMLElement) => {
    if (!isOpen && nextPage !== 'home') origin.current = trigger ?? document.activeElement as HTMLElement;
    setDetail(undefined);
    setPage(nextPage);
  }, [isOpen]);

  function openDetail(item: Item) {
    if (!isOpen) origin.current = document.activeElement as HTMLElement;
    detailOrigin.current = document.activeElement as HTMLElement;
    setDetail(item.id);
  }

  function backFromDetail() {
    if (page !== 'home') restoreDetail.current = true;
    setDetail(undefined);
  }

  function dialogKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (!isOpen) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (detail) backFromDetail(); else select('home');
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = Array.from(scope.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), select:not([disabled])') ?? [])
      .filter(element => element.getClientRects().length && !element.closest('[aria-hidden="true"]'));
    const first = focusable[0];
    const last = focusable.at(-1);
    if (event.shiftKey && (document.activeElement === first || document.activeElement === title.current)) {
      event.preventDefault(); last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); first?.focus();
    }
  }

  const featured = (visibleData?.featured ?? []).flatMap(id => visibleData?.items.find(item => item.id === id) ?? []);
  const PanelIcon = pages[activePage].icon;

  if (paymentKey) return <PaymentStatus accessKey={paymentKey} languageControl={<LanguageSwitch onChange={changeLanguage} />} />;
  if (adId !== null) {
    const product = visibleData?.items.find(item => String(item.id) === adId);
    return <main className={'portfolio-site ad-site tone-' + (settings?.tone ?? 'royal')} data-motion={animate ? 'on' : 'off'}>
      <div className="ad-frame">
        <header className="ad-heading">
          <a href="/" aria-label={t('Beranda')}>{settings ? <Brand name={settings.brand} logo={settings.logo} /> : <span className="brand-placeholder" aria-hidden="true" />}</a>
          <LanguageSwitch onChange={changeLanguage} />
        </header>
        <article className="public-card ad-product">
          {product && settings ? <ItemDetail key={product.id} item={product} number={settings.whatsapp} animate={animate} /> :
            <StatusLine kind={error || data ? 'error' : 'loading'}>{error || t(data ? 'Produk tidak ditemukan atau belum diterbitkan.' : 'Memuat produk…')}</StatusLine>}
        </article>
      </div>
    </main>;
  }

  return <MotionConfig reducedMotion={animate ? 'user' : 'always'}>
    <div className={'portfolio-site ' + (isOpen ? 'panel-open ' : '') + 'tone-' + (settings?.tone ?? 'royal')}
      data-motion={animate ? 'on' : 'off'} onPointerMove={move} onPointerLeave={reset}>
      <DepthScene x={x} y={y} animate={animate} />
      <div className="site-frame">
        <header className="site-header" inert={isOpen} aria-hidden={isOpen}>{settings ? <Brand name={settings.brand} logo={settings.logo} /> : <span className="brand-placeholder" aria-hidden="true" />}
          <LanguageSwitch onChange={changeLanguage} />
          {demo && <span className="demo-pill">{t('Pratinjau contoh')}</span>}
          {motionAvailable && <button className="motion-control" type="button" onClick={() => setMotionPaused(value => !value)}
            title={t(motionPaused ? 'Nyalakan animasi' : 'Jeda animasi')}
            aria-label={t(motionPaused ? 'Nyalakan animasi' : 'Jeda animasi')}>
            {motionPaused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
          </button>}
        </header>
        <main className="hero" inert={isOpen} aria-hidden={isOpen}>
          {error && <div className="portfolio-alert"><span>{error}</span>
            <button type="button" onClick={() => { setFailure(undefined); setRequest(value => value + 1); }}>{t('Coba lagi')}</button>
            {!data && <button type="button" onClick={() => setDemo(value => !value)}>{t(demo ? 'Tutup contoh' : 'Lihat contoh')}</button>}
          </div>}
          <Slider heading={settings?.featured_title} items={featured} number={settings?.whatsapp ?? ''} animate={animate} loading={!data && !error && !demo}
            interval={settings?.slider_interval ?? 6500} paused={isOpen} onDetail={openDetail} />
          <ProfilePortrait key={visibleData?.profile.photo?.url} photo={visibleData?.profile.photo} animate={animate && !isOpen}
            onOpen={event => select('about', event.currentTarget)} />
        </main>
        <div className="navigation-scope" ref={scope} onKeyDown={dialogKeys}
          role={isOpen ? 'dialog' : undefined} aria-modal={isOpen ? true : undefined} aria-labelledby={isOpen ? 'panel-title' : undefined}>
          <AnimatePresence initial={false}>
            {isOpen && <motion.section className="public-panel" key="panel"
              style={{ transformOrigin: 'center 72%' }}
              initial={animate ? { opacity: 0, y: 26, scale: .975, rotateX: 5, transformPerspective: 1200 } : false}
              animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0, transformPerspective: 1200 }}
              exit={animate ? { opacity: 0, y: 15, scale: .985 } : { opacity: 0 }}
              transition={{ duration: animate ? .32 : 0, ease: [.2, .75, .25, 1] }}>
              <header className="panel-heading">
                <span className="hero-icon"><PanelIcon size={24} aria-hidden="true" /></span>
                <h2 id="panel-title" tabIndex={-1} ref={title}>{t(detail ? 'Detail Karya' : pages[activePage].label)}</h2>
                <div className="panel-tools">
                  <LanguageSwitch onChange={changeLanguage} />
                  <button type="button" className="round-key panel-close" aria-label={t('Tutup panel')} onClick={() => select('home')}><X size={22} aria-hidden="true" /></button>
                </div>
              </header>
              <div className="panel-body" key={activePage}>
                {demo && <p className="panel-demo-note">{t('Konten pratinjau menggunakan data contoh.')}</p>}
                {detail && visibleData && <div key={detail.id} className="feature-enter">
                  <ItemDetail item={detail} number={visibleData.settings.whatsapp} onBack={backFromDetail} animate={animate} />
                </div>}
                <div className="feature-enter" hidden={Boolean(detail)}>
                  {!visibleData ? <StatusLine kind={error ? 'error' : 'loading'}>{error || t('Memuat konten…')}</StatusLine> :
                    activePage === 'about' ? <About profile={visibleData.profile} animate={animate} /> :
                    activePage === 'catalog' ? <Catalog data={visibleData} animate={animate} onDetail={openDetail} /> :
                    activePage === 'services' ? <Catalog data={visibleData} animate={animate} onDetail={openDetail} services /> :
                    activePage === 'testimonials' ? <Testimonials testimonials={visibleData.testimonials} animate={animate} /> :
                    activePage === 'contact' ? <Contact profile={visibleData.profile} settings={visibleData.settings} items={visibleData.items} /> : null}
                </div>
              </div>
            </motion.section>}
          </AnimatePresence>
          <Dock active={activePage} onSelect={select} animate={animate} />
        </div>
      </div>
    </div>
  </MotionConfig>;
}
