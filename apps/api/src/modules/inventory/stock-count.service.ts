import { prisma } from '../../lib/prisma';
import { recordAuditEvent } from '../../lib/audit';
import { randomUUID } from 'crypto';
import { inventoryCoreService, makeDomainError } from './inventory-core.service';
import type { InventoryPoolType, StockCountDTO } from '@riverridge/shared-types';

export class StockCountService {
  async listCounts(status?: string): Promise<StockCountDTO[]> {
    const rows = await prisma.stockCount.findMany({
      where: status ? { status: status as any } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        warehouse: true,
        storageZone: true,
        createdBy: true,
        submittedBy: true,
        approvedBy: true,
        items: {
          include: {
            variant: { include: { product: true } },
          },
        },
      },
    });
    return rows.map((c) => this.mapCount(c));
  }

  async getCount(countId: string): Promise<StockCountDTO> {
    const c = await prisma.stockCount.findUnique({
      where: { id: countId },
      include: {
        warehouse: true,
        storageZone: true,
        createdBy: true,
        submittedBy: true,
        approvedBy: true,
        items: {
          include: {
            variant: { include: { product: true } },
          },
        },
      },
    });
    if (!c) throw makeDomainError('Stock count session not found.', 404, 'ERR_COUNT_NOT_FOUND');
    return this.mapCount(c);
  }

  private mapCount(c: any): StockCountDTO {
    return {
      id: c.id,
      countNumber: c.countNumber,
      warehouseId: c.warehouseId,
      warehouseCode: c.warehouse.code,
      warehouseName: c.warehouse.name,
      storageZoneId: c.storageZoneId,
      storageZoneCode: c.storageZone?.code ?? null,
      countType: c.countType,
      status: c.status,
      cutoffAt: c.cutoffAt.toISOString(),
      notes: c.notes,
      createdByName: c.createdBy.fullName,
      submittedByName: c.submittedBy?.fullName ?? null,
      approvedByName: c.approvedBy?.fullName ?? null,
      createdAt: c.createdAt.toISOString(),
      submittedAt: c.submittedAt?.toISOString() ?? null,
      approvedAt: c.approvedAt?.toISOString() ?? null,
      items: c.items.map((i: any) => ({
        id: i.id,
        variantId: i.variantId,
        sku: i.variant.sku,
        productName: i.variant.product.name,
        pool: i.pool as InventoryPoolType,
        expectedQtyAtCutoff: i.expectedQtyAtCutoff,
        countedQty: i.countedQty,
        interveningNetMovementQty: i.interveningNetMovementQty,
        varianceQty: i.varianceQty,
        notes: i.notes,
      })),
    };
  }

  /**
   * Create a new cycle/physical count session and snapshot expectedQtyAtCutoff.
   */
  async createCount(
    workerId: string,
    input: {
      warehouseId: string;
      storageZoneId?: string | null;
      countType: 'CYCLE' | 'FULL_PHYSICAL' | 'SPOT';
      notes?: string | null;
      variantIds: string[];
      pool?: InventoryPoolType;
    }
  ): Promise<StockCountDTO> {
    const cutoffAt = new Date();
    const poolsToInclude: InventoryPoolType[] = input.pool ? [input.pool] : ['ONLINE', 'WHOLESALE', 'SHARED'];

    const positions = await prisma.stockPosition.findMany({
      where: {
        warehouseId: input.warehouseId,
        variantId: { in: input.variantIds },
        pool: { in: poolsToInclude },
      },
    });

    const posMap = new Map(positions.map((p) => [`${p.variantId}:${p.pool}`, p.saleableOnHand]));
    const countNumber = `CNT-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 6).toUpperCase()}`;

    const itemsData: Array<{ variantId: string; pool: InventoryPoolType; expectedQtyAtCutoff: number }> = [];
    for (const vId of input.variantIds) {
      for (const pool of poolsToInclude) {
        itemsData.push({
          variantId: vId,
          pool,
          expectedQtyAtCutoff: posMap.get(`${vId}:${pool}`) ?? 0,
        });
      }
    }

    const created = await prisma.stockCount.create({
      data: {
        countNumber,
        warehouseId: input.warehouseId,
        storageZoneId: input.storageZoneId ?? null,
        countType: input.countType,
        status: 'DRAFT',
        cutoffAt,
        notes: input.notes ?? null,
        createdByWorkerId: workerId,
        items: {
          create: itemsData,
        },
      },
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'STOCK_COUNT_CREATED',
      resourceType: 'StockCount',
      resourceId: created.id,
      details: { countNumber, countType: input.countType, itemCount: itemsData.length },
    });

    return this.getCount(created.id);
  }

  async recordItems(
    workerId: string,
    countId: string,
    items: Array<{ countItemId: string; countedQty: number; notes?: string | null }>
  ): Promise<StockCountDTO> {
    const count = await prisma.stockCount.findUnique({
      where: { id: countId },
      include: { items: true },
    });
    if (!count) throw makeDomainError('Stock count session not found.', 404, 'ERR_COUNT_NOT_FOUND');
    if (!['DRAFT', 'IN_PROGRESS'].includes(count.status)) {
      throw makeDomainError(`Cannot record counts in status ${count.status}.`, 409, 'ERR_INVALID_STATE');
    }

    const itemMap = new Map(count.items.map((i) => [i.id, i]));
    await prisma.$transaction(async (tx) => {
      for (const entry of items) {
        const dbItem = itemMap.get(entry.countItemId);
        if (!dbItem) throw makeDomainError(`Count item ${entry.countItemId} not found.`, 404, 'ERR_COUNT_ITEM_NOT_FOUND');
        const varianceQty = entry.countedQty - dbItem.expectedQtyAtCutoff;
        await tx.stockCountItem.update({
          where: { id: dbItem.id },
          data: {
            countedQty: entry.countedQty,
            varianceQty,
            notes: entry.notes ?? dbItem.notes,
          },
        });
      }
      if (count.status === 'DRAFT') {
        await tx.stockCount.update({
          where: { id: countId },
          data: { status: 'IN_PROGRESS' },
        });
      }
    });

    return this.getCount(countId);
  }

  async submitCount(workerId: string, countId: string): Promise<StockCountDTO> {
    const count = await prisma.stockCount.findUnique({
      where: { id: countId },
      include: { items: true },
    });
    if (!count) throw makeDomainError('Stock count session not found.', 404, 'ERR_COUNT_NOT_FOUND');
    if (!['DRAFT', 'IN_PROGRESS'].includes(count.status)) {
      throw makeDomainError(`Cannot submit count in status ${count.status}.`, 409, 'ERR_INVALID_STATE');
    }
    const uncounted = count.items.filter((i) => i.countedQty === null);
    if (uncounted.length > 0) {
      throw makeDomainError(
        `${uncounted.length} item(s) still have no recorded physical count.`,
        400,
        'ERR_UNCOUNTED_ITEMS'
      );
    }

    await prisma.stockCount.update({
      where: { id: countId },
      data: {
        status: 'SUBMITTED',
        submittedByWorkerId: workerId,
        submittedAt: new Date(),
      },
    });
    return this.getCount(countId);
  }

  /**
   * Movement-aware count approval & reconciliation:
   * - Computes intervening net movements between cutoffAt and approval time
   * - Applies variance deltas safely (never reducing saleable_on_hand below reserved + committed)
   * - Writes StockMovement (CORRECTION / STOCK_ADJUSTMENT) + StockReconciliation audit records
   */
  async approveCount(workerId: string, countId: string): Promise<StockCountDTO> {
    await prisma.$transaction(
      async (tx) => {
        const locked = (await tx.$queryRaw`
          SELECT id, count_number, warehouse_id, status::text as status, cutoff_at
          FROM stock_counts
          WHERE id = ${countId}
          FOR UPDATE
        `) as any[];
        if (locked.length === 0) throw makeDomainError('Stock count session not found.', 404, 'ERR_COUNT_NOT_FOUND');
        const count = locked[0];
        if (count.status !== 'SUBMITTED') {
          throw makeDomainError(`Count must be SUBMITTED before approval (current: ${count.status}).`, 409, 'ERR_INVALID_STATE');
        }

        const items = await tx.stockCountItem.findMany({
          where: { countId },
          orderBy: [{ variantId: 'asc' }, { pool: 'asc' }],
        });

        for (const item of items) {
          if (item.countedQty === null) {
            throw makeDomainError('All count items must be counted before approval.', 400, 'ERR_UNCOUNTED_ITEMS');
          }

          const pos = await inventoryCoreService.lockOrCreateStockPosition(
            tx,
            count.warehouse_id,
            item.variantId,
            item.pool as InventoryPoolType
          );

          // Intervening saleable on-hand change since cutoffAt
          const interveningNet = pos.saleable_on_hand - item.expectedQtyAtCutoff;
          const targetSaleable = item.countedQty + interveningNet;
          const delta = targetSaleable - pos.saleable_on_hand;

          if (targetSaleable < pos.reserved + pos.committed) {
            throw makeDomainError(
              `Cannot reconcile ${item.variantId} (${item.pool}) to ${targetSaleable}: ${pos.reserved + pos.committed} units are reserved/committed.`,
              409,
              'ERR_RECONCILIATION_BELOW_COMMITTED'
            );
          }

          if (delta !== 0) {
            await tx.$executeRaw`
              UPDATE stock_positions
              SET saleable_on_hand = saleable_on_hand + ${delta},
                  available = available + ${delta},
                  version = version + 1,
                  updated_at = NOW()
              WHERE id = ${pos.id}
            `;

            await inventoryCoreService.recordMovement(tx, {
              movementType: 'CORRECTION',
              variantId: item.variantId,
              quantity: Math.abs(delta),
              sourceWarehouseId: delta < 0 ? count.warehouse_id : null,
              destWarehouseId: delta > 0 ? count.warehouse_id : null,
              sourcePool: delta < 0 ? (item.pool as InventoryPoolType) : null,
              destPool: delta > 0 ? (item.pool as InventoryPoolType) : null,
              referenceType: 'STOCK_COUNT',
              referenceId: countId,
              correlationId: count.count_number,
              actorWorkerId: workerId,
              reason: `Physical count reconciliation (${count.count_number}): delta ${delta}`,
            });
          }

          const recNumber = `REC-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 6).toUpperCase()}`;
          await tx.stockReconciliation.create({
            data: {
              reconciliationNumber: recNumber,
              warehouseId: count.warehouse_id,
              variantId: item.variantId,
              pool: item.pool,
              recordedQuantity: pos.saleable_on_hand,
              countedQuantity: targetSaleable,
              discrepancyQuantity: delta,
              reason: `Cycle/Physical count ${count.count_number} reconciliation`,
              status: 'APPROVED',
              approvedByWorkerId: workerId,
            },
          });

          await tx.stockCountItem.update({
            where: { id: item.id },
            data: {
              interveningNetMovementQty: interveningNet,
              varianceQty: item.countedQty - item.expectedQtyAtCutoff,
            },
          });
        }

        await tx.stockCount.update({
          where: { id: countId },
          data: {
            status: 'APPROVED',
            approvedByWorkerId: workerId,
            approvedAt: new Date(),
          },
        });
      },
      { timeout: 20000 }
    );

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'STOCK_COUNT_APPROVED',
      resourceType: 'StockCount',
      resourceId: countId,
    });

    return this.getCount(countId);
  }
}

export const stockCountService = new StockCountService();
