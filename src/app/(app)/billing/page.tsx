'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CreditCard } from 'lucide-react';
import { api } from '@/lib/api/client';
import { LIMIT_LABEL, LimitKey, PLANS, PLAN_ORDER, PlanKey, formatPrice } from '@/lib/plans';
import { Card, Field, Notice, PageHeader, inputClass, primaryButton, secondaryButton, useAsync } from '@/components/ui/kit';

interface Billing {
  plan: PlanKey;
  subscription: { cancelAtPeriodEnd: boolean; currentPeriodEnd: string };
  cards: Array<{ id: string; brand: string; last4: string; expMonth: number; expYear: number; isDefault: boolean }>;
  invoices: Array<{ id: string; number: string; plan: string; amountPaise: number; description: string; issuedAt: string }>;
  usage: Record<LimitKey, number>;
}

export default function BillingPage() {
  const [b, setB] = useState<Billing | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [number, setNumber] = useState('');
  const [exp, setExp] = useState('');
  const { busy, error, run } = useAsync();
  const load = useCallback(() => api<Billing>('/api/v1/billing').then(setB), []);
  useEffect(() => { load().catch(() => undefined); }, [load]);

  const act = (fn: () => Promise<unknown>, done: string) => run(async () => { await fn(); setNotice(done); await load(); });
  const addCard = (e: React.FormEvent) => {
    e.preventDefault();
    const [m, y] = exp.split('/').map((x) => Number(x.trim()));
    act(async () => { await api('/api/v1/billing/cards', { body: { number, expMonth: m, expYear: y < 100 ? 2000 + y : y } }); setNumber(''); setExp(''); }, 'Card saved (simulated).');
  };

  if (!b) return <p className="text-sm text-slate-500">Loading billing...</p>;
  const current = PLANS[b.plan];

  return (
    <div className="space-y-6 pb-12 max-w-4xl mx-auto">
      <PageHeader icon={<CreditCard className="w-6 h-6 text-emerald-600" />} title="Billing and subscription" subtitle="Simulated billing: no payment provider is called and no money ever moves." />
      {notice && <Notice kind="success">{notice}</Notice>}
      {error && <Notice>{error}</Notice>}

      <Card title={`Current plan: ${current.name}`}>
        <p className="text-sm text-slate-600">{formatPrice(current.pricePaise)} per month (simulated). {b.plan !== 'free' && (b.subscription.cancelAtPeriodEnd ? `Cancels on ${new Date(b.subscription.currentPeriodEnd).toLocaleDateString('en-IN')}.` : `Renews on ${new Date(b.subscription.currentPeriodEnd).toLocaleDateString('en-IN')}.`)}</p>
        {b.plan !== 'free' && (
          <div>
            {b.subscription.cancelAtPeriodEnd
              ? <button className={primaryButton} disabled={busy} onClick={() => act(() => api('/api/v1/billing/resume', { body: {} }), 'Subscription resumed.')}>Resume subscription</button>
              : <button className={secondaryButton} disabled={busy} onClick={() => act(() => api('/api/v1/billing/cancel', { body: {} }), 'Subscription will end at the period end.')}>Cancel at period end</button>}
          </div>
        )}
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        {PLAN_ORDER.map((key) => {
          const p = PLANS[key];
          const isCurrent = key === b.plan;
          const upgrade = PLAN_ORDER.indexOf(key) > PLAN_ORDER.indexOf(b.plan);
          return (
            <section key={key} className={`rounded-2xl border p-5 space-y-3 bg-white ${isCurrent ? 'border-emerald-500' : 'border-slate-200'}`}>
              <h3 className="font-bold text-slate-900">{p.name} <span className="text-sm font-normal text-slate-500">{formatPrice(p.pricePaise)} / month</span></h3>
              <ul className="text-xs text-slate-600 space-y-1">{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
              {isCurrent ? <p className="text-xs font-semibold text-emerald-700">Your plan</p> : (
                <button className={upgrade ? primaryButton : secondaryButton} disabled={busy} onClick={() => act(() => api('/api/v1/billing/plan', { body: { plan: key } }), `Plan changed to ${p.name} (simulated).`)}>
                  {upgrade ? `Upgrade to ${p.name}` : `Downgrade to ${p.name}`}
                </button>
              )}
            </section>
          );
        })}
      </div>

      <Card title="Usage this period">
        <ul className="grid gap-2 sm:grid-cols-2 text-sm text-slate-700">
          {(Object.keys(b.usage) as LimitKey[]).map((k) => (
            <li key={k} className="flex justify-between"><span className="capitalize">{LIMIT_LABEL[k]}</span><span className="font-mono">{b.usage[k]} / {current.limits[k] ?? 'unlimited'}</span></li>
          ))}
        </ul>
      </Card>

      <Card title="Payment cards (simulated)">
        {b.cards.length === 0 ? <p className="text-sm text-slate-500">No card on file. Paid plans need one.</p> : (
          <ul className="divide-y divide-slate-100">
            {b.cards.map((c) => (
              <li key={c.id} className="py-2 flex items-center justify-between gap-3 text-sm">
                <span>{c.brand} ending {c.last4} <span className="text-slate-400">exp {String(c.expMonth).padStart(2, '0')}/{c.expYear}</span> {c.isDefault && <span className="text-xs font-semibold text-emerald-700">Default</span>}</span>
                <span className="flex gap-2">
                  {!c.isDefault && <button className="text-xs text-emerald-700 underline" onClick={() => act(() => api(`/api/v1/billing/cards/${c.id}`, { method: 'PATCH', body: {} }), 'Default card updated.')}>Make default</button>}
                  <button className="text-xs text-rose-600 underline" onClick={() => act(() => api(`/api/v1/billing/cards/${c.id}`, { method: 'DELETE' }), 'Card removed.')}>Remove</button>
                </span>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={addCard} className="grid gap-3 sm:grid-cols-[1fr_120px_auto] items-end">
          <Field label="Card number" hint="Test number: 4242 4242 4242 4242. Only the last four digits are kept."><input required inputMode="numeric" autoComplete="off" value={number} onChange={(e) => setNumber(e.target.value)} className={inputClass} /></Field>
          <Field label="Expiry (MM/YY)"><input required placeholder="12/30" value={exp} onChange={(e) => setExp(e.target.value)} className={inputClass} /></Field>
          <button type="submit" disabled={busy} className={primaryButton}>Add card</button>
        </form>
      </Card>

      <Card title="Invoices (simulated records)">
        {b.invoices.length === 0 ? <p className="text-sm text-slate-500">No invoices yet.</p> : (
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-slate-500"><th className="py-1">Number</th><th>Date</th><th>Description</th><th className="text-right">Amount</th></tr></thead>
            <tbody>
              {b.invoices.map((i) => (
                <tr key={i.id} className="border-t border-slate-100"><td className="py-2 font-mono text-xs">{i.number}</td><td>{new Date(i.issuedAt).toLocaleDateString('en-IN')}</td><td className="text-slate-600">{i.description}</td><td className="text-right font-mono">{formatPrice(i.amountPaise)}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
