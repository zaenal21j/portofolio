'use client';

import Image from 'next/image';
import { ImageIcon, UserRound } from 'lucide-react';
import { useLanguage } from '@/lib/language';
import { useState } from 'react';
import type { ImageRef } from '@/lib/types';

export function Picture({ image, className = '', profile = false, eager = false, sizes = '350px', onLoad }: {
  image?: ImageRef | null; className?: string; profile?: boolean; eager?: boolean; sizes?: string;
  onLoad?: (image: HTMLImageElement) => void;
}) {
  const { t } = useLanguage();
  const [failed, setFailed] = useState('');
  const Fallback = profile ? UserRound : ImageIcon;
  return <span className={'picture ' + className}>
    {image?.url && failed !== image.url
      ? <Image src={image.url} alt={image.alt} fill draggable={false} sizes={sizes} loading={eager ? 'eager' : 'lazy'}
        onLoad={onLoad ? event => onLoad(event.currentTarget) : undefined}
        onError={() => setFailed(image.url)} />
      : <span className="image-fallback" aria-label={t(profile ? 'Foto profil belum tersedia' : 'Gambar belum tersedia')} role="img">
        <Fallback aria-hidden="true" />
      </span>}
  </span>;
}
