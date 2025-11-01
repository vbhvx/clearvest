import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { AppError } from "@/lib/api/errors";
import { requireUser } from "@/lib/api/guard";
import { handleApiError, successResponse } from "@/lib/api-response";
import { recordActivity } from "@/lib/identity/events";

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const params = await ctx.params;
    const session = await requireUser(req, { allowApiKey: false });
    const res = await db.userSession.updateMany({ where: { id: params.id, userId: session.userId, revokedAt: null }, data: { revokedAt: new Date() } });
    if (res.count !== 1) throw new AppError("NOT_FOUND", "Session not found", 404);
    await recordActivity(session.userId, "session.revoked");
    return successResponse({ revoked: true, current: params.id === session.sid });
  } catch (err) {
    return handleApiError(err);
  }
}
