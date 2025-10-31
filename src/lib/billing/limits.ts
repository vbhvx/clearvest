import { db } from '@/lib/db';
import { AppError } from '@/lib/api/errors';
import { LIMIT_LABEL, LimitKey, PLANS, isPlanKey, planOf, withinLimit } from '@/lib/plans';

const monthStart = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1);
};

export async function usageOf(userId: string): Promise<Record<LimitKey, number>> {
  const [goals, scenarios, orders, apiKeys] = await Promise.all([
    db.financialGoal.count({ where: { userId, status: 'ACTIVE' } }),
    db.planningScenario.count({ where: { userId } }),
    db.orderIntent.count({ where: { userId, createdAt: { gte: monthStart() } } }),
    db.apiKey.count({ where: { userId, revokedAt: null } }),
  ]);
  return { goals, scenarios, orders, apiKeys };
}

/** Throws a 403 PLAN_LIMIT error when creating one more of `key` would pass the plan's limit. Usage limits only. */
export async function assertWithinLimit(userId: string, key: LimitKey) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { plan: true, isDemo: true } });
  if (!user || user.isDemo) return;
  const plan = isPlanKey(user.plan) ? user.plan : 'free';
  const current = (await usageOf(userId))[key];
  if (!withinLimit(plan, key, current)) {
    const max = PLANS[plan].limits[key];
    throw new AppError(
      'PLAN_LIMIT',
      `The ${planOf(plan).name} plan allows ${max} ${LIMIT_LABEL[key]}. Upgrade in Billing to add more.`,
      403,
      { limit: key, max }
    );
  }
}
