'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';
import { Box, ChevronLeft, ChevronRight, Expand, Laptop, Settings, Sparkles } from 'lucide-react';
import { useLanguage } from '@/lib/language';
import { Picture } from '@/components/ui/picture';
import { StatusLine } from '@/components/ui/status';
import { categories, type Category, type Item } from '@/lib/types';
import { ItemOrder, ItemPrice } from './item-actions';


export type Filter = 'all' | Category;
export const categoryIcons = { physical: Box, digital: Laptop, service: Settings };
const filters: Filter[] = ['all', 'physical', 'digital', 'service'];

export function CategoryFilter({ filter, onChange, items, scope, animate }: {
  filter: Filter; onChange: (filter: Filter) => void; items?: Item[]; scope: string; animate: boolean;
}) {
  const { t } = useLanguage();
  return <div className="category-tabs" aria-label={t('Filter kategori')} role="group">
    {filters.map(value => {
      const Icon = value === 'all' ? null : categoryIcons[value];
      const count = items && (value === 'all' ? items.length : items.filter(item => item.category === value).length);
      const title = t(value === 'all' ? 'Semua' : value === 'service' && !items ? 'Jasa' : categories[value]);
      return <button key={value} type="button" className={'key filter-key ' + (filter === value ? 'selected' : '')}
        aria-pressed={filter === value} onClick={() => onChange(value)}>
        {filter === value && animate && <motion.span className="tab-indicator" layoutId={scope}
          transition={{ type: 'spring', stiffness: 450, damping: 34 }} />}
        <span>{Icon && <Icon size={18} aria-hidden="true" />}{title}{items && ' (' + count + ')'}</span>
      </button>;
    })}
  </div>;
}

export function CategoryBadge({ category }: { category: Category }) {
  const { t } = useLanguage();
  const Icon = categoryIcons[category];
  return <span className="category-badge"><Icon size={15} aria-hidden="true" />{t(categories[category])}</span>;
}

export function Slider({ heading, items, number, interval, animate, paused, loading, onDetail }: {
  heading?: string; items: Item[]; number: string; interval: number; animate: boolean; paused: boolean; loading: boolean; onDetail: (item: Item) => void;
}) {
  const { t, language } = useLanguage();
  const [filter, setFilter] = useState<Filter>('all');
  const [selectedId, setSelectedId] = useState<number>();
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [visible, setVisible] = useState(true);
  const swipe = useRef<{ pointer: number; x: number; y: number } | null>(null);
  const suppressClickUntil = useRef(0);
  const dragOffset = useMotionValue(0);
  const dragX = useSpring(dragOffset, { stiffness: 480, damping: 36 });
  const tiltX = useMotionValue(0);
  const tiltY = useMotionValue(0);
  const rotateX = useSpring(tiltX, { stiffness: 170, damping: 24 });
  const rotateY = useSpring(tiltY, { stiffness: 170, damping: 24 });
  const filtered = items.filter(item => filter === 'all' || item.category === filter);
  const count = filtered.length;
  const active = Math.max(0, filtered.findIndex(item => item.id === selectedId));
  const current = filtered[active];
  const ids = filtered.map(item => item.id).join(',');

  useEffect(() => {
    function update() { setVisible(!document.hidden); }
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  useEffect(() => {
    if (!animate || paused || hover || focus || !visible || count < 2) return;
    const sequence = ids.split(',').map(Number);
    const timer = window.setTimeout(() => setSelectedId(sequence[(active + 1) % sequence.length]), interval);
    return () => window.clearTimeout(timer);
  }, [active, animate, count, focus, hover, ids, interval, paused, visible]);

  function go(delta: number) {
    if (count > 1) setSelectedId(filtered[(active + delta + count) % count].id);
  }

  function handleKey(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      go(event.key === 'ArrowLeft' ? -1 : 1);
    }
  }

  function startSwipe(event: PointerEvent<HTMLElement>) {
    if (count < 2 || event.button !== 0 || !event.isPrimary || (event.target as Element).closest('a')) return;
    swipe.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY };
    if (event.pointerType === 'mouse') {
      (event.target as Element).setPointerCapture(event.pointerId);
    }
  }

  function moveSlide(event: PointerEvent<HTMLElement>) {
    const start = swipe.current;
    if (start?.pointer === event.pointerId && animate) {
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (Math.abs(dx) > Math.abs(dy)) dragOffset.set(Math.min(35, Math.max(-35, dx * .18)));
    }
    if (!animate || event.pointerType !== 'mouse') return;
    const rect = event.currentTarget.getBoundingClientRect();
    tiltX.set((.5 - (event.clientY - rect.top) / rect.height) * 8);
    tiltY.set(((event.clientX - rect.left) / rect.width - .5) * 8);
  }

  function endSwipe(event: PointerEvent<HTMLElement>) {
    const start = swipe.current;
    swipe.current = null;
    dragOffset.set(0);
    if (!start || start.pointer !== event.pointerId || event.type === 'pointercancel') return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy)) {
      suppressClickUntil.current = performance.now() + 350;
      tiltX.set(0);
      tiltY.set(0);
      go(dx > 0 ? -1 : 1);
    }
  }

  const sideCards = count > 1 ? [
    { item: filtered[(active - 1 + count) % count], side: 'prev', direction: -1 },
    ...(count > 2 ? [{ item: filtered[(active + 1) % count], side: 'next', direction: 1 }] : []),
  ] : [];

  return <section className="slider-block" aria-roledescription={t('karusel')} aria-label={heading || t('Produk Unggulan')}
    onKeyDown={handleKey} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
    onFocusCapture={() => setFocus(true)} onBlurCapture={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setFocus(false);
    }}>
    <div className="hero-heading">
      <span className="hero-icon"><Sparkles size={26} aria-hidden="true" /></span>
      <div><h1 className={heading && heading.length > 24 ? 'hero-heading-long' : undefined}>{heading || <>{language === 'en' ? 'Featured ' : 'Produk '}<em>{language === 'en' ? 'Products' : 'Unggulan'}</em></>}</h1></div>
    </div>
    <CategoryFilter filter={filter} onChange={value => { setFilter(value); setSelectedId(undefined); }}
      scope="slider-category" animate={animate} />
    {current ? <>
      <div className="coverflow">
        {sideCards.map(({ item, side, direction }) => <button key={side} type="button" className={'slide-side side-' + side}
          aria-label={t('Pilih') + ' ' + item.title} tabIndex={-1} onClick={() => go(direction)}>
          <span className="side-picture"><Picture image={item.image} preview={480} eager /><CategoryBadge category={item.category} /></span>
          <strong>{item.title}</strong><small>{item.description}</small><ItemPrice item={item} />
        </button>)}
        <motion.article key={current.id} className={'slide-current' + (animate ? ' slide-lighting' : '')} aria-label={(active + 1) + ' ' + t('dari') + ' ' + count}
          initial={animate ? { opacity: 0.82, scale: .98 } : false} animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: .25 }} style={animate ? { x: dragX, rotateX, rotateY, transformPerspective: 900 } : undefined}
          onPointerDown={startSwipe} onPointerMove={moveSlide} onPointerUp={endSwipe} onPointerCancel={endSwipe}
          onClickCapture={event => {
            if (event.detail > 0 && performance.now() < suppressClickUntil.current) {
              event.preventDefault();
              event.stopPropagation();
            }
          }}
          onPointerLeave={() => { tiltX.set(0); tiltY.set(0); }}>
          <button type="button" className={'slide-image-button' + (current.category === 'digital' ? ' slide-image-digital' : '')} aria-label={t('Detail') + ' ' + current.title} onClick={() => onDetail(current)}>
            <Picture image={current.image} preview={960} highPriority className="slide-picture" sizes="(max-width: 620px) 78vw, 480px" />
            <CategoryBadge category={current.category} />
            <span className="slide-detail-icon" aria-hidden="true"><Expand size={16} /></span>
          </button>
          <div className="slide-copy">
            <h2><button type="button" onClick={() => onDetail(current)}>{current.title}</button></h2>
            <div className="slide-actions">{!current.hide_price && <ItemPrice item={current} />}
              <ItemOrder number={number} item={current} /></div>
          </div>
        </motion.article>
        {count > 1 && <>
          <button type="button" className="round-key slider-arrow prev" aria-label={t('Produk sebelumnya')} onClick={() => go(-1)}><ChevronLeft aria-hidden="true" /></button>
          <button type="button" className="round-key slider-arrow next" aria-label={t('Produk berikutnya')} onClick={() => go(1)}><ChevronRight aria-hidden="true" /></button>
        </>}
      </div>
      {count > 1 && <div className="slider-dots" aria-label={t('Pilih slide')}>
        {filtered.map((item, index) => <button key={item.id} aria-label={'Slide ' + (index + 1) + ': ' + item.title}
          aria-current={index === active ? 'true' : undefined} type="button" onClick={() => setSelectedId(item.id)} />)}
      </div>}
    </> : <div className="slider-empty"><StatusLine kind={loading ? 'loading' : 'empty'}>
      {t(loading ? 'Memuat produk unggulan…' : 'Belum ada produk unggulan di kategori ini.')}
    </StatusLine></div>}
  </section>;
}
