/**
 * The support-agent roster.
 *
 * A client record stores the agent's display name, so the roster exists to make
 * that name a deliberate choice: the assignment desk offers a select list, and
 * an agent with no clients yet still stays visible. Stored as one JSON document
 * (`support-agents`) through the same layer as support messages, so it works on
 * both the file and PostgreSQL backends.
 */

import { randomUUID } from "node:crypto";
import { readJson, writeJson } from "@/lib/storage/json-store";

export type SupportAgent = {
  id: string;
  name: string;
  createdAt: string;
};

const SCOPE = "support-agents";
const MAX_NAME = 160;

let queue: Promise<unknown> = Promise.resolve();

function locked<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

function isAgent(value: unknown): value is SupportAgent {
  if (!value || typeof value !== "object") return false;
  const row = value as Partial<SupportAgent>;
  return typeof row.id === "string" && typeof row.name === "string";
}

export async function listSupportAgents(): Promise<SupportAgent[]> {
  const rows = await readJson<SupportAgent[]>(SCOPE, []);
  if (!Array.isArray(rows)) return [];
  return rows.filter(isAgent);
}

/** Add a name to the roster; names are unique ignoring case and outer spaces. */
export async function addSupportAgent(rawName: string): Promise<SupportAgent> {
  const name = rawName.trim().slice(0, MAX_NAME);
  if (!name) throw new Error("NAME_REQUIRED");

  return locked(async () => {
    const rows = await listSupportAgents();
    if (rows.some((agent) => agent.name.toLowerCase() === name.toLowerCase())) {
      throw new Error("NAME_TAKEN");
    }
    const agent: SupportAgent = {
      id: randomUUID(),
      name,
      createdAt: new Date().toISOString()
    };
    await writeJson(SCOPE, [...rows, agent]);
    return agent;
  });
}

/** Remove a roster entry. Callers must ensure no client is still assigned. */
export async function removeSupportAgent(id: string): Promise<boolean> {
  return locked(async () => {
    const rows = await listSupportAgents();
    const next = rows.filter((agent) => agent.id !== id);
    if (next.length === rows.length) return false;
    await writeJson(SCOPE, next);
    return true;
  });
}
