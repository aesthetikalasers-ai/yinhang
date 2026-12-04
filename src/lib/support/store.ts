/**
 * Secure support conversations.
 *
 * One thread per client. Messages carry the page context that was open when the
 * client wrote them, so the operator can answer without asking "where are you?".
 *
 * Storage is a JSON file under `.data/` for the same reason the valuation seam
 * uses one: it works on every deployment of this build without a schema
 * migration. For a multi-instance production deployment, move this module to
 * `app_support_threads` / `app_support_messages` and keep the exported shape.
 */

import { randomUUID } from "node:crypto";
import { listUsers } from "@/lib/auth/store";
import { readJson, writeJson } from "@/lib/storage/json-store";
import { signAttachment } from "./storage";
import {
  ALLOWED_ATTACHMENT_TYPES,
  MAX_ATTACHMENTS,
  MAX_ATTACHMENT_BYTES,
  isAllowedAttachmentType
} from "./limits";

export type SupportRole = "client" | "operator";

/** Attachment limits are shared with the browser and re-exported for the API. */
export { ALLOWED_ATTACHMENT_TYPES, MAX_ATTACHMENTS, MAX_ATTACHMENT_BYTES };

/**
 * A file attached to a message. The bytes travel inline as a data URL so a
 * thread stays self-contained on both the file and database backends, and so
 * the operator console can render a preview without a second request.
 */
export type SupportAttachment = {
  id: string;
  name: string;
  type: string;
  size: number;
  /** Object path in the private bucket, when the file lives in storage. */
  path?: string | null;
  /** Inline data URL, only for messages written before storage existed. */
  data?: string | null;
  /** Short-lived signed URL, added when a thread is read; never persisted. */
  url?: string | null;
};

export type SupportMessage = {
  id: string;
  clientId: string;
  role: SupportRole;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
  /** Page the client was viewing when the message was written. */
  contextPath: string | null;
  contextLabel: string | null;
  /** Empty for messages written before attachments existed. */
  attachments: SupportAttachment[];
  readByClientAt: string | null;
  readByOperatorAt: string | null;
};

export type SupportThread = {
  clientId: string;
  clientName: string;
  clientNumber: string;
  /** Dedicated support agent responsible for this client, when assigned. */
  supportAgent: string | null;
  lastMessage: string;
  lastMessageAt: string | null;
  messageCount: number;
  unreadForClient: number;
  unreadForOperator: number;
};

const SCOPE = "support-messages";
const MAX_BODY = 4000;

let queue: Promise<unknown> = Promise.resolve();

function locked<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function readAll(): Promise<Record<string, SupportMessage[]>> {
  const parsed = await readJson<Record<string, SupportMessage[]>>(SCOPE, {});
  if (!parsed || typeof parsed !== "object") return {};
  return parsed;
}

async function writeAll(data: Record<string, SupportMessage[]>): Promise<void> {
  await writeJson(SCOPE, data);
}

function sortOldestFirst(rows: SupportMessage[]): SupportMessage[] {
  return [...rows].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function listMessages(clientId: string): Promise<SupportMessage[]> {
  const all = await readAll();
  return sortOldestFirst(all[clientId] ?? []).map((message) => ({
    ...message,
    attachments: message.attachments ?? []
  }));
}

/** Keep only well-formed, allowed attachments that belong to this client. */
function normaliseAttachments(input: unknown, clientId: string): SupportAttachment[] {
  if (!Array.isArray(input)) return [];
  return input
    .slice(0, MAX_ATTACHMENTS)
    .map((item): SupportAttachment | null => {
      if (!item || typeof item !== "object") return null;
      const candidate = item as Partial<SupportAttachment>;
      const type = typeof candidate.type === "string" ? candidate.type : "";
      const data = typeof candidate.data === "string" ? candidate.data : "";
      const name = typeof candidate.name === "string" ? candidate.name.slice(0, 120) : "attachment";
      const size = typeof candidate.size === "number" ? candidate.size : 0;
      const path = typeof candidate.path === "string" ? candidate.path : "";
      if (!isAllowedAttachmentType(type)) return null;
      if (size <= 0 || size > MAX_ATTACHMENT_BYTES) return null;

      // A stored object must live under this client's prefix. Without the prefix
      // check a client could reference another thread's object path and receive
      // a signed URL for it.
      const storedInBucket =
        path.length > 0 &&
        path.length <= 400 &&
        !path.includes("..") &&
        path.startsWith(`${clientId}/`);
      const inlineLegacy = data.startsWith(`data:${type};base64,`);

      if (storedInBucket) {
        return { id: candidate.id ?? randomUUID(), name, type, size, path };
      }

      if (inlineLegacy && size <= MAX_ATTACHMENT_BYTES) {
        // The declared size is client-supplied; verify it against the payload so
        // a small `size` cannot smuggle a much larger base64 body into the store.
        const base64 = data.slice(data.indexOf(",") + 1);
        const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
        const decodedBytes = Math.floor((base64.length * 3) / 4) - padding;
        if (decodedBytes > MAX_ATTACHMENT_BYTES || Math.abs(decodedBytes - size) > 4) return null;
        return { id: candidate.id ?? randomUUID(), name, type, size, data };
      }

      return null;
    })
    .filter((item): item is SupportAttachment => item !== null);
}

export async function sendSupportMessage(input: {
  clientId: string;
  role: SupportRole;
  authorId: string;
  authorName: string;
  body: string;
  contextPath?: string | null;
  contextLabel?: string | null;
  attachments?: SupportAttachment[];
}): Promise<SupportMessage> {
  const body = input.body.trim().slice(0, MAX_BODY);
  if (!input.clientId) throw new Error("CLIENT_REQUIRED");
  const attachments = normaliseAttachments(input.attachments, input.clientId);
  if (!body && attachments.length === 0) throw new Error("EMPTY_MESSAGE");

  return locked(async () => {
    const all = await readAll();
    const now = new Date().toISOString();
    const message: SupportMessage = {
      id: randomUUID(),
      clientId: input.clientId,
      role: input.role,
      authorId: input.authorId,
      authorName: input.authorName,
      body,
      createdAt: now,
      contextPath: input.contextPath?.slice(0, 300) ?? null,
      contextLabel: input.contextLabel?.slice(0, 200) ?? null,
      attachments,
      readByClientAt: input.role === "client" ? now : null,
      readByOperatorAt: input.role === "operator" ? now : null
    };
    all[input.clientId] = [...(all[input.clientId] ?? []), message];
    await writeAll(all);
    return message;
  });
}

/** Mark the other side's messages as read when a participant opens the thread. */
export async function markSupportRead(clientId: string, role: SupportRole): Promise<void> {
  return locked(async () => {
    const all = await readAll();
    const rows = all[clientId] ?? [];
    const now = new Date().toISOString();
    const next = rows.map((message) => {
      if (role === "client" && message.role === "operator" && !message.readByClientAt) {
        return { ...message, readByClientAt: now };
      }
      if (role === "operator" && message.role === "client" && !message.readByOperatorAt) {
        return { ...message, readByOperatorAt: now };
      }
      return message;
    });
    all[clientId] = next;
    await writeAll(all);
  });
}

/** Replace stored paths with short-lived download URLs for one read. */
export async function withSignedUrls(messages: SupportMessage[]): Promise<SupportMessage[]> {
  return Promise.all(
    messages.map(async (message) => {
      if (!message.attachments.some((attachment) => attachment.path)) return message;
      const attachments = await Promise.all(
        message.attachments.map(async (attachment) =>
          attachment.path ? { ...attachment, url: await signAttachment(attachment.path) } : attachment
        )
      );
      return { ...message, attachments };
    })
  );
}

function summarise(
  client: {
    id: string;
    displayName: string;
    clientNumber: string;
    supportAgent: string | null;
  },
  rows: SupportMessage[]
): SupportThread {
  const ordered = sortOldestFirst(rows);
  const last = ordered[ordered.length - 1] ?? null;
  return {
    clientId: client.id,
    clientName: client.displayName,
    clientNumber: client.clientNumber,
    supportAgent: client.supportAgent?.trim() || null,
    lastMessage: last?.body || (last?.attachments?.length ? `[${last.attachments.length} attachment(s)]` : ""),
    lastMessageAt: last?.createdAt ?? null,
    messageCount: ordered.length,
    unreadForClient: ordered.filter((m) => m.role === "operator" && !m.readByClientAt).length,
    unreadForOperator: ordered.filter((m) => m.role === "client" && !m.readByOperatorAt).length
  };
}

export async function getSupportThread(clientId: string): Promise<SupportThread | null> {
  const users = await listUsers();
  const client = users.find((user) => user.id === clientId);
  if (!client) return null;
  const all = await readAll();
  return summarise(
    {
      id: client.id,
      displayName: client.displayName,
      clientNumber: client.clientNumber,
      supportAgent: client.supportAgent
    },
    all[clientId] ?? []
  );
}

export async function listSupportThreads(
  filter?: { supportAgent: string }
): Promise<SupportThread[]> {
  const [users, all] = await Promise.all([listUsers(), readAll()]);
  const visible = filter
    ? users.filter((client) => (client.supportAgent?.trim() ?? "") === filter.supportAgent)
    : users;
  return visible
    .map((client) =>
      summarise(
        {
          id: client.id,
          displayName: client.displayName,
          clientNumber: client.clientNumber,
          supportAgent: client.supportAgent
        },
        all[client.id] ?? []
      )
    )
    .sort((a, b) => {
      if (a.unreadForOperator !== b.unreadForOperator) {
        return b.unreadForOperator - a.unreadForOperator;
      }
      return (b.lastMessageAt ?? "").localeCompare(a.lastMessageAt ?? "");
    });
}

export async function getSupportUnread(clientId: string, role: SupportRole): Promise<number> {
  const messages = await listMessages(clientId);
  return messages.filter((message) =>
    role === "client"
      ? message.role === "operator" && !message.readByClientAt
      : message.role === "client" && !message.readByOperatorAt
  ).length;
}
