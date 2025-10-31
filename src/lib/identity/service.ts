import { Prisma, User } from '@prisma/client';
import { db } from '@/lib/db';
import { AppError } from '@/lib/api/errors';
import { ClientInfo, createSession, hashPassword, verifyPassword } from '@/lib/auth/session';
import { passwordProblem } from '@/lib/auth/password';
import { PlanKey, isPlanKey } from '@/lib/plans';
import { rateLimit } from '@/lib/rate-limit';
import { resetPasswordMail, sendMail, verifyEmailMail } from '@/lib/mail';
import { changePlan, ensureSubscription } from '@/lib/billing/service';
import { notify, recordActivity } from './events';
import { consumeToken, issueToken } from './tokens';

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** Compared against when the email is unknown so a miss costs the same time as a wrong password. */
const DUMMY_HASH = '$2a$12$CwTycUXWue0Thq9StjUM0uJ8nT3YrWwF3q3oYvX0m9dQpZ0kq6Q1u';

export interface PublicUser {
  id: string;
  email: string;
  fullName: string | null;
  currency: string;
  locale: string;
  isDemo: boolean;
}
type UserWithProfile = User & { profile?: { fullName: string; preferredCurrency: string; preferredLocale: string } | null };

export const publicUser = (u: UserWithProfile): PublicUser => ({
  id: u.id,
  email: u.email,
  fullName: u.profile?.fullName ?? null,
  currency: u.profile?.preferredCurrency ?? 'INR',
  locale: u.profile?.preferredLocale ?? 'en-IN',
  isDemo: u.isDemo,
});

export async function sendVerificationEmail(user: Pick<User, 'id' | 'email'>) {
  const token = await issueToken(user.id, 'EMAIL_VERIFY');
  await sendMail(verifyEmailMail(user.email, token));
}

export interface SignUpInput {
  fullName?: string;
  email: string;
  password: string;
  plan?: string;
  timezone?: string;
  lossTolerance?: 'LOW' | 'MODERATE' | 'HIGH';
  investmentKnowledge?: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
  approximateMonthlyIncome?: number;
  essentialMonthlyExpenses?: number;
}

export async function signUp(input: SignUpInput, info: ClientInfo) {
  const email = normalizeEmail(input.email);
  const problem = passwordProblem(input.password, email);
  if (problem) throw new AppError('WEAK_PASSWORD', problem, 422);
  if (await db.user.findUnique({ where: { email }, select: { id: true } })) {
    throw new AppError('EMAIL_TAKEN', 'An account with this email already exists. Log in instead.', 409);
  }

  let user: UserWithProfile;
  try {
    user = await db.user.create({
      data: {
        email,
        passwordHash: await hashPassword(input.password),
        profile: {
          create: {
            fullName: input.fullName?.trim() || email.split('@')[0],
            countryCode: 'IN',
            preferredCurrency: 'INR',
            preferredLocale: 'en-IN',
            timezone: input.timezone || 'Asia/Kolkata',
            ...(input.lossTolerance ? { lossTolerance: input.lossTolerance } : {}),
            ...(input.investmentKnowledge ? { investmentKnowledge: input.investmentKnowledge } : {}),
            approximateMonthlyIncome: input.approximateMonthlyIncome,
            essentialMonthlyExpenses: input.essentialMonthlyExpenses,
          },
        },
      },
      include: { profile: true },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new AppError('EMAIL_TAKEN', 'An account with this email already exists. Log in instead.', 409);
    }
    throw err;
  }

  await ensureSubscription(user.id);
  const plan: PlanKey = isPlanKey(input.plan) ? input.plan : 'free';
  if (plan !== 'free') await changePlan(user.id, plan, { simulatedCardIfMissing: true });

  await sendVerificationEmail(user);
  await notify(user.id, 'Welcome to Clearvest', 'Finish setup, then create your first goal. Everything here is a simulation: no real money moves.', '/dashboard');
  await recordActivity(user.id, 'USER_REGISTER', plan !== 'free' ? `Started on the ${plan} plan` : undefined, info.ip);
  const token = await createSession(user, info);
  return { user: publicUser(user), token };
}

export type MfaMethodName = 'totp' | 'email' | 'recovery';
export type LoginResult =
  | { status: 'ok'; user: PublicUser; token: string }
  | { status: 'mfa'; userId: string; methods: MfaMethodName[] }
  | { status: 'deactivated' };

export async function verifyCredentials(email: string, password: string, demo = false) {
  const user = await db.user.findUnique({ where: { email: normalizeEmail(email) }, include: { profile: true } });
  const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !(ok || (demo && user.isDemo))) {
    throw new AppError('INVALID_CREDENTIALS', 'Invalid email or password', 401);
  }
  return user;
}

export async function login(
  input: { email: string; password: string; isDemoLogin?: boolean; reactivate?: boolean },
  info: ClientInfo
): Promise<LoginResult> {
  const email = normalizeEmail(input.email);
  rateLimit('login-ip', info.ip || 'unknown', 30, 600);
  rateLimit('login-email', email, 10, 600);
  let user = await verifyCredentials(email, input.password, input.isDemoLogin);

  if (user.status === 'DEACTIVATED') {
    // Only reached with the right password, so this reveals nothing to a guesser.
    if (!input.reactivate) return { status: 'deactivated' };
    user = await db.user.update({ where: { id: user.id }, data: { status: 'ACTIVE', deactivatedAt: null }, include: { profile: true } });
    await recordActivity(user.id, 'account.reactivated', undefined, info.ip);
  } else if (user.status !== 'ACTIVE') {
    // Suspended or deleted accounts get the same answer as a wrong password.
    throw new AppError('INVALID_CREDENTIALS', 'Invalid email or password', 401);
  }

  if (!user.isDemo && (user.totpEnabledAt || user.emailOtpEnabled)) {
    const methods: MfaMethodName[] = [];
    if (user.totpEnabledAt) methods.push('totp');
    if (user.emailOtpEnabled && user.emailVerifiedAt) methods.push('email');
    methods.push('recovery');
    return { status: 'mfa', userId: user.id, methods };
  }
  return finishLogin(user, info);
}

export async function finishLogin(user: UserWithProfile, info: ClientInfo): Promise<LoginResult> {
  const token = await createSession(user, info);
  await recordActivity(user.id, 'USER_LOGIN', info.userAgent?.slice(0, 80), info.ip);
  return { status: 'ok', user: publicUser(user), token };
}

export async function logoutSession(sid: string | undefined) {
  if (sid) await db.userSession.updateMany({ where: { id: sid, revokedAt: null }, data: { revokedAt: new Date() } });
}

export async function revokeAllSessions(userId: string, exceptSid?: string) {
  await db.userSession.updateMany({
    where: { userId, revokedAt: null, ...(exceptSid ? { id: { not: exceptSid } } : {}) },
    data: { revokedAt: new Date() },
  });
}

/* ---- email verification ---- */

export async function verifyEmail(rawToken: string) {
  const userId = await consumeToken(rawToken, 'EMAIL_VERIFY');
  if (!userId) throw new AppError('INVALID_TOKEN', 'This link is invalid or has expired. Request a new one from your account.', 400);
  const user = await db.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
  await recordActivity(userId, 'email.verified');
  await notify(userId, 'Email verified', 'You can now create API keys and turn on emailed codes.', '/security');
  return user;
}

export async function resendVerification(userId: string) {
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError('NOT_FOUND', 'User not found', 404);
  if (user.emailVerifiedAt) return;
  rateLimit('resend-verify', userId, 3, 600);
  await sendVerificationEmail(user);
}

export async function requireVerifiedEmail(userId: string, action: string) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { emailVerifiedAt: true } });
  if (!user?.emailVerifiedAt) {
    throw new AppError('EMAIL_NOT_VERIFIED', `Verify your email address to ${action}.`, 403);
  }
}

/* ---- password recovery and change ---- */

/** Always resolves quietly so the response never reveals whether the address has an account. */
export async function requestPasswordReset(emailInput: string, info: ClientInfo) {
  const email = normalizeEmail(emailInput);
  rateLimit('forgot-ip', info.ip || 'unknown', 10, 600);
  rateLimit('forgot-email', email, 3, 600);
  const user = await db.user.findUnique({ where: { email } });
  if (!user || user.isDemo) return;
  const token = await issueToken(user.id, 'PASSWORD_RESET');
  await sendMail(resetPasswordMail(user.email, token));
}

export async function resetPassword(rawToken: string, newPassword: string, info: ClientInfo) {
  rateLimit('reset-ip', info.ip || 'unknown', 20, 600);
  // Check the password first so a rejected password does not burn the single-use link.
  const early = passwordProblem(newPassword);
  if (early) throw new AppError('WEAK_PASSWORD', early, 422);
  const userId = await consumeToken(rawToken, 'PASSWORD_RESET');
  if (!userId) throw new AppError('INVALID_TOKEN', 'This reset link is invalid or has expired.', 400);
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  const problem = passwordProblem(newPassword, user.email);
  if (problem) throw new AppError('WEAK_PASSWORD', problem, 422);
  await db.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(newPassword), passwordSet: true } });
  await revokeAllSessions(userId);
  await recordActivity(userId, 'password.reset', undefined, info.ip);
  await notify(userId, 'Password reset', 'Your password was reset and every device was signed out.', '/security');
}

/** Password check for destructive or sensitive actions. Accounts that never set a password confirm with their email. */
export async function confirmIdentity(userId: string, secret: string) {
  rateLimit('confirm', userId, 8, 600);
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError('NOT_FOUND', 'User not found', 404);
  if (user.passwordSet) {
    if (!(await verifyPassword(secret, user.passwordHash))) throw new AppError('WRONG_PASSWORD', 'Password is incorrect.', 403);
  } else if (normalizeEmail(secret) !== user.email) {
    throw new AppError('WRONG_PASSWORD', 'Type your account email address to confirm.', 403);
  }
  return user;
}

export async function changePassword(userId: string, current: string, next: string, keepSid: string | undefined, info: ClientInfo) {
  const user = await confirmIdentity(userId, current);
  if (user.isDemo) throw new AppError('DEMO_LOCKED', 'The demo account cannot be changed.', 403);
  const problem = passwordProblem(next, user.email);
  if (problem) throw new AppError('WEAK_PASSWORD', problem, 422);
  await db.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(next), passwordSet: true } });
  await revokeAllSessions(userId, keepSid);
  await recordActivity(userId, 'password.changed', 'Other devices were signed out', info.ip);
  await notify(userId, 'Password changed', 'Your password was changed. Other devices were signed out.', '/security');
}
