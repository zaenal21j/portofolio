'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import { broadcastTheme, subscribeTheme } from '@/lib/theme';
import type { Tone } from '@/lib/types';

const ThemeContext = createContext<{ tone: Tone; updateTheme: (tone: Tone) => void }>({
  tone: 'royal', updateTheme: () => {},
});

export function AdminTheme({ children }: { children: ReactNode }) {
  const [tone, setTone] = useState<Tone>('royal');
  const request = useRef<AbortController | null>(null);
  const updateTheme = useCallback((savedTone: Tone) => {
    request.current?.abort();
    setTone(savedTone);
    broadcastTheme(savedTone);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    request.current = controller;
    api<{ tone: Tone }>('public/theme', { signal: controller.signal }).then(theme => {
      if (!controller.signal.aborted) setTone(theme.tone);
    }).catch(() => {});
    const unsubscribe = subscribeTheme(nextTone => {
      controller.abort();
      setTone(nextTone);
    });
    return () => { controller.abort(); unsubscribe?.(); };
  }, []);

  return <ThemeContext.Provider value={{ tone, updateTheme }}>
    <div className={'tone-' + tone}>{children}</div>
  </ThemeContext.Provider>;
}

export function useAdminTheme() {
  return useContext(ThemeContext);
}
