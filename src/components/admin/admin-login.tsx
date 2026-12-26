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
      if (new URLSearchParams(location.search).has('google_error')) {
        setError('Login Google gagal. Gunakan akun Gmail admin yang terdaftar atau masuk dengan kata sandi.');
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
      <div className="login-brand">{logo ? <Picture image={logo} className="admin-identity-logo" sizes="48px" /> : <BriefcaseBusiness size={28} aria-hidden="true" />}</div>
      <h1>Portofolio Admin</h1><p>Masuk untuk mengelola konten portofolio.</p>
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
      {state === 'ready' && googleLogin && <a className="admin-button plain" href="/api/auth/google">Masuk dengan Google</a>}
      {state === 'ready' && demoLogin && demoIdentifier && demoPassword && <button type="button" className="admin-button plain" disabled={busy}
        onClick={() => void login({ identifier: demoIdentifier, password: demoPassword })}>
        <LockKeyhole size={17} aria-hidden="true" /> Masuk dengan akun demo
      </button>}
      <a className="admin-text-link" href="/">Lihat Website <ArrowUpRight size={16} aria-hidden="true" /></a>
    </section>
  </main>;
}
