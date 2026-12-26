'use client';

import Image from 'next/image';
import { ImageIcon, UserRound } from 'lucide-react';
import { useLanguage } from '@/lib/language';
import { useState } from 'react';
import type { ImageRef } from '@/lib/types';

export function Picture({ image, className = '', profile = false, eager = false, highPriority = false, preview, sizes = '350px', onLoad }: {
  image?: ImageRef | null; className?: string; profile?: boolean; eager?: boolean; highPriority?: boolean; preview?: 480 | 960; sizes?: string;
  onLoad?: (image: HTMLImageElement) => void;
}) {
  const { t } = useLanguage();
  const [failed, setFailed] = useState('');
  const original = image?.url;
  const previewUrl = preview && original?.startsWith('/api/media/') ? original + '?preview=' + preview : original;
  const source = failed === previewUrl ? original : previewUrl;
  const Fallback = profile ? UserRound : ImageIcon;
  return <span className={'picture ' + className}>
    {image && source && failed !== source
      ? <Image src={source} alt={image.alt} fill draggable={false} sizes={sizes} loading={eager || highPriority ? 'eager' : 'lazy'} fetchPriority={highPriority ? 'high' : undefined}
        onLoad={onLoad ? event => onLoad(event.currentTarget) : undefined}
        onError={() => setFailed(source)} />
      : <span className="image-fallback" aria-label={t(profile ? 'Foto profil belum tersedia' : 'Gambar belum tersedia')} role="img">
        <Fallback aria-hidden="true" />
      </span>}
  </span>;
}
