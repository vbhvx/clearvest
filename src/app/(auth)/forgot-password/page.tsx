'use client';

import React, { useState } from 'react';
import { api } from '@/lib/api/client';
import { AuthShell, authButton, authLink } from '@/components/auth/AuthShell';
import { Field, Notice, inputClass } from '@/components/ui/kit';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api('/api/v1/auth/forgot-password', { body: { email } });
      setSent(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Reset your password" subtitle="We will email you a link." footer={<a href="/login" className={authLink}>Back to sign in</a>}>
      {sent ? (
        <Notice kind="success">If that address has an account, a reset link is on its way. It works once and expires in an hour.</Notice>
      ) : (
        <form className="space-y-4" onSubmit={submit}>
          {error && <Notice>{error}</Notice>}
          <Field label="Email address">
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
          </Field>
          <button type="submit" disabled={loading} className={authButton}>{loading ? 'Sending...' : 'Send reset link'}</button>
        </form>
      )}
    </AuthShell>
  );
}
