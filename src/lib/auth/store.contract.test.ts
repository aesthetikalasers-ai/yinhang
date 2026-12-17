import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { hashPassword, verifyPassword } from "./password";

/**
 * Contract test for the two auth-store implementations.
 *
 * `src/lib/auth/store.ts` serves the same interface from `.data/users.json` or
 * from PostgreSQL, and the switch is invisible to callers. Both halves below
 * run the *same* exercise, so a change that only works on one backend fails
 * here rather than in production.
 *
 * The JSON half runs everywhere (it uses a temporary DATA_DIR). The PostgreSQL
 * half runs under `npm run test:db` / CI, where TEST_DATABASE_URL is set.
 */

type AuthStore = typeof import("./store");

const tag = `probe-contract-${randomUUID().slice(0, 8)}`;
const PASSWORD = "contract-test-password";

async function exercise(store: AuthStore, email: string): Promise<void> {
  const created = await store.createUser({
    email,
    displayName: "Contract Probe",
    passwordHash: await hashPassword(PASSWORD)
  });

  // Identity fields the console and the client shell both rely on.
  expect(created.id).toBeTruthy();
  expect(created.clientNumber).toMatch(/^PB-\d{4}-\d{4}$/);
  expect(created.status).toBe("active");
  expect(created.frozenReason).toBeNull();
  expect(created.emailVerifiedAt).toBeTruthy();
  expect(created.lastLoginAt).toBeNull();

  // Lookup is case-insensitive on both backends.
  const found = await store.findUserByEmail(email.toUpperCase());
  expect(found?.id).toBe(created.id);
  expect(found?.displayName).toBe("Contract Probe");
  expect(await verifyPassword(PASSWORD, found!.passwordHash)).toBe(true);

  // A duplicate address is refused with the code the actions translate.
  await expect(
    store.createUser({
      email: `  ${email.toUpperCase()}  `,
      displayName: "Second Try",
      passwordHash: created.passwordHash
    })
  ).rejects.toThrow("EMAIL_TAKEN");

  await expect(store.createUser({
    email: "other-" + email,
    displayName: "  CONTRACT probe ",
    passwordHash: created.passwordHash
  })).rejects.toThrow("IDENTITY_TAKEN");

  // Freeze / unfreeze.
  const frozen = await store.setUserFrozen(created.id, "contract probe");
  expect(frozen?.status).toBe("frozen");
  expect(frozen?.frozenReason).toBe("contract probe");
  expect(frozen?.frozenAt).toBeTruthy();

  const reopened = await store.setUserActive(created.id);
  expect(reopened?.status).toBe("active");
  expect(reopened?.frozenReason).toBeNull();

  // Profile edits.
  const renamed = await store.updateUserProfile(created.id, { displayName: "Contract Probe II" });
  expect(renamed?.displayName).toBe("Contract Probe II");

  // Password replacement is immediately verifiable.
  expect(await store.setUserPassword(created.id, await hashPassword("another-secret-pass"))).toBe(true);
  const afterChange = await store.findUserById(created.id);
  expect(await verifyPassword("another-secret-pass", afterChange!.passwordHash)).toBe(true);

  // Sign-in bookkeeping and listing.
  await store.recordLogin(created.id);
  const afterLogin = await store.findUserById(created.id);
  expect(afterLogin?.lastLoginAt).toBeTruthy();

  const listed = await store.listUsers();
  expect(listed.some((user) => user.id === created.id)).toBe(true);
}

describe("auth store contract — JSON files", () => {
  let store: AuthStore;
  let dataDir: string;

  beforeAll(async () => {
    dataDir = await fs.mkdtemp(path.join(os.tmpdir(), "pb-auth-contract-"));
    vi.stubEnv("DATA_DIR", dataDir);
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("DIRECT_URL", "");
    vi.resetModules();
    store = await import("./store");
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await fs.rm(dataDir, { recursive: true, force: true });
  });

  it("stores and updates a client like the documented record", async () => {
    await exercise(store, `${tag}-file@example.test`);
  });
});

const databaseUrl = process.env.DATABASE_URL ?? "";
const configured =
  Boolean(process.env.TEST_DATABASE_URL) &&
  /^postgres(ql)?:\/\//.test(databaseUrl) &&
  !databaseUrl.includes("placeholder");

const suite = configured ? describe : describe.skip;

suite("auth store contract — PostgreSQL", () => {
  let store: AuthStore;

  beforeAll(async () => {
    vi.unstubAllEnvs();
    vi.resetModules();
    store = await import("./store");
  });

  afterAll(async () => {
    const { prisma } = await import("@/lib/db");
    // Starter notices cascade with the account (`onDelete: Cascade`).
    await prisma.appAccount.deleteMany({ where: { email: { startsWith: tag } } });
  });

  it("stores and updates a client like the documented record", async () => {
    await exercise(store, `${tag}-db@example.test`);
  });
});
