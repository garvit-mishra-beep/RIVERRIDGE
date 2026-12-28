/**
 * Idempotently ensures designated demonstration roles (specifically PRODUCTION_MANAGER)
 * possess their documented RBAC permissions without altering domain records.
 */
import dotenv from "dotenv";
import path from "node:path";
dotenv.config({ path: path.resolve(__dirname, "../../../../.env") });

import { prisma } from "../lib/prisma";

const PRODUCTION_MANAGER_PERMS = [
  "DASHBOARD_VIEW",
  "CATALOG_READ",
  "INVENTORY_READ",
  "ENGINEERING_READ",
  "ENGINEERING_WRITE",
  "ENGINEERING_APPROVE",
  "ENGINEERING_COST_READ",
  "PLANNING_READ",
  "PLANNING_WRITE",
  "PLANNING_APPROVE",
  "PLANNING_RELEASE",
  "MANUFACTURING_READ",
  "MANUFACTURING_WRITE",
  "MANUFACTURING_START",
  "MANUFACTURING_ISSUE",
  "MANUFACTURING_CUTTING",
  "MANUFACTURING_REWORK",
  "MANUFACTURING_RECEIPT",
  "MANUFACTURING_CLOSE",
  "MANUFACTURING_COST_READ",
  "MACHINE_MANAGE",
  "WORKFORCE_MANAGE",
  "QUALITY_READ",
];

async function sync() {
  const role = await prisma.role.findFirst({
    where: { name: "PRODUCTION_MANAGER" },
  });
  if (!role) {
    console.log(
      "[sync-role-permissions] PRODUCTION_MANAGER role not present; skipping.",
    );
    return;
  }

  const perms = await prisma.permission.findMany({
    where: { code: { in: PRODUCTION_MANAGER_PERMS } },
  });

  if (perms.length === 0) {
    console.log("[sync-role-permissions] Permissions table empty; skipping.");
    return;
  }

  const result = await prisma.rolePermission.createMany({
    data: perms.map((p) => ({ roleId: role.id, permissionId: p.id })),
    skipDuplicates: true,
  });

  console.log(
    `[sync-role-permissions] Verified PRODUCTION_MANAGER grants (${perms.length} target permissions, ${result.count} newly added).`,
  );
}

sync()
  .catch((err) => {
    console.error("[sync-role-permissions] Failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
