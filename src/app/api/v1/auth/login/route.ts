import { NextRequest } from 'next/server';
import { z } from 'zod';
import { clientInfo, createMfaToken } from '@/lib/auth/session';
import { parseBody, setMfaCookie, setSessionCookie } from '@/lib/api/guard';
import { errorResponse, handleApiError, successResponse } from '@/lib/api-response';
import { login } from '@/lib/identity/service';

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(200),
  isDemoLogin: z.boolean().optional(),
  reactivate: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const result = await login(await parseBody(req, loginSchema), clientInfo(req));
    if (result.status === 'deactivated') {
      return errorResponse('This account is deactivated. You can reactivate it.', 403, 'ACCOUNT_DEACTIVATED');
    }
    if (result.status === 'mfa') {
      return setMfaCookie(successResponse({ mfaRequired: true, methods: result.methods }), await createMfaToken(result.userId));
    }
    return setSessionCookie(successResponse({ user: result.user, token: result.token }), result.token);
  } catch (err) {
    return handleApiError(err);
  }
}
