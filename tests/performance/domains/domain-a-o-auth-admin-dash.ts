import request from 'supertest';
import { randomUUID } from 'node:crypto';
import type { Express } from 'express';
import { COOKIE_NAMES } from '@riverridge/configuration';
import { prisma } from '../../../apps/api/src/lib/prisma';
import { hashPassword } from '../../../apps/api/src/lib/password';
import { createCustomerSession, createWorkerSession } from '../../../apps/api/src/lib/session';
import { getPersonaPlaintextPassword } from '../../../apps/api/src/lib/credentials';
import {
  CompleteEndpointRecord,
  getCsrf,
  runMeasuredEndpoint,
} from '../benchmark-core';

export async function benchmarkDomainAuthAdminDash(
  app: Express,
  ownerCookie: string,
  beforeBaselines: Map<string, number>,
  progress: Record<string, CompleteEndpointRecord>,
  onBatchSave: () => void
): Promise<void> {
  const csrf = await getCsrf(app);
  const perms = await prisma.permission.findMany({ take: 4 });
  const permIds = perms.map((p) => p.id);
  const stdRole = await prisma.role.findFirstOrThrow();

  const createdWorkerIds: string[] = [];
  const createdRoleIds: string[] = [];
  const createdAlertIds: string[] = [];
  const createdCustomerIds: string[] = [];

  try {
    // 1. POST /api/v1/customer/auth/logout (n=5 via pre-created sessions)
    if (progress['POST /api/v1/customer/auth/logout']?.classification !== 'Successfully benchmarked') {
      const cust = await prisma.customer.findUniqueOrThrow({ where: { email: 'arjun.sharma@example.com' } });
      const custSessions = await Promise.all(
        Array.from({ length: 5 }, () => createCustomerSession(cust.id, '127.0.0.1', 'Bench'))
      );
      progress['POST /api/v1/customer/auth/logout'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/customer/auth/logout',
        module: 'customer/auth',
        scenario: 'Revoke active customer session on logout',
        authRole: 'CUSTOMER',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post('/api/v1/customer/auth/logout')
            .set('Cookie', `${COOKIE_NAMES.CUSTOMER_SESSION}=${custSessions[i].signedCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token);
          return {
            res,
            verifyDb: async () => {
              const s = await prisma.session.findUnique({ where: { sessionToken: custSessions[i].token } });
              return s?.isRevoked === true;
            },
          };
        },
      });
      onBatchSave();
    }

    // 2. POST /api/v1/worker/auth/logout (n=5 via pre-created sessions)
    if (progress['POST /api/v1/worker/auth/logout']?.classification !== 'Successfully benchmarked') {
      const owner = await prisma.worker.findUniqueOrThrow({ where: { employeeCode: 'EMP-001' } });
      const wrkSessions = await Promise.all(
        Array.from({ length: 5 }, () => createWorkerSession(owner.id, '127.0.0.1', 'Bench'))
      );
      progress['POST /api/v1/worker/auth/logout'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/worker/auth/logout',
        module: 'worker/auth',
        scenario: 'Revoke active worker session on logout',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post('/api/v1/worker/auth/logout')
            .set('Cookie', `${COOKIE_NAMES.WORKER_SESSION}=${wrkSessions[i].signedCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token);
          return {
            res,
            verifyDb: async () => {
              const s = await prisma.session.findUnique({ where: { sessionToken: wrkSessions[i].token } });
              return s?.isRevoked === true;
            },
          };
        },
      });
      onBatchSave();
    }

    // 3. POST /api/v1/worker/admin/workers (n=5)
    if (progress['POST /api/v1/worker/admin/workers']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/worker/admin/workers'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/worker/admin/workers',
        module: 'worker/admin',
        scenario: 'Provision new worker account with RBAC role',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 201,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const suf = randomUUID().slice(0, 6).toUpperCase();
          const res = await request(app)
            .post('/api/v1/worker/admin/workers')
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({
              employeeCode: `EMP-B${i}-${suf}`,
              email: `bench.w.${i}.${suf.toLowerCase()}@riverridge.internal`,
              fullName: `Bench Worker ${i}`,
              department: 'Quality',
              password: 'BenchWorker#2026!',
              roleIds: [stdRole.id],
            });
          const id = res.body?.data?.id as string | undefined;
          if (id) createdWorkerIds.push(id);
          return {
            res,
            verifyDb: async () => {
              if (!id) return false;
              const row = await prisma.worker.findUnique({ where: { id } });
              return row?.employeeCode === `EMP-B${i}-${suf}`;
            },
          };
        },
      });
      onBatchSave();
    }

    // Prepare 5 isolated temp workers for update/status/reset/revoke
    const pwdHash = await hashPassword('BenchTmp#2026!');
    const tempWorkers: string[] = [];
    for (let i = 0; i < 5; i++) {
      const suf = randomUUID().slice(0, 6).toUpperCase();
      const w = await prisma.worker.create({
        data: {
          employeeCode: `EMP-T${i}-${suf}`,
          email: `tmp.w.${i}.${suf.toLowerCase()}@riverridge.internal`,
          fullName: `Temp Worker ${i}`,
          department: 'Operations',
          passwordHash: pwdHash,
          status: 'ACTIVE',
          workerRoles: { create: [{ roleId: stdRole.id }] },
        },
      });
      tempWorkers.push(w.id);
      createdWorkerIds.push(w.id);
    }

    // 4. PATCH /api/v1/worker/admin/workers/:id
    if (progress['PATCH /api/v1/worker/admin/workers/:id']?.classification !== 'Successfully benchmarked') {
      progress['PATCH /api/v1/worker/admin/workers/:id'] = await runMeasuredEndpoint({
        method: 'PATCH',
        route: '/api/v1/worker/admin/workers/:id',
        module: 'worker/admin',
        scenario: 'Update worker department and full name',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const wId = tempWorkers[i];
          const res = await request(app)
            .patch(`/api/v1/worker/admin/workers/${wId}`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ fullName: `Updated Worker ${i}`, department: 'Merchandising' });
          return {
            res,
            verifyDb: async () => {
              const row = await prisma.worker.findUnique({ where: { id: wId } });
              return row?.department === 'Merchandising';
            },
          };
        },
      });
      onBatchSave();
    }

    // 5. PATCH /api/v1/worker/admin/workers/:id/status
    if (progress['PATCH /api/v1/worker/admin/workers/:id/status']?.classification !== 'Successfully benchmarked') {
      progress['PATCH /api/v1/worker/admin/workers/:id/status'] = await runMeasuredEndpoint({
        method: 'PATCH',
        route: '/api/v1/worker/admin/workers/:id/status',
        module: 'worker/admin',
        scenario: 'Suspend active worker account and revoke active sessions',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const wId = tempWorkers[i];
          const res = await request(app)
            .patch(`/api/v1/worker/admin/workers/${wId}/status`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ status: 'SUSPENDED' });
          return {
            res,
            verifyDb: async () => {
              const row = await prisma.worker.findUnique({ where: { id: wId } });
              return row?.status === 'SUSPENDED';
            },
          };
        },
      });
      onBatchSave();
    }

    // 6. POST /api/v1/worker/admin/workers/:id/reset-password
    if (progress['POST /api/v1/worker/admin/workers/:id/reset-password']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/worker/admin/workers/:id/reset-password'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/worker/admin/workers/:id/reset-password',
        module: 'worker/admin',
        scenario: 'Admin password reset for worker account',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const wId = tempWorkers[i];
          const res = await request(app)
            .post(`/api/v1/worker/admin/workers/${wId}/reset-password`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ newPassword: `ResetPass#${i}2026!` });
          return { res };
        },
      });
      onBatchSave();
    }

    // 7. POST /api/v1/worker/admin/workers/:id/revoke-sessions
    if (progress['POST /api/v1/worker/admin/workers/:id/revoke-sessions']?.classification !== 'Successfully benchmarked') {
      await Promise.all(tempWorkers.map((id) => createWorkerSession(id, '127.0.0.1', 'Bench')));
      progress['POST /api/v1/worker/admin/workers/:id/revoke-sessions'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/worker/admin/workers/:id/revoke-sessions',
        module: 'worker/admin',
        scenario: 'Force-revoke all active worker sessions',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const wId = tempWorkers[i];
          const res = await request(app)
            .post(`/api/v1/worker/admin/workers/${wId}/revoke-sessions`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token);
          return {
            res,
            verifyDb: async () => {
              const active = await prisma.session.count({ where: { workerId: wId, isRevoked: false } });
              return active === 0;
            },
          };
        },
      });
      onBatchSave();
    }

    // 8. POST /api/v1/worker/admin/roles
    const tempRoleIds: string[] = [];
    if (progress['POST /api/v1/worker/admin/roles']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/worker/admin/roles'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/worker/admin/roles',
        module: 'worker/admin',
        scenario: 'Create custom RBAC role with permissions',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 201,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const suf = randomUUID().slice(0, 6).toUpperCase();
          const res = await request(app)
            .post('/api/v1/worker/admin/roles')
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({
              name: `BENCH_ROLE_${i}_${suf}`,
              description: 'Performance benchmark custom role',
              permissionIds: permIds.slice(0, 2),
            });
          const id = res.body?.data?.id as string | undefined;
          if (id) {
            tempRoleIds.push(id);
            createdRoleIds.push(id);
          }
          return {
            res,
            verifyDb: async () => !!(id && (await prisma.role.findUnique({ where: { id } }))),
          };
        },
      });
      onBatchSave();
    }

    while (tempRoleIds.length < 5) {
      const r = await prisma.role.create({
        data: { name: `BENCH_R_${randomUUID().slice(0, 6).toUpperCase()}`, description: 'Temp role' },
      });
      tempRoleIds.push(r.id);
      createdRoleIds.push(r.id);
    }

    // 9. PATCH /api/v1/worker/admin/roles/:id
    if (progress['PATCH /api/v1/worker/admin/roles/:id']?.classification !== 'Successfully benchmarked') {
      progress['PATCH /api/v1/worker/admin/roles/:id'] = await runMeasuredEndpoint({
        method: 'PATCH',
        route: '/api/v1/worker/admin/roles/:id',
        module: 'worker/admin',
        scenario: 'Update custom RBAC role metadata',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const rId = tempRoleIds[i];
          const res = await request(app)
            .patch(`/api/v1/worker/admin/roles/${rId}`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ description: `Updated role desc ${i}` });
          return {
            res,
            verifyDb: async () => {
              const row = await prisma.role.findUnique({ where: { id: rId } });
              return row?.description === `Updated role desc ${i}`;
            },
          };
        },
      });
      onBatchSave();
    }

    // 10. PUT /api/v1/worker/admin/roles/:id/permissions
    if (progress['PUT /api/v1/worker/admin/roles/:id/permissions']?.classification !== 'Successfully benchmarked') {
      progress['PUT /api/v1/worker/admin/roles/:id/permissions'] = await runMeasuredEndpoint({
        method: 'PUT',
        route: '/api/v1/worker/admin/roles/:id/permissions',
        module: 'worker/admin',
        scenario: 'Replace custom role permissions and bump role updatedAt version',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        optimisationNote: 'Role-versioned RBAC cache invalidation + session revocation',
        execIteration: async (i) => {
          const rId = tempRoleIds[i];
          const res = await request(app)
            .put(`/api/v1/worker/admin/roles/${rId}/permissions`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ permissionIds: permIds.slice(0, 3) });
          return {
            res,
            verifyDb: async () => (await prisma.rolePermission.count({ where: { roleId: rId } })) === 3,
          };
        },
      });
      onBatchSave();
    }

    // 11. POST /api/v1/worker/dashboard/alerts/:id/acknowledge
    if (progress['POST /api/v1/worker/dashboard/alerts/:id/acknowledge']?.classification !== 'Successfully benchmarked') {
      const alerts = await Promise.all(
        Array.from({ length: 5 }, (_, i) =>
          prisma.operationalAlert.create({
            data: {
              alertType: 'LOW_STOCK',
              severity: 'WARNING',
              title: `Perf Alert ${i}`,
              message: `Perf test alert ${i}`,
              isRead: false,
            },
          })
        )
      );
      createdAlertIds.push(...alerts.map((a) => a.id));
      progress['POST /api/v1/worker/dashboard/alerts/:id/acknowledge'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/worker/dashboard/alerts/:id/acknowledge',
        module: 'worker/dashboard',
        scenario: 'Acknowledge operational alert and record audit event',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const alertId = alerts[i].id;
          const res = await request(app)
            .post(`/api/v1/worker/dashboard/alerts/${alertId}/acknowledge`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token);
          return {
            res,
            verifyDb: async () => {
              const a = await prisma.operationalAlert.findUnique({ where: { id: alertId } });
              return a?.isRead === true;
            },
          };
        },
      });
      onBatchSave();
    }
  } finally {
    // Cleanup temporary workers, roles, alerts, sessions
    if (createdWorkerIds.length > 0) {
      await prisma.session.deleteMany({ where: { workerId: { in: createdWorkerIds } } });
      await prisma.workerRole.deleteMany({ where: { workerId: { in: createdWorkerIds } } });
      await prisma.worker.deleteMany({ where: { id: { in: createdWorkerIds } } });
    }
    if (createdRoleIds.length > 0) {
      await prisma.rolePermission.deleteMany({ where: { roleId: { in: createdRoleIds } } });
      await prisma.role.deleteMany({ where: { id: { in: createdRoleIds } } });
    }
    if (createdAlertIds.length > 0) {
      await prisma.operationalAlert.deleteMany({ where: { id: { in: createdAlertIds } } });
    }
    if (createdCustomerIds.length > 0) {
      await prisma.session.deleteMany({ where: { customerId: { in: createdCustomerIds } } });
      await prisma.customer.deleteMany({ where: { id: { in: createdCustomerIds } } });
    }
  }
}

export async function benchmarkRateLimitedAuthEndpoints(
  app: Express,
  beforeBaselines: Map<string, number>,
  progress: Record<string, CompleteEndpointRecord>,
  onBatchSave: () => void,
  windowBatch: 1 | 2 | 3
): Promise<void> {
  const csrf = await getCsrf(app);
  const suf = randomUUID().slice(0, 6).toLowerCase();
  const createdCustomerIds: string[] = [];

  try {
    if (windowBatch === 1) {
      // Window 1: 5x register + 5x customer login = 10 auth requests (exact 10 req/min limit!)
      if (progress['POST /api/v1/customer/auth/register']?.classification !== 'Successfully benchmarked') {
        progress['POST /api/v1/customer/auth/register'] = await runMeasuredEndpoint({
          method: 'POST',
          route: '/api/v1/customer/auth/register',
          module: 'customer/auth',
          scenario: 'Register new customer account + bcrypt hash + create session',
          authRole: 'PUBLIC',
          expectedStatus: 201,
          sampleSize: 5,
          beforeBaselines,
          execIteration: async (i) => {
            const email = `perf.reg.${suf}.${i}@riverridge.in`;
            const res = await request(app)
              .post('/api/v1/customer/auth/register')
              .set('Cookie', csrf.cookie)
              .set('X-CSRF-Token', csrf.token)
              .send({
                email,
                password: 'PerfCustomer#2026!',
                firstName: 'Perf',
                lastName: `User${i}`,
                phone: `987654321${i}`,
              });
            const id = res.body?.data?.id as string | undefined;
            if (id) createdCustomerIds.push(id);
            return {
              res,
              verifyDb: async () => !!(id && (await prisma.customer.findUnique({ where: { id } }))),
            };
          },
        });
        onBatchSave();
      }

      if (progress['POST /api/v1/customer/auth/login']?.classification !== 'Successfully benchmarked') {
        progress['POST /api/v1/customer/auth/login'] = await runMeasuredEndpoint({
          method: 'POST',
          route: '/api/v1/customer/auth/login',
          module: 'customer/auth',
          scenario: 'Authenticate customer credentials via bcrypt and issue signed session',
          authRole: 'PUBLIC',
          expectedStatus: 200,
          sampleSize: 5,
          beforeBaselines,
          execIteration: async () => {
            const res = await request(app)
              .post('/api/v1/customer/auth/login')
              .set('Cookie', csrf.cookie)
              .set('X-CSRF-Token', csrf.token)
              .send({ email: 'arjun.sharma@example.com', password: getPersonaPlaintextPassword('CUSTOMER') });
            return { res };
          },
        });
        onBatchSave();
      }
    } else if (windowBatch === 2) {
      // Window 2: 5x worker login + 5x customer password change = 10 auth requests
      if (progress['POST /api/v1/worker/auth/login']?.classification !== 'Successfully benchmarked') {
        progress['POST /api/v1/worker/auth/login'] = await runMeasuredEndpoint({
          method: 'POST',
          route: '/api/v1/worker/auth/login',
          module: 'worker/auth',
          scenario: 'Authenticate worker credentials via bcrypt and issue signed session',
          authRole: 'PUBLIC',
          expectedStatus: 200,
          sampleSize: 5,
          beforeBaselines,
          execIteration: async () => {
            const res = await request(app)
              .post('/api/v1/worker/auth/login')
              .set('Cookie', csrf.cookie)
              .set('X-CSRF-Token', csrf.token)
              .send({ identifier: 'EMP-001', password: getPersonaPlaintextPassword('OWNER') });
            return { res };
          },
        });
        onBatchSave();
      }

      if (progress['POST /api/v1/customer/auth/password']?.classification !== 'Successfully benchmarked') {
        // Prepare 5 isolated customers with known password outside timing loop
        const oldPass = 'BenchPass123!';
        const pwdHash = await hashPassword(oldPass);
        const sessions: string[] = [];
        for (let i = 0; i < 5; i++) {
          const c = await prisma.customer.create({
            data: {
              email: `perf.pwd.${suf}.${i}@riverridge.in`,
              passwordHash: pwdHash,
              firstName: 'Pwd',
              lastName: `Tester${i}`,
              status: 'ACTIVE',
              isVerified: true,
            },
          });
          createdCustomerIds.push(c.id);
          const s = await createCustomerSession(c.id, '127.0.0.1', 'Bench');
          sessions.push(`${COOKIE_NAMES.CUSTOMER_SESSION}=${s.signedCookie}`);
        }

        progress['POST /api/v1/customer/auth/password'] = await runMeasuredEndpoint({
          method: 'POST',
          route: '/api/v1/customer/auth/password',
          module: 'customer/auth',
          scenario: 'Verify current password, update hash, and revoke other customer sessions',
          authRole: 'CUSTOMER (isolated)',
          expectedStatus: 200,
          sampleSize: 5,
          beforeBaselines,
          execIteration: async (i) => {
            const res = await request(app)
              .post('/api/v1/customer/auth/password')
              .set('Cookie', `${sessions[i]}; ${csrf.cookie}`)
              .set('X-CSRF-Token', csrf.token)
              .send({ currentPassword: oldPass, newPassword: 'NewBenchPass456!' });
            return { res };
          },
        });
        onBatchSave();
      }
    } else if (windowBatch === 3) {
      // Window 3: 5x worker password change = 5 auth requests
      if (progress['POST /api/v1/worker/auth/password']?.classification !== 'Successfully benchmarked') {
        const oldPass = 'WorkerOld123!';
        const pwdHash = await hashPassword(oldPass);
        const stdRole = await prisma.role.findFirstOrThrow();
        const tmpWorkerIds: string[] = [];
        const sessions: string[] = [];
        for (let i = 0; i < 5; i++) {
          const w = await prisma.worker.create({
            data: {
              employeeCode: `EMP-PW${i}-${suf.toUpperCase()}`,
              email: `perf.wpw.${suf}.${i}@riverridge.internal`,
              fullName: `Pwd Worker ${i}`,
              department: 'Ops',
              passwordHash: pwdHash,
              status: 'ACTIVE',
              workerRoles: { create: [{ roleId: stdRole.id }] },
            },
          });
          tmpWorkerIds.push(w.id);
          const s = await createWorkerSession(w.id, '127.0.0.1', 'Bench');
          sessions.push(`${COOKIE_NAMES.WORKER_SESSION}=${s.signedCookie}`);
        }

        try {
          progress['POST /api/v1/worker/auth/password'] = await runMeasuredEndpoint({
            method: 'POST',
            route: '/api/v1/worker/auth/password',
            module: 'worker/auth',
            scenario: 'Verify worker password, update hash, and enforce session hygiene',
            authRole: 'WORKER (isolated)',
            expectedStatus: 200,
            sampleSize: 5,
            beforeBaselines,
            execIteration: async (i) => {
              const res = await request(app)
                .post('/api/v1/worker/auth/password')
                .set('Cookie', `${sessions[i]}; ${csrf.cookie}`)
                .set('X-CSRF-Token', csrf.token)
                .send({ currentPassword: oldPass, newPassword: 'WorkerNew456!' });
              return { res };
            },
          });
          onBatchSave();
        } finally {
          await prisma.session.deleteMany({ where: { workerId: { in: tmpWorkerIds } } });
          await prisma.workerRole.deleteMany({ where: { workerId: { in: tmpWorkerIds } } });
          await prisma.worker.deleteMany({ where: { id: { in: tmpWorkerIds } } });
        }
      }
    }
  } finally {
    if (createdCustomerIds.length > 0) {
      await prisma.session.deleteMany({ where: { customerId: { in: createdCustomerIds } } });
      await prisma.customer.deleteMany({ where: { id: { in: createdCustomerIds } } });
    }
  }
}
