import { prisma } from '../apps/api/src/lib/prisma';
import { closeDbPool } from '../apps/api/src/lib/db';

async function main() {
  console.log('=== PHASE 5 ENTRY VERIFICATION ===\n');

  // 1. Database Connection & Port Verification
  const dbUrl = process.env.DATABASE_URL || '';
  const sanitizedUrl = dbUrl.replace(/:([^:@]+)@/, ':***@');
  console.log(`Database URL: ${sanitizedUrl}`);

  // Query PostgreSQL version and connection info
  const [versionResult, dbNameResult] = await Promise.all([
    prisma.$queryRaw<{ version: string }[]>`SELECT version()`,
    prisma.$queryRaw<{ current_database: string; inet_server_port: number }[]>`SELECT current_database(), inet_server_port()`,
  ]);
  console.log(`PostgreSQL Version: ${versionResult[0]?.version?.split(' on ')[0]}`);
  console.log(`Current Database: ${dbNameResult[0]?.current_database}`);
  console.log(`Server Port: ${dbNameResult[0]?.inet_server_port}\n`);

  // 2. Identity Counts
  const [
    customersCount,
    workersCount,
    rolesCount,
    permissionsCount,
    workerRolesCount,
    rolePermissionsCount,
    sessionsCount,
    auditLogsCount,
  ] = await Promise.all([
    prisma.customer.count(),
    prisma.worker.count(),
    prisma.role.count(),
    prisma.permission.count(),
    prisma.workerRole.count(),
    prisma.rolePermission.count(),
    prisma.session.count(),
    prisma.auditLog.count(),
  ]);

  console.log('--- Identity & Access Model Counts ---');
  console.log(`Customers: ${customersCount}`);
  console.log(`Workers: ${workersCount}`);
  console.log(`Roles: ${rolesCount}`);
  console.log(`Permissions: ${permissionsCount}`);
  console.log(`WorkerRole Assignments: ${workerRolesCount}`);
  console.log(`RolePermission Assignments: ${rolePermissionsCount}`);
  console.log(`Active Sessions: ${sessionsCount}`);
  console.log(`Audit Logs: ${auditLogsCount}\n`);

  // 3. Inspect Roles and Permissions
  const roles = await prisma.role.findMany({
    include: {
      _count: {
        select: {
          workerRoles: true,
          rolePermissions: true,
        },
      },
    },
  });
  console.log('--- Roles Summary ---');
  roles.forEach((r) => {
    console.log(`Role: ${r.name.padEnd(22)} | System: ${r.isSystemRole ? 'YES' : 'NO '} | Workers: ${r._count.workerRoles.toString().padStart(2)} | Permissions: ${r._count.rolePermissions.toString().padStart(2)}`);
  });

  // 4. Sample Workers & Roles
  const sampleWorkers = await prisma.worker.findMany({
    take: 5,
    include: {
      workerRoles: {
        include: {
          role: true,
        },
      },
    },
  });
  console.log('\n--- Sample Workers ---');
  sampleWorkers.forEach((w) => {
    const rolesList = w.workerRoles.map((wr) => wr.role.name).join(', ') || 'NONE';
    console.log(`Worker: ${w.employeeCode.padEnd(10)} | ${w.fullName.padEnd(20)} | Dept: ${w.department.padEnd(12)} | Roles: ${rolesList} | Hash Prefix: ${w.passwordHash.substring(0, 20)}...`);
  });

  // 5. Sample Customers
  const sampleCustomers = await prisma.customer.findMany({
    take: 3,
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      status: true,
      passwordHash: true,
    },
  });
  console.log('\n--- Sample Customers ---');
  sampleCustomers.forEach((c) => {
    console.log(`Customer: ${c.email.padEnd(30)} | Name: ${c.firstName} ${c.lastName} | Status: ${c.status} | Hash Prefix: ${c.passwordHash.substring(0, 20)}...`);
  });

  // 6. Catalogue Persistence Check
  const [productsCount, mediaCount, collectionProductsCount, sizeGuidesCount] = await Promise.all([
    prisma.product.count(),
    prisma.productMedia.count(),
    prisma.collectionProduct.count(),
    prisma.sizeGuide.count(),
  ]);
  console.log('\n--- Catalogue Persistence (Phase 04 Integrity) ---');
  console.log(`Products: ${productsCount}`);
  console.log(`Product Media: ${mediaCount}`);
  console.log(`Collection Products: ${collectionProductsCount}`);
  console.log(`Size Guides: ${sizeGuidesCount}`);

  await closeDbPool();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
