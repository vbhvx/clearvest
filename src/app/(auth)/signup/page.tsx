'use client';

import React, { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api/client';
import { PLANS, formatPrice, isPlanKey } from '@/lib/plans';
import { AuthShell, authButton, authLink } from '@/components/auth/AuthShell';
import { OAuthButtons } from '@/components/auth/OAuthButtons';
import { Field, Notice, inputClass } from '@/components/ui/kit';

function SignupForm() {
  const params = useSearchParams();
  const planParam = params.get('plan');
  const plan = isPlanKey(planParam) ? PLANS[planParam] : null;
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api('/api/v1/auth/register', {
        body: { fullName: fullName || undefined, email, password, plan: plan?.key, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone },
      });
      // Signed in already; a verification email was sent but does not block anything. Onboarding is next.
      window.location.assign('/onboarding');
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Create your Clearvest account"
      subtitle="Free to start. Plans and orders are simulations; no real money moves."
      footer={<>Already have an account? <a href="/login" className={authLink}>Sign in</a></>}
    >
      {plan && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800" data-testid="plan-banner">
          You chose the <strong>{plan.name}</strong> plan ({formatPrice(plan.pricePaise)}/month{plan.pricePaise ? ', simulated billing: no real charge' : ''}). You can change it later in Billing.
        </div>
      )}
      <OAuthButtons />
      {error && <Notice>{error}</Notice>}
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name (optional)">
          <input type="text" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Aarav Sharma" className={inputClass} />
        </Field>
        <Field label="Email address">
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className={inputClass} />
        </Field>
        <Field label="Password (8+ characters)">
          <input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
        </Field>
        <button type="submit" disabled={loading} className={authButton}>{loading ? 'Creating account...' : 'Create account'}</button>
      </form>
      <p className="text-center text-xs text-slate-500">Protected under the Digital Personal Data Protection Act, 2023.</p>
    </AuthShell>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupForm />
    </Suspense>
  );
}
