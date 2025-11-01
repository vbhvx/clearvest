import { NextRequest } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { AppError } from '@/lib/api/errors';
import { parseBody, requireUser } from '@/lib/api/guard';
import { handleApiError, successResponse } from '@/lib/api-response';
import { recordActivity } from '@/lib/identity/events';

const step1 = z.object({ step: z.literal(1), fullName: z.string().trim().min(2, 'Enter your name').max(100), occupation: z.string().trim().max(100).optional() });
const step2 = z.object({
  step: z.literal(2),
  lossTolerance: z.enum(['LOW', 'MODERATE', 'HIGH']),
  investmentKnowledge: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']),
  theme: z.enum(['system', 'light', 'dark']),
  notifyGoalAlerts: z.boolean(),
  notifyProductUpdates: z.boolean(),
});
const step3 = z.object({
  step: z.literal(3),
  approximateMonthlyIncome: z.number().min(0).max(1e9),
  essentialMonthlyExpenses: z.number().min(0).max(1e9),
  emergencyFundMonths: z.number().int().min(1).max(24),
  timezone: z.string().min(1).max(64).optional(),
});
const finish = z.object({ finish: z.literal(true) });
const schema = z.union([step1, step2, step3, finish]);

/**
 * Onboarding progress lives on the server. Steps 1 to 3 save their fields and unlock the next one (one at a
 * time, in order); `{ finish: true }` needs all three and marks the account onboarded.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req);
    const input = await parseBody(req, schema);
    const user = await db.user.findUniqueOrThrow({ where: { id: session.userId } });

    if ('finish' in input) {
      if (!user.onboardedAt && !user.isDemo && user.onboardingStep < 3) throw new AppError('STEP_LOCKED', 'Finish every setup step before launching.', 409);
      if (!user.onboardedAt) {
        await db.user.update({ where: { id: user.id }, data: { onboardedAt: new Date(), onboardingStep: 4 } });
        await recordActivity(user.id, 'onboarding.finished');
      }
      return successResponse({ onboarded: true });
    }

    if (!user.onboardedAt && input.step > user.onboardingStep + 1) throw new AppError('STEP_LOCKED', 'Finish the earlier steps first.', 409);
    const { step, ...fields } = input;
    await db.userProfile.upsert({
      where: { userId: user.id },
      update: fields,
      create: { userId: user.id, ...fields, fullName: 'fullName' in fields ? fields.fullName : user.email.split('@')[0] },
    });
    if (!user.onboardedAt) await db.user.update({ where: { id: user.id }, data: { onboardingStep: Math.max(step, user.onboardingStep) } });
    return successResponse({ step });
  } catch (err) {
    return handleApiError(err);
  }
}
