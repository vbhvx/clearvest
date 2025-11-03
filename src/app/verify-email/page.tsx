'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api/client';
import { PlainHeader } from '@/components/PlainHeader';
import { AuthShell, authButton, authLink } from '@/components/auth/AuthShell';
import { Notice } from '@/components/ui/kit';

function VerifyEmail() {
  const token = useSearchParams().get('token');
  const [state, setState] = useState<'idle' | 'working' | 'done' | 'failed'>(token ? 'working' : 'idle');
  const [message, setMessage] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    api('/api/v1/auth/verify-email', { body: { token } })
      .then(() => setState('done'))
      .catch((e) => { setMessage(e.message); setState('failed'); });
  }, [token]);

  const resend = async () => {
    setMessage(null);
    try {
      await api('/api/v1/auth/resend-verification', { body: {} });
      setMessage('A new link is on its way.');
    } catch (e) {
      setMessage((e as Error).message === 'Authentication required' ? 'Log in first, then request a new link.' : (e as Error).message);
    }
  };

  return (
    <AuthShell title="Confirm your email" footer={<a href="/dashboard" className={authLink}>Go to Clearvest</a>}>
      {state === 'working' && <p className="text-sm text-slate-600">Confirming your address...</p>}
      {state === 'done' && <Notice kind="success">Email confirmed. You can now create API keys and turn on emailed codes.</Notice>}
      {state === 'failed' && <Notice>{message}</Notice>}
      {state === 'idle' && <p className="text-sm text-slate-600">Open the link in your confirmation email. Need another one?</p>}
      {(state === 'failed' || state === 'idle') && (
        <>
          {state === 'idle' && message && <Notice kind="success">{message}</Notice>}
          <button type="button" onClick={resend} className={authButton}>Send a new link</button>
        </>
      )}
    </AuthShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <>
      <PlainHeader />
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-6">
        <Suspense fallback={null}>
          <VerifyEmail />
        </Suspense>
      </main>
    </>
  );
}
