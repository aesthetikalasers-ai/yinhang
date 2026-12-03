/**
 * Operator notices shown to clients as a dialog and listed on the
 * notifications page.
 *
 * A broadcast is fanned out to one row per client at send time, so the read
 * state stays per person and a new client is never shown a stale announcement.
 */

import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { getDataDir } from "@/lib/storage/data-dir";

export type NoticeLevel = "info" | "warning" | "critical";

export type Notice = {
  id: string;
  ownerId: string;
  title: string;
  body: string;
  level: NoticeLevel;
  createdBy: string | null;
  createdAt: string;
  readAt: string | null;
};

export type NewNotice = {
  ownerIds: string[];
  title: string;
  body: string;
  level: NoticeLevel;
  createdBy: string | null;
};

const DATA_DIR = getDataDir();
const DATA_FILE = path.join(DATA_DIR, "notifications.json");

let queue: Promise<unknown> = Promise.resolve();

function locked<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function readAll(): Promise<Notice[]> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Notice[]) : [];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

async function writeAll(rows: Notice[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(rows, null, 2), "utf8");
}

function fileCreateNotices(input: NewNotice): Promise<number> {
  return locked(async () => {
    if (input.ownerIds.length === 0) return 0;
    const rows = await readAll();
    const now = new Date().toISOString();

    const created: Notice[] = input.ownerIds.map((ownerId) => ({
      id: randomUUID(),
      ownerId,
      title: input.title,
      body: input.body,
      level: input.level,
      createdBy: input.createdBy,
      createdAt: now,
      readAt: null
    }));

    await writeAll([...created, ...rows]);
    return created.length;
  });
}

async function fileListNotices(userId: string): Promise<Notice[]> {
  const rows = await readAll();
  return rows
    .filter((row) => row.ownerId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function fileMarkNoticesRead(userId: string, ids: string[]): Promise<void> {
  return locked(async () => {
    if (ids.length === 0) return;
    const targets = new Set(ids);
    const now = new Date().toISOString();
    const rows = await readAll();
    await writeAll(
      rows.map((row) =>
        row.ownerId === userId && targets.has(row.id) && !row.readAt ? { ...row, readAt: now } : row
      )
    );
  });
}

// ---------------------------------------------------------------------------
// Backend selection
// ---------------------------------------------------------------------------

function databaseEnabled(): boolean {
  const url = process.env.DATABASE_URL || process.env.DIRECT_URL || "";
  return /^postgres(ql)?:\/\//.test(url) && !url.includes("placeholder");
}

const dbStore = () => import("./store-db");

export async function createNotices(input: NewNotice): Promise<number> {
  if (databaseEnabled()) return (await dbStore()).createNotices(input);
  return fileCreateNotices(input);
}

export async function listNotices(userId: string): Promise<Notice[]> {
  if (databaseEnabled()) return (await dbStore()).listNotices(userId);
  return fileListNotices(userId);
}

export async function markNoticesRead(userId: string, ids: string[]): Promise<void> {
  if (databaseEnabled()) return (await dbStore()).markNoticesRead(userId, ids);
  return fileMarkNoticesRead(userId, ids);
}