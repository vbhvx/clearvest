import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';

// The layouts read the session cookie and the requested path through next/headers and redirect through
// next/navigation. Both are replaced here so the redirect rules can be checked without a browser.
const state = vi.hoisted(() => ({ cookie: undefined as string | undefined, path: '/dashboard' }));
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (name: string) => (name === 'clearvest_session' && state.cookie ? { value: state.cookie } : undefined) }),
  headers: async () => ({ get: (name: string) => (name === 'x-pathname' ? state.path : null) }),
}));
vi.mock('next/navigation', () => ({
  redirect: (to: string) => { throw new Error(`REDIRECT:${to}`); },
  notFound: () => { throw new Error('NOT_FOUND'); },
}));

import { db } from '@/lib/db';
import { createSession } from '@/lib/auth/session';
import { hashPassword } from '@/lib/auth/session';
import AppLayout from '@/app/(app)/layout';
import AuthLayout from '@/app/(auth)/layout';
import OnboardingLayout from '@/app/(onboarding)/layout';
import UnknownRoute from '@/app/[...rest]/page';
import HomePage from '@/app/page';

const redirected = async (fn: () => Promise<unknown>) => {
  try { await fn(); return null; } catch (e) { return (e as Error).message.replace('REDIRECT:', ''); }
};

let freshId: string; let onboardedId: string; let freshToken: string; let onboardedToken: string; let deactivatedToken: string; let deactivatedId: string;
const tag = `layout-${Date.now()}`;

beforeAll(async () => {
  const passwordHash = await hashPassword('correct horse battery');
  const mk = (n: string, extra: object = {}) => db.user.create({ data: { email: `${tag}-${n}@clearvest.test`, passwordHash, profile: { create: { fullName: n } }, ...extra } });
  const fresh = await mk('fresh'); freshId = fresh.id;
  const onboarded = await mk('onboarded', { onboardedAt: new Date(), onboardingStep: 4 }); onboardedId = onboarded.id;
  const deact = await mk('deact', { onboardedAt: new Date() }); deactivatedId = deact.id;
  freshToken = await createSession(fresh);
  onboardedToken = await createSession(onboarded);
  deactivatedToken = await createSession(deact);
  await db.user.update({ where: { id: deactivatedId }, data: { status: 'DEACTIVATED' } });
});
afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: [freshId, onboardedId, deactivatedId] } } });
  await db.$disconnect();
});
beforeEach(() => { state.cookie = undefined; state.path = '/goals?x=1'; });

describe('route rules enforced by the layouts', () => {
  it('logged out on a protected page: sent to login, with the page to return to', async () => {
    expect(await redirected(() => AppLayout({ children: null }))).toBe('/login?next=%2Fgoals%3Fx%3D1');
  });
  it('a revoked or deactivated session counts as logged out', async () => {
    state.cookie = deactivatedToken;
    expect(await redirected(() => AppLayout({ children: null }))).toMatch(/^\/login\?next=/);
  });
  it('unfinished onboarding redirects every app page to /onboarding', async () => {
    state.cookie = freshToken;
    for (const p of ['/dashboard', '/goals', '/billing']) {
      state.path = p;
      expect(await redirected(() => AppLayout({ children: null }))).toBe('/onboarding');
    }
  });
  it('a finished account passes the app layout, and cannot reopen onboarding', async () => {
    state.cookie = onboardedToken;
    expect(await redirected(() => AppLayout({ children: null }))).toBeNull();
    expect(await redirected(() => OnboardingLayout({ children: null }))).toBe('/dashboard');
  });
  it('the onboarding page itself needs a session', async () => {
    expect(await redirected(() => OnboardingLayout({ children: null }))).toMatch(/^\/login/);
    state.cookie = freshToken;
    expect(await redirected(() => OnboardingLayout({ children: null }))).toBeNull();
  });
  it('logged in on login or signup: sent on (dashboard, or onboarding if unfinished)', async () => {
    state.cookie = onboardedToken;
    expect(await redirected(() => AuthLayout({ children: null }))).toBe('/dashboard');
    state.cookie = freshToken;
    expect(await redirected(() => AuthLayout({ children: null }))).toBe('/onboarding');
    state.cookie = undefined;
    expect(await redirected(() => AuthLayout({ children: null }))).toBeNull();
  });
  it('unknown addresses go to the dashboard when logged in and to login when logged out; API paths stay 404', async () => {
    state.path = '/no/such/page';
    expect(await redirected(() => UnknownRoute())).toBe('/login');
    state.cookie = onboardedToken;
    expect(await redirected(() => UnknownRoute())).toBe('/dashboard');
    state.path = '/api/v1/nothing';
    expect(await redirected(() => UnknownRoute())).toBe('NOT_FOUND');
  });
  it('the root page sends a live session to the dashboard and a stale cookie to the landing page', async () => {
    state.cookie = onboardedToken;
    expect(await redirected(() => HomePage())).toBe('/dashboard');
    state.cookie = 'stale';
    expect(await redirected(() => HomePage())).toBe('/landing/index.html');
  });
});
