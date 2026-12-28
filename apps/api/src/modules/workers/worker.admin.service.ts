import { prisma } from '../../lib/prisma';
import { hashPassword, validatePasswordComplexity } from '../../lib/password';
import { revokeAllUserSessions, invalidateRolePermissionCache } from '../../lib/session';
import { recordAuditEvent } from '../../lib/audit';
import {
  WorkerCreateInput,
  WorkerUpdateInput,
  RoleCreateInput,
  RoleUpdateInput,
} from '@riverridge/validation';
import { WorkerSummaryDTO, WorkerDetailDTO, RoleDTO, PermissionDTO } from '@riverridge/shared-types';

export class WorkerAdminService {
  /**
   * Lists worker accounts with pagination, role names, and optional filters.
   */
  async listWorkers(
    page = 1,
    limit = 20,
    status?: string,
    department?: string,
    search?: string
  ): Promise<{ workers: WorkerSummaryDTO[]; totalItems: number; totalPages: number }> {
    const where: any = {};
    if (status) where.status = status;
    if (department) where.department = department;
    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { employeeCode: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [totalItems, items] = await Promise.all([
      prisma.worker.count({ where }),
      prisma.worker.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          workerRoles: {
            include: {
              role: true,
            },
          },
        },
      }),
    ]);

    const workers: WorkerSummaryDTO[] = items.map((w) => ({
      id: w.id,
      employeeCode: w.employeeCode,
      email: w.email,
      fullName: w.fullName,
      department: w.department,
      status: w.status,
      roles: w.workerRoles.map((wr) => wr.role.name),
      createdAt: w.createdAt.toISOString(),
    }));

    return {
      workers,
      totalItems,
      totalPages: Math.ceil(totalItems / limit),
    };
  }

  /**
   * Retrieves full details for a worker, including assigned roles and permissions.
   */
  async getWorker(id: string): Promise<WorkerDetailDTO | null> {
    const worker = await prisma.worker.findUnique({
      where: { id },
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

    if (!worker) return null;

    const permissionsSet = new Set<string>();
    const roles = worker.workerRoles.map((wr) => {
      wr.role.rolePermissions.forEach((rp) => permissionsSet.add(rp.permission.code));
      return {
        id: wr.role.id,
        name: wr.role.name,
        isSystemRole: wr.role.isSystemRole,
      };
    });

    return {
      id: worker.id,
      employeeCode: worker.employeeCode,
      email: worker.email,
      fullName: worker.fullName,
      department: worker.department,
      status: worker.status,
      roles,
      permissions: Array.from(permissionsSet),
      createdAt: worker.createdAt.toISOString(),
      updatedAt: worker.updatedAt.toISOString(),
    };
  }

  /**
   * Provisions a new worker account with assigned roles.
   */
  async createWorker(
    input: WorkerCreateInput,
    creatorId: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<WorkerDetailDTO> {
    const existing = await prisma.worker.findFirst({
      where: {
        OR: [
          { email: input.email.toLowerCase().trim() },
          { employeeCode: input.employeeCode.toUpperCase().trim() },
        ],
      },
    });

    if (existing) {
      const err = new Error('Worker with this email or employee code already exists.');
      (err as any).code = 'ERR_DUPLICATE_WORKER';
      (err as any).status = 409;
      throw err;
    }

    const passwordHash = await hashPassword(input.password);

    const worker = await prisma.$transaction(async (tx) => {
      const created = await tx.worker.create({
        data: {
          employeeCode: input.employeeCode.toUpperCase().trim(),
          email: input.email.toLowerCase().trim(),
          passwordHash,
          fullName: input.fullName.trim(),
          department: input.department.trim(),
          status: 'ACTIVE',
        },
      });

      if (input.roleIds && input.roleIds.length > 0) {
        await tx.workerRole.createMany({
          data: input.roleIds.map((roleId) => ({
            workerId: created.id,
            roleId,
          })),
        });
      }

      return created;
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: creatorId,
      action: 'WORKER_CREATED',
      resourceType: 'Worker',
      resourceId: worker.id,
      ipAddress,
      userAgent,
      details: {
        employeeCode: worker.employeeCode,
        department: worker.department,
        assignedRoleIds: input.roleIds,
      },
    });

    return (await this.getWorker(worker.id))!;
  }

  /**
   * Updates worker personal details and role assignments.
   */
  async updateWorker(
    id: string,
    input: WorkerUpdateInput,
    updaterId: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<WorkerDetailDTO> {
    const worker = await prisma.worker.findUnique({
      where: { id },
      include: { workerRoles: { include: { role: true } } },
    });

    if (!worker) {
      const err = new Error('Worker not found.');
      (err as any).code = 'ERR_NOT_FOUND';
      (err as any).status = 404;
      throw err;
    }

    await prisma.$transaction(async (tx) => {
      // Acquire pessimistic lock on the OWNER role row to serialize concurrent administrative role modifications (AUTH-006)
      await tx.$queryRaw`SELECT id FROM roles WHERE name = 'OWNER' FOR UPDATE`;

      // Protect against demoting or stripping OWNER role from the last active owner
      if (input.roleIds !== undefined) {
        const wasOwner = worker.workerRoles.some((wr) => wr.role.name === 'OWNER');
        if (wasOwner) {
          const ownerRole = await tx.role.findUnique({ where: { name: 'OWNER' } });
          if (ownerRole && !input.roleIds.includes(ownerRole.id)) {
            // Check if other active owners exist
            const otherOwnersCount = await tx.workerRole.count({
              where: {
                roleId: ownerRole.id,
                worker: {
                  id: { not: id },
                  status: 'ACTIVE',
                },
              },
            });
            if (otherOwnersCount === 0) {
              const err = new Error('Cannot remove the OWNER role from the last active owner.');
              (err as any).code = 'ERR_LAST_OWNER_PROTECTION';
              (err as any).status = 400;
              throw err;
            }
          }
        }
      }

      const updateData: any = {};
      if (input.fullName) updateData.fullName = input.fullName.trim();
      if (input.department) updateData.department = input.department.trim();

      if (Object.keys(updateData).length > 0) {
        await tx.worker.update({
          where: { id },
          data: updateData,
        });
      }

      if (input.roleIds !== undefined) {
        await tx.workerRole.deleteMany({ where: { workerId: id } });
        if (input.roleIds.length > 0) {
          await tx.workerRole.createMany({
            data: input.roleIds.map((roleId) => ({
              workerId: id,
              roleId,
            })),
          });
        }
      }
    });

    // Invalidate sessions on role modification to enforce fresh permissions immediately
    if (input.roleIds !== undefined) {
      await revokeAllUserSessions(id, 'WORKER');
    }

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: updaterId,
      action: 'WORKER_UPDATED',
      resourceType: 'Worker',
      resourceId: id,
      ipAddress,
      userAgent,
      details: {
        updatedFields: Object.keys(input),
      },
    });

    return (await this.getWorker(id))!;
  }

  /**
   * Activates, suspends, or deactivates a worker account.
   * Immediately revokes all active sessions upon suspension or deactivation.
   */
  async updateWorkerStatus(
    id: string,
    status: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED',
    updaterId: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<WorkerDetailDTO> {
    const worker = await prisma.worker.findUnique({
      where: { id },
      include: { workerRoles: { include: { role: true } } },
    });

    if (!worker) {
      const err = new Error('Worker not found.');
      (err as any).code = 'ERR_NOT_FOUND';
      (err as any).status = 404;
      throw err;
    }

    // Protection: Prevent deactivation of the last active OWNER under concurrency (AUTH-006)
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM roles WHERE name = 'OWNER' FOR UPDATE`;

      if (status !== 'ACTIVE') {
        const isOwner = worker.workerRoles.some((wr) => wr.role.name === 'OWNER');
        if (isOwner) {
          const ownerRole = await tx.role.findUnique({ where: { name: 'OWNER' } });
          if (ownerRole) {
            const activeOwnersCount = await tx.workerRole.count({
              where: {
                roleId: ownerRole.id,
                worker: {
                  id: { not: id },
                  status: 'ACTIVE',
                },
              },
            });
            if (activeOwnersCount === 0) {
              const err = new Error('Cannot deactivate or suspend the last active system OWNER.');
              (err as any).code = 'ERR_LAST_OWNER_PROTECTION';
              (err as any).status = 400;
              throw err;
            }
          }
        }
      }

      await tx.worker.update({
        where: { id },
        data: { status },
      });
    });

    // Immediate session revocation on non-active status
    if (status !== 'ACTIVE') {
      await revokeAllUserSessions(id, 'WORKER');
    }

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: updaterId,
      action: 'WORKER_STATUS_CHANGED',
      resourceType: 'Worker',
      resourceId: id,
      ipAddress,
      userAgent,
      details: { previousStatus: worker.status, newStatus: status },
    });

    return (await this.getWorker(id))!;
  }

  /**
   * Administrative credential reset: sets temporary password and invalidates existing sessions.
   */
  async adminResetPassword(
    id: string,
    newPassword: string,
    adminId: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<void> {
    const worker = await prisma.worker.findUnique({ where: { id } });
    if (!worker) {
      const err = new Error('Worker not found.');
      (err as any).code = 'ERR_NOT_FOUND';
      (err as any).status = 404;
      throw err;
    }

    const complexity = validatePasswordComplexity(newPassword);
    if (!complexity.valid) {
      const err = new Error(complexity.reason || 'New password does not meet complexity requirements.');
      (err as any).code = 'ERR_INVALID_PASSWORD_COMPLEXITY';
      (err as any).status = 400;
      throw err;
    }

    const newHash = await hashPassword(newPassword);

    await prisma.worker.update({
      where: { id },
      data: { passwordHash: newHash },
    });

    // Invalidate all active sessions for that worker
    await revokeAllUserSessions(id, 'WORKER');

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: adminId,
      action: 'WORKER_ADMIN_PASSWORD_RESET',
      resourceType: 'Worker',
      resourceId: id,
      ipAddress,
      userAgent,
    });
  }

  /**
   * Explicitly revokes all active sessions for a target worker.
   */
  async revokeWorkerSessions(
    id: string,
    adminId: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<number> {
    const count = await revokeAllUserSessions(id, 'WORKER');

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: adminId,
      action: 'WORKER_SESSIONS_REVOKED',
      resourceType: 'Worker',
      resourceId: id,
      ipAddress,
      userAgent,
      details: { revokedSessionsCount: count },
    });

    return count;
  }

  /**
   * Lists all roles with their configured permissions and active member counts.
   */
  async listRoles(): Promise<RoleDTO[]> {
    const roles = await prisma.role.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: { workerRoles: true },
        },
        rolePermissions: {
          include: {
            permission: true,
          },
        },
      },
    });

    return roles.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      isSystemRole: r.isSystemRole,
      workerCount: r._count.workerRoles,
      permissions: r.rolePermissions.map((rp) => ({
        id: rp.permission.id,
        code: rp.permission.code,
        name: rp.permission.name,
        module: rp.permission.module,
      })),
    }));
  }

  /**
   * Creates a custom configurable role.
   */
  async createRole(
    input: RoleCreateInput,
    adminId: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<RoleDTO> {
    const existing = await prisma.role.findUnique({
      where: { name: input.name },
    });
    if (existing) {
      const err = new Error(`Role '${input.name}' already exists.`);
      (err as any).code = 'ERR_DUPLICATE_ROLE';
      (err as any).status = 409;
      throw err;
    }

    const role = await prisma.$transaction(async (tx) => {
      const created = await tx.role.create({
        data: {
          name: input.name,
          description: input.description || null,
          isSystemRole: false,
        },
      });

      if (input.permissionIds && input.permissionIds.length > 0) {
        await tx.rolePermission.createMany({
          data: input.permissionIds.map((permissionId) => ({
            roleId: created.id,
            permissionId,
          })),
        });
      }

      return created;
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: adminId,
      action: 'ROLE_CREATED',
      resourceType: 'Role',
      resourceId: role.id,
      ipAddress,
      userAgent,
      details: { roleName: role.name },
    });

    const fullRoles = await this.listRoles();
    return fullRoles.find((r) => r.id === role.id)!;
  }

  /**
   * Updates role description or name (cannot rename system roles).
   */
  async updateRole(
    id: string,
    input: RoleUpdateInput,
    adminId: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<RoleDTO> {
    const role = await prisma.role.findUnique({ where: { id } });
    if (!role) {
      const err = new Error('Role not found.');
      (err as any).code = 'ERR_NOT_FOUND';
      (err as any).status = 404;
      throw err;
    }

    if (role.isSystemRole && input.name && input.name !== role.name) {
      const err = new Error('System role names cannot be modified.');
      (err as any).code = 'ERR_SYSTEM_ROLE_IMMUTABLE';
      (err as any).status = 400;
      throw err;
    }

    await prisma.role.update({
      where: { id },
      data: {
        ...(input.name ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
      },
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: adminId,
      action: 'ROLE_UPDATED',
      resourceType: 'Role',
      resourceId: id,
      ipAddress,
      userAgent,
      details: { updatedFields: Object.keys(input) },
    });

    const fullRoles = await this.listRoles();
    return fullRoles.find((r) => r.id === id)!;
  }

  /**
   * Updates permission assignments for a role.
   * System OWNER role cannot have permissions removed.
   */
  async updateRolePermissions(
    roleId: string,
    permissionIds: string[],
    adminId: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<RoleDTO> {
    const role = await prisma.role.findUnique({ where: { id: roleId } });
    if (!role) {
      const err = new Error('Role not found.');
      (err as any).code = 'ERR_NOT_FOUND';
      (err as any).status = 404;
      throw err;
    }

    // Safety guard: System OWNER role must maintain full permissions
    if (role.name === 'OWNER') {
      const totalPermissions = await prisma.permission.count();
      if (permissionIds.length < totalPermissions) {
        const err = new Error('Cannot revoke permissions from the system OWNER role.');
        (err as any).code = 'ERR_OWNER_PERMISSIONS_IMMUTABLE';
        (err as any).status = 400;
        throw err;
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { roleId } });
      if (permissionIds.length > 0) {
        await tx.rolePermission.createMany({
          data: permissionIds.map((permissionId) => ({
            roleId,
            permissionId,
          })),
        });
      }
      await tx.role.update({
        where: { id: roleId },
        data: { updatedAt: new Date() },
      });
    });

    // Invalidate permission cache & sessions for all workers assigned to this role immediately
    invalidateRolePermissionCache(roleId);
    const affectedWorkers = await prisma.workerRole.findMany({
      where: { roleId },
      select: { workerId: true },
    });
    for (const w of affectedWorkers) {
      await revokeAllUserSessions(w.workerId, 'WORKER');
    }

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: adminId,
      action: 'ROLE_PERMISSIONS_UPDATED',
      resourceType: 'Role',
      resourceId: roleId,
      ipAddress,
      userAgent,
      details: {
        roleName: role.name,
        permissionCount: permissionIds.length,
        affectedWorkersCount: affectedWorkers.length,
      },
    });

    const fullRoles = await this.listRoles();
    return fullRoles.find((r) => r.id === roleId)!;
  }

  /**
   * Lists all available permissions in the registry.
   */
  async listPermissions(): Promise<PermissionDTO[]> {
    const permissions = await prisma.permission.findMany({
      orderBy: [{ module: 'asc' }, { code: 'asc' }],
    });

    return permissions.map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      module: p.module,
      description: p.description,
    }));
  }
}
