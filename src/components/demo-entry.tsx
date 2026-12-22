'use client';
import { useState } from 'react';
import { api } from '@/lib/offline';

export function DemoEntry() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  return (
    <div className="demo-entry">
      <span>LOCAL DEVELOPMENT</span>
      <button
        className="text-button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await api('auth/demo', 'POST', {});
            window.location.assign('/');
          } catch (e) {
            setError((e as Error).message);
            setBusy(false);
          }
        }}
      >
        {busy ? 'Preparing your workspace…' : 'Explore with sample data'}
      </button>
      <small role="alert">{error || 'Creates an isolated sample family on this computer.'}</small>
    </div>
  );
}
