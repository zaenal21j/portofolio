'use client';

import { useSiteLogo } from '@/components/ui/site-logo';
import { Picture } from '@/components/ui/picture';

import { useEffect, useState, type FormEvent } from 'react';
import { ArrowUpRight, BriefcaseBusiness, Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { api, ApiError, errorMessage } from '@/lib/api';
import type { Session } from '@/lib/types';
import { StatusLine } from '@/components/ui/status';

const demoIdentifier = process.env.NEXT_PUBLIC_DEMO_IDENTIFIER;
const demoPassword = process.env.NEXT_PUBLIC_DEMO_PASSWORD;
const demoLogin = process.env.NEXT_PUBLIC_DEMO_LOGIN === 'true';

export function AdminLogin() {
  const logo = useSiteLogo();
  const [googleLogin, setGoogleLogin] = useState(false);
  const [show, setShow] = useState(false);
  const [state, setState] = useState<'loading' | 'ready' | 'setup' | 'error'>('loading');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api<Session & { google_login?: boolean }>('auth/session', { signal: controller.signal }).then(result => {
      setGoogleLogin(Boolean(result.google_login));
      const googleError = new URLSearchParams(location.search).get('google_error');
      if (googleError) {
        const messages: Record<string, string> = {
          session: 'Sesi Google kedaluwarsa. Klik Masuk dengan Google untuk mencoba lagi.',
          cancelled: 'Login Google dibatalkan atau akses ditolak.',
          account: 'Email Google harus sama dengan email login admin yang aktif.',
          provider: 'Google belum dapat menyelesaikan login. Periksa Client ID dan Client Secret di Pengaturan.',
        };
        setError(messages[googleError] ?? 'Login Google gagal. Silakan coba lagi.');
      }
      if (result.user) window.location.replace('/admin/');
      else setState('ready');
    }).catch(failure => {
      if (controller.signal.aborted) return;
      setState(failure instanceof ApiError && failure.code === 'SETUP_REQUIRED' ? 'setup' : 'error');
      setError(errorMessage(failure));
    });
    return () => controller.abort();
  }, [retry]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    await login(Object.fromEntries(fields));
  }

  async function login(credentials: Record<string, FormDataEntryValue>) {
    if (busy) return;
    setBusy(true); setError('');
    try {
      await api<Session>('auth/login', { method: 'POST', body: credentials });
      window.location.replace('/admin/');
    } catch (failure) {
      setError(errorMessage(failure)); setBusy(false);
    }
  }

  return <main className="admin-theme login-screen">
    <section className="admin-card login-card">
      <header className="login-heading">
      <div className={logo ? "login-brand login-brand-custom" : "login-brand"}>{logo ? <Picture image={logo} className="admin-identity-logo" sizes="48px" /> : <BriefcaseBusiness size={28} aria-hidden="true" />}</div>
      <h1>Portofolio Admin</h1><p>Masuk untuk mengelola konten portofolio.</p>
      </header>
      {state === 'loading' && <StatusLine kind="loading">Memeriksa koneksi backend…</StatusLine>}
      {(state === 'setup' || state === 'error') && <>
        <StatusLine kind="error"><strong>{state === 'setup' ? 'Pemasangan diperlukan' : 'Koneksi gagal'}</strong><br />{error}</StatusLine>
        <button type="button" className="admin-button plain" onClick={() => { setState('loading'); setError(''); setRetry(value => value + 1); }}>Periksa ulang</button>
      </>}
      {state === 'ready' && <form className="admin-form" onSubmit={submit}>
        {new URLSearchParams(typeof window === 'undefined' ? '' : location.search).has('expired') && <StatusLine>Sesi berakhir. Silakan masuk kembali.</StatusLine>}
        {error && <StatusLine kind="error">{error}</StatusLine>}
        <label>Email atau nama pengguna<input name="identifier" autoComplete="username" required maxLength={180} /></label>
        <label>Kata sandi<div className="password-control"><input name="password" type={show ? 'text' : 'password'} autoComplete="current-password" required maxLength={1024} />
          <button type="button" aria-label={show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} onClick={() => setShow(value => !value)}>
            {show ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}</button></div></label>
        <button className="admin-button primary" type="submit" disabled={busy}><LockKeyhole size={17} aria-hidden="true" />{busy ? 'Memeriksa…' : 'Masuk'}</button>
      </form>}
      {state === 'ready' && googleLogin && <a className="admin-button plain login-google" href="/api/auth/google"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.3c1.9-1.8 2.9-4.3 2.9-7.3Z"/>
        <path fill="#34A853" d="M12 22c2.7 0 5-.9 6.7-2.5l-3.3-2.5c-.9.6-2 .9-3.4.9a5.9 5.9 0 0 1-5.5-4H3.1v2.6A10 10 0 0 0 12 22Z"/>
        <path fill="#FBBC05" d="M6.5 13.9a6 6 0 0 1 0-3.8V7.5H3.1a10 10 0 0 0 0 9l3.4-2.6Z"/>
        <path fill="#EA4335" d="M12 6.1c1.5 0 2.8.5 3.9 1.5l2.9-2.8A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.9 5.5l3.4 2.6a5.9 5.9 0 0 1 5.5-4Z"/>
      </svg>Masuk dengan Google</a>}
      {state === 'ready' && demoLogin && demoIdentifier && demoPassword && <button type="button" className="admin-button plain" disabled={busy}
        onClick={() => void login({ identifier: demoIdentifier, password: demoPassword })}>
        <LockKeyhole size={17} aria-hidden="true" /> Masuk dengan akun demo
      </button>}
      <a className="admin-text-link" href="/">Lihat Website <ArrowUpRight size={16} aria-hidden="true" /></a>
    </section>
  </main>;
}
