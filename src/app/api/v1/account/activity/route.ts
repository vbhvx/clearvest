import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/api/guard';
import { handleApiError, successResponse } from '@/lib/api-response';

/** The account activity history (Profile page), newest first. Backed by the audit log. */
export async function GET(req: NextRequest) {
  try {
    const session = await requireUser(req);
    const rows = await db.auditEvent.findMany({ where: { userId: session.userId }, orderBy: { createdAt: 'desc' }, take: 100 });
    const [identities, user] = await Promise.all([
      db.oAuthIdentity.findMany({ where: { userId: session.userId }, select: { provider: true, email: true, createdAt: true } }),
      db.user.findUnique({ where: { id: session.userId }, select: { passwordSet: true } }),
    ]);
    return successResponse({
      activity: rows.map((a) => ({ id: a.id, action: a.action, detail: (a.details as { detail?: string } | null)?.detail ?? null, createdAt: a.createdAt.toISOString() })),
      connected: identities,
      passwordSet: user?.passwordSet ?? true,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
