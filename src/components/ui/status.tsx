import { AlertCircle, Inbox, LoaderCircle } from 'lucide-react';

export function StatusLine({ kind = 'empty', children }: { kind?: 'error' | 'loading' | 'empty' | 'success'; children: React.ReactNode }) {
  const Icon = kind === 'loading' ? LoaderCircle : kind === 'error' ? AlertCircle : kind === 'empty' ? Inbox : null;
  return <div className={'status-line status-' + kind} role={kind === 'error' ? 'alert' : 'status'}>
    {Icon && <Icon size={19} aria-hidden="true" />} <div>{children}</div>
  </div>;
}
