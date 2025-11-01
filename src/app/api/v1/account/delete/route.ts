import { NextRequest } from 'next/server';
import { z } from 'zod';
import { clearSessionCookie, parseBody, requireUser } from '@/lib/api/guard';
import { handleApiError, successResponse } from '@/lib/api-response';
import { deleteAccount } from '@/lib/identity/lifecycle';

/** Permanent deletion. The password is required; there is no way to undo it. */
export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req);
    const { password } = await parseBody(req, z.object({ password: z.string().min(1).max(200) }));
    await deleteAccount(session.userId, password);
    return clearSessionCookie(successResponse({ message: 'Your account and data were permanently deleted.' }));
  } catch (err) {
    return handleApiError(err);
  }
}
