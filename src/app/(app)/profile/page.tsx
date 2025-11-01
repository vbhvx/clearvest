'use client';

import { useEffect, useState } from 'react';
import { UserCircle } from 'lucide-react';
import { api } from '@/lib/api/client';
import { activityLabel } from '@/lib/activity';
import { Card, PageHeader } from '@/components/ui/kit';

export default function ProfilePage() {
  const [me, setMe] = useState<any>(null);
  const [data, setData] = useState<{ activity: Array<{ id: string; action: string; detail: string | null; createdAt: string }>; connected: Array<{ provider: string; email: string }>; passwordSet: boolean } | null>(null);
  useEffect(() => {
    api<any>('/api/v1/me').then(setMe).catch(() => undefined);
    api<any>('/api/v1/account/activity').then(setData).catch(() => undefined);
  }, []);

  return (
    <div className="space-y-6 pb-12 max-w-3xl mx-auto">
      <PageHeader icon={<UserCircle className="w-6 h-6 text-emerald-600" />} title="Profile" subtitle="Your details, connected accounts and activity history." />
      <Card title="Personal information">
        {!me ? <p className="text-sm text-slate-500">Loading...</p> : (
          <dl className="grid sm:grid-cols-2 gap-3 text-sm">
            <div><dt className="text-xs text-slate-500">Name</dt><dd className="text-slate-900">{me.profile?.fullName}</dd></div>
            <div><dt className="text-xs text-slate-500">Email</dt><dd className="text-slate-900">{me.email} <span className={me.emailVerifiedAt ? 'text-emerald-700 text-xs' : 'text-amber-700 text-xs'}>{me.emailVerifiedAt ? 'verified' : 'not verified'}</span></dd></div>
            <div><dt className="text-xs text-slate-500">Occupation</dt><dd className="text-slate-900">{me.profile?.occupation || 'Not set'}</dd></div>
            <div><dt className="text-xs text-slate-500">Member since</dt><dd className="text-slate-900">{new Date(me.createdAt).toLocaleDateString('en-IN')}</dd></div>
          </dl>
        )}
        <a href="/settings" className="text-sm text-emerald-700 underline">Edit in Settings</a>
      </Card>
      <Card title="Connected accounts">
        {!data ? <p className="text-sm text-slate-500">Loading...</p> : data.connected.length === 0 ? <p className="text-sm text-slate-500">No Google or GitHub account is connected. They appear here if you sign in with one (only when the server has them configured).</p> : (
          <ul className="text-sm space-y-1">{data.connected.map((c) => <li key={c.provider} className="capitalize">{c.provider}: <span className="normal-case text-slate-600">{c.email}</span></li>)}</ul>
        )}
      </Card>
      <Card title="Activity history">
        {!data ? <p className="text-sm text-slate-500">Loading...</p> : data.activity.length === 0 ? <p className="text-sm text-slate-500">Nothing yet.</p> : (
          <ul className="divide-y divide-slate-100">
            {data.activity.map((a) => (
              <li key={a.id} className="py-2 flex items-center justify-between gap-3 text-sm">
                <span className="text-slate-800">{activityLabel(a.action)}{a.detail && <span className="text-xs text-slate-400"> · {a.detail}</span>}</span>
                <span className="text-xs text-slate-400 shrink-0">{new Date(a.createdAt).toLocaleString('en-IN')}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
