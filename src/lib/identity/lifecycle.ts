import { db } from '@/lib/db';
import { AppError } from '@/lib/api/errors';
import { recordActivity } from './events';
import { confirmIdentity, revokeAllSessions } from './service';

async function assertNotDemo(userId: string) {
  const u = await db.user.findUnique({ where: { id: userId }, select: { isDemo: true } });
  if (u?.isDemo) throw new AppError('DEMO_LOCKED', 'The demo account cannot be deactivated or deleted.', 403);
}

/** Password confirmed. Signs out everywhere and stops API keys (they check status); all data is kept. */
export async function deactivateAccount(userId: string, password: string) {
  await assertNotDemo(userId);
  await confirmIdentity(userId, password);
  await db.user.update({ where: { id: userId }, data: { status: 'DEACTIVATED', deactivatedAt: new Date() } });
  await revokeAllSessions(userId);
  await recordActivity(userId, 'account.deactivated');
}

/**
 * Password confirmed. Permanently removes the account and everything it owns (goals, scenarios, consents,
 * holdings, sandbox orders, keys, sessions, billing records, conversations). There is no grace period.
 * Audit-log rows are kept but detached from the user (the schema sets their user to null).
 */
export async function deleteAccount(userId: string, password: string) {
  await assertNotDemo(userId);
  await confirmIdentity(userId, password);
  await db.auditEvent.create({ data: { userId: null, action: 'ACCOUNT_DELETED', resourceType: 'Account', details: {} } }).catch(() => undefined);
  await db.user.delete({ where: { id: userId } });
}
