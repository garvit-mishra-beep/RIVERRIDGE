import { prisma } from '../../lib/prisma';
import { recordAuditEvent } from '../../lib/audit';
import { makeDomainError } from './inventory-core.service';
import type { WarehouseDTO, StorageZoneDTO } from '@riverridge/shared-types';

export class WarehouseService {
  async listWarehouses(): Promise<WarehouseDTO[]> {
    const [warehouses, agg] = await Promise.all([
      prisma.warehouse.findMany({
        orderBy: { code: 'asc' },
        include: {
          storageZones: {
            orderBy: { code: 'asc' },
          },
        },
      }),
      prisma.stockPosition.groupBy({
        by: ['warehouseId'],
        _sum: {
          saleableOnHand: true,
          available: true,
          quarantined: true,
          damaged: true,
          rejected: true,
        },
      }),
    ]);

    const aggMap = new Map(agg.map((a) => [a.warehouseId, a._sum]));

    return warehouses.map((w) => {
      const sums = aggMap.get(w.id);
      return {
        id: w.id,
        code: w.code,
        name: w.name,
        address: w.address,
        city: w.city,
        state: w.state,
        pincode: w.pincode,
        contactPhone: w.contactPhone,
        notes: w.notes,
        warehouseType: w.warehouseType,
        isActive: w.isActive,
        storageZones: w.storageZones.map((z) => ({
          id: z.id,
          warehouseId: z.warehouseId,
          code: z.code,
          name: z.name,
          zoneType: z.zoneType,
          rack: z.rack,
          shelf: z.shelf,
          bin: z.bin,
          isActive: z.isActive,
          capacityUnits: z.capacityUnits,
        })),
        totals: {
          saleableOnHand: sums?.saleableOnHand ?? 0,
          available: sums?.available ?? 0,
          nonSaleable: (sums?.quarantined ?? 0) + (sums?.damaged ?? 0) + (sums?.rejected ?? 0),
        },
      };
    });
  }

  async getWarehouse(warehouseId: string): Promise<WarehouseDTO> {
    const w = await prisma.warehouse.findUnique({
      where: { id: warehouseId },
      include: { storageZones: { orderBy: { code: 'asc' } } },
    });
    if (!w) {
      throw makeDomainError('Warehouse not found.', 404, 'ERR_WAREHOUSE_NOT_FOUND');
    }
    const sums = await prisma.stockPosition.aggregate({
      where: { warehouseId },
      _sum: {
        saleableOnHand: true,
        available: true,
        quarantined: true,
        damaged: true,
        rejected: true,
      },
    });
    return {
      id: w.id,
      code: w.code,
      name: w.name,
      address: w.address,
      city: w.city,
      state: w.state,
      pincode: w.pincode,
      contactPhone: w.contactPhone,
      notes: w.notes,
      warehouseType: w.warehouseType,
      isActive: w.isActive,
      storageZones: w.storageZones.map((z) => ({
        id: z.id,
        warehouseId: z.warehouseId,
        code: z.code,
        name: z.name,
        zoneType: z.zoneType,
        rack: z.rack,
        shelf: z.shelf,
        bin: z.bin,
        isActive: z.isActive,
        capacityUnits: z.capacityUnits,
      })),
      totals: {
        saleableOnHand: sums._sum.saleableOnHand ?? 0,
        available: sums._sum.available ?? 0,
        nonSaleable: (sums._sum.quarantined ?? 0) + (sums._sum.damaged ?? 0) + (sums._sum.rejected ?? 0),
      },
    };
  }

  async createWarehouse(
    workerId: string,
    input: {
      code: string;
      name: string;
      address: string;
      city?: string | null;
      state?: string | null;
      pincode?: string | null;
      contactPhone?: string | null;
      notes?: string | null;
      warehouseType: string;
      isActive?: boolean;
    }
  ): Promise<WarehouseDTO> {
    const existing = await prisma.warehouse.findUnique({ where: { code: input.code } });
    if (existing) {
      throw makeDomainError(`Warehouse code ${input.code} already exists.`, 409, 'ERR_DUPLICATE_WAREHOUSE_CODE');
    }

    const created = await prisma.warehouse.create({
      data: {
        code: input.code,
        name: input.name,
        address: input.address,
        city: input.city ?? null,
        state: input.state ?? null,
        pincode: input.pincode ?? null,
        contactPhone: input.contactPhone ?? null,
        notes: input.notes ?? null,
        warehouseType: input.warehouseType,
        isActive: input.isActive ?? true,
      },
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'WAREHOUSE_CREATED',
      resourceType: 'Warehouse',
      resourceId: created.id,
      details: { code: created.code, name: created.name },
    });

    return this.getWarehouse(created.id);
  }

  async updateWarehouse(
    workerId: string,
    warehouseId: string,
    input: Partial<{
      code: string;
      name: string;
      address: string;
      city: string | null;
      state: string | null;
      pincode: string | null;
      contactPhone: string | null;
      notes: string | null;
      warehouseType: string;
      isActive: boolean;
    }>
  ): Promise<WarehouseDTO> {
    const existing = await prisma.warehouse.findUnique({ where: { id: warehouseId } });
    if (!existing) {
      throw makeDomainError('Warehouse not found.', 404, 'ERR_WAREHOUSE_NOT_FOUND');
    }
    await prisma.warehouse.update({
      where: { id: warehouseId },
      data: input,
    });
    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'WAREHOUSE_UPDATED',
      resourceType: 'Warehouse',
      resourceId: warehouseId,
      details: input,
    });
    return this.getWarehouse(warehouseId);
  }

  async createStorageZone(
    workerId: string,
    warehouseId: string,
    input: {
      code: string;
      name: string;
      zoneType: string;
      rack?: string | null;
      shelf?: string | null;
      bin?: string | null;
      capacityUnits?: number | null;
      isActive?: boolean;
    }
  ): Promise<StorageZoneDTO> {
    const wh = await prisma.warehouse.findUnique({ where: { id: warehouseId } });
    if (!wh) throw makeDomainError('Warehouse not found.', 404, 'ERR_WAREHOUSE_NOT_FOUND');

    const dup = await prisma.storageZone.findUnique({
      where: { warehouseId_code: { warehouseId, code: input.code } },
    });
    if (dup) {
      throw makeDomainError(`Storage zone ${input.code} already exists in this warehouse.`, 409, 'ERR_DUPLICATE_ZONE_CODE');
    }

    const zone = await prisma.storageZone.create({
      data: {
        warehouseId,
        code: input.code,
        name: input.name,
        zoneType: input.zoneType,
        rack: input.rack ?? null,
        shelf: input.shelf ?? null,
        bin: input.bin ?? null,
        capacityUnits: input.capacityUnits ?? null,
        isActive: input.isActive ?? true,
      },
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'STORAGE_ZONE_CREATED',
      resourceType: 'StorageZone',
      resourceId: zone.id,
      details: { warehouseId, code: zone.code, zoneType: zone.zoneType },
    });

    return {
      id: zone.id,
      warehouseId: zone.warehouseId,
      code: zone.code,
      name: zone.name,
      zoneType: zone.zoneType,
      rack: zone.rack,
      shelf: zone.shelf,
      bin: zone.bin,
      isActive: zone.isActive,
      capacityUnits: zone.capacityUnits,
    };
  }

  async updateStorageZone(
    workerId: string,
    zoneId: string,
    input: Partial<{
      code: string;
      name: string;
      zoneType: string;
      rack: string | null;
      shelf: string | null;
      bin: string | null;
      capacityUnits: number | null;
      isActive: boolean;
    }>
  ): Promise<StorageZoneDTO> {
    const existing = await prisma.storageZone.findUnique({ where: { id: zoneId } });
    if (!existing) throw makeDomainError('Storage zone not found.', 404, 'ERR_ZONE_NOT_FOUND');

    const zone = await prisma.storageZone.update({
      where: { id: zoneId },
      data: input,
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'STORAGE_ZONE_UPDATED',
      resourceType: 'StorageZone',
      resourceId: zoneId,
      details: input,
    });

    return {
      id: zone.id,
      warehouseId: zone.warehouseId,
      code: zone.code,
      name: zone.name,
      zoneType: zone.zoneType,
      rack: zone.rack,
      shelf: zone.shelf,
      bin: zone.bin,
      isActive: zone.isActive,
      capacityUnits: zone.capacityUnits,
    };
  }
}

export const warehouseService = new WarehouseService();
