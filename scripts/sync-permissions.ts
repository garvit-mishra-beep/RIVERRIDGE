import { prisma } from '../apps/api/src/lib/prisma';
import { closeDbPool } from '../apps/api/src/lib/db';

async function main() {
  const newPerms = [
    { code: 'WORKERS_MANAGE', name: 'WORKERS MANAGE', module: 'ADMIN', description: 'Provision, edit, and deactivate internal worker accounts.' },
    { code: 'ROLES_MANAGE', name: 'ROLES MANAGE', module: 'ADMIN', description: 'Configure roles and assign fine-grained permissions.' },
    { code: 'DASHBOARD_VIEW', name: 'DASHBOARD VIEW', module: 'DASHBOARD', description: 'View executive and operational dashboard telemetry.' },
    { code: 'DEMO_RESET', name: 'DEMO RESET', module: 'ADMIN', description: 'Execute protected database reset.' }
  ];

  for (const p of newPerms) {
    const existing = await prisma.permission.findUnique({ where: { code: p.code } });
    if (!existing) {
      const created = await prisma.permission.create({ data: p });
      console.log('Created permission:', created.code);
    }
  }

  const ownerRole = await prisma.role.findUnique({ where: { name: 'OWNER' } });
  if (ownerRole) {
    const allPerms = await prisma.permission.findMany();
    for (const p of allPerms) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: ownerRole.id, permissionId: p.id } },
        create: { roleId: ownerRole.id, permissionId: p.id },
        update: {}
      });
    }
    console.log(`Updated OWNER role with all ${allPerms.length} permissions.`);
  }

  await closeDbPool();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
