'use client';

import { useState } from 'react';
import { MailWarning } from 'lucide-react';
import { api } from '@/lib/api/client';

/** Shown until the email is verified. Verification never blocks the app; it only gates API keys and emailed codes. */
export function VerifyBanner() {
  const [msg, setMsg] = useState<string | null>(null);
  const resend = async () => {
    try {
      await api('/api/v1/auth/resend-verification', { body: {} });
      setMsg('A new verification link is on its way.');
    } catch (e) {
      setMsg((e as Error).message);
    }
  };
  return (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 text-xs" data-testid="verify-banner">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <MailWarning className="w-4 h-4 shrink-0" />
        <span>Verify your email to create API keys and turn on emailed codes.</span>
        <button type="button" onClick={resend} className="font-semibold underline">Resend the link</button>
        {msg && <span role="status">{msg}</span>}
      </div>
    </div>
  );
}
