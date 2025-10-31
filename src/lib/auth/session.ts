import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { hashToken } from '@/lib/crypto';
import { signingSecretString } from './secret';

const signingKey = () => new TextEncoder().encode(signingSecretString());

export const SESSION_COOKIE_NAME = 'clearvest_session';
export const MFA_COOKIE_NAME = 'clearvest_mfa';
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 days
const MFA_WINDOW_SECONDS = 60 * 10; // time allowed to finish two-factor after the password
export const API_KEY_PREFIX = 'cv_';

export interface SessionPayload {
  userId: string;
  email: string;
  /** Server-side session row id; absent when the caller authenticated with an API key. */
  sid?: string;
  via?: 'cookie' | 'apikey';
}

export const hashPassword = (password: string) => bcrypt.hash(password, 12);
export const verifyPassword = (password: string, hash: string) => bcrypt.compare(password, hash);

export interface ClientInfo {
  userAgent?: string | null;
  ip?: string | null;
}

export function clientInfo(req: Request): ClientInfo {
  return {
    userAgent: req.headers.get('user-agent')?.slice(0, 300) ?? null,
    ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || null,
  };
}

/** Creates the server-side session row and the signed cookie value that points at it. */
export async function createSession(user: { id: string; email: string }, info: ClientInfo = {}): Promise<string> {
  const row = await db.userSession.create({
    data: {
      userId: user.id,
      userAgent: info.userAgent ?? null,
      ip: info.ip ?? null,
      expiresAt: new Date(Date.now() + SESSION_DURATION_SECONDS * 1000),
    },
  });
  return new SignJWT({ userId: user.id, email: user.email, sid: row.id })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(signingKey());
}

/** Signature check plus the database row: revoked, expired or deactivated sessions are refused. */
export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, signingKey(), { algorithms: ['HS256'] });
    const p = payload as unknown as SessionPayload & { purpose?: string };
    if (!p.userId || !p.sid || p.purpose) return null;
    const row = await db.userSession.findUnique({
      where: { id: p.sid },
      select: { userId: true, revokedAt: true, expiresAt: true, lastSeenAt: true, user: { select: { status: true, email: true } } },
    });
    if (!row || row.userId !== p.userId || row.revokedAt || row.expiresAt < new Date()) return null;
    if (row.user.status !== 'ACTIVE') return null;
    if (Date.now() - row.lastSeenAt.getTime() > 5 * 60_000) {
      await db.userSession.update({ where: { id: p.sid }, data: { lastSeenAt: new Date() } }).catch(() => undefined);
    }
    return { userId: p.userId, email: row.user.email, sid: p.sid, via: 'cookie' };
  } catch {
    return null;
  }
}

/** API keys act as their owner on the data endpoints. They stop working when revoked or the account is not active. */
async function verifyApiKey(raw: string): Promise<SessionPayload | null> {
  const key = await db.apiKey.findUnique({ where: { keyHash: hashToken(raw) }, include: { user: true } });
  if (!key || key.revokedAt || key.user.status !== 'ACTIVE' || !key.user.emailVerifiedAt) return null;
  if (!key.lastUsedAt || Date.now() - key.lastUsedAt.getTime() > 60_000) {
    await db.apiKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } }).catch(() => undefined);
  }
  return { userId: key.user.id, email: key.user.email, via: 'apikey' };
}

export async function getSession(): Promise<SessionPayload | null> {
  try {
    const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
    return token ? await verifySessionToken(token) : null;
  } catch {
    return null;
  }
}

/**
 * Authenticates an API request. Browser calls use the session cookie. Data endpoints also accept
 * `Authorization: Bearer cv_...` (or a session token); account and security endpoints pass `{ allowApiKey: false }`.
 */
export async function getSessionFromRequest(
  req: NextRequest,
  opts: { allowApiKey?: boolean } = {}
): Promise<SessionPayload | null> {
  const bearer = req.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (bearer?.startsWith(API_KEY_PREFIX)) return opts.allowApiKey === false ? null : verifyApiKey(bearer);
  const token = bearer ?? req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return token ? verifySessionToken(token) : null;
}

export function getSessionCookieOptions() {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: SESSION_DURATION_SECONDS,
  };
}

/** Short-lived cookie that proves the password step passed while two-factor is still pending. */
export async function createMfaToken(userId: string): Promise<string> {
  return new SignJWT({ userId, purpose: 'mfa' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${MFA_WINDOW_SECONDS}s`)
    .sign(signingKey());
}

export async function readMfaToken(token: string | undefined): Promise<string | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, signingKey(), { algorithms: ['HS256'] });
    return payload.purpose === 'mfa' && typeof payload.userId === 'string' ? payload.userId : null;
  } catch {
    return null;
  }
}

export const mfaCookieOptions = () => ({
  name: MFA_COOKIE_NAME,
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/api/v1/auth',
  maxAge: MFA_WINDOW_SECONDS,
});
