import { db } from "@/lib/db";
import { AppError } from "@/lib/api/errors";
import { rateLimit } from "@/lib/rate-limit";
import { notify } from "@/lib/identity/events";

type SupportStatus = "OPEN" | "CLOSED";

const ACK = "Thanks for writing in. Your message is with the Clearvest team. We reply in this thread, usually within one working day.";

export async function listThreads(userId: string) {
  const threads = await db.supportThread.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    include: { messages: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  return threads.map((t) => ({ id: t.id, subject: t.subject, status: t.status, updatedAt: t.updatedAt.toISOString(), preview: t.messages[0]?.body.slice(0, 120) ?? "" }));
}

export async function getThread(userId: string, id: string) {
  const t = await db.supportThread.findFirst({ where: { id, userId }, include: { messages: { orderBy: { createdAt: "asc" } } } });
  if (!t) throw new AppError("NOT_FOUND", "Conversation not found", 404);
  return { id: t.id, subject: t.subject, status: t.status, messages: t.messages.map((m) => ({ id: m.id, fromTeam: m.fromTeam, body: m.body, createdAt: m.createdAt.toISOString() })) };
}

/** Opens a ticket. There is no live agent: the thread gets an automatic acknowledgement from the team. */
export async function createThread(userId: string, subject: string, body: string) {
  rateLimit("support-new", userId, 5, 3600);
  const thread = await db.supportThread.create({
    data: { userId, subject, messages: { create: [{ body }, { body: ACK, fromTeam: true }] } },
  });
  await notify(userId, "Support request received", subject, "/messages");
  return thread.id;
}

export async function reply(userId: string, id: string, body: string) {
  rateLimit("support-reply", userId, 30, 3600);
  const t = await db.supportThread.findFirst({ where: { id, userId } });
  if (!t) throw new AppError("NOT_FOUND", "Conversation not found", 404);
  await db.supportThread.update({ where: { id }, data: { status: "OPEN", messages: { create: { body } } } });
}

export async function setStatus(userId: string, id: string, status: SupportStatus) {
  const res = await db.supportThread.updateMany({ where: { id, userId }, data: { status } });
  if (res.count !== 1) throw new AppError("NOT_FOUND", "Conversation not found", 404);
}
