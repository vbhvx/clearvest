'use client';

import { useCallback, useEffect, useState } from 'react';
import { KeyRound, Shield } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Card, Field, Notice, PageHeader, dangerButton, inputClass, primaryButton, secondaryButton, useAsync } from '@/components/ui/kit';

interface Mfa { totp: boolean; emailOtp: boolean; recoveryRemaining: number }
interface Sess { id: string; device: string; ip: string | null; createdAt: string; lastSeenAt: string; current: boolean }
interface Key { id: string; name: string; prefix: string; lastUsedAt: string | null; createdAt: string }

export default function SecurityPage() {
  const [mfa, setMfa] = useState<Mfa | null>(null);
  const [sessions, setSessions] = useState<Sess[]>([]);
  const [keys, setKeys] = useState<Key[]>([]);
  const [verified, setVerified] = useState(true);
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [code, setCode] = useState('');
  const [recovery, setRecovery] = useState<string[] | null>(null);
  const [confirmPw, setConfirmPw] = useState('');
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [keyName, setKeyName] = useState('');
  const [newKey, setNewKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { busy, error, run } = useAsync();

  const load = useCallback(async () => {
    const [m, s, k, me] = await Promise.all([
      api<Mfa>('/api/v1/account/mfa'),
      api<{ sessions: Sess[] }>('/api/v1/account/sessions'),
      api<{ keys: Key[] }>('/api/v1/account/api-keys'),
      api<any>('/api/v1/me'),
    ]);
    setMfa(m); setSessions(s.sessions); setKeys(k.keys); setVerified(!!me.emailVerifiedAt);
  }, []);
  useEffect(() => { load().catch(() => undefined); }, [load]);

  const act = (fn: () => Promise<unknown>, done?: string) => run(async () => { await fn(); if (done) setNotice(done); await load(); });

  return (
    <div className="space-y-6 pb-12 max-w-3xl mx-auto">
      <PageHeader icon={<Shield className="w-6 h-6 text-emerald-600" />} title="Security" subtitle="Two-factor sign-in, your password, signed-in devices and API keys." />
      {notice && <Notice kind="success">{notice}</Notice>}
      {error && <Notice>{error}</Notice>}

      <Card title="Two-factor sign-in" id="two-factor">
        {!mfa ? <p className="text-sm text-slate-500">Loading...</p> : (
          <div className="space-y-5">
            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-900">Authenticator app: {mfa.totp ? 'on' : 'off'}</p>
              {!mfa.totp && !setup && <button className={primaryButton} disabled={busy} onClick={() => run(async () => setSetup(await api('/api/v1/account/mfa/totp', { body: {} })))}>Set up authenticator</button>}
              {setup && (
                <div className="space-y-3 text-sm">
                  <p className="text-slate-600">Add this key to your authenticator app (or open the link on your phone), then enter the 6-digit code it shows.</p>
                  <p className="font-mono text-xs bg-slate-100 rounded px-2 py-1 break-all" data-testid="totp-secret">{setup.secret}</p>
                  <a href={setup.uri} className="text-xs text-emerald-700 underline">Open in authenticator</a>
                  <Field label="6-digit code"><input inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} className={inputClass} /></Field>
                  <button className={primaryButton} disabled={busy} onClick={() => run(async () => {
                    const r = await api<{ recoveryCodes: string[] }>('/api/v1/account/mfa/totp', { method: 'PUT', body: { code } });
                    setRecovery(r.recoveryCodes); setSetup(null); setCode(''); setNotice('Authenticator app turned on.'); await load();
                  })}>Confirm and turn on</button>
                </div>
              )}
              {recovery && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-2" data-testid="recovery-codes">
                  <p className="text-xs font-semibold text-amber-900">Save these recovery codes now. Each works once and they are not shown again.</p>
                  <ul className="grid grid-cols-2 gap-1 font-mono text-xs">{recovery.map((c) => <li key={c}>{c}</li>)}</ul>
                  <button className={secondaryButton} onClick={() => setRecovery(null)}>I saved them</button>
                </div>
              )}
              {mfa.totp && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <p className="text-xs text-slate-500">{mfa.recoveryRemaining} recovery codes left. Turning this off or regenerating codes needs your password.</p>
                  <Field label="Password"><input type="password" autoComplete="current-password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} className={inputClass} /></Field>
                  <div className="flex gap-2">
                    <button className={secondaryButton} disabled={busy || !confirmPw} onClick={() => run(async () => { const r = await api<{ recoveryCodes: string[] }>('/api/v1/account/mfa/recovery', { body: { password: confirmPw } }); setRecovery(r.recoveryCodes); setConfirmPw(''); await load(); })}>Regenerate recovery codes</button>
                    <button className={dangerButton} disabled={busy || !confirmPw} onClick={() => act(async () => { await api('/api/v1/account/mfa/totp', { method: 'DELETE', body: { password: confirmPw } }); setConfirmPw(''); }, 'Authenticator app turned off.')}>Turn off</button>
                  </div>
                </div>
              )}
            </div>
            <div className="space-y-2 pt-4 border-t border-slate-100">
              <p className="text-sm font-medium text-slate-900">Emailed codes: {mfa.emailOtp ? 'on' : 'off'}</p>
              {!verified && <p className="text-xs text-amber-700">Verify your email first. Emailed codes need a verified address.</p>}
              <button className={secondaryButton} disabled={busy} onClick={() => act(() => api('/api/v1/account/mfa/email', { method: 'PUT', body: { enabled: !mfa.emailOtp } }), mfa.emailOtp ? 'Emailed codes turned off.' : 'Emailed codes turned on.')}>{mfa.emailOtp ? 'Turn off emailed codes' : 'Turn on emailed codes'}</button>
            </div>
          </div>
        )}
      </Card>

      <Card title="Change password" id="password">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); act(async () => { await api('/api/v1/account/password', { body: { currentPassword: curPw, newPassword: newPw } }); setCurPw(''); setNewPw(''); }, 'Password changed. Other devices were signed out.'); }}>
          <Field label="Current password"><input type="password" required autoComplete="current-password" value={curPw} onChange={(e) => setCurPw(e.target.value)} className={inputClass} /></Field>
          <Field label="New password (8+ characters)"><input type="password" required minLength={8} autoComplete="new-password" value={newPw} onChange={(e) => setNewPw(e.target.value)} className={inputClass} /></Field>
          <button type="submit" disabled={busy} className={primaryButton}>Change password</button>
        </form>
      </Card>

      <Card title="Signed-in devices" id="sessions">
        <ul className="divide-y divide-slate-100">
          {sessions.map((s) => (
            <li key={s.id} className="py-2 flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0">
                <span className="block truncate text-slate-800">{s.device}{s.current && <span className="ml-2 text-xs font-semibold text-emerald-700">This device</span>}</span>
                <span className="block text-xs text-slate-500">{s.ip ?? 'unknown IP'} · last seen {new Date(s.lastSeenAt).toLocaleString('en-IN')}</span>
              </span>
              {!s.current && <button className="text-xs text-rose-600 underline shrink-0" onClick={() => act(() => api(`/api/v1/account/sessions/${s.id}`, { method: 'DELETE' }), 'Session revoked.')}>Revoke</button>}
            </li>
          ))}
        </ul>
        {sessions.length > 1 && <button className={secondaryButton} disabled={busy} onClick={() => act(() => api('/api/v1/account/sessions/revoke-others', { body: {} }), 'Other sessions revoked.')}>Revoke all other sessions</button>}
      </Card>

      <Card title="API keys" id="api-keys" icon={<KeyRound className="w-5 h-5 text-slate-500" />}>
        <p className="text-sm text-slate-500">Read your goals and portfolio with <code className="text-xs">Authorization: Bearer cv_...</code>. Keys need a verified email and stop when revoked or when the account is deactivated.</p>
        {!verified && <Notice kind="info">Verify your email to create API keys.</Notice>}
        {newKey && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-1" data-testid="new-api-key">
            <p className="text-xs font-semibold text-amber-900">Copy this key now. It is shown once.</p>
            <p className="font-mono text-xs break-all">{newKey}</p>
            <button className={secondaryButton} onClick={() => setNewKey(null)}>Done</button>
          </div>
        )}
        <ul className="divide-y divide-slate-100">
          {keys.map((k) => (
            <li key={k.id} className="py-2 flex items-center justify-between text-sm">
              <span>{k.name} <span className="font-mono text-xs text-slate-400">{k.prefix}...</span><span className="block text-xs text-slate-500">{k.lastUsedAt ? `Last used ${new Date(k.lastUsedAt).toLocaleDateString('en-IN')}` : 'Never used'}</span></span>
              <button className="text-xs text-rose-600 underline" onClick={() => act(() => api(`/api/v1/account/api-keys/${k.id}`, { method: 'DELETE' }), 'API key revoked.')}>Revoke</button>
            </li>
          ))}
        </ul>
        <form className="flex gap-2 items-end" onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await api<{ key: string }>('/api/v1/account/api-keys', { body: { name: keyName } }); setNewKey(r.key); setKeyName(''); await load(); }); }}>
          <div className="flex-1"><Field label="Key name"><input required maxLength={60} value={keyName} onChange={(e) => setKeyName(e.target.value)} className={inputClass} /></Field></div>
          <button type="submit" disabled={busy || !verified} className={primaryButton}>Create key</button>
        </form>
      </Card>
    </div>
  );
}
