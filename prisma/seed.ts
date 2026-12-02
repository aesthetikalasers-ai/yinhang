import { PrismaClient, RoleCode } from "@prisma/client";

const prisma = new PrismaClient();

const permissionDefinitions = [
  ["dashboard.admin.read", "Read the administrative dashboard"],
  ["client.list", "List and search clients"],
  ["client.read", "Read client records"],
  ["client.update", "Update client profiles"],
  ["client.group.manage", "Manage client groups"],
  ["client.note.manage", "Manage private client notes"],
  ["account.read", "Read account metadata"],
  ["account.manage", "Manage account metadata"],
  ["portfolio.read", "Read portfolios and holdings"],
  ["portfolio.manage", "Manage portfolio records"],
  ["position.manage", "Manage portfolio position state"],
  ["transaction.read", "Read portfolio transaction history"],
  ["transaction.adjust", "Post a transaction adjustment or reversal"],
  ["product.read", "Read permitted product catalogue"],
  ["product.manage", "Manage product definitions"],
  ["kyc.read", "Read KYC cases"],
  ["kyc.submit", "Submit own KYC evidence"],
  ["kyc.review", "Review and decide KYC cases"],
  ["risk.read", "Read risk profiles"],
  ["risk.update", "Create a risk profile version"],
  ["document.upload", "Upload permitted documents"],
  ["document.read", "Read authorized documents"],
  ["document.manage", "Manage document classification and retention"],
  ["report.read", "Read reports"],
  ["report.export", "Generate and download authorized exports"],
  ["notification.read", "Read own notifications"],
  ["notification.send", "Send client notifications"],
  ["message.read", "Read authorized conversations"],
  ["message.send", "Send messages in authorized conversations"],
  ["audit.read", "Read audit events"],
  ["activity.read.own", "Read own activity and security history"],
  ["user.manage", "Provision and manage user accounts"],
  ["access.manage", "Manage role and permission assignments"],
  ["mfa.policy.manage", "Manage MFA policy and recovery controls"],
  ["system.configure", "Change non-secret system configuration"],
] as const;

const clientPermissionKeys = new Set([
  "portfolio.read",
  "transaction.read",
  "product.read",
  "kyc.submit",
  "risk.read",
  "document.upload",
  "document.read",
  "report.read",
  "notification.read",
  "message.read",
  "message.send",
  "activity.read.own",
]);

async function main() {
  const roleDefinitions = [
    {
      code: RoleCode.SUPER_ADMIN,
      name: "Super Administrator",
      description: "Single designated platform operator.",
    },
    {
      code: RoleCode.CLIENT,
      name: "Client",
      description: "End user restricted to their own records.",
    },
  ];

  const roles = new Map<RoleCode, string>();

  for (const definition of roleDefinitions) {
    const role = await prisma.role.upsert({
      where: { code: definition.code },
      update: {
        name: definition.name,
        description: definition.description,
      },
      create: definition,
    });
    roles.set(definition.code, role.id);
  }

  const permissionIds = new Map<string, string>();

  for (const [key, description] of permissionDefinitions) {
    const permission = await prisma.permission.upsert({
      where: { key },
      update: { description },
      create: { key, description },
    });
    permissionIds.set(key, permission.id);
  }

  const adminRoleId = roles.get(RoleCode.SUPER_ADMIN);
  const clientRoleId = roles.get(RoleCode.CLIENT);

  if (!adminRoleId || !clientRoleId) {
    throw new Error("Role catalogue seeding failed.");
  }

  for (const [key] of permissionDefinitions) {
    const permissionId = permissionIds.get(key);
    if (!permissionId) throw new Error(`Missing permission: ${key}`);

    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: {
          roleId: adminRoleId,
          permissionId,
        },
      },
      update: {},
      create: { roleId: adminRoleId, permissionId },
    });

    if (clientPermissionKeys.has(key)) {
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: clientRoleId,
            permissionId,
          },
        },
        update: {},
        create: { roleId: clientRoleId, permissionId },
      });
    }
  }

  // Do not create a SUPER_ADMIN user or OperatorSeat here.
  // The operator account must be provisioned through a separate, verified,
  // one-time bootstrap procedure after secure authentication is implemented.
}

main()
  .catch((error: unknown) => {
    console.error("Database seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
