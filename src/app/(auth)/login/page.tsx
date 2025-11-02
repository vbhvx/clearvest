'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, Lock, Mail, Sparkles } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api/client';
import { AuthShell, authButton, authLink } from '@/components/auth/AuthShell';
import { OAuthButtons } from '@/components/auth/OAuthButtons';
import { Notice, inputClass } from '@/components/ui/kit';

const OAUTH_ERRORS: Record<string, string> = {
  oauth_failed: 'Sign-in with that provider did not complete. Try again.',
  oauth_unavailable: 'That sign-in option is not available.',
  deactivated: 'This account is deactivated. Log in with your password to reactivate it.',
};

function safeNext(next: string | null) {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.includes('\\') ? next : null;
}

function LoginForm() {
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(OAUTH_ERRORS[params.get('error') ?? ''] ?? null);
  const [deactivated, setDeactivated] = useState(false);
  const [loading, setLoading] = useState(false);
  const notice = params.get('notice');

  const submit = async (opts: { reactivate?: boolean; demo?: boolean } = {}) => {
    setError(null);
    setLoading(true);
    try {
      const body = opts.demo
        ? { email: 'demo@clearvest.in', password: 'Clearvest@2026', isDemoLogin: true }
        : { email, password, reactivate: opts.reactivate };
      const data = await api<{ mfaRequired?: boolean }>('/api/v1/auth/login', { body });
      // Full navigation so the server layouts see the new cookie (onboarding gate, return-to).
      window.location.assign(data.mfaRequired ? `/verify-otp${next ? `?next=${encodeURIComponent(next)}` : ''}` : next ?? '/dashboard');
    } catch (e) {
      if (e instanceof ApiClientError && e.code === 'ACCOUNT_DEACTIVATED') setDeactivated(true);
      else setError((e as Error).message);
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Sign in to Clearvest"
      subtitle="Access your goal plans, scenarios, and portfolio intelligence."
      footer={<>New to Clearvest? <a href={`/signup${next ? `?next=${encodeURIComponent(next)}` : ''}`} className={authLink}>Create an account</a></>}
    >
      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-center space-y-2">
        <div className="flex items-center justify-center space-x-1.5 text-xs font-semibold text-emerald-800">
          <Sparkles className="w-4 h-4 text-emerald-600" />
          <span>Reviewer & Evaluator Fast-Track</span>
        </div>
        <p className="text-xs text-emerald-700">Preloaded with Aarav Sharma profile, 3 active goals, and simulated holdings.</p>
        <button type="button" onClick={() => submit({ demo: true })} disabled={loading} className="w-full py-2 px-3 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition disabled:opacity-50">
          {loading ? 'Authenticating...' : 'Sign In with Demo Account'}
        </button>
      </div>

      <OAuthButtons next={next} />
      {notice === 'reset' && <Notice kind="success">Password updated. Log in with your new password.</Notice>}
      {notice === 'deactivated' && <Notice kind="success">Account deactivated. Log in any time to reactivate it.</Notice>}
      {notice === 'deleted' && <Notice kind="success">Your account and data were permanently deleted.</Notice>}
      {error && <Notice>{error}</Notice>}

      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="space-y-4">
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Email Address</label>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className={`${inputClass} pl-9`} />
          </div>
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Password</label>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
            <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" className={`${inputClass} pl-9`} />
          </div>
          <div className="text-right mt-1"><a href="/forgot-password" className="text-xs text-emerald-700 hover:underline">Forgot password?</a></div>
        </div>
        {deactivated ? (
          <div className="space-y-2">
            <Notice>This account is deactivated. Your data is kept. Reactivate it to continue.</Notice>
            <button type="button" onClick={() => submit({ reactivate: true })} disabled={loading} className={authButton}>Reactivate and log in</button>
          </div>
        ) : (
          <button type="submit" disabled={loading} className={`${authButton} flex items-center justify-center space-x-2`}>
            <span>{loading ? 'Signing in...' : 'Sign In'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </form>
      <p className="text-center text-xs text-slate-500">Protected under the Digital Personal Data Protection Act, 2023.</p>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
