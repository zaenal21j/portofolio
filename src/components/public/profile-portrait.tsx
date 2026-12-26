'use client';

import { useEffect, useRef, useState, type MouseEventHandler } from 'react';
import { useLanguage } from '@/lib/language';
import { Picture } from '@/components/ui/picture';
import type { ImageRef } from '@/lib/types';

const GLOW_PADDING = 56;
const TAU = Math.PI * 2;

function renderGlow(canvas: HTMLCanvasElement, photo: HTMLImageElement, width: number, height: number) {
  if (width < 1 || height < 1 || !photo.naturalWidth) return;
  const context = canvas.getContext('2d');
  const mask = document.createElement('canvas');
  const outline = document.createElement('canvas');
  const maskContext = mask.getContext('2d');
  const outlineContext = outline.getContext('2d');
  if (!context || !maskContext || !outlineContext) return;

  const density = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round((width + GLOW_PADDING * 2) * density);
  canvas.height = Math.round((height + GLOW_PADDING * 2) * density);
  mask.width = outline.width = canvas.width;
  mask.height = outline.height = canvas.height;

  const fit = Math.min(width / photo.naturalWidth, height / photo.naturalHeight);
  const photoWidth = photo.naturalWidth * fit;
  const photoHeight = photo.naturalHeight * fit;
  // Match the visible portrait's bottom-center alignment, including its transparent pixels.
  maskContext.drawImage(photo,
    (GLOW_PADDING + (width - photoWidth) / 2) * density, (GLOW_PADDING + height - photoHeight) * density,
    photoWidth * density, photoHeight * density);

  outlineContext.drawImage(mask, 0, 0);
  const thickness = Math.max(7, Math.min(15, photoWidth * .036)) * density;
  for (let step = 0; step < 28; step++) {
    const angle = step / 28 * TAU;
    outlineContext.drawImage(mask, Math.cos(angle) * thickness, Math.sin(angle) * thickness);
  }
  outlineContext.globalCompositeOperation = 'source-in';
  outlineContext.fillStyle = '#f6fdff';
  outlineContext.fillRect(0, 0, outline.width, outline.height);

  // Both glows use the same silhouette, so the light follows the body instead of forming a circle.
  context.shadowColor = 'rgb(33 119 247 / .76)';
  context.shadowBlur = 33 * density;
  context.drawImage(outline, 0, 0);
  context.shadowColor = 'rgb(71 169 255 / .9)';
  context.shadowBlur = 14 * density;
  context.drawImage(outline, 0, 0);

  context.shadowBlur = 0;
  context.globalCompositeOperation = 'destination-out';
  context.drawImage(mask, 0, 0);
}

export function ProfilePortrait({ photo, animate, onOpen }: {
  photo?: ImageRef | null;
  animate: boolean;
  onOpen?: MouseEventHandler<HTMLButtonElement>;
}) {
  const { t } = useLanguage();
  const [image, setImage] = useState<HTMLImageElement>();
  const frame = useRef<HTMLSpanElement>(null);
  const glowRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const box = frame.current;
    const glow = glowRef.current;
    if (!image || !box || !glow) return;
    const resize = () => renderGlow(glow, image, box.clientWidth, box.clientHeight);
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(box);
    return () => observer.disconnect();
  }, [image]);

  const visual = <span className={'profile-visual' + (animate && image ? ' profile-in-motion' : '')} ref={frame}>
    {image && <canvas ref={glowRef} className="profile-glow" aria-hidden="true" />}
    <Picture image={photo} preview={onOpen ? 960 : undefined} className="profile-cutout" sizes={onOpen ? '(max-width: 680px) 72vw, 35vw' : '(max-width: 680px) 88vw, 27vw'}
      profile highPriority={Boolean(onOpen)} eager onLoad={setImage} />
  </span>;

  return onOpen ? <div className="hero-portrait">
    <button className="profile-track profile-open" type="button" aria-label={t('Buka Tentang Saya')} aria-haspopup="dialog" onClick={onOpen}>
      {visual}
    </button>
  </div> : <div className="about-photo">
    {visual}
  </div>;
}
