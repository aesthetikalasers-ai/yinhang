import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.TEST_DATABASE_URL;
const prisma = new PrismaClient({ datasourceUrl: url ?? undefined });
let clientId = "";

beforeAll(async () => {
  process.env.DATABASE_URL = url;
  process.env.DIRECT_URL = process.env.DIRECT_URL || url;
  const account = await prisma.appAccount.create({
    data: {
      email: `identity-probe-${Date.now()}@example.test`,
      passwordHash: "x",
      displayName: "Original Name",
      clientNumber: `PB-ID-${String(Date.now()).slice(-6)}`,
      kycStatus: "NOT_STARTED"
    }
  });
  clientId = account.id;
});

afterAll(async () => {
  await prisma.appAccount.deleteMany({ where: { id: clientId } });
  await prisma.$disconnect();
});

describe.skipIf(!url)("KYC identity", () => {
  it("saves the three client fields and never the account name", async () => {
    const { updateKycIdentity } = await import("./store");

    await updateKycIdentity(clientId, {
      dateOfBirth: "1963-12-19",
      nationality: "Singaporean",
      countryOfResidence: "Singapore"
    });

    const after = await prisma.appAccount.findUniqueOrThrow({
      where: { id: clientId },
      select: { displayName: true, dateOfBirth: true, nationality: true, countryOfResidence: true }
    });

    expect(after.dateOfBirth).toBe("1963-12-19");
    expect(after.nationality).toBe("Singaporean");
    expect(after.countryOfResidence).toBe("Singapore");
    // A client must not be able to rename themselves while verifying.
    expect(after.displayName).toBe("Original Name");
  });
});