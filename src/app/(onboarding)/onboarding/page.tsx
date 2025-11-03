'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Circle } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Field, Notice, inputClass, primaryButton, secondaryButton, useAsync } from '@/components/ui/kit';

const STEPS = ['Profile', 'Preferences', 'Starting figures', 'Launch checklist'];

interface Item { key: string; title: string; description: string; done: boolean; href: string }

export default function OnboardingPage() {
  const { busy, error, setError, run } = useAsync();
  const [step, setStep] = useState(0);
  const [ready, setReady] = useState(false);
  const [resent, setResent] = useState(false);
  const [fullName, setFullName] = useState('');
  const [occupation, setOccupation] = useState('');
  const [lossTolerance, setLossTolerance] = useState('MODERATE');
  const [investmentKnowledge, setInvestmentKnowledge] = useState('BEGINNER');
  const [theme, setTheme] = useState('system');
  const [notifyGoalAlerts, setNotifyGoalAlerts] = useState(true);
  const [notifyProductUpdates, setNotifyProductUpdates] = useState(false);
  const [income, setIncome] = useState('');
  const [expenses, setExpenses] = useState('');
  const [fundMonths, setFundMonths] = useState('6');
  const [items, setItems] = useState<Item[]>([]);

  // Resume where the user left off; the server is the source of truth for how far they got.
  useEffect(() => {
    api<any>('/api/v1/me').then((me) => {
      const p = me.profile ?? {};
      setFullName(p.fullName ?? '');
      setOccupation(p.occupation ?? '');
      setLossTolerance(p.lossTolerance ?? 'MODERATE');
      setInvestmentKnowledge(p.investmentKnowledge ?? 'BEGINNER');
      setTheme(p.theme ?? 'system');
      setNotifyGoalAlerts(p.notifyGoalAlerts ?? true);
      setNotifyProductUpdates(p.notifyProductUpdates ?? false);
      setIncome(p.approximateMonthlyIncome ? String(Number(p.approximateMonthlyIncome)) : '');
      setExpenses(p.essentialMonthlyExpenses ? String(Number(p.essentialMonthlyExpenses)) : '');
      setFundMonths(String(p.emergencyFundMonths ?? 6));
      setStep(Math.min(me.onboardingStep ?? 0, 3));
      setReady(true);
    }).catch(() => setReady(true));
  }, []);

  useEffect(() => {
    if (step === 3) api<{ checklist: Item[] }>('/api/v1/account/overview').then((d) => setItems(d.checklist)).catch(() => undefined);
  }, [step]);

  const save = async () => {
    const body =
      step === 0 ? { step: 1, fullName, occupation: occupation || undefined }
      : step === 1 ? { step: 2, lossTolerance, investmentKnowledge, theme, notifyGoalAlerts, notifyProductUpdates }
      : { step: 3, approximateMonthlyIncome: Number(income || 0), essentialMonthlyExpenses: Number(expenses || 0), emergencyFundMonths: Number(fundMonths || 6), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone };
    const ok = await run(() => api('/api/v1/account/onboarding', { body }));
    if (ok !== undefined) setStep(step + 1);
  };

  const finish = async () => {
    const ok = await run(() => api('/api/v1/account/onboarding', { body: { finish: true } }));
    if (ok !== undefined) window.location.assign('/dashboard');
  };

  const resend = async () => {
    await run(() => api('/api/v1/auth/resend-verification', { body: {} }));
    setResent(true);
  };

  if (!ready) return <p className="text-sm text-slate-500">Loading your setup...</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Set up Clearvest</h1>
        <p className="text-sm text-slate-500 mt-1">Four short steps. Everything stays a simulation: plans, orders and billing never move real money.</p>
      </div>

      <ol className="flex items-center gap-2" aria-label="Progress">
        {STEPS.map((label, i) => (
          <li key={label} className={`flex-1 text-xs font-semibold rounded-lg px-2 py-2 text-center border ${i === step ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : i < step ? 'border-emerald-200 bg-white text-emerald-700' : 'border-slate-200 bg-white text-slate-400'}`} aria-current={i === step ? 'step' : undefined}>
            <span className="hidden sm:inline">{i + 1}. </span>{label}
          </li>
        ))}
      </ol>

      <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4" data-testid={`onboarding-step-${step + 1}`}>
        {error && <Notice>{error}</Notice>}

        {step === 0 && (
          <>
            <h2 className="font-semibold text-slate-900">Step 1 of 4: Profile</h2>
            <Field label="Full name"><input value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" className={inputClass} /></Field>
            <Field label="Occupation or role" hint="Optional."><input value={occupation} onChange={(e) => setOccupation(e.target.value)} className={inputClass} /></Field>
          </>
        )}

        {step === 1 && (
          <>
            <h2 className="font-semibold text-slate-900">Step 2 of 4: Preferences</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Comfort with losses">
                <select value={lossTolerance} onChange={(e) => setLossTolerance(e.target.value)} className={inputClass}>
                  <option value="LOW">Low</option><option value="MODERATE">Moderate</option><option value="HIGH">High</option>
                </select>
              </Field>
              <Field label="Investment knowledge">
                <select value={investmentKnowledge} onChange={(e) => setInvestmentKnowledge(e.target.value)} className={inputClass}>
                  <option value="BEGINNER">Beginner</option><option value="INTERMEDIATE">Intermediate</option><option value="ADVANCED">Advanced</option>
                </select>
              </Field>
              <Field label="Theme">
                <select value={theme} onChange={(e) => setTheme(e.target.value)} className={inputClass}>
                  <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
                </select>
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={notifyGoalAlerts} onChange={(e) => setNotifyGoalAlerts(e.target.checked)} /> Email me when a goal falls behind plan</label>
            <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={notifyProductUpdates} onChange={(e) => setNotifyProductUpdates(e.target.checked)} /> Email me product updates</label>
          </>
        )}

        {step === 2 && (
          <>
            <h2 className="font-semibold text-slate-900">Step 3 of 4: Starting figures</h2>
            <p className="text-sm text-slate-500">Your plans start from these. You can change them later in Settings.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Monthly income (INR)"><input type="number" min="0" step="any" inputMode="decimal" value={income} onChange={(e) => setIncome(e.target.value)} className={inputClass} /></Field>
              <Field label="Essential monthly expenses (INR)"><input type="number" min="0" step="any" inputMode="decimal" value={expenses} onChange={(e) => setExpenses(e.target.value)} className={inputClass} /></Field>
              <Field label="Emergency fund target (months)"><input type="number" min="1" max="24" value={fundMonths} onChange={(e) => setFundMonths(e.target.value)} className={inputClass} /></Field>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h2 className="font-semibold text-slate-900">Step 4 of 4: Launch checklist</h2>
            <p className="text-sm text-slate-500">These get you to your first plan. You can finish them from the dashboard; the other pages open after you finish onboarding.</p>
            <ul className="divide-y divide-slate-100">
              {items.map((it) => (
                <li key={it.key} className="flex items-start gap-3 py-3">
                  {it.done ? <Check className="w-5 h-5 text-emerald-600 shrink-0" /> : <Circle className="w-5 h-5 text-slate-300 shrink-0" />}
                  <div>
                    <p className="text-sm font-medium text-slate-900">{it.title}</p>
                    <p className="text-xs text-slate-500">{it.description}</p>
                    {it.key === 'verify' && !it.done && (
                      <button type="button" onClick={resend} className="text-xs text-emerald-700 underline mt-1">{resent ? 'Link sent. Check /dev/mail in development.' : 'Resend the verification link'}</button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}

        <div className="flex items-center justify-between pt-2">
          {step > 0 && step < 3 ? (
            <button type="button" onClick={() => { setError(null); setStep(step - 1); }} className={secondaryButton}><ArrowLeft className="w-4 h-4" /> Back</button>
          ) : <span />}
          {step < 3 ? (
            <button type="button" onClick={save} disabled={busy} className={primaryButton}>{busy ? 'Saving...' : 'Continue'} <ArrowRight className="w-4 h-4" /></button>
          ) : (
            <button type="button" onClick={finish} disabled={busy} className={primaryButton}>{busy ? 'Finishing...' : 'Finish onboarding'}</button>
          )}
        </div>
      </section>
    </div>
  );
}
