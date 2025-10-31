import { NextRequest } from 'next/server';
import { createSession, getSession, getSessionFromRequest, SessionPayload } from './session';

/**
 * Compatibility layer for the existing routes. Sessions are now server-side rows (see session.ts), so a
 * signed token alone is no longer enough: revoked, expired and deactivated sessions are refused.
 */
export interface TokenPayload {
  userId: string;
  email: string;
}

/** Creates a real session row for the user and returns the signed token that points at it. */
export async function signSessionToken(payload: TokenPayload): Promise<string> {
  return createSession({ id: payload.userId, email: payload.email });
}

/**
 * Current user from the request: session cookie, `Authorization: Bearer <session token>` or an API key
 * (`cv_...`). Without a request it reads the cookie store (server components).
 */
export async function getSessionUser(req?: NextRequest): Promise<(TokenPayload & Pick<SessionPayload, 'sid' | 'via'>) | null> {
  return req ? getSessionFromRequest(req) : getSession();
}
