'use client';

import { useLanguage } from '@/lib/language';
import { motion } from 'framer-motion';
import { House, Layers, Mail, Settings, Star, UserRound } from 'lucide-react';

export const pages = {
  home: { label: 'Beranda', icon: House },
  about: { label: 'Tentang Saya', icon: UserRound },
  catalog: { label: 'Katalog Karya', icon: Layers },
  services: { label: 'Layanan Jasa', icon: Settings },
  testimonials: { label: 'Testimoni', icon: Star },
  contact: { label: 'Kontak', icon: Mail },
} as const;

export type PublicPage = keyof typeof pages;

export function Dock({ active, onSelect, animate }: { active: PublicPage; onSelect: (page: PublicPage) => void; animate: boolean }) {
  const { t } = useLanguage();
  return <nav className="dock" aria-label={t('Navigasi portofolio')}>
    {(Object.keys(pages) as PublicPage[]).map(key => {
      const { label: message, icon: Icon } = pages[key];
      const label = t(message);
      return <motion.button key={key} type="button" data-dock={key} className={'key dock-key ' + (key === active ? 'selected' : '')}
        aria-current={key === active ? 'page' : undefined}
        aria-haspopup={key === 'home' ? undefined : 'dialog'} aria-label={label}
        whileHover={animate ? { y: -3 } : undefined} whileTap={animate ? { scale: .92 } : undefined}
        transition={{ type: 'spring', stiffness: 470, damping: 24 }}
        onClick={() => onSelect(key)}>
        {key === active && <motion.span layoutId={animate ? 'dock-active-marker' : undefined}
          className="dock-marker" aria-hidden="true" transition={{ type: 'spring', stiffness: 390, damping: 33 }} />}
        <Icon size={25} strokeWidth={2.35} aria-hidden="true" /><span>{label}</span>
        <span className="dock-tooltip" aria-hidden="true">{label}</span>
      </motion.button>;
    })}
  </nav>;
}
