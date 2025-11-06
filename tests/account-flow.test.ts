import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { db } from '@/lib/db';
import { resetRateLimits } from '@/lib/rate-limit';
import { totpAt } from '@/lib/totp';
import { decrypt } from '@/lib/crypto';
import { json, makeRequest, setCookies } from './helpers/api';

import { POST as register } from '@/app/api/v1/auth/register/route';
import { POST as login } from '@/app/api/v1/auth/login/route';
import { POST as logout } from '@/app/api/v1/auth/logout/route';
import { GET as me } from '@/app/api/v1/me/route';
import { PATCH as patchProfile } from '@/app/api/v1/me/profile/route';
import { POST as verifyEmail } from '@/app/api/v1/auth/verify-email/route';
import { POST as forgot } from '@/app/api/v1/auth/forgot-password/route';
import { POST as reset } from '@/app/api/v1/auth/reset-password/route';
import { POST as mfaVerify } from '@/app/api/v1/auth/mfa/verify/route';
import { POST as changePassword } from '@/app/api/v1/account/password/route';
import { GET as listSessions } from '@/app/api/v1/account/sessions/route';
import { DELETE as revokeSession } from '@/app/api/v1/account/sessions/[id]/route';
import { POST as totpBegin, PUT as totpConfirm } from '@/app/api/v1/account/mfa/totp/route';
import { POST as createKey, GET as listKeys } from '@/app/api/v1/account/api-keys/route';
import { DELETE as revokeKey } from '@/app/api/v1/account/api-keys/[id]/route';
import { GET as listGoals, POST as createGoal } from '@/app/api/v1/goals/route';
import { POST as deactivate } from '@/app/api/v1/account/deactivate/route';
import { POST as deleteAccount } from '@/app/api/v1/account/delete/route';
import { POST as changePlan } from '@/app/api/v1/billing/plan/route';
import { POST as addCard } from '@/app/api/v1/billing/cards/route';
import { GET as getBilling } from '@/app/api/v1/billing/route';
import { POST as cancelSub } from '@/app/api/v1/billing/cancel/route';
import { GET as getOverview } from '@/app/api/v1/account/overview/route';
import { POST as onboarding } from '@/app/api/v1/account/onboarding/route';
import { POST as newThread } from '@/app/api/v1/support/threads/route';
import { GET as getNotifications } from '@/app/api/v1/notifications/route';

const PASSWORD = 'correct horse battery';
const COOKIE = 'clearvest_session';
const created: string[] = [];
let counter = 0;
const uniqueEmail = () => `flow-${Date.now()}-${counter++}@clearvest.test`;

async function signUp(opts: { plan?: string; verified?: boolean } = {}) {
  const email = uniqueEmail();
  const res = await register(makeRequest('/api/v1/auth/register', { body: { email, password: PASSWORD, plan: opts.plan } }));
  const body = await json(res);
  expect(res.status, JSON.stringify(body)).toBe(201);
  const user = await db.user.findUniqueOrThrow({ where: { email } });
  created.push(user.id);
  const cookie = { [COOKIE]: setCookies(res)[COOKIE] };
  if (opts.verified) await verifyFromOutbox(email);
  return { email, user, cookie };
}

async function verifyFromOutbox(email: string) {
  const mail = await db.devEmail.findFirstOrThrow({ where: { toEmail: email, subject: { contains: 'Confirm' } }, orderBy: { createdAt: 'desc' } });
  const token = new URL(mail.link!).searchParams.get('token')!;
  const res = await verifyEmail(makeRequest('/api/v1/auth/verify-email', { body: { token } }));
  expect(res.status).toBe(200);
  return token;
}

const doLogin = (email: string, password = PASSWORD, extra: object = {}) =>
  login(makeRequest('/api/v1/auth/login', { body: { email, password, ...extra } }));

const newGoal = (cookie: Record<string, string>, name: string) =>
  createGoal(makeRequest('/api/v1/goals', { body: { name, goalType: 'WEALTH_BUILDING', targetAmount: 100000, targetDate: '2035-01-01' }, cookies: cookie }));

beforeAll(() => {
  // Route handlers read the database from the environment; refuse to run against anything that is not local.
  const url = process.env.DATABASE_URL ?? '';
  if (!/localhost|127\.0\.0\.1/.test(url)) throw new Error('account-flow tests only run against a local database');
});
beforeEach(() => resetRateLimits());
afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: created } } });
  await db.devEmail.deleteMany({ where: { toEmail: { endsWith: '@clearvest.test' } } });
  await db.$disconnect();
});

describe('sign up, verification and login', () => {
  it('creates an account, logs in at once, sends a non-blocking verification email and keeps the chosen plan', async () => {
    const { email, user, cookie } = await signUp({ plan: 'plus' });
    expect(user.emailVerifiedAt).toBeNull();
    expect(user.passwordHash).not.toContain(PASSWORD);
    expect(user.plan).toBe('plus');
    expect((await json(await me(makeRequest('/api/v1/me', { cookies: cookie })))).data.email).toBe(email);
    expect(await db.devEmail.count({ where: { toEmail: email, subject: { contains: 'Confirm' } } })).toBe(1);
    expect(await db.invoice.count({ where: { userId: user.id } })).toBe(1);
    const cards = await db.paymentCard.findMany({ where: { userId: user.id } });
    expect(cards[0].last4).toBe('4242'); // simulated card, no real charge
    expect(user.onboardedAt).toBeNull(); // forced onboarding comes next
  });

  it('rejects weak passwords and duplicate emails', async () => {
    const weak = await register(makeRequest('/api/v1/auth/register', { body: { email: uniqueEmail(), password: 'short' } }));
    expect(weak.status).toBe(422);
    const { email } = await signUp();
    const dup = await register(makeRequest('/api/v1/auth/register', { body: { email, password: PASSWORD } }));
    expect(dup.status).toBe(409);
  });

  it('stores verification tokens hashed, accepts them once, and marks the email verified', async () => {
    const { email, user } = await signUp();
    const mail = await db.devEmail.findFirstOrThrow({ where: { toEmail: email } });
    const token = new URL(mail.link!).searchParams.get('token')!;
    expect(await db.authToken.findFirst({ where: { tokenHash: token } })).toBeNull();
    expect((await verifyEmail(makeRequest('/api/v1/auth/verify-email', { body: { token } }))).status).toBe(200);
    expect((await db.user.findUniqueOrThrow({ where: { id: user.id } })).emailVerifiedAt).not.toBeNull();
    expect((await verifyEmail(makeRequest('/api/v1/auth/verify-email', { body: { token } }))).status).toBe(400);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const { email } = await signUp();
    const wrong = await doLogin(email, 'not the password');
    const unknown = await doLogin('nobody@clearvest.test', 'whatever password');
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect((await json(wrong)).error.message).toBe((await json(unknown)).error.message);
  });

  it('rate limits repeated failed logins', async () => {
    const { email } = await signUp();
    let last = 0;
    for (let i = 0; i < 12; i++) last = (await doLogin(email, 'bad password here')).status;
    expect(last).toBe(429);
  });

  it('the legacy demo login still works', async () => {
    const res = await doLogin('demo@clearvest.in', 'Clearvest@2026');
    expect(res.status).toBe(200);
    expect(setCookies(res)[COOKIE]).toBeTruthy();
  });
});

describe('sessions and logout', () => {
  it('logout revokes the server-side session so the old cookie stops working', async () => {
    const { cookie } = await signUp();
    expect((await me(makeRequest('/api/v1/me', { cookies: cookie }))).status).toBe(200);
    await logout(makeRequest('/api/v1/auth/logout', { method: 'POST', cookies: cookie }));
    expect((await me(makeRequest('/api/v1/me', { cookies: cookie }))).status).toBe(401);
  });

  it('lists devices and revokes another session', async () => {
    const { email, cookie } = await signUp();
    const second = { [COOKIE]: setCookies(await doLogin(email))[COOKIE] };
    const list = (await json(await listSessions(makeRequest('/api/v1/account/sessions', { cookies: cookie })))).data.sessions;
    expect(list).toHaveLength(2);
    expect(list.filter((s: any) => s.current)).toHaveLength(1);
    const other = list.find((s: any) => !s.current);
    const res = await revokeSession(makeRequest(`/api/v1/account/sessions/${other.id}`, { method: 'DELETE', cookies: cookie }), { params: Promise.resolve({ id: other.id }) });
    expect(res.status).toBe(200);
    expect((await me(makeRequest('/api/v1/me', { cookies: second }))).status).toBe(401);
    expect((await me(makeRequest('/api/v1/me', { cookies: cookie }))).status).toBe(200);
  });
});

describe('password recovery and change', () => {
  it('does not reveal whether an email exists, resets by single-use link and signs out everywhere', async () => {
    const { email, cookie } = await signUp();
    const known = await forgot(makeRequest('/api/v1/auth/forgot-password', { body: { email } }));
    const unknown = await forgot(makeRequest('/api/v1/auth/forgot-password', { body: { email: 'ghost@clearvest.test' } }));
    expect(known.status).toBe(200);
    expect(await json(known)).toEqual(await json(unknown));
    expect(await db.devEmail.count({ where: { toEmail: 'ghost@clearvest.test' } })).toBe(0);

    const mail = await db.devEmail.findFirstOrThrow({ where: { toEmail: email, subject: { contains: 'Reset' } } });
    const token = new URL(mail.link!).searchParams.get('token')!;
    expect((await reset(makeRequest('/api/v1/auth/reset-password', { body: { token, password: 'short' } }))).status).toBe(422); // does not burn the link
    expect((await reset(makeRequest('/api/v1/auth/reset-password', { body: { token, password: 'a brand new password' } }))).status).toBe(200);
    expect((await reset(makeRequest('/api/v1/auth/reset-password', { body: { token, password: 'another new password' } }))).status).toBe(400);

    expect((await me(makeRequest('/api/v1/me', { cookies: cookie }))).status).toBe(401);
    expect((await doLogin(email)).status).toBe(401);
    expect((await doLogin(email, 'a brand new password')).status).toBe(200);
  });

  it('change password needs the current password and signs out other devices', async () => {
    const { email, cookie } = await signUp();
    const other = { [COOKIE]: setCookies(await doLogin(email))[COOKIE] };
    const bad = await changePassword(makeRequest('/api/v1/account/password', { body: { currentPassword: 'wrong one', newPassword: 'yet another one' }, cookies: cookie }));
    expect(bad.status).toBe(403);
    const ok = await changePassword(makeRequest('/api/v1/account/password', { body: { currentPassword: PASSWORD, newPassword: 'yet another one' }, cookies: cookie }));
    expect(ok.status).toBe(200);
    expect((await me(makeRequest('/api/v1/me', { cookies: other }))).status).toBe(401);
    expect((await me(makeRequest('/api/v1/me', { cookies: cookie }))).status).toBe(200);
  });
});

describe('two-factor', () => {
  it('is off by default, turns on with an authenticator code, then asks for a code after the password', async () => {
    const { email, user, cookie } = await signUp({ verified: true });
    expect((await doLogin(email)).status).toBe(200);

    const setup = (await json(await totpBegin(makeRequest('/api/v1/account/mfa/totp', { method: 'POST', cookies: cookie })))).data;
    const stored = (await db.user.findUniqueOrThrow({ where: { id: user.id } })).totpSecretEnc!;
    expect(stored).not.toContain(setup.secret); // encrypted at rest
    expect(decrypt(stored)).toBe(setup.secret);

    expect((await totpConfirm(makeRequest('/api/v1/account/mfa/totp', { method: 'PUT', body: { code: '000000' }, cookies: cookie }))).status).toBe(422);
    const confirm = await json(await totpConfirm(makeRequest('/api/v1/account/mfa/totp', { method: 'PUT', body: { code: totpAt(setup.secret, Date.now()) }, cookies: cookie })));
    const recovery: string[] = confirm.data.recoveryCodes;
    expect(recovery).toHaveLength(10);
    const rows = await db.recoveryCode.findMany({ where: { userId: user.id } });
    expect(rows.every((r) => !recovery.includes(r.codeHash))).toBe(true); // hashed at rest

    resetRateLimits();
    const step1 = await doLogin(email);
    expect((await json(step1)).data.mfaRequired).toBe(true);
    expect(setCookies(step1)[COOKIE]).toBeUndefined(); // the password alone no longer signs in
    const mfaCookie = { clearvest_mfa: setCookies(step1).clearvest_mfa };

    expect((await mfaVerify(makeRequest('/api/v1/auth/mfa/verify', { body: { method: 'totp', code: '123456' }, cookies: mfaCookie }))).status).toBe(401);
    const viaRecovery = await mfaVerify(makeRequest('/api/v1/auth/mfa/verify', { body: { method: 'recovery', code: recovery[0] }, cookies: mfaCookie }));
    expect(viaRecovery.status).toBe(200);
    expect(setCookies(viaRecovery)[COOKIE]).toBeTruthy();
    expect((await mfaVerify(makeRequest('/api/v1/auth/mfa/verify', { body: { method: 'recovery', code: recovery[0] }, cookies: mfaCookie }))).status).toBe(401); // single use
  });

  it('refuses the code step without the short-lived cookie', async () => {
    const res = await mfaVerify(makeRequest('/api/v1/auth/mfa/verify', { body: { method: 'totp', code: '123456' } }));
    expect(res.status).toBe(401);
  });
});

describe('API keys and verified email', () => {
  it('needs a verified email to create a key; the key then works on data endpoints and stops when revoked', async () => {
    const { cookie, email } = await signUp();
    const denied = await createKey(makeRequest('/api/v1/account/api-keys', { body: { name: 'ci' }, cookies: cookie }));
    expect(denied.status).toBe(403);
    expect((await json(denied)).error.code).toBe('EMAIL_NOT_VERIFIED');

    await verifyFromOutbox(email);
    const made = await json(await createKey(makeRequest('/api/v1/account/api-keys', { body: { name: 'ci' }, cookies: cookie })));
    const key: string = made.data.key;
    expect(key.startsWith('cv_')).toBe(true);
    const stored = await db.apiKey.findUniqueOrThrow({ where: { id: made.data.id } });
    expect(stored.keyHash).not.toContain(key);

    expect((await listGoals(makeRequest('/api/v1/goals', { headers: { authorization: `Bearer ${key}` } }))).status).toBe(200);
    expect((await listKeys(makeRequest('/api/v1/account/api-keys', { headers: { authorization: `Bearer ${key}` } }))).status).toBe(401); // account endpoints refuse keys

    const revoked = await revokeKey(makeRequest(`/api/v1/account/api-keys/${made.data.id}`, { method: 'DELETE', cookies: cookie }), { params: Promise.resolve({ id: made.data.id }) });
    expect(revoked.status).toBe(200);
    expect((await listGoals(makeRequest('/api/v1/goals', { headers: { authorization: `Bearer ${key}` } }))).status).toBe(401);
  });
});

describe('plans, limits and simulated billing', () => {
  it('enforces the Free goal limit with a clear message, and lifts it after upgrading with a card', async () => {
    const { cookie } = await signUp();
    for (const name of ['Goal A', 'Goal B', 'Goal C']) expect((await newGoal(cookie, name)).status).toBe(201);
    const blocked = await newGoal(cookie, 'Goal D');
    expect(blocked.status).toBe(403);
    expect((await json(blocked)).error.code).toBe('PLAN_LIMIT');

    expect((await changePlan(makeRequest('/api/v1/billing/plan', { body: { plan: 'plus' }, cookies: cookie }))).status).toBe(402); // no card yet
    expect((await addCard(makeRequest('/api/v1/billing/cards', { body: { number: '4242 4242 4242 4241', expMonth: 12, expYear: 2099 }, cookies: cookie }))).status).toBe(422);
    expect((await addCard(makeRequest('/api/v1/billing/cards', { body: { number: '4242 4242 4242 4242', expMonth: 12, expYear: 2099 }, cookies: cookie }))).status).toBe(201);
    expect((await changePlan(makeRequest('/api/v1/billing/plan', { body: { plan: 'plus' }, cookies: cookie }))).status).toBe(200);
    expect((await newGoal(cookie, 'Goal D')).status).toBe(201);

    const billing = (await json(await getBilling(makeRequest('/api/v1/billing', { cookies: cookie })))).data;
    expect(billing.plan).toBe('plus');
    expect(billing.invoices).toHaveLength(1);
    expect(billing.cards[0]).not.toHaveProperty('number');

    await cancelSub(makeRequest('/api/v1/billing/cancel', { method: 'POST', body: {}, cookies: cookie }));
    const after = (await json(await getBilling(makeRequest('/api/v1/billing', { cookies: cookie })))).data;
    expect(after.plan).toBe('plus'); // keeps the plan until the period ends
    expect(after.subscription.cancelAtPeriodEnd).toBe(true);
  });

  it('blocks downgrades that would exceed the lower plan limits', async () => {
    const { cookie } = await signUp({ plan: 'plus' });
    for (const name of ['A1', 'B1', 'C1', 'D1']) await newGoal(cookie, name);
    expect((await changePlan(makeRequest('/api/v1/billing/plan', { body: { plan: 'free' }, cookies: cookie }))).status).toBe(409);
  });
});

describe('onboarding, overview and support', () => {
  it('steps advance one at a time and finishing needs every step', async () => {
    const { cookie } = await signUp();
    const step = (body: object) => onboarding(makeRequest('/api/v1/account/onboarding', { body, cookies: cookie }));
    expect((await step({ step: 2, lossTolerance: 'LOW', investmentKnowledge: 'BEGINNER', theme: 'dark', notifyGoalAlerts: true, notifyProductUpdates: false })).status).toBe(409);
    expect((await step({ finish: true })).status).toBe(409);
    expect((await step({ step: 1, fullName: 'Pat Example', occupation: 'Nurse' })).status).toBe(200);
    expect((await step({ step: 2, lossTolerance: 'LOW', investmentKnowledge: 'BEGINNER', theme: 'dark', notifyGoalAlerts: true, notifyProductUpdates: false })).status).toBe(200);
    expect((await step({ step: 3, approximateMonthlyIncome: 90000, essentialMonthlyExpenses: 40000, emergencyFundMonths: 6 })).status).toBe(200);
    expect((await step({ finish: true })).status).toBe(200);
    const meData = (await json(await me(makeRequest('/api/v1/me', { cookies: cookie })))).data;
    expect(meData.onboardedAt).toBeTruthy();
    expect(meData.profile.fullName).toBe('Pat Example');
    expect(meData.profile.theme).toBe('dark');
    expect(Number(meData.profile.approximateMonthlyIncome)).toBe(90000);
  });

  it('settings can update preferences through the existing profile endpoint', async () => {
    const { cookie } = await signUp();
    const res = await patchProfile(makeRequest('/api/v1/me/profile', { method: 'PATCH', body: { theme: 'light', notifyProductUpdates: true, timezone: 'UTC' }, cookies: cookie }));
    expect(res.status).toBe(200);
    expect((await json(res)).data.notifyProductUpdates).toBe(true);
  });

  it('the overview carries the launch checklist, plan usage and the welcome notification', async () => {
    const { cookie } = await signUp();
    const data = (await json(await getOverview(makeRequest('/api/v1/account/overview', { cookies: cookie })))).data;
    expect(data.checklist.map((c: any) => c.key)).toEqual(['profile', 'verify', 'goal', 'scenario', 'order', 'consent', 'apikey']);
    expect(data.checklist.every((c: any) => c.done === false)).toBe(true);
    expect(data.plan.key).toBe('free');
    expect(Object.keys(data.usage).sort()).toEqual(['apiKeys', 'goals', 'orders', 'scenarios']);
    expect(data.unreadNotifications).toBeGreaterThan(0);
    const list = (await json(await getNotifications(makeRequest('/api/v1/notifications', { cookies: cookie })))).data.notifications;
    expect(list[0].title).toMatch(/welcome/i);
  });

  it('a support request opens a thread with an acknowledgement from the team', async () => {
    const { cookie } = await signUp();
    expect((await newThread(makeRequest('/api/v1/support/threads', { body: { subject: 'Plan question', body: 'How are scenarios counted?' }, cookies: cookie }))).status).toBe(201);
    const thread = await db.supportThread.findFirstOrThrow({ where: { subject: 'Plan question' }, include: { messages: true } });
    expect(thread.messages.some((m) => m.fromTeam)).toBe(true);
  });
});

describe('lifecycle: deactivation and deletion need the password', () => {
  it('deactivate: wrong password refused; right password signs out everywhere, stops API keys, and login offers reactivation', async () => {
    const { email, cookie } = await signUp({ verified: true });
    const key = (await json(await createKey(makeRequest('/api/v1/account/api-keys', { body: { name: 'k' }, cookies: cookie })))).data.key;
    const second = { [COOKIE]: setCookies(await doLogin(email))[COOKIE] };

    expect((await deactivate(makeRequest('/api/v1/account/deactivate', { body: { password: 'wrong' }, cookies: cookie }))).status).toBe(403);
    expect((await me(makeRequest('/api/v1/me', { cookies: cookie }))).status).toBe(200);

    expect((await deactivate(makeRequest('/api/v1/account/deactivate', { body: { password: PASSWORD }, cookies: cookie }))).status).toBe(200);
    expect((await me(makeRequest('/api/v1/me', { cookies: cookie }))).status).toBe(401);
    expect((await me(makeRequest('/api/v1/me', { cookies: second }))).status).toBe(401);
    expect((await listGoals(makeRequest('/api/v1/goals', { headers: { authorization: `Bearer ${key}` } }))).status).toBe(401);

    const blocked = await doLogin(email);
    expect(blocked.status).toBe(403);
    expect((await json(blocked)).error.code).toBe('ACCOUNT_DEACTIVATED');
    expect(setCookies(blocked)[COOKIE]).toBeUndefined(); // login never reactivates silently
    expect((await doLogin(email, PASSWORD, { reactivate: true })).status).toBe(200);
    expect((await db.user.findUniqueOrThrow({ where: { email } })).status).toBe('ACTIVE');
  });

  it('delete: needs the password, then permanently removes the account and its data', async () => {
    const { user, cookie } = await signUp();
    await newGoal(cookie, 'Gone soon');
    expect((await deleteAccount(makeRequest('/api/v1/account/delete', { body: { password: 'nope' }, cookies: cookie }))).status).toBe(403);
    expect(await db.user.count({ where: { id: user.id } })).toBe(1);
    expect((await deleteAccount(makeRequest('/api/v1/account/delete', { body: { confirmation: 'DELETE' }, cookies: cookie }))).status).toBe(422);

    expect((await deleteAccount(makeRequest('/api/v1/account/delete', { body: { password: PASSWORD }, cookies: cookie }))).status).toBe(200);
    expect(await db.user.count({ where: { id: user.id } })).toBe(0);
    expect(await db.financialGoal.count({ where: { userId: user.id } })).toBe(0);
    expect(await db.userSession.count({ where: { userId: user.id } })).toBe(0);
  });

  it('the demo account cannot be deactivated or deleted', async () => {
    const res = await doLogin('demo@clearvest.in', 'Clearvest@2026');
    const cookie = { [COOKIE]: setCookies(res)[COOKIE] };
    expect((await deactivate(makeRequest('/api/v1/account/deactivate', { body: { password: 'Clearvest@2026' }, cookies: cookie }))).status).toBe(403);
    expect((await deleteAccount(makeRequest('/api/v1/account/delete', { body: { password: 'Clearvest@2026' }, cookies: cookie }))).status).toBe(403);
    await logout(makeRequest('/api/v1/auth/logout', { method: 'POST', cookies: cookie }));
  });
});
