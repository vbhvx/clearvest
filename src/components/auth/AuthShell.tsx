import React from 'react';
import { ShieldCheck } from 'lucide-react';

/** Shared frame for the sign-in family of pages (log in, sign up, recovery, two-factor, verify email). */
export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="min-h-[70vh] flex flex-col justify-center items-center py-8">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-8 shadow-sm space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-emerald-600 flex items-center justify-center text-white mx-auto shadow-md shadow-emerald-600/20">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
          {subtitle && <p className="text-slate-500 text-sm">{subtitle}</p>}
        </div>
        {children}
        {footer && <div className="text-center pt-2 border-t border-slate-100 text-xs text-slate-500">{footer}</div>}
      </div>
    </div>
  );
}

export const authLink = 'text-emerald-700 font-semibold hover:underline';
export const authButton = 'w-full py-2.5 px-4 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition disabled:opacity-50';
