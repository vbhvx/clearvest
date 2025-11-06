import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { withinLimit, PLANS, isPlanKey, planOf } from '@/lib/plans';
import { passwordProblem } from '@/lib/auth/password';
import { decrypt, encrypt, hashToken, randomToken } from '@/lib/crypto';
import { RateLimitError, rateLimit, resetRateLimits } from '@/lib/rate-limit';
import { detectBrand, luhnValid } from '@/lib/billing/service';
import { searchArticles } from '@/lib/help-articles';
import { safeNext } from '@/lib/api/guard';
import { activityLabel } from '@/lib/activity';
import { proxy } from '@/proxy';

describe('plans', () => {
  it('has Free plus two paid tiers with rising usage limits, priced in simulated paise', () => {
    expect(Object.keys(PLANS)).toEqual(['free', 'plus', 'pro']);
    expect(PLANS.free.pricePaise).toBe(0);
    expect(PLANS.plus.limits.goals!).toBeGreaterThan(PLANS.free.limits.goals!);
    expect(PLANS.pro.limits.goals).toBeNull();
  });
  it('enforces limits and treats null as unlimited', () => {
    expect(withinLimit('free', 'goals', 2)).toBe(true);
    expect(withinLimit('free', 'goals', 3)).toBe(false);
    expect(withinLimit('pro', 'goals', 10_000)).toBe(true);
  });
  it('falls back to Free for unknown plan keys', () => {
    expect(isPlanKey('gold')).toBe(false);
    expect(planOf('gold').key).toBe('free');
  });
  it('plans differ by usage limits only, never by feature lists that gate the product', () => {
    for (const p of Object.values(PLANS)) expect(Object.keys(p.limits).sort()).toEqual(['apiKeys', 'goals', 'orders', 'scenarios']);
  });
});

describe('password policy', () => {
  it('requires 8+ characters and rejects common or email-equal passwords', () => {
    expect(passwordProblem('short')).toMatch(/8 characters/);
    expect(passwordProblem('password1')).toMatch(/common/);
    expect(passwordProblem('someone@example.com', 'someone@example.com')).toMatch(/email/);
    expect(passwordProblem('a long enough one')).toBeNull();
  });
});

describe('crypto', () => {
  it('hashes tokens deterministically without exposing them', () => {
    const t = randomToken();
    expect(hashToken(t)).toBe(hashToken(t));
    expect(hashToken(t)).not.toContain(t);
    expect(hashToken(t)).not.toBe(hashToken(`${t}x`));
  });
  it('encrypts and decrypts, and rejects tampering', () => {
    const sealed = encrypt('JBSWY3DPEHPK3PXP');
    expect(sealed).not.toContain('JBSWY3DP');
    expect(decrypt(sealed)).toBe('JBSWY3DPEHPK3PXP');
    expect(() => decrypt(sealed.slice(0, -2) + 'AA')).toThrow();
  });
});

describe('rate limiting (in process memory)', () => {
  beforeEach(() => resetRateLimits());
  it('blocks after the limit within a window', () => {
    for (let i = 0; i < 3; i++) rateLimit('t', 'k', 3, 60);
    expect(() => rateLimit('t', 'k', 3, 60)).toThrow(RateLimitError);
    expect(() => rateLimit('t', 'other', 3, 60)).not.toThrow();
  });
});

describe('simulated cards', () => {
  it('validates with Luhn and detects the brand', () => {
    expect(luhnValid('4242424242424242')).toBe(true);
    expect(luhnValid('4242424242424241')).toBe(false);
    expect(detectBrand('4242424242424242')).toBe('Visa');
    expect(detectBrand('5555555555554444')).toBe('Mastercard');
  });
});

describe('help and activity labels', () => {
  it('finds articles by every term and returns all for an empty query', () => {
    expect(searchArticles('').length).toBeGreaterThan(10);
    expect(searchArticles('recovery codes').map((a) => a.id)).toContain('two-factor');
    expect(searchArticles('zzzz')).toEqual([]);
  });
  it('labels known events and tidies unknown ones', () => {
    expect(activityLabel('USER_LOGIN')).toBe('Signed in');
    expect(activityLabel('some.new_event')).toBe('Some new event');
  });
});

describe('safeNext', () => {
  it('allows only same-site relative paths', () => {
    expect(safeNext('/goals?x=1')).toBe('/goals?x=1');
    expect(safeNext('//evil.com')).toBeNull();
    expect(safeNext('https://evil.com')).toBeNull();
    expect(safeNext('/\\evil.com')).toBeNull();
    expect(safeNext(undefined)).toBeNull();
  });
});

describe('proxy rules', () => {
  const req = (path: string, init: { method?: string; cookie?: string; headers?: Record<string, string> } = {}) =>
    new NextRequest(`http://localhost:3000${path}`, {
      method: init.method ?? 'GET',
      headers: { host: 'localhost:3000', ...(init.cookie ? { cookie: init.cookie } : {}), ...init.headers },
    });

  it('sends a logged-out visitor on a protected page to login with a return path', () => {
    const res = proxy(req('/goals?tab=1'));
    expect(res.status).toBe(307);
    const loc = new URL(res.headers.get('location')!);
    expect(loc.pathname).toBe('/login');
    expect(loc.searchParams.get('next')).toBe('/goals?tab=1');
  });
  it('protects every app section', () => {
    for (const p of ['/dashboard', '/plan', '/portfolio', '/assistant', '/privacy', '/settings', '/admin/gates', '/onboarding', '/notifications', '/messages', '/profile', '/billing', '/security', '/help']) {
      expect(proxy(req(p)).status, p).toBe(307);
    }
  });
  it('lets a request with a session cookie through', () => {
    expect(proxy(req('/goals', { cookie: 'clearvest_session=abc' })).status).toBe(200);
  });
  it('keeps the public pages open, and /explore public only when signed out', () => {
    for (const p of ['/', '/pricing', '/about', '/contact', '/docs', '/login', '/signup', '/forgot-password', '/explore']) {
      expect(proxy(req(p)).status, p).toBe(200);
    }
  });
  it('refuses cross-origin state-changing API calls but not same-origin or bearer calls', () => {
    expect(proxy(req('/api/v1/goals', { method: 'POST', headers: { origin: 'https://evil.example' } })).status).toBe(403);
    expect(proxy(req('/api/v1/goals', { method: 'POST', headers: { origin: 'http://localhost:3000' } })).status).toBe(200);
    expect(proxy(req('/api/v1/goals', { method: 'POST', headers: { origin: 'https://evil.example', authorization: 'Bearer cv_x' } })).status).toBe(200);
  });
});
