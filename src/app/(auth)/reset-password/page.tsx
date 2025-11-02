'use client';

import React, { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api/client';
import { AuthShell, authButton, authLink } from '@/components/auth/AuthShell';
import { Field, Notice, inputClass } from '@/components/ui/kit';

function ResetForm() {
  const token = useSearchParams().get('token') ?? '';
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api('/api/v1/auth/reset-password', { body: { token, password } });
      window.location.assign('/login?notice=reset');
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Choose a new password" subtitle="You will be signed out everywhere." footer={<a href="/forgot-password" className={authLink}>Need a new link?</a>}>
      {!token ? (
        <Notice>This reset link is missing its token. Request a new one.</Notice>
      ) : (
        <form className="space-y-4" onSubmit={submit}>
          {error && <Notice>{error}</Notice>}
          <Field label="New password (8+ characters)">
            <input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
          </Field>
          <button type="submit" disabled={loading} className={authButton}>{loading ? 'Saving...' : 'Set new password'}</button>
        </form>
      )}
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetForm />
    </Suspense>
  );
}
