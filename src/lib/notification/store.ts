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

/** Serialises the first-visit notice seed so overlapping renders cannot double-insert. */
let starterQueue: Promise<unknown> = Promise.resolve();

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

/**
 * Two standing notices every client sees once: a welcome and a fraud warning.
 *
 * Seeded on the first visit rather than at registration, so accounts created
 * before this existed (and accounts opened by an operator) get them too. Once a
 * client has any notice of their own, nothing is added — the list is never
 * topped up behind their back.
 */
const STARTER_NOTICES: Record<string, { welcome: [string, string]; fraud: [string, string] }> = {
  zh: {
    welcome: [
      "欢迎使用私人银行门户",
      "您的账户已可在门户中查看。如需入资、转账或投资安排，可通过「消息」随时联系客户关系团队。"
    ],
    fraud: [
      "安全提醒：警惕冒充银行的诈骗",
      "银行不会通过电话、短信或邮件索要密码、验证码，也不会要求您把资金转入所谓的“安全账户”。遇到可疑联系，请在门户内「消息」中核实。"
    ]
  },
  ja: {
    welcome: [
      "プライベートバンキングポータルへようこそ",
      "お客さまの口座をポータルでご確認いただけます。入金、振込、投資のご相談は「メッセージ」からいつでもご連絡ください。"
    ],
    fraud: [
      "安全のお知らせ：銀行を装った詐欺にご注意ください",
      "銀行が電話・SMS・メールでパスワードや確認コードをお尋ねすることはありません。また「安全口座」への送金をお願いすることもありません。不審な連絡はポータルの「メッセージ」でご確認ください。"
    ]
  },
  es: {
    welcome: [
      "Bienvenido al portal de banca privada",
      "Sus cuentas ya están disponibles en el portal. Para ingresos, transferencias o inversión, escríbanos desde «Mensajes»."
    ],
    fraud: [
      "Aviso de seguridad: cuidado con el fraude que suplanta al banco",
      "El banco nunca solicita contraseñas ni códigos por teléfono, SMS o correo, ni pide transferir fondos a una «cuenta segura». Ante cualquier contacto sospechoso, verifíquelo en «Mensajes»."
    ]
  },
  en: {
    welcome: [
      "Welcome to the private banking portal",
      "Your accounts are now available here. For funding, transfers or investment instructions, contact your relationship team through Messages."
    ],
    fraud: [
      "Security notice: beware of bank impersonation scams",
      "The bank never asks for passwords or codes by phone, text or email, and never asks you to move money to a “safe account”. If something looks suspicious, verify it in Messages."
    ]
  }
};

/**
 * Starter notices are stored as rendered text, so an account created while the
 * interface was English keeps an English welcome row even after the reader
 * switches language. Recognise the four built-in titles and render the current
 * locale's copy instead; operator-authored notices (createdBy set) are untouched.
 */
const STARTER_TITLES: Record<string, "welcome" | "fraud"> = {};
for (const copy of Object.values(STARTER_NOTICES)) {
  STARTER_TITLES[copy.welcome[0]] = "welcome";
  STARTER_TITLES[copy.fraud[0]] = "fraud";
}

export function localizeStarterNotice(notice: Notice, locale: string): Notice {
  if (notice.createdBy) return notice;
  const kind = STARTER_TITLES[notice.title];
  if (!kind) return notice;
  const copy = STARTER_NOTICES[locale] ?? STARTER_NOTICES.en;
  return { ...notice, title: copy[kind][0], body: copy[kind][1] };
}

/** Maps the stored display name of a language to the copy locale key. */
export function localeForPreferredLanguage(value: string | null | undefined): string {
  const normalised = (value ?? "").trim().toLowerCase();
  if (normalised.startsWith("中文") || normalised.includes("chinese")) return "zh";
  if (normalised.startsWith("日本") || normalised.includes("japanese")) return "ja";
  if (normalised.startsWith("espa") || normalised.includes("spanish")) return "es";
  return "en";
}

export async function ensureStarterNotices(userId: string, locale: string): Promise<void> {
  // Two renders of the same page can overlap; without serialising them both see
  // an empty list and each inserts a pair, leaving four notices.
  const run = starterQueue.then(() => seed(), () => seed());
  starterQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;

  async function seed(): Promise<void> {
    const existing = await listNotices(userId);
    if (existing.length > 0) return;

    const copy = STARTER_NOTICES[locale] ?? STARTER_NOTICES.en;
    // Inserted welcome first, so the security warning (newer) sits on top.
    await createNotices({
      ownerIds: [userId],
      title: copy.welcome[0],
      body: copy.welcome[1],
      level: "info",
      createdBy: null
    });
    await createNotices({
      ownerIds: [userId],
      title: copy.fraud[0],
      body: copy.fraud[1],
      level: "warning",
      createdBy: null
    });
  }
}