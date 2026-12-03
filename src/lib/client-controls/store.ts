/**
 * Operator-controlled client flags that are not part of the identity record.
 *
 * Kept separate from `AppAccount` so the feature works on both storage backends
 * without a destructive schema migration. In a multi-instance deployment this
 * belongs in a table (`app_client_controls`) with the same shape.
 */

import { readJson, writeJson } from "@/lib/storage/json-store";

export type ClientControls = {
  clientId: string;
  /** Relationship tier shown in the client header and profile. */
  segment: string;
  /**
   * Reserved for the future MFA rollout. The value is not enforced anywhere yet:
   * sign-in is password-only, so no UI may present it as an active control.
   */
  mfaEnabled: boolean;
  /** Preferred contact channel shown on the profile. */
  preferredContact: "Secure message" | "Email" | "Phone";
  /** Blocks transfers and deposits, but leaves read-only access intact. */
  accountsFrozen: boolean;
  /** Blocks order entry only. */
  tradingFrozen: boolean;
  /** Shown to the client whenever a restriction is active. */
  restrictionReason: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
};

export type ClientControlsPatch = Partial<
  Pick<
    ClientControls,
    "segment" | "mfaEnabled" | "preferredContact" | "accountsFrozen" | "tradingFrozen" | "restrictionReason"
  >
>;

const SCOPE = "client-controls";

let queue: Promise<unknown> = Promise.resolve();

function locked<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function readAll(): Promise<Record<string, ClientControls>> {
  const parsed = await readJson<Record<string, ClientControls>>(SCOPE, {});
  return parsed && typeof parsed === "object" ? parsed : {};
}

async function writeAll(data: Record<string, ClientControls>): Promise<void> {
  await writeJson(SCOPE, data);
}

function defaults(clientId: string): ClientControls {
  return {
    clientId,
    segment: "Private Client",
    mfaEnabled: false,
    preferredContact: "Secure message",
    accountsFrozen: false,
    tradingFrozen: false,
    restrictionReason: null,
    updatedAt: null,
    updatedBy: null
  };
}

export async function getClientControls(clientId: string): Promise<ClientControls> {
  const all = await readAll();
  return { ...defaults(clientId), ...(all[clientId] ?? {}) };
}

export async function updateClientControls(
  clientId: string,
  patch: ClientControlsPatch,
  actor: string
): Promise<ClientControls> {
  return locked(async () => {
    const all = await readAll();
    const current = { ...defaults(clientId), ...(all[clientId] ?? {}) };
    const next: ClientControls = {
      ...current,
      ...patch,
      clientId,
      segment: (patch.segment ?? current.segment).trim().slice(0, 60) || "Private Client",
      restrictionReason:
        patch.restrictionReason !== undefined
          ? patch.restrictionReason?.trim().slice(0, 500) || null
          : current.restrictionReason,
      updatedAt: new Date().toISOString(),
      updatedBy: actor
    };
    all[clientId] = next;
    await writeAll(all);
    return next;
  });
}

export function hasRestriction(controls: ClientControls): boolean {
  return controls.accountsFrozen || controls.tradingFrozen;
}
