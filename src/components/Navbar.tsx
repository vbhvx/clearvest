'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  ShieldCheck, Target, Calculator, Compass, PieChart, Bot, Lock, FileCheck2, LogOut, User as UserIcon,
  Menu, X, Settings, Bell, MessageSquare, CreditCard, KeyRound, LifeBuoy, ChevronDown,
} from 'lucide-react';

export interface NavUser {
  name: string;
  email: string;
  currency: string;
  unread: number;
}

const mainLinks = [
  { name: 'Dashboard', href: '/dashboard', icon: PieChart },
  { name: 'Goals', href: '/goals', icon: Target },
  { name: 'Planner', href: '/plan', icon: Calculator },
  { name: 'Explore', href: '/explore', icon: Compass },
  { name: 'Portfolio', href: '/portfolio', icon: PieChart },
  { name: 'Assistant', href: '/assistant', icon: Bot },
];

const accountLinks = [
  { name: 'Profile', href: '/profile', icon: UserIcon },
  { name: 'Notifications', href: '/notifications', icon: Bell },
  { name: 'Messages', href: '/messages', icon: MessageSquare },
  { name: 'Settings', href: '/settings', icon: Settings },
  { name: 'Billing', href: '/billing', icon: CreditCard },
  { name: 'Security', href: '/security', icon: KeyRound },
  { name: 'Help and support', href: '/help', icon: LifeBuoy },
  { name: 'Privacy & DPDP', href: '/privacy', icon: Lock },
  { name: 'Regulatory Gates', href: '/admin/gates', icon: FileCheck2 },
];

export function Navbar({ user }: { user: NavUser }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    await fetch('/api/v1/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  };

  const linkClass = (active: boolean) =>
    `flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition ${
      active ? 'bg-emerald-50 text-emerald-700 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
    }`;

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-slate-200">
      {/* Top Compliance & Sandbox Status Bar */}
      <div className="bg-slate-900 text-slate-300 text-xs py-1.5 px-4 text-center flex items-center justify-center space-x-2">
        <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
        <span className="font-medium text-emerald-400">Sandbox Environment Active:</span>
        <span className="hidden sm:inline">Simulated market feeds & paper-trading. Live brokerage order execution and personalized advice fail closed on server per SEBI regulations.</span>
        <span className="sm:hidden">Simulated data mode</span>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <a href="/dashboard" className="flex items-center space-x-3 group">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center text-white font-bold shadow-md shadow-emerald-600/20 group-hover:bg-emerald-700 transition">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-slate-900 group-hover:text-emerald-700 transition">Clearvest</span>
              <span className="hidden md:block text-[10px] uppercase tracking-wider font-semibold text-slate-500">India Financial Intelligence</span>
            </div>
          </a>

          <nav className="hidden lg:flex items-center space-x-1" aria-label="Main">
            {mainLinks.map((item) => {
              const Icon = item.icon;
              return (
                <a key={item.name} href={item.href} className={linkClass(pathname === item.href)}>
                  <Icon className="w-4 h-4 opacity-70" />
                  <span>{item.name}</span>
                </a>
              );
            })}
          </nav>

          <div className="hidden md:flex items-center space-x-2 relative">
            <a href="/notifications" aria-label={`Notifications${user.unread ? `, ${user.unread} unread` : ''}`} className="relative p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100">
              <Bell className="w-4 h-4" />
              {user.unread > 0 && <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">{user.unread > 9 ? '9+' : user.unread}</span>}
            </a>
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              className="flex items-center space-x-2 bg-slate-100 px-3 py-1.5 rounded-full text-xs font-medium text-slate-800 border border-slate-200 hover:bg-slate-200"
            >
              <UserIcon className="w-3.5 h-3.5 text-emerald-600" />
              <span className="font-semibold max-w-[140px] truncate">{user.name}</span>
              <span className="text-slate-400">|</span>
              <span className="text-emerald-700 font-bold">{user.currency}</span>
              <ChevronDown className="w-3 h-3" />
            </button>
            {menuOpen && (
              <div role="menu" className="absolute right-0 top-11 w-56 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-50">
                {accountLinks.map((item) => {
                  const Icon = item.icon;
                  return (
                    <a key={item.name} role="menuitem" href={item.href} onClick={() => setMenuOpen(false)} className={`flex items-center space-x-2.5 px-3 py-2 text-sm ${pathname === item.href ? 'text-emerald-700 font-semibold bg-emerald-50' : 'text-slate-700 hover:bg-slate-50'}`}>
                      <Icon className="w-4 h-4 text-slate-500" />
                      <span>{item.name}</span>
                    </a>
                  );
                })}
                <div className="border-t border-slate-100 mt-1 pt-1">
                  <button role="menuitem" onClick={handleLogout} className="w-full flex items-center space-x-2.5 px-3 py-2 text-sm text-rose-600 hover:bg-rose-50">
                    <LogOut className="w-4 h-4" />
                    <span>Log out</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex lg:hidden items-center">
            <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label="Menu" className="p-2 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100">
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden border-b border-slate-200 bg-white px-4 pt-2 pb-4 space-y-1">
          {[...mainLinks, ...accountLinks].map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <a key={item.name} href={item.href} onClick={() => setMobileMenuOpen(false)} className={`flex items-center space-x-2.5 px-3 py-2 rounded-md text-sm font-medium ${isActive ? 'bg-emerald-50 text-emerald-700 font-semibold' : 'text-slate-700 hover:bg-slate-50'}`}>
                <Icon className="w-4 h-4 text-slate-500" />
                <span>{item.name}{item.name === 'Notifications' && user.unread > 0 ? ` (${user.unread})` : ''}</span>
              </a>
            );
          })}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between px-2">
            <div className="text-sm font-medium text-slate-800 truncate">{user.name}</div>
            <button onClick={handleLogout} className="text-xs text-rose-600 hover:underline flex items-center space-x-1">
              <LogOut className="w-3.5 h-3.5" />
              <span>Log out</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
