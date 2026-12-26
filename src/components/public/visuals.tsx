'use client';

import { Laptop, MessageCircle, ArrowRight } from 'lucide-react';
import type { ImageRef, Item } from '@/lib/types';
import { useLanguage } from '@/lib/language';
import { orderMessage, whatsappUrl } from '@/lib/whatsapp';
import { Picture } from '@/components/ui/picture';

export function Brand({ name, logo }: { name: string; logo?: ImageRef | null }) {
  return <div className="public-brand">
    {logo ? <Picture image={logo} preview={480} className="brand-image" sizes="28px" /> : <Laptop size={25} aria-hidden="true" />}
    <span>{name}</span>
  </div>;
}

export function WhatsApp({ number, item, label }: { number: string; item: Item; label?: string }) {
  const { language, t } = useLanguage();
  const consultation = item.hide_price || item.order_mode === 'consultation' || (item.category === 'service' && !item.order_mode);
  const template = (language === 'en' && item.english?.order_message) || item.order_message;
  const message = template?.replaceAll('{produk}', item.title).replaceAll('{product}', item.title)
    || orderMessage(item.title, Boolean(consultation), language);
  const url = whatsappUrl(item.order_whatsapp || number, message);
  const content = <><MessageCircle size={17} aria-hidden="true" />{label ?? t(consultation ? 'Konsultasi via WhatsApp' : 'Pesan via WhatsApp')}<ArrowRight size={15} aria-hidden="true" /></>;
  return url
    ? <a className="public-button blue-button" href={url} target="_blank" rel="noopener noreferrer">{content}</a>
    : <button className="public-button blue-button" type="button" title={t('Nomor WhatsApp belum diatur')} disabled>{content}</button>;
}
