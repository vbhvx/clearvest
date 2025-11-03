'use client';

import { ShieldCheck } from 'lucide-react';

/** Slim header for pages outside the app shell (sign-in family and onboarding). */
export function PlainHeader({ signOut = false }: { signOut?: boolean }) {
  const logout = async () => {
    await fetch('/api/v1/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  };
  return (
    <header className="bg-white/95 border-b border-slate-200">
      <div className="bg-slate-900 text-slate-300 text-xs py-1.5 px-4 text-center">
        <span className="font-medium text-emerald-400">Sandbox environment:</span> simulated market data and paper orders. Nothing here moves real money.
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between">
        <a href="/" className="flex items-center gap-2 font-bold text-slate-900">
          <span className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white"><ShieldCheck className="w-5 h-5" /></span>
          Clearvest
        </a>
        {signOut && (
          <button onClick={logout} className="text-sm text-slate-600 hover:text-rose-600">Log out</button>
        )}
      </div>
    </header>
  );
}
