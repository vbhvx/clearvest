'use client';

import { useEffect, useState } from 'react';

const LABEL: Record<string, string> = { google: 'Google', github: 'GitHub' };

/** "Continue with" buttons. Renders nothing unless the server has OAuth credentials configured. */
export function OAuthButtons({ next }: { next?: string | null }) {
  const [providers, setProviders] = useState<string[]>([]);
  useEffect(() => {
    fetch('/api/v1/auth/providers')
      .then((r) => r.json())
      .then((j) => setProviders(j?.data?.providers ?? []))
      .catch(() => setProviders([]));
  }, []);
  if (providers.length === 0) return null;
  return (
    <div className="space-y-2">
      {providers.map((p) => (
        <a
          key={p}
          href={`/api/v1/auth/oauth/${p}/start${next ? `?next=${encodeURIComponent(next)}` : ''}`}
          className="flex w-full items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
        >
          Continue with {LABEL[p] ?? p}
        </a>
      ))}
      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-slate-200" />
        <span className="mx-3 text-xs uppercase tracking-wider text-slate-400">or</span>
        <div className="flex-grow border-t border-slate-200" />
      </div>
    </div>
  );
}
