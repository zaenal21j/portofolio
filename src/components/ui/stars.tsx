'use client';

import { useLanguage } from '@/lib/language';
import { Star } from 'lucide-react';

export function Stars({ rating }: { rating: number }) {
  const { language } = useLanguage();
  return <span className="stars" aria-label={rating + (language === 'en' ? ' out of 5 stars' : ' dari 5 bintang')} role="img">
    {Array.from({ length: 5 }, (_, index) => <Star key={index} size={15} aria-hidden="true" fill={index < rating ? 'currentColor' : 'none'} />)}
  </span>;
}
