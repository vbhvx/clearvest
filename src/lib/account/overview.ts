import { db } from '@/lib/db';
import { PLANS, isPlanKey } from '@/lib/plans';
import { usageOf } from '@/lib/billing/limits';

export interface ChecklistItem {
  key: string;
  title: string;
  description: string;
  done: boolean;
  href: string;
}

/** The launch checklist shown in onboarding step 4 and on the dashboard. Each item is derived from real data. */
export async function getChecklist(userId: string): Promise<ChecklistItem[]> {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId }, include: { profile: true } });
  const [goals, scenarios, orders, keys, consents] = await Promise.all([
    db.financialGoal.count({ where: { userId } }),
    db.planningScenario.count({ where: { userId, scenarioName: { not: 'BASELINE' } } }),
    db.orderIntent.count({ where: { userId } }),
    db.apiKey.count({ where: { userId, revokedAt: null } }),
    db.consent.count({ where: { userId } }),
  ]);
  return [
    { key: 'profile', title: 'Complete your planning profile', description: 'Income, expenses and risk comfort used by your plans.', done: user.onboardingStep >= 3, href: '/settings' },
    { key: 'verify', title: 'Verify your email', description: 'Needed for API keys and emailed codes.', done: !!user.emailVerifiedAt, href: '/profile' },
    { key: 'goal', title: 'Create your first goal', description: 'Name it, set an amount and a date.', done: goals > 0, href: '/goals' },
    { key: 'scenario', title: 'Compare a planning scenario', description: 'Change returns or contributions and read the formula.', done: scenarios > 0, href: '/plan' },
    { key: 'order', title: 'Preview a sandbox order', description: 'Rehearse an order. Nothing reaches a real broker.', done: orders > 0, href: '/portfolio' },
    { key: 'consent', title: 'Review your consents', description: 'Grant or withdraw data consents by purpose.', done: consents > 0, href: '/privacy' },
    { key: 'apikey', title: 'Create an API key', description: 'Read your goals and portfolio from your own scripts.', done: keys > 0, href: '/security#api-keys' },
  ];
}

export async function getOverview(userId: string) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  const planKey = isPlanKey(user.plan) ? user.plan : 'free';
  const [usage, checklist, unread, openThreads, activity] = await Promise.all([
    usageOf(userId),
    getChecklist(userId),
    db.notification.count({ where: { userId, readAt: null } }),
    db.supportThread.count({ where: { userId, status: 'OPEN' } }),
    db.auditEvent.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 6 }),
  ]);
  return {
    plan: { key: planKey, name: PLANS[planKey].name, limits: PLANS[planKey].limits },
    usage,
    checklist,
    unreadNotifications: unread,
    openConversations: openThreads,
    activity: activity.map((a) => ({ id: a.id, action: a.action, detail: (a.details as { detail?: string } | null)?.detail ?? null, createdAt: a.createdAt.toISOString() })),
  };
}
