import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.TEST_DATABASE_URL;
const prisma = new PrismaClient({ datasourceUrl: url ?? undefined });
const created: string[] = [];

beforeAll(() => {
  process.env.DATABASE_URL = url;
  process.env.DIRECT_URL = process.env.DIRECT_URL || url;
});

afterAll(async () => {
  if (created.length > 0) {
    await prisma.appNotification.deleteMany({ where: { ownerId: { in: created } } });
    await prisma.appAccount.deleteMany({ where: { id: { in: created } } });
  }
  await prisma.$disconnect();
});

describe.skipIf(!url)("starter notices", () => {
  it("gives a new account a welcome and a fraud warning, once", async () => {
    const { createUser } = await import("../auth/store");
    const { listNotices } = await import("./store");

    const user = await createUser({
      email: `starter-${Date.now()}@example.test`,
      displayName: "Starter Probe",
      passwordHash: "x"
    });
    created.push(user.id);

    const notices = await listNotices(user.id);
    expect(notices).toHaveLength(2);
    expect(notices.filter((notice) => notice.level === "warning")).toHaveLength(1);
    expect(notices.every((notice) => notice.title.length > 0 && notice.body.length > 0)).toBe(true);

    // Visiting the notifications page again must not add a second pair.
    const { ensureStarterNotices } = await import("./store");
    await ensureStarterNotices(user.id, "zh");
    expect(await listNotices(user.id)).toHaveLength(2);
  });
});