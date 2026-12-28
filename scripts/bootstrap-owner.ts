import { prisma } from '../apps/api/src/lib/prisma';
import { closeDbPool } from '../apps/api/src/lib/db';
import { hashPassword, validatePasswordComplexity } from '../apps/api/src/lib/password';
import { getPersonaPlaintextPassword } from '../apps/api/src/lib/credentials';

async function bootstrapOwner() {
  console.log('=== RIVERRIDGE SECURE OWNER BOOTSTRAP ===\n');

  const email = (process.env.BOOTSTRAP_OWNER_EMAIL || 'meera.patel@riverridge.internal').toLowerCase().trim();
  const password = process.env.BOOTSTRAP_OWNER_PASSWORD || getPersonaPlaintextPassword('OWNER');
  const fullName = process.env.BOOTSTRAP_OWNER_NAME || 'Meera Patel';
  const employeeCode = (process.env.BOOTSTRAP_OWNER_CODE || 'EMP-001').toUpperCase().trim();
  const department = 'Executive / Owner';

  // 1. Validate password complexity
  const complexity = validatePasswordComplexity(password);
  if (!complexity.valid) {
    throw new Error(`Password complexity failed: ${complexity.reason}`);
  }

  // 2. Hash password with Argon2id (m=65536, t=3, p=4)
  console.log('Generating Argon2id hash for owner credentials...');
  const passwordHash = await hashPassword(password);

  // 3. Ensure OWNER role exists and has all permissions
  let ownerRole = await prisma.role.findUnique({ where: { name: 'OWNER' } });
  if (!ownerRole) {
    ownerRole = await prisma.role.create({
      data: {
        name: 'OWNER',
        description: 'Complete unrestricted enterprise governance and administration',
        isSystemRole: true,
      },
    });
    console.log('Created OWNER system role.');
  }

  // Assign all available permissions to OWNER
  const allPermissions = await prisma.permission.findMany();
  for (const perm of allPermissions) {
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: {
          roleId: ownerRole.id,
          permissionId: perm.id,
        },
      },
      create: {
        roleId: ownerRole.id,
        permissionId: perm.id,
      },
      update: {},
    });
  }
  console.log(`Mapped all ${allPermissions.length} permissions to OWNER role.`);

  // 4. Upsert Owner worker account
  const existingWorker = await prisma.worker.findFirst({
    where: {
      OR: [{ email }, { employeeCode }],
    },
  });

  let workerId: string;
  if (existingWorker) {
    await prisma.worker.update({
      where: { id: existingWorker.id },
      data: {
        email,
        employeeCode,
        fullName,
        department,
        passwordHash,
        status: 'ACTIVE',
      },
    });
    workerId = existingWorker.id;
    console.log(`Updated existing owner worker account (${existingWorker.employeeCode}).`);
  } else {
    const created = await prisma.worker.create({
      data: {
        email,
        employeeCode,
        fullName,
        department,
        passwordHash,
        status: 'ACTIVE',
      },
    });
    workerId = created.id;
    console.log(`Created new owner worker account (${created.employeeCode}).`);
  }

  // Ensure worker is assigned OWNER role
  await prisma.workerRole.upsert({
    where: {
      workerId_roleId: {
        workerId,
        roleId: ownerRole.id,
      },
    },
    create: {
      workerId,
      roleId: ownerRole.id,
    },
    update: {},
  });
  console.log('Assigned OWNER role to worker.');

  // 5. Update other demo workers and demo customers with real Argon2id hash for testing
  const demoHash = await hashPassword('Riverridge@2026');
  const [updatedWorkers, updatedCustomers] = await Promise.all([
    prisma.worker.updateMany({
      where: { passwordHash: { startsWith: '$argon2id$v=19$m=65536,t=3,p=4$illustrative' } },
      data: { passwordHash: demoHash },
    }),
    prisma.customer.updateMany({
      where: { passwordHash: { startsWith: '$argon2id$v=19$m=65536,t=3,p=4$customer_demo_hash' } },
      data: { passwordHash: demoHash },
    }),
  ]);
  console.log(`Upgraded ${updatedWorkers.count} demo worker hashes and ${updatedCustomers.count} demo customer hashes to valid Argon2id.`);

  console.log('\n=== OWNER BOOTSTRAP COMPLETE ===');
  console.log(`Owner Identity: ${fullName} <${email}> [${employeeCode}]`);
  console.log(`Role: OWNER (Permissions: ${allPermissions.length})`);
  console.log('Status: ACTIVE (0 active sessions seeded)');

  await closeDbPool();
}

bootstrapOwner().catch((err) => {
  console.error('Bootstrap failed:', err);
  process.exit(1);
});
