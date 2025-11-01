import { NextRequest } from 'next/server';
import { z } from 'zod';
import { clientInfo } from '@/lib/auth/session';
import { setSessionCookie, parseBody } from '@/lib/api/guard';
import { successResponse, handleApiError } from '@/lib/api-response';
import { rateLimit } from '@/lib/rate-limit';
import { signUp } from '@/lib/identity/service';

// `fullName` is optional now (the sign-up form asks for a name but does not require one); the risk and
// income fields are the old registration inputs and are still accepted so existing API callers keep working.
const registerSchema = z.object({
  email: z.string().trim().email('Invalid email address').max(254),
  password: z.string().min(1, 'Password is required').max(200),
  fullName: z.string().trim().max(100).optional(),
  plan: z.string().optional(),
  timezone: z.string().max(64).optional(),
  lossTolerance: z.enum(['LOW', 'MODERATE', 'HIGH']).optional(),
  investmentKnowledge: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
  approximateMonthlyIncome: z.number().min(0).optional(),
  essentialMonthlyExpenses: z.number().min(0).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const info = clientInfo(req);
    rateLimit('signup-ip', info.ip || 'unknown', 10, 3600);
    const data = await parseBody(req, registerSchema);
    const { user, token } = await signUp(data, info);
    // `token` stays in the body for API callers that used it before; the cookie is the normal path.
    return setSessionCookie(successResponse({ user, token }, 201), token);
  } catch (err) {
    return handleApiError(err);
  }
}
