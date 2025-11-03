'use client';

import React, { useState } from 'react';
import { api } from '@/lib/api/client';
import { Field, Notice, dangerButton, inputClass, secondaryButton, useAsync } from '@/components/ui/kit';

/** Deactivation and permanent deletion. Both need the password. */
export function DangerZone() {
  const [mode, setMode] = useState<'deactivate' | 'delete' | null>(null);
  const [password, setPassword] = useState('');
  const { busy, error, run } = useAsync();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      await api(mode === 'delete' ? '/api/v1/account/delete' : '/api/v1/account/deactivate', { body: { password } });
      window.location.assign(`/login?notice=${mode === 'delete' ? 'deleted' : 'deactivated'}`);
    });
  };

  return (
    <section className="bg-white rounded-2xl border border-rose-200 p-6 space-y-4" id="danger-zone">
      <h2 className="font-semibold text-rose-700">Deactivate or delete</h2>
      <p className="text-sm text-slate-600">Deactivating signs you out everywhere and stops API keys; your data is kept and signing in offers to reactivate. Deleting permanently removes your account, goals, scenarios, consents, holdings, sandbox orders, keys and billing records. It cannot be undone.</p>
      {!mode ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={secondaryButton} onClick={() => setMode('deactivate')}>Deactivate account</button>
          <button type="button" className={dangerButton} onClick={() => setMode('delete')}>Delete account permanently</button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3 max-w-sm">
          {error && <Notice>{error}</Notice>}
          <Field label={`Confirm with your password to ${mode}`}>
            <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
          </Field>
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className={mode === 'delete' ? dangerButton : secondaryButton}>{mode === 'delete' ? 'Delete everything' : 'Deactivate'}</button>
            <button type="button" className={secondaryButton} onClick={() => { setMode(null); setPassword(''); }}>Cancel</button>
          </div>
        </form>
      )}
    </section>
  );
}
