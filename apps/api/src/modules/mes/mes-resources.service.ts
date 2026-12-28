import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { prisma } from '../../lib/prisma';
import { makeMesErr } from './mes-core.service';

export class MesResourcesService {
  async listWorkforce() {
    return prisma.worker.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { employeeCode: 'asc' },
      take: 60,
      select: {
        id: true,
        employeeCode: true,
        fullName: true,
        department: true,
        workCentre: true,
        skillsJson: true,
        status: true,
        _count: { select: { workforceAssignments: true } },
      },
    });
  }

  async assignWorkforce(data: { workOrderId: string; workerId: string; assignedHours: number; laborCostRatePaise: number }) {
    return prisma.$transaction(async (tx) => {
      const wRows = await tx.$queryRaw<Array<{ id: string; status: string; skills_json: unknown }>>`
        SELECT id, status, skills_json FROM workers WHERE id = ${data.workerId} FOR UPDATE
      `;
      const worker = wRows[0];
      if (!worker) throw makeMesErr(404, 'WORKER_NOT_FOUND', 'Worker not found.');
      if (worker.status !== 'ACTIVE') throw makeMesErr(409, 'WORKER_INACTIVE', 'Worker is not ACTIVE.');

      const wo = await tx.workOrder.findUnique({ where: { id: data.workOrderId } });
      if (!wo) throw makeMesErr(404, 'WORK_ORDER_NOT_FOUND', 'Work order not found.');

      if (wo.skillRequired && Array.isArray(worker.skills_json)) {
        const skills = worker.skills_json as string[];
        if (!skills.includes(wo.skillRequired)) {
          throw makeMesErr(409, 'WORKER_SKILL_MISMATCH', `Worker lacks required skill: ${wo.skillRequired}.`);
        }
      }

      const conflict = await tx.workforceAssignment.findFirst({
        where: {
          workerId: data.workerId,
          completedAt: null,
          workOrder: { status: { in: ['ACTIVE', 'PAUSED'] }, id: { not: data.workOrderId } },
        },
      });
      if (conflict) {
        throw makeMesErr(409, 'EXCLUSIVE_WORKER_CONFLICT', 'Worker is already assigned to another active work order.');
      }

      return tx.workforceAssignment.create({
        data: {
          workOrderId: data.workOrderId,
          workerId: data.workerId,
          assignedHours: data.assignedHours,
          laborCostRatePaise: data.laborCostRatePaise,
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async listMachines() {
    return prisma.machine.findMany({
      orderBy: { machineCode: 'asc' },
      take: 60,
      include: {
        _count: { select: { workOrders: true, downtime: true } },
      },
    });
  }

  async assignMachine(data: { workOrderId: string; machineId: string }) {
    return prisma.$transaction(async (tx) => {
      const mRows = await tx.$queryRaw<Array<{ id: string; machine_code: string; status: string }>>`
        SELECT id, machine_code, status::text as status FROM machines WHERE id = ${data.machineId} FOR UPDATE
      `;
      const machine = mRows[0];
      if (!machine) throw makeMesErr(404, 'MACHINE_NOT_FOUND', 'Machine not found.');
      if (machine.status !== 'OPERATIONAL') {
        throw makeMesErr(409, 'MACHINE_UNAVAILABLE', `Machine ${machine.machine_code} is ${machine.status}.`);
      }

      const activeMaint = await tx.machineMaintenance.findFirst({
        where: { machineId: machine.id, status: 'IN_PROGRESS' },
      });
      if (activeMaint) {
        throw makeMesErr(409, 'MACHINE_IN_MAINTENANCE', `Machine ${machine.machine_code} has an active maintenance window.`);
      }

      const conflictWo = await tx.workOrder.findFirst({
        where: { machineId: machine.id, status: { in: ['ACTIVE', 'PAUSED'] }, id: { not: data.workOrderId } },
      });
      if (conflictWo) {
        throw makeMesErr(409, 'EXCLUSIVE_MACHINE_CONFLICT', `Machine ${machine.machine_code} is already assigned to active work order ${conflictWo.workOrderNumber}.`);
      }

      return tx.workOrder.update({
        where: { id: data.workOrderId },
        data: { machineId: machine.id },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async recordDowntime(
    data: { machineId: string; workOrderId?: string | null; category: string; reason: string; startTime: string; endTime?: string | null; productionImpactUnits: number },
    workerId: string
  ) {
    const start = new Date(data.startTime);
    const end = data.endTime ? new Date(data.endTime) : null;
    if (end && end <= start) {
      throw makeMesErr(400, 'INVALID_DOWNTIME_INTERVAL', 'Downtime end time must be after start time.');
    }

    return prisma.$transaction(async (tx) => {
      const overlap = await tx.machineDowntime.findFirst({
        where: {
          machineId: data.machineId,
          startTime: end ? { lt: end } : undefined,
          OR: [{ endTime: null }, { endTime: { gt: start } }],
        },
      });
      if (overlap) {
        throw makeMesErr(409, 'OVERLAPPING_DOWNTIME', 'Downtime interval overlaps with an existing downtime record.');
      }

      const durationMinutes = end ? Math.max(1, Math.round((end.getTime() - start.getTime()) / 60000)) : null;
      const dt = await tx.machineDowntime.create({
        data: {
          machineId: data.machineId,
          workOrderId: data.workOrderId ?? null,
          category: data.category,
          reason: data.reason,
          startTime: start,
          endTime: end,
          durationMinutes,
          productionImpactUnits: data.productionImpactUnits,
          recordedByWorkerId: workerId,
        },
      });

      if (!end && data.category === 'BREAKDOWN') {
        await tx.machine.update({ where: { id: data.machineId }, data: { status: 'BREAKDOWN' } });
      }
      return dt;
    });
  }

  async createMaintenance(data: { machineId: string; reason: string; priority: string; scheduledStart: string; scheduledEnd: string }, workerId: string) {
    const start = new Date(data.scheduledStart);
    const end = new Date(data.scheduledEnd);
    if (end <= start) throw makeMesErr(400, 'INVALID_MAINTENANCE_WINDOW', 'Maintenance end must be after start.');

    return prisma.$transaction(async (tx) => {
      const maint = await tx.machineMaintenance.create({
        data: {
          maintenanceNumber: `MNT-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
          machineId: data.machineId,
          reason: data.reason,
          priority: data.priority,
          scheduledStart: start,
          scheduledEnd: end,
          status: 'IN_PROGRESS',
          actualStart: new Date(),
          requestedByWorkerId: workerId,
        },
      });
      await tx.machine.update({ where: { id: data.machineId }, data: { status: 'MAINTENANCE' } });
      return maint;
    });
  }

  async completeMaintenance(maintenanceId: string, workerId: string) {
    return prisma.$transaction(async (tx) => {
      const maint = await tx.machineMaintenance.findUnique({ where: { id: maintenanceId } });
      if (!maint) throw makeMesErr(404, 'MAINTENANCE_NOT_FOUND', 'Maintenance record not found.');
      const updated = await tx.machineMaintenance.update({
        where: { id: maint.id },
        data: { status: 'COMPLETED', actualEnd: new Date(), completedByWorkerId: workerId },
      });
      await tx.machine.update({ where: { id: maint.machineId }, data: { status: 'OPERATIONAL' } });
      return updated;
    });
  }
}

export const mesResourcesService = new MesResourcesService();
