/**
 * PostgreSQL implementation of the notice store. Mirrors `./store.ts`.
 */

import { prisma } from "@/lib/db";
import type { NewNotice, Notice, NoticeLevel } from "./store";

const LEVEL_FROM_DB: Record<string, NoticeLevel> = {
  INFO: "info",
  WARNING: "warning",
  CRITICAL: "critical"
};

const LEVEL_TO_DB: Record<NoticeLevel, "INFO" | "WARNING" | "CRITICAL"> = {
  info: "INFO",
  warning: "WARNING",
  critical: "CRITICAL"
};

type Row = {
  id: string;
  ownerId: string | null;
  title: string;
  body: string;
  level: string;
  createdBy: string | null;
  createdAt: Date;
  readAt: Date | null;
};

function toNotice(row: Row): Notice {
  return {
    id: row.id,
    ownerId: row.ownerId ?? "",
    title: row.title,
    body: row.body,
    level: LEVEL_FROM_DB[row.level] ?? "info",
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
    readAt: row.readAt ? row.readAt.toISOString() : null
  };
}

export async function createNotices(input: NewNotice): Promise<number> {
  if (input.ownerIds.length === 0) return 0;

  const result = await prisma.appNotification.createMany({
    data: input.ownerIds.map((ownerId) => ({
      ownerId,
      title: input.title,
      body: input.body,
      level: LEVEL_TO_DB[input.level],
      createdBy: input.createdBy
    }))
  });
  return result.count;
}

export async function listNotices(userId: string): Promise<Notice[]> {
  const rows = await prisma.appNotification.findMany({
    where: { ownerId: userId },
    orderBy: { createdAt: "desc" }
  });
  return rows.map(toNotice);
}

export async function markNoticesRead(userId: string, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await prisma.appNotification.updateMany({
    where: { ownerId: userId, id: { in: ids }, readAt: null },
    data: { readAt: new Date() }
  });
}