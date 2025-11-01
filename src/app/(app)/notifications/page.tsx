'use client';

import { useCallback, useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Card, PageHeader, secondaryButton } from '@/components/ui/kit';

interface N { id: string; title: string; body: string; href: string | null; read: boolean; createdAt: string }

export default function NotificationsPage() {
  const [items, setItems] = useState<N[] | null>(null);
  const load = useCallback(() => api<{ notifications: N[] }>('/api/v1/notifications').then((d) => setItems(d.notifications)).catch(() => setItems([])), []);
  useEffect(() => { load(); }, [load]);
  const unread = items?.filter((n) => !n.read).length ?? 0;
  const markAll = async () => { await api('/api/v1/notifications', { body: { all: true } }); await load(); };
  const open = async (n: N) => {
    if (!n.read) await api('/api/v1/notifications', { body: { id: n.id } }).catch(() => undefined);
    if (n.href) window.location.assign(n.href); else load();
  };

  return (
    <div className="space-y-6 pb-12 max-w-3xl mx-auto">
      <PageHeader icon={<Bell className="w-6 h-6 text-emerald-600" />} title="Notifications" subtitle="Alerts about your account, goals and billing." />
      <div><button type="button" onClick={markAll} disabled={unread === 0} className={secondaryButton}>Mark all read</button></div>
      <Card title={`Inbox${unread ? ` (${unread} unread)` : ''}`}>
        {items === null ? <p className="text-sm text-slate-500">Loading...</p> : items.length === 0 ? <p className="text-sm text-slate-500">No notifications yet.</p> : (
          <ul className="divide-y divide-slate-100">
            {items.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => open(n)} className="w-full text-left py-3 flex gap-3">
                  <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${n.read ? 'bg-transparent' : 'bg-emerald-500'}`} />
                  <span>
                    <span className={`block text-sm ${n.read ? 'text-slate-600' : 'font-semibold text-slate-900'}`}>{n.title}</span>
                    <span className="block text-xs text-slate-500">{n.body}</span>
                    <span className="block text-[11px] text-slate-400 mt-0.5">{new Date(n.createdAt).toLocaleString('en-IN')}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
