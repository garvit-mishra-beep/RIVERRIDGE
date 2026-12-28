import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { spawn, ChildProcessWithoutNullStreams } from 'node:child_process';
import path from 'node:path';
import { prisma } from '../../apps/api/src/lib/prisma';
import { hashPassword } from '../../apps/api/src/lib/password';
import {
  createWorkerSession,
  createCustomerSession,
  validateSession,
  revokeSession,
  WORKER_IDLE_TTL_MS,
  CUSTOMER_ABSOLUTE_MAX_TTL_MS,
} from '../../apps/api/src/lib/session';

interface ProbeResponse {
  id: number;
  ok: boolean;
  valid?: boolean;
  workerId?: string | null;
  permissions?: string[];
  roles?: string[];
  customerId?: string | null;
  error?: string;
}

class CrossProcessProbe {
  private proc: ChildProcessWithoutNullStreams;
  private reqId = 1;
  private pending = new Map<number, (val: ProbeResponse) => void>();
  private buffer = '';

  constructor(private readonly readyPromise: Promise<void>, proc: ChildProcessWithoutNullStreams) {
    this.proc = proc;
    this.proc.stdout.on('data', (chunk: Buffer) => {
      this.buffer += chunk.toString('utf8');
      const lines = this.buffer.split('\n');
      this.buffer = lines.pop() ?? '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          const msg = JSON.parse(trimmed) as ProbeResponse & { ready?: boolean };
          if (msg.ready) continue;
          const resolver = this.pending.get(msg.id);
          if (resolver) {
            this.pending.delete(msg.id);
            resolver(msg);
          }
        } catch {
          // Ignore non-JSON log lines
        }
      }
    });
  }

  static async spawn(): Promise<CrossProcessProbe> {
    const repoRoot = path.resolve(__dirname, '../..');
    const daemonPath = path.resolve(__dirname, 'helpers/session-probe-daemon.ts');
    const tsxBin = path.resolve(
      repoRoot,
      process.platform === 'win32' ? 'apps/api/node_modules/.bin/tsx.cmd' : 'apps/api/node_modules/.bin/tsx'
    );

    const proc = spawn(tsxBin, [daemonPath], {
      cwd: path.resolve(repoRoot, 'apps/api'),
      shell: process.platform === 'win32',
      env: { ...process.env },
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stderrBuf = '';
    proc.stderr.on('data', (c: Buffer) => {
      stderrBuf += c.toString('utf8');
    });

    const readyPromise = new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(new Error(`Cross-process probe startup timed out. stderr=${stderrBuf}`)),
        15000
      );
      const onData = (chunk: Buffer) => {
        const text = chunk.toString('utf8');
        if (text.includes('"ready":true')) {
          clearTimeout(timeout);
          proc.stdout.off('data', onData);
          resolve();
        }
      };
      proc.stdout.on('data', onData);
      proc.once('error', (err) => {
        clearTimeout(timeout);
        reject(err);
      });
    });

    const probe = new CrossProcessProbe(readyPromise, proc);
    await readyPromise;
    return probe;
  }

  async validate(cookie: string, audience: 'WORKER' | 'CUSTOMER' = 'WORKER'): Promise<ProbeResponse> {
    const id = this.reqId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Probe validate timed out for id=${id}`));
      }, 10000);
      this.pending.set(id, (res) => {
        clearTimeout(timer);
        resolve(res);
      });
      this.proc.stdin.write(`${JSON.stringify({ id, action: 'validate', cookie, audience })}\n`);
    });
  }

  async close(): Promise<void> {
    try {
      const id = this.reqId++;
      await new Promise<void>((resolve) => {
        const t = setTimeout(() => resolve(), 2000);
        this.pending.set(id, () => {
          clearTimeout(t);
          resolve();
        });
        this.proc.stdin.write(`${JSON.stringify({ id, action: 'exit' })}\n`);
      });
    } finally {
      if (!this.proc.killed) this.proc.kill();
    }
  }
}

describe('Phase 18.1 — Cross-Process RBAC Cache & Session Semantics Verification', () => {
  let probe: CrossProcessProbe;
  let customerId = '';
  let workerId = '';
  let role1Id = '';
  let role2Id = '';
  let permACode = '';
  let permBCode = '';
  let permCCode = '';
  let permAId = '';
  let permBId = '';
  let permCId = '';

  beforeAll(async () => {
    const suf = Date.now();
    const customer = await prisma.customer.findFirstOrThrow({ where: { email: 'arjun.sharma@example.com' } });
    customerId = customer.id;

    const perms = await prisma.permission.findMany({ take: 3, orderBy: { code: 'asc' } });
    permAId = perms[0].id;
    permACode = perms[0].code;
    permBId = perms[1].id;
    permBCode = perms[1].code;
    permCCode = perms[2].code;
    permCId = perms[2].id;

    const role1 = await prisma.role.create({
      data: {
        name: `P18_1_XPROC_R1_${suf}`,
        description: 'Cross-process RBAC cache test role 1',
        isSystemRole: false,
        rolePermissions: { create: [{ permissionId: permAId }] },
      },
    });
    role1Id = role1.id;

    const role2 = await prisma.role.create({
      data: {
        name: `P18_1_XPROC_R2_${suf}`,
        description: 'Cross-process RBAC cache test role 2',
        isSystemRole: false,
        rolePermissions: { create: [{ permissionId: permCId }] },
      },
    });
    role2Id = role2.id;

    const passwordHash = await hashPassword('CrossProc!2026');
    const tempWorker = await prisma.worker.create({
      data: {
        employeeCode: `EMP-XP-${suf}`,
        email: `xproc-${suf}@riverridge.local`,
        passwordHash,
        fullName: 'Cross Process Cache Tester',
        department: 'ENGINEERING',
        status: 'ACTIVE',
        workerRoles: { create: [{ roleId: role1Id }] },
      },
    });
    workerId = tempWorker.id;

    probe = await CrossProcessProbe.spawn();
  }, 30000);

  afterAll(async () => {
    if (probe) await probe.close();
    if (workerId) {
      await prisma.session.deleteMany({ where: { workerId } });
      await prisma.workerRole.deleteMany({ where: { workerId } });
      await prisma.worker.deleteMany({ where: { id: workerId } });
    }
    if (role1Id) {
      await prisma.rolePermission.deleteMany({ where: { roleId: role1Id } });
      await prisma.role.deleteMany({ where: { id: role1Id } });
    }
    if (role2Id) {
      await prisma.rolePermission.deleteMany({ where: { roleId: role2Id } });
      await prisma.role.deleteMany({ where: { id: role2Id } });
    }
  });

  it('enforces customer-worker session audience isolation across processes', async () => {
    const custSess = await createCustomerSession(customerId);
    const wrkSess = await createWorkerSession(workerId);

    const crossCust = await probe.validate(custSess.signedCookie, 'WORKER');
    const crossWrk = await probe.validate(wrkSess.signedCookie, 'CUSTOMER');
    expect(crossCust.valid).toBe(false);
    expect(crossWrk.valid).toBe(false);

    const okCust = await probe.validate(custSess.signedCookie, 'CUSTOMER');
    const okWrk = await probe.validate(wrkSess.signedCookie, 'WORKER');
    expect(okCust.valid).toBe(true);
    expect(okCust.customerId).toBe(customerId);
    expect(okWrk.valid).toBe(true);
    expect(okWrk.workerId).toBe(workerId);

    await revokeSession(custSess.signedCookie, 'CUSTOMER');
    await revokeSession(wrkSess.signedCookie, 'WORKER');
  });

  it('reflects cross-process permission addition and removal immediately in separate V8 cache without TTL wait', async () => {
    const wrkSess = await createWorkerSession(workerId);

    // 1. Warm isolated Process B in-memory cache with role1 -> [permA]
    const warm = await probe.validate(wrkSess.signedCookie, 'WORKER');
    expect(warm.valid).toBe(true);
    expect(warm.permissions).toContain(permACode);
    expect(warm.permissions).not.toContain(permBCode);

    // 2. Permission ADDITION in Process A (direct DB transaction advancing role.updatedAt, NO in-process cache call in Process B)
    await prisma.$transaction([
      prisma.rolePermission.create({ data: { roleId: role1Id, permissionId: permBId } }),
      prisma.role.update({ where: { id: role1Id }, data: { updatedAt: new Date(Date.now() + 1500) } }),
    ]);

    const afterAdd = await probe.validate(wrkSess.signedCookie, 'WORKER');
    expect(afterAdd.valid).toBe(true);
    expect(afterAdd.permissions).toContain(permACode);
    expect(afterAdd.permissions).toContain(permBCode);

    // 3. Permission REMOVAL in Process A (direct DB delete + advancing role.updatedAt)
    await prisma.$transaction([
      prisma.rolePermission.deleteMany({ where: { roleId: role1Id, permissionId: permBId } }),
      prisma.role.update({ where: { id: role1Id }, data: { updatedAt: new Date(Date.now() + 3000) } }),
    ]);

    const afterRemove = await probe.validate(wrkSess.signedCookie, 'WORKER');
    expect(afterRemove.valid).toBe(true);
    expect(afterRemove.permissions).toContain(permACode);
    expect(afterRemove.permissions).not.toContain(permBCode);

    await revokeSession(wrkSess.signedCookie, 'WORKER');
  });

  it('reflects cross-process role reassignment, worker deactivation, session revocation, and expiration immediately', async () => {
    const wrkSess = await createWorkerSession(workerId);

    // Warm Process B cache
    const initial = await probe.validate(wrkSess.signedCookie, 'WORKER');
    expect(initial.permissions).toEqual([permACode]);

    // 4. Role REASSIGNMENT in DB (role1 -> role2 which holds permC)
    await prisma.$transaction([
      prisma.workerRole.deleteMany({ where: { workerId } }),
      prisma.workerRole.create({ data: { workerId, roleId: role2Id } }),
    ]);

    const afterReassign = await probe.validate(wrkSess.signedCookie, 'WORKER');
    expect(afterReassign.valid).toBe(true);
    expect(afterReassign.permissions).toEqual([permCCode]);

    // Restore role1 for isolation before next assertions
    await prisma.$transaction([
      prisma.workerRole.deleteMany({ where: { workerId } }),
      prisma.workerRole.create({ data: { workerId, roleId: role1Id } }),
    ]);

    // 5. Worker DEACTIVATION in Process A (Process B already cached role1 & worker!)
    await prisma.worker.update({ where: { id: workerId }, data: { status: 'INACTIVE' } });
    const afterDeactivate = await probe.validate(wrkSess.signedCookie, 'WORKER');
    expect(afterDeactivate.valid).toBe(false);

    // Reactivate worker and confirm session becomes valid again before testing revocation & expiration
    await prisma.worker.update({ where: { id: workerId }, data: { status: 'ACTIVE' } });
    const afterReactivate = await probe.validate(wrkSess.signedCookie, 'WORKER');
    expect(afterReactivate.valid).toBe(true);

    // 6. Session REVOCATION in Process A (Process B validates same signed cookie -> rejected)
    await revokeSession(wrkSess.signedCookie, 'WORKER');
    const afterRevoke = await probe.validate(wrkSess.signedCookie, 'WORKER');
    expect(afterRevoke.valid).toBe(false);

    // 7. Session EXPIRATION (expiresAt in past, tested on fresh session inside Process B)
    const expSess = await createWorkerSession(workerId);
    const expWarm = await probe.validate(expSess.signedCookie, 'WORKER');
    expect(expWarm.valid).toBe(true);

    await prisma.session.update({
      where: { sessionToken: expSess.token },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const afterExpire = await probe.validate(expSess.signedCookie, 'WORKER');
    expect(afterExpire.valid).toBe(false);

    await revokeSession(expSess.signedCookie, 'WORKER');
  });

  it('converges deterministically under concurrent cross-process permission updates', async () => {
    const wrkSess = await createWorkerSession(workerId);
    await probe.validate(wrkSess.signedCookie, 'WORKER');

    const baseTs = Date.now() + 5000;
    // Sequential versioned transactions interleaved with concurrent reads in isolated Process B
    const writeSequence = async () => {
      await prisma.$transaction([
        prisma.rolePermission.createMany({
          data: [
            { roleId: role1Id, permissionId: permBId },
            { roleId: role1Id, permissionId: permCId },
          ],
          skipDuplicates: true,
        }),
        prisma.role.update({ where: { id: role1Id }, data: { updatedAt: new Date(baseTs) } }),
      ]);
      await prisma.$transaction([
        prisma.rolePermission.deleteMany({ where: { roleId: role1Id, permissionId: permCId } }),
        prisma.role.update({ where: { id: role1Id }, data: { updatedAt: new Date(baseTs + 1000) } }),
      ]);
    };

    const readBurst = Promise.all([
      probe.validate(wrkSess.signedCookie, 'WORKER'),
      probe.validate(wrkSess.signedCookie, 'WORKER'),
      probe.validate(wrkSess.signedCookie, 'WORKER'),
    ]);

    await Promise.all([writeSequence(), readBurst]);

    const finalRead = await probe.validate(wrkSess.signedCookie, 'WORKER');
    expect(finalRead.valid).toBe(true);
    expect(finalRead.permissions?.sort()).toEqual([permACode, permBCode].sort());

    // Restore clean role1 -> [permA]
    await prisma.$transaction([
      prisma.rolePermission.deleteMany({ where: { roleId: role1Id, permissionId: permBId } }),
      prisma.role.update({ where: { id: role1Id }, data: { updatedAt: new Date(baseTs + 2000) } }),
    ]);
    await revokeSession(wrkSess.signedCookie, 'WORKER');
  });

  it('verifies 60s SESSION_TOUCH_INTERVAL_MS throttling preserves idle & absolute expiration enforcement', async () => {
    const wrkSess = await createWorkerSession(workerId);

    // 1. Within 60s throttle window (< 60_000ms): must NOT perform redundant DB updatedAt writes
    const row1 = await prisma.session.findUniqueOrThrow({ where: { sessionToken: wrkSess.token } });
    const v1 = await validateSession(wrkSess.signedCookie, 'WORKER');
    expect(v1?.worker?.id).toBe(workerId);
    const row2 = await prisma.session.findUniqueOrThrow({ where: { sessionToken: wrkSess.token } });
    expect(row2.updatedAt.getTime()).toBe(row1.updatedAt.getTime());

    // Even at 40s ago (still inside 60s window), skip write
    const fortySecAgo = new Date(Date.now() - 40_000);
    await prisma.session.update({
      where: { sessionToken: wrkSess.token },
      data: { updatedAt: fortySecAgo },
    });
    await validateSession(wrkSess.signedCookie, 'WORKER');
    const row40 = await prisma.session.findUniqueOrThrow({ where: { sessionToken: wrkSess.token } });
    expect(row40.updatedAt.getTime()).toBe(fortySecAgo.getTime());

    // 2. Past 60s threshold (70s ago < WORKER_IDLE_TTL_MS): MUST touch updatedAt
    const seventySecAgo = new Date(Date.now() - 70_000);
    await prisma.session.update({
      where: { sessionToken: wrkSess.token },
      data: { updatedAt: seventySecAgo },
    });
    const v2 = await validateSession(wrkSess.signedCookie, 'WORKER');
    expect(v2?.worker?.id).toBe(workerId);
    const row3 = await prisma.session.findUniqueOrThrow({ where: { sessionToken: wrkSess.token } });
    expect(row3.updatedAt.getTime()).toBeGreaterThan(seventySecAgo.getTime());

    // 3. Idle elapsed > WORKER_IDLE_TTL_MS: MUST immediately reject and revoke regardless of expiresAt
    await prisma.session.update({
      where: { sessionToken: wrkSess.token },
      data: { updatedAt: new Date(Date.now() - WORKER_IDLE_TTL_MS - 5000) },
    });
    const expiredIdle = await validateSession(wrkSess.signedCookie, 'WORKER');
    expect(expiredIdle).toBeNull();
    const row4 = await prisma.session.findUniqueOrThrow({ where: { sessionToken: wrkSess.token } });
    expect(row4.isRevoked).toBe(true);

    // 4. Customer absolute max TTL still rejects immediately inside touch window
    const custSess = await createCustomerSession(customerId);
    await prisma.session.update({
      where: { sessionToken: custSess.token },
      data: { createdAt: new Date(Date.now() - CUSTOMER_ABSOLUTE_MAX_TTL_MS - 5000) },
    });
    expect(await validateSession(custSess.signedCookie, 'CUSTOMER')).toBeNull();
    await prisma.session.deleteMany({ where: { sessionToken: custSess.token } });
  });
});
