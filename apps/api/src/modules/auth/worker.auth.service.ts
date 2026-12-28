import { prisma } from '../../lib/prisma';
import { hashPassword, verifyPassword, validatePasswordComplexity } from '../../lib/password';
import {
  createWorkerSession,
  revokeSession,
  revokeAllUserSessions,
} from '../../lib/session';
import { recordAuditEvent } from '../../lib/audit';
import { WorkerLoginInput, PasswordChangeInput } from '@riverridge/validation';
import { AuthenticatedWorkerResponse } from '@riverridge/shared-types';

export class WorkerAuthService {
  /**
   * Authenticates an internal worker via email or employee code.
   */
  async login(
    input: WorkerLoginInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<{
    worker: AuthenticatedWorkerResponse;
    signedCookie: string;
    expiresAt: Date;
  }> {
    const identifier = (input.identifier || input.email || '').trim();

    // Query worker by email or employeeCode
    const worker = await prisma.worker.findFirst({
      where: {
        OR: [
          { email: identifier.toLowerCase() },
          { employeeCode: identifier.toUpperCase() },
        ],
      },
      include: {
        workerRoles: {
          include: {
            role: {
              include: {
                rolePermissions: {
                  include: {
                    permission: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!worker) {
      await recordAuditEvent({
        actorType: 'WORKER',
        action: 'WORKER_LOGIN_FAILED',
        resourceType: 'Worker',
        resourceId: 'UNKNOWN',
        ipAddress,
        userAgent,
        details: { attemptedIdentifier: identifier, reason: 'WORKER_NOT_FOUND' },
      });
      const err = new Error('Invalid worker credentials.');
      (err as any).code = 'ERR_INVALID_CREDENTIALS';
      (err as any).status = 401;
      throw err;
    }

    if (worker.status !== 'ACTIVE') {
      await recordAuditEvent({
        actorType: 'WORKER',
        actorId: worker.id,
        action: 'WORKER_LOGIN_REJECTED',
        resourceType: 'Worker',
        resourceId: worker.id,
        ipAddress,
        userAgent,
        details: { reason: 'WORKER_INACTIVE_OR_SUSPENDED', status: worker.status },
      });
      const err = new Error('Worker account is inactive or suspended.');
      (err as any).code = 'ERR_ACCOUNT_DISABLED';
      (err as any).status = 403;
      throw err;
    }

    const isMatch = await verifyPassword(worker.passwordHash, input.password);
    if (!isMatch) {
      await recordAuditEvent({
        actorType: 'WORKER',
        actorId: worker.id,
        action: 'WORKER_LOGIN_FAILED',
        resourceType: 'Worker',
        resourceId: worker.id,
        ipAddress,
        userAgent,
        details: { reason: 'INVALID_PASSWORD' },
      });
      const err = new Error('Invalid worker credentials.');
      (err as any).code = 'ERR_INVALID_CREDENTIALS';
      (err as any).status = 401;
      throw err;
    }

    // Create worker session with strict 8-hour shift TTL
    const { signedCookie, expiresAt } = await createWorkerSession(worker.id, ipAddress, userAgent);

    const roles = worker.workerRoles.map((wr) => ({
      id: wr.role.id,
      name: wr.role.name,
    }));

    const permissionsSet = new Set<string>();
    worker.workerRoles.forEach((wr) => {
      wr.role.rolePermissions.forEach((rp) => {
        permissionsSet.add(rp.permission.code);
      });
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: worker.id,
      action: 'WORKER_LOGIN_SUCCESS',
      resourceType: 'Worker',
      resourceId: worker.id,
      ipAddress,
      userAgent,
      details: { employeeCode: worker.employeeCode, roles: roles.map((r) => r.name) },
    });

    return {
      worker: {
        id: worker.id,
        employeeCode: worker.employeeCode,
        email: worker.email,
        fullName: worker.fullName,
        department: worker.department,
        status: worker.status,
        roles,
        permissions: Array.from(permissionsSet),
      },
      signedCookie,
      expiresAt,
    };
  }

  /**
   * Logs out worker and revokes session.
   */
  async logout(
    rawCookieValue: string | undefined,
    workerId?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<void> {
    if (rawCookieValue) {
      await revokeSession(rawCookieValue, 'WORKER');
    }

    if (workerId) {
      await recordAuditEvent({
        actorType: 'WORKER',
        actorId: workerId,
        action: 'WORKER_LOGOUT',
        resourceType: 'Worker',
        resourceId: workerId,
        ipAddress,
        userAgent,
      });
    }
  }

  /**
   * Changes authenticated worker password.
   */
  async changePassword(
    workerId: string,
    input: PasswordChangeInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<void> {
    const worker = await prisma.worker.findUnique({
      where: { id: workerId },
    });
    if (!worker) {
      const err = new Error('Worker account not found.');
      (err as any).code = 'ERR_NOT_FOUND';
      (err as any).status = 404;
      throw err;
    }

    const isMatch = await verifyPassword(worker.passwordHash, input.currentPassword);
    if (!isMatch) {
      await recordAuditEvent({
        actorType: 'WORKER',
        actorId: workerId,
        action: 'WORKER_PASSWORD_CHANGE_FAILED',
        resourceType: 'Worker',
        resourceId: workerId,
        ipAddress,
        userAgent,
        details: { reason: 'CURRENT_PASSWORD_INCORRECT' },
      });
      const err = new Error('Current password is incorrect.');
      (err as any).code = 'ERR_INVALID_PASSWORD';
      (err as any).status = 400;
      throw err;
    }

    const complexity = validatePasswordComplexity(input.newPassword);
    if (!complexity.valid) {
      const err = new Error(complexity.reason || 'New password does not meet complexity requirements.');
      (err as any).code = 'ERR_INVALID_PASSWORD_COMPLEXITY';
      (err as any).status = 400;
      throw err;
    }

    const newHash = await hashPassword(input.newPassword);

    await prisma.worker.update({
      where: { id: workerId },
      data: { passwordHash: newHash },
    });

    // Invalidate all active worker sessions to require fresh authentication
    await revokeAllUserSessions(workerId, 'WORKER');

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'WORKER_PASSWORD_CHANGED',
      resourceType: 'Worker',
      resourceId: workerId,
      ipAddress,
      userAgent,
    });
  }
}
