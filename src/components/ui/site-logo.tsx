'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import type { ImageRef } from '@/lib/types';

const LogoContext = createContext<ImageRef | null>(null);
const logoChanged = 'portfolio-logo-changed';

export function publishSiteLogo(logo: ImageRef | null) {
  window.dispatchEvent(new CustomEvent(logoChanged, { detail: logo }));
}

export function useSiteLogo() {
  return useContext(LogoContext);
}

export function SiteLogoProvider({ children }: { children: ReactNode }) {
  const [logo, setLogo] = useState<ImageRef | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const load = process.env.NEXT_PUBLIC_PORTFOLIO_STATIC === 'true'
      ? fetch('/portfolio-content/index.json', { signal }).then(async response => {
        if (!response.ok) throw new Error('Portfolio content unavailable');
        return (await response.json()).settings.logo;
      })
      : api<{ logo: ImageRef | null }>('public/theme', { signal }).then(result => result.logo);
    load.then(value => { if (!signal.aborted) setLogo(value ?? null); }).catch(() => {});
    function update(event: Event) {
      controller.abort();
      setLogo((event as CustomEvent<ImageRef | null>).detail);
    }
    window.addEventListener(logoChanged, update);
    return () => {
      controller.abort();
      window.removeEventListener(logoChanged, update);
    };
  }, []);

  useEffect(() => {
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (icon) {
      icon.href = logo?.url ?? '/icon.svg';
      icon.type = logo?.mime || 'image/svg+xml';
    }
  }, [logo]);

  return <LogoContext.Provider value={logo}>{children}</LogoContext.Provider>;
}
