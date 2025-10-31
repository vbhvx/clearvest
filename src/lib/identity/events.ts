import { db } from '@/lib/db';
import { logAuditEvent } from '@/lib/audit';

/** Appends to the account activity feed (Profile, dashboard). It reuses the audit log and never throws. */
export async function recordActivity(userId: string, action: string, detail?: string, ip?: string | null) {
  await logAuditEvent({ userId, action, resourceType: 'Account', ipAddress: ip ?? undefined, details: detail ? { detail } : {} });
}

export async function notify(userId: string, title: string, body: string, href?: string) {
  await db.notification.create({ data: { userId, title, body, href: href ?? null } }).catch(() => undefined);
}
