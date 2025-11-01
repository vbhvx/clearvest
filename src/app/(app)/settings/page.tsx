'use client';

import { useEffect, useState } from 'react';
import { LifeBuoy, Lock, LogOut, Save, Settings, UserCircle } from 'lucide-react';
import { DangerZone } from '@/components/account/DangerZone';

interface Profile {
  fullName?: string | null;
  preferredCurrency?: string | null;
  investmentKnowledge?: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | null;
  lossTolerance?: 'LOW' | 'MODERATE' | 'HIGH' | null;
  approximateMonthlyIncome?: string | number | null;
  essentialMonthlyExpenses?: string | number | null;
  occupation?: string | null;
  preferredLocale?: string | null;
  timezone?: string | null;
  theme?: 'system' | 'light' | 'dark' | null;
  notifyGoalAlerts?: boolean;
  notifyProductUpdates?: boolean;
}

interface Me {
  email: string;
  profile: Profile | null;
  activeConsentsCount: number;
}

const toInput = (v: string | number | null | undefined) => (v === null || v === undefined ? '' : String(v));

export default function SettingsPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'signed-out' | 'error'>('loading');
  const [form, setForm] = useState({ fullName: '', investmentKnowledge: '', lossTolerance: '', approximateMonthlyIncome: '', essentialMonthlyExpenses: '', occupation: '', preferredLocale: 'en-IN', timezone: 'Asia/Kolkata', theme: 'system', notifyGoalAlerts: true, notifyProductUpdates: false });
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/v1/me')
      .then(async (res) => {
        if (res.status === 401) return setStatus('signed-out');
        const json = await res.json().catch(() => null);
        if (!json?.success) return setStatus('error');
        const data: Me = json.data;
        setMe(data);
        setForm({
          fullName: data.profile?.fullName ?? '',
          investmentKnowledge: data.profile?.investmentKnowledge ?? '',
          lossTolerance: data.profile?.lossTolerance ?? '',
          approximateMonthlyIncome: toInput(data.profile?.approximateMonthlyIncome),
          essentialMonthlyExpenses: toInput(data.profile?.essentialMonthlyExpenses),
          occupation: data.profile?.occupation ?? '',
          preferredLocale: data.profile?.preferredLocale ?? 'en-IN',
          timezone: data.profile?.timezone ?? 'Asia/Kolkata',
          theme: data.profile?.theme ?? 'system',
          notifyGoalAlerts: data.profile?.notifyGoalAlerts ?? true,
          notifyProductUpdates: data.profile?.notifyProductUpdates ?? false,
        });
        setStatus('ready');
      })
      .catch(() => setStatus('error'));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    const body: Record<string, unknown> = {};
    if (form.fullName.trim().length >= 2) body.fullName = form.fullName.trim();
    if (form.investmentKnowledge) body.investmentKnowledge = form.investmentKnowledge;
    if (form.lossTolerance) body.lossTolerance = form.lossTolerance;
    if (form.approximateMonthlyIncome !== '') body.approximateMonthlyIncome = Number(form.approximateMonthlyIncome);
    if (form.essentialMonthlyExpenses !== '') body.essentialMonthlyExpenses = Number(form.essentialMonthlyExpenses);
    body.occupation = form.occupation.trim();
    body.preferredLocale = form.preferredLocale;
    body.timezone = form.timezone;
    body.theme = form.theme;
    body.notifyGoalAlerts = form.notifyGoalAlerts;
    body.notifyProductUpdates = form.notifyProductUpdates;
    const res = await fetch('/api/v1/me/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    setSaving(false);
    setNotice(res.ok ? 'Saved. Your plans use these figures.' : 'Could not save. Check the fields and try again.');
  }

  async function handleLogout() {
    await fetch('/api/v1/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  }

  const field = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 min-h-[44px] text-sm text-slate-900';

  return (
    <div className="space-y-6 pb-12 max-w-3xl mx-auto">
      <div className="pb-6 border-b border-slate-200">
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2"><Settings className="w-6 h-6 text-emerald-600" />Settings</h1>
        <p className="text-sm text-slate-500 mt-1">Your account, the figures your plans start from, privacy and signing out.</p>
      </div>

      {status === 'loading' && <p className="text-sm text-slate-500">Loading your account…</p>}
      {status === 'error' && <p className="text-sm text-rose-600">Your account could not load. Refresh the page to try again.</p>}
      {status === 'signed-out' && (
        <p className="text-sm text-slate-600">You are signed out. <a href="/login" className="text-emerald-700 hover:underline">Sign in</a> to see your settings.</p>
      )}

      {me && (
        <form onSubmit={handleSave} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="font-semibold text-slate-900 flex items-center gap-2"><UserCircle className="w-5 h-5 text-slate-500" />Profile</h2>
          <p className="text-sm text-slate-500">Signed in as {me.email}{me.profile?.preferredCurrency ? ` · ${me.profile.preferredCurrency}` : ''}</p>
          <label className="block space-y-1 text-sm">
            <span className="text-slate-600">Full name</span>
            <input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className={field} autoComplete="name" />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">Investment knowledge</span>
              <select value={form.investmentKnowledge} onChange={(e) => setForm({ ...form, investmentKnowledge: e.target.value })} className={field}>
                <option value="">Not set</option><option value="BEGINNER">Beginner</option><option value="INTERMEDIATE">Intermediate</option><option value="ADVANCED">Advanced</option>
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">Loss tolerance</span>
              <select value={form.lossTolerance} onChange={(e) => setForm({ ...form, lossTolerance: e.target.value })} className={field}>
                <option value="">Not set</option><option value="LOW">Low</option><option value="MODERATE">Moderate</option><option value="HIGH">High</option>
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">Monthly income</span>
              <input type="number" min="0" step="any" inputMode="decimal" value={form.approximateMonthlyIncome} onChange={(e) => setForm({ ...form, approximateMonthlyIncome: e.target.value })} className={field} />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">Essential monthly expenses</span>
              <input type="number" min="0" step="any" inputMode="decimal" value={form.essentialMonthlyExpenses} onChange={(e) => setForm({ ...form, essentialMonthlyExpenses: e.target.value })} className={field} />
            </label>
          </div>
          <h3 className="font-semibold text-slate-900 pt-2">Preferences</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">Occupation</span>
              <input value={form.occupation} onChange={(e) => setForm({ ...form, occupation: e.target.value })} className={field} />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">Language</span>
              <select value={form.preferredLocale} onChange={(e) => setForm({ ...form, preferredLocale: e.target.value })} className={field}>
                <option value="en-IN">English (India)</option><option value="en-US">English (US)</option><option value="hi-IN">Hindi</option>
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">Time zone</span>
              <select value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} className={field}>
                {['Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Europe/London', 'America/New_York', 'UTC'].map((z) => <option key={z}>{z}</option>)}
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">Theme</span>
              <select value={form.theme} onChange={(e) => setForm({ ...form, theme: e.target.value as 'system' | 'light' | 'dark' })} className={field}>
                <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
              </select>
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={form.notifyGoalAlerts} onChange={(e) => setForm({ ...form, notifyGoalAlerts: e.target.checked })} /> Email me when a goal falls behind plan</label>
          <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={form.notifyProductUpdates} onChange={(e) => setForm({ ...form, notifyProductUpdates: e.target.checked })} /> Email me product updates</label>
          <div className="flex items-center gap-4">
            <button type="submit" disabled={saving} className="flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 py-2 min-h-[44px] text-sm font-semibold text-white disabled:opacity-60">
              <Save className="w-4 h-4" /> {saving ? 'Saving…' : 'Save the profile'}
            </button>
            <p role="status" className="text-sm text-slate-500">{notice}</p>
          </div>
        </form>
      )}

      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <a href="/privacy" className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-emerald-300 transition">
          <Lock className="w-5 h-5 text-slate-500" />
          <h3 className="font-semibold text-slate-900 mt-3">Privacy and consent</h3>
          <p className="text-sm text-slate-500 mt-1">{me ? `${me.activeConsentsCount} active consents. ` : ''}Export or delete your data.</p>
        </a>
        <a href="/help" className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-emerald-300 transition">
          <LifeBuoy className="w-5 h-5 text-slate-500" />
          <h3 className="font-semibold text-slate-900 mt-3">Help and support</h3>
          <p className="text-sm text-slate-500 mt-1">Search help articles or message the team.</p>
        </a>
        {status === 'ready' && (
          <button type="button" onClick={handleLogout} className="text-left bg-white rounded-2xl border border-slate-200 p-5 hover:border-rose-300 transition">
            <LogOut className="w-5 h-5 text-rose-500" />
            <h3 className="font-semibold text-slate-900 mt-3">Sign out</h3>
            <p className="text-sm text-slate-500 mt-1">End this session on this device.</p>
          </button>
        )}
      </section>

      {status === 'ready' && <DangerZone />}
    </div>
  );
}
