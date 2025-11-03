'use client';

import { useEffect, useState } from 'react';
import { Bell, Check, Circle, KeyRound, LifeBuoy, MessageSquare, Plus, Compass } from 'lucide-react';
import { api } from '@/lib/api/client';
import { activityLabel } from '@/lib/activity';
import { LIMIT_LABEL, LimitKey } from '@/lib/plans';

interface Overview {
  plan: { key: string; name: string; limits: Record<LimitKey, number | null> };
  usage: Record<LimitKey, number>;
  checklist: Array<{ key: string; title: string; description: string; done: boolean; href: string }>;
  unreadNotifications: number;
  openConversations: number;
  activity: Array<{ id: string; action: string; detail: string | null; createdAt: string }>;
}

const quick = [
  { href: '/goals', label: 'New goal', icon: Plus },
  { href: '/explore', label: 'Compare investments', icon: Compass },
  { href: '/security#api-keys', label: 'Create API key', icon: KeyRound },
  { href: '/help', label: 'Get help', icon: LifeBuoy },
];

/** Dashboard additions: notification and conversation counts, quick actions, Get started checklist, plan usage, activity. */
export function AccountPanels() {
  const [o, setO] = useState<Overview | null>(null);
  useEffect(() => {
    api<Overview>('/api/v1/account/overview').then(setO).catch(() => undefined);
  }, []);
  if (!o) return null;
  const done = o.checklist.filter((c) => c.done).length;

  return (
    <div className="space-y-4" data-testid="account-panels">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {quick.map((q) => {
          const Icon = q.icon;
          return (
            <a key={q.label} href={q.href} className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm font-semibold text-slate-800 hover:border-emerald-300 transition min-h-[44px]">
              <Icon className="w-4 h-4 text-emerald-600" /> {q.label}
            </a>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 lg:col-span-1">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900 text-sm">Get started</h2>
            <span className="text-xs text-slate-500">{done} of {o.checklist.length} done</span>
          </div>
          <ul className="space-y-2">
            {o.checklist.map((c) => (
              <li key={c.key}>
                <a href={c.href} className="flex items-start gap-2 text-sm group">
                  {c.done ? <Check className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" /> : <Circle className="w-4 h-4 text-slate-300 mt-0.5 shrink-0" />}
                  <span className={c.done ? 'text-slate-400 line-through' : 'text-slate-800 group-hover:text-emerald-700'}>{c.title}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900 text-sm">Plan usage</h2>
            <a href="/billing" className="text-xs font-semibold text-emerald-700 hover:underline">{o.plan.name} plan</a>
          </div>
          {(Object.keys(o.usage) as LimitKey[]).map((k) => {
            const max = o.plan.limits[k];
            const pct = max ? Math.min(100, Math.round((o.usage[k] / max) * 100)) : 0;
            return (
              <div key={k} className="space-y-1">
                <div className="flex justify-between text-xs text-slate-600">
                  <span className="capitalize">{LIMIT_LABEL[k]}</span>
                  <span className="font-mono">{o.usage[k]} / {max ?? 'unlimited'}</span>
                </div>
                <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden"><div className={`${pct >= 90 ? 'bg-rose-500' : 'bg-emerald-600'} h-full`} style={{ width: `${max ? pct : 0}%` }} /></div>
              </div>
            );
          })}
          <div className="flex gap-4 pt-2 text-xs text-slate-600">
            <a href="/notifications" className="flex items-center gap-1 hover:text-emerald-700"><Bell className="w-3.5 h-3.5" /> {o.unreadNotifications} unread</a>
            <a href="/messages" className="flex items-center gap-1 hover:text-emerald-700"><MessageSquare className="w-3.5 h-3.5" /> {o.openConversations} open conversations</a>
          </div>
        </section>

        <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900 text-sm">Recent activity</h2>
            <a href="/profile" className="text-xs font-semibold text-emerald-700 hover:underline">All activity</a>
          </div>
          {o.activity.length === 0 ? <p className="text-xs text-slate-500">Nothing yet.</p> : (
            <ul className="space-y-2">
              {o.activity.map((a) => (
                <li key={a.id} className="text-xs text-slate-600 flex justify-between gap-2">
                  <span>{activityLabel(a.action)}</span>
                  <span className="text-slate-400 shrink-0">{new Date(a.createdAt).toLocaleDateString('en-IN')}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
