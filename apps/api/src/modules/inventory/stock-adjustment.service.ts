import { prisma } from '../../lib/prisma';
import { recordAuditEvent } from '../../lib/audit';
import { randomUUID } from 'crypto';
import { inventoryCoreService, makeDomainError } from './inventory-core.service';
import type { InventoryPoolType, StockAdjustmentDTO } from '@riverridge/shared-types';

export class StockAdjustmentService {
  async listAdjustments(status?: string): Promise<StockAdjustmentDTO[]> {
    const rows = await prisma.stockAdjustment.findMany({
      where: status ? { status: status as any } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        warehouse: true,
        variant: { include: { product: true } },
        requestedBy: true,
        approvedBy: true,
        rejectedBy: true,
      },
    });
    return rows.map((a) => this.mapAdjustment(a));
  }

  private mapAdjustment(a: any): StockAdjustmentDTO {
    return {
      id: a.id,
      adjustmentNumber: a.adjustmentNumber,
      warehouseId: a.warehouseId,
      warehouseCode: a.warehouse.code,
      variantId: a.variantId,
      sku: a.variant.sku,
      productName: a.variant.product.name,
      pool: a.pool as InventoryPoolType,
      adjustmentType: a.adjustmentType,
      quantityDelta: a.quantityDelta,
      reason: a.reason,
      notes: a.notes,
      status: a.status,
      requestedByName: a.requestedBy.fullName,
      approvedByName: a.approvedBy?.fullName ?? null,
      rejectedByName: a.rejectedBy?.fullName ?? null,
      rejectionReason: a.rejectionReason,
      stockMovementId: a.stockMovementId,
      createdAt: a.createdAt.toISOString(),
      approvedAt: a.approvedAt?.toISOString() ?? null,
    };
  }

  async requestAdjustment(
    workerId: string,
    input: {
      warehouseId: string;
      storageZoneId?: string | null;
      variantId: string;
      batchId?: string | null;
      pool: InventoryPoolType;
      adjustmentType: string;
      quantityDelta: number;
      reason: string;
      notes?: string | null;
      idempotencyKey?: string;
    }
  ): Promise<StockAdjustmentDTO> {
    if (input.quantityDelta === 0) {
      throw makeDomainError('Quantity delta cannot be zero.', 400, 'ERR_ZERO_DELTA');
    }

    if (input.idempotencyKey) {
      const existing = await prisma.stockAdjustment.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        include: {
          warehouse: true,
          variant: { include: { product: true } },
          requestedBy: true,
          approvedBy: true,
          rejectedBy: true,
        },
      });
      if (existing) return this.mapAdjustment(existing);
    }

    const adjustmentNumber = `ADJ-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 6).toUpperCase()}`;
    const created = await prisma.stockAdjustment.create({
      data: {
        adjustmentNumber,
        warehouseId: input.warehouseId,
        storageZoneId: input.storageZoneId ?? null,
        variantId: input.variantId,
        batchId: input.batchId ?? null,
        pool: input.pool,
        adjustmentType: input.adjustmentType as any,
        quantityDelta: input.quantityDelta,
        reason: input.reason,
        notes: input.notes ?? null,
        status: 'PENDING_APPROVAL',
        requestedByWorkerId: workerId,
        idempotencyKey: input.idempotencyKey ?? null,
      },
      include: {
        warehouse: true,
        variant: { include: { product: true } },
        requestedBy: true,
        approvedBy: true,
        rejectedBy: true,
      },
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'STOCK_ADJUSTMENT_REQUESTED',
      resourceType: 'StockAdjustment',
      resourceId: created.id,
      details: { adjustmentNumber, adjustmentType: input.adjustmentType, quantityDelta: input.quantityDelta },
    });

    return this.mapAdjustment(created);
  }

  async approveAdjustment(workerId: string, adjustmentId: string, workerPermissions: string[]): Promise<StockAdjustmentDTO> {
    await prisma.$transaction(
      async (tx) => {
        const locked = (await tx.$queryRaw`
          SELECT id, adjustment_number, warehouse_id, storage_zone_id, variant_id, batch_id,
                 pool::text as pool, adjustment_type::text as adjustment_type, quantity_delta,
                 reason, status::text as status
          FROM stock_adjustments
          WHERE id = ${adjustmentId}
          FOR UPDATE
        `) as any[];

        if (locked.length === 0) {
          throw makeDomainError('Stock adjustment not found.', 404, 'ERR_ADJUSTMENT_NOT_FOUND');
        }
        const adj = locked[0];
        if (adj.status !== 'PENDING_APPROVAL') {
          throw makeDomainError(`Cannot approve adjustment in status ${adj.status}.`, 409, 'ERR_INVALID_STATE');
        }

        if (adj.adjustment_type === 'QC_RELEASE' && !workerPermissions.includes('QUALITY_APPROVE')) {
          throw makeDomainError(
            'Releasing quarantined stock back to saleable requires QUALITY_APPROVE permission.',
            403,
            'ERR_QC_APPROVAL_REQUIRED'
          );
        }

        const pos = await inventoryCoreService.lockOrCreateStockPosition(
          tx,
          adj.warehouse_id,
          adj.variant_id,
          adj.pool as InventoryPoolType
        );

        const qty = Math.abs(adj.quantity_delta);
        let movementType = 'STOCK_ADJUSTMENT';
        let qBefore = 'SALEABLE';
        let qAfter = 'SALEABLE';

        switch (adj.adjustment_type) {
          case 'INCREASE': {
            await tx.$executeRaw`
              UPDATE stock_positions
              SET saleable_on_hand = saleable_on_hand + ${qty},
                  available = available + ${qty},
                  version = version + 1,
                  updated_at = NOW()
              WHERE id = ${pos.id}
            `;
            break;
          }
          case 'DECREASE': {
            if (pos.available < qty) {
              throw makeDomainError(
                `Cannot decrease stock below reserved/committed units. Available: ${pos.available}, Requested decrease: ${qty}`,
                409,
                'ERR_INSUFFICIENT_AVAILABLE_STOCK'
              );
            }
            await tx.$executeRaw`
              UPDATE stock_positions
              SET saleable_on_hand = saleable_on_hand - ${qty},
                  available = available - ${qty},
                  version = version + 1,
                  updated_at = NOW()
              WHERE id = ${pos.id} AND available >= ${qty}
            `;
            break;
          }
          case 'QUARANTINE_MOVE': {
            if (pos.available < qty) {
              throw makeDomainError(
                `Insufficient available stock to quarantine. Available: ${pos.available}, Requested: ${qty}`,
                409,
                'ERR_INSUFFICIENT_AVAILABLE_STOCK'
              );
            }
            movementType = 'QUARANTINE';
            qBefore = 'SALEABLE';
            qAfter = 'QUARANTINED';
            await tx.$executeRaw`
              UPDATE stock_positions
              SET saleable_on_hand = saleable_on_hand - ${qty},
                  available = available - ${qty},
                  quarantined = quarantined + ${qty},
                  version = version + 1,
                  updated_at = NOW()
              WHERE id = ${pos.id} AND available >= ${qty}
            `;
            break;
          }
          case 'DAMAGE_WRITE_OFF': {
            if (pos.available < qty) {
              throw makeDomainError(
                `Insufficient available stock to mark damaged. Available: ${pos.available}, Requested: ${qty}`,
                409,
                'ERR_INSUFFICIENT_AVAILABLE_STOCK'
              );
            }
            movementType = 'DAMAGE';
            qBefore = 'SALEABLE';
            qAfter = 'DAMAGED';
            await tx.$executeRaw`
              UPDATE stock_positions
              SET saleable_on_hand = saleable_on_hand - ${qty},
                  available = available - ${qty},
                  damaged = damaged + ${qty},
                  version = version + 1,
                  updated_at = NOW()
              WHERE id = ${pos.id} AND available >= ${qty}
            `;
            break;
          }
          case 'REJECT_WRITE_OFF': {
            if (pos.available < qty) {
              throw makeDomainError(
                `Insufficient available stock to mark rejected. Available: ${pos.available}, Requested: ${qty}`,
                409,
                'ERR_INSUFFICIENT_AVAILABLE_STOCK'
              );
            }
            movementType = 'REJECT';
            qBefore = 'SALEABLE';
            qAfter = 'REJECTED';
            await tx.$executeRaw`
              UPDATE stock_positions
              SET saleable_on_hand = saleable_on_hand - ${qty},
                  available = available - ${qty},
                  rejected = rejected + ${qty},
                  version = version + 1,
                  updated_at = NOW()
              WHERE id = ${pos.id} AND available >= ${qty}
            `;
            break;
          }
          case 'QC_RELEASE': {
            if (pos.quarantined < qty) {
              throw makeDomainError(
                `Insufficient quarantined stock to release. Quarantined: ${pos.quarantined}, Requested: ${qty}`,
                409,
                'ERR_INSUFFICIENT_QUARANTINE'
              );
            }
            movementType = 'QC_RELEASE';
            qBefore = 'QUARANTINED';
            qAfter = 'SALEABLE';
            await tx.$executeRaw`
              UPDATE stock_positions
              SET quarantined = quarantined - ${qty},
                  saleable_on_hand = saleable_on_hand + ${qty},
                  available = available + ${qty},
                  version = version + 1,
                  updated_at = NOW()
              WHERE id = ${pos.id} AND quarantined >= ${qty}
            `;
            break;
          }
          case 'SCRAP': {
            const nonSaleableTotal = pos.damaged + pos.rejected + pos.quarantined;
            if (nonSaleableTotal < qty) {
              throw makeDomainError(
                `Insufficient non-saleable stock to scrap. Non-saleable: ${nonSaleableTotal}, Requested: ${qty}`,
                409,
                'ERR_INSUFFICIENT_NON_SALEABLE'
              );
            }
            let rem = qty;
            const takeDamaged = Math.min(rem, pos.damaged);
            rem -= takeDamaged;
            const takeRejected = Math.min(rem, pos.rejected);
            rem -= takeRejected;
            const takeQuarantined = Math.min(rem, pos.quarantined);
            movementType = 'SCRAP';
            qBefore = 'NON_SALEABLE';
            qAfter = 'SCRAPPED';
            await tx.$executeRaw`
              UPDATE stock_positions
              SET damaged = damaged - ${takeDamaged},
                  rejected = rejected - ${takeRejected},
                  quarantined = quarantined - ${takeQuarantined},
                  version = version + 1,
                  updated_at = NOW()
              WHERE id = ${pos.id}
            `;
            break;
          }
          default:
            throw makeDomainError(`Unsupported adjustment type ${adj.adjustment_type}.`, 400, 'ERR_UNSUPPORTED_ADJUSTMENT');
        }

        const movement = await inventoryCoreService.recordMovement(tx, {
          movementType,
          variantId: adj.variant_id,
          quantity: qty,
          sourceWarehouseId: ['DECREASE', 'SCRAP'].includes(adj.adjustment_type) ? adj.warehouse_id : null,
          destWarehouseId: ['DECREASE', 'SCRAP'].includes(adj.adjustment_type) ? null : adj.warehouse_id,
          sourcePool: ['DECREASE', 'QUARANTINE_MOVE', 'DAMAGE_WRITE_OFF', 'REJECT_WRITE_OFF'].includes(adj.adjustment_type)
            ? (adj.pool as InventoryPoolType)
            : null,
          destPool: ['INCREASE', 'QC_RELEASE'].includes(adj.adjustment_type) ? (adj.pool as InventoryPoolType) : null,
          batchId: adj.batch_id,
          referenceType: 'STOCK_ADJUSTMENT',
          referenceId: adj.id,
          correlationId: adj.adjustment_number,
          qualityStatusBefore: qBefore,
          qualityStatusAfter: qAfter,
          actorWorkerId: workerId,
          reason: `${adj.adjustment_type}: ${adj.reason}`,
        });

        await tx.stockAdjustment.update({
          where: { id: adjustmentId },
          data: {
            status: 'APPLIED',
            approvedByWorkerId: workerId,
            approvedAt: new Date(),
            stockMovementId: movement.id,
          },
        });
      },
      { timeout: 15000 }
    );

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'STOCK_ADJUSTMENT_APPROVED',
      resourceType: 'StockAdjustment',
      resourceId: adjustmentId,
    });

    const updated = await prisma.stockAdjustment.findUnique({
      where: { id: adjustmentId },
      include: {
        warehouse: true,
        variant: { include: { product: true } },
        requestedBy: true,
        approvedBy: true,
        rejectedBy: true,
      },
    });
    return this.mapAdjustment(updated!);
  }

  async rejectAdjustment(workerId: string, adjustmentId: string, rejectionReason: string): Promise<StockAdjustmentDTO> {
    const existing = await prisma.stockAdjustment.findUnique({ where: { id: adjustmentId } });
    if (!existing) throw makeDomainError('Stock adjustment not found.', 404, 'ERR_ADJUSTMENT_NOT_FOUND');
    if (existing.status !== 'PENDING_APPROVAL') {
      throw makeDomainError(`Cannot reject adjustment in status ${existing.status}.`, 409, 'ERR_INVALID_STATE');
    }

    const updated = await prisma.stockAdjustment.update({
      where: { id: adjustmentId },
      data: {
        status: 'REJECTED',
        rejectedByWorkerId: workerId,
        rejectionReason,
      },
      include: {
        warehouse: true,
        variant: { include: { product: true } },
        requestedBy: true,
        approvedBy: true,
        rejectedBy: true,
      },
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'STOCK_ADJUSTMENT_REJECTED',
      resourceType: 'StockAdjustment',
      resourceId: adjustmentId,
      details: { rejectionReason },
    });

    return this.mapAdjustment(updated);
  }

  /**
   * Compensating reversal of an APPLIED adjustment (never mutates/deletes original StockMovement).
   */
  async reverseAdjustment(workerId: string, adjustmentId: string, reason: string): Promise<StockAdjustmentDTO> {
    await prisma.$transaction(
      async (tx) => {
        const locked = (await tx.$queryRaw`
          SELECT id, adjustment_number, warehouse_id, variant_id, pool::text as pool,
                 adjustment_type::text as adjustment_type, quantity_delta, status::text as status,
                 stock_movement_id
          FROM stock_adjustments
          WHERE id = ${adjustmentId}
          FOR UPDATE
        `) as any[];
        if (locked.length === 0) throw makeDomainError('Stock adjustment not found.', 404, 'ERR_ADJUSTMENT_NOT_FOUND');
        const adj = locked[0];
        if (adj.status !== 'APPLIED') {
          throw makeDomainError(`Only APPLIED adjustments can be reversed (current: ${adj.status}).`, 409, 'ERR_INVALID_STATE');
        }

        const pos = await inventoryCoreService.lockOrCreateStockPosition(
          tx,
          adj.warehouse_id,
          adj.variant_id,
          adj.pool as InventoryPoolType
        );
        const qty = Math.abs(adj.quantity_delta);

        if (adj.adjustment_type === 'INCREASE') {
          if (pos.available < qty) {
            throw makeDomainError(
              `Cannot reverse INCREASE: only ${pos.available} available (need ${qty}).`,
              409,
              'ERR_INSUFFICIENT_AVAILABLE_STOCK'
            );
          }
          await tx.$executeRaw`
            UPDATE stock_positions
            SET saleable_on_hand = saleable_on_hand - ${qty},
                available = available - ${qty},
                version = version + 1,
                updated_at = NOW()
            WHERE id = ${pos.id} AND available >= ${qty}
          `;
        } else if (adj.adjustment_type === 'DECREASE') {
          await tx.$executeRaw`
            UPDATE stock_positions
            SET saleable_on_hand = saleable_on_hand + ${qty},
                available = available + ${qty},
                version = version + 1,
                updated_at = NOW()
            WHERE id = ${pos.id}
          `;
        } else {
          throw makeDomainError(
            `Compensating reversal supported for INCREASE/DECREASE; use QC_RELEASE or new adjustment for ${adj.adjustment_type}.`,
            409,
            'ERR_REVERSAL_UNSUPPORTED'
          );
        }

        await inventoryCoreService.recordMovement(tx, {
          movementType: 'REVERSAL',
          variantId: adj.variant_id,
          quantity: qty,
          sourceWarehouseId: adj.adjustment_type === 'INCREASE' ? adj.warehouse_id : null,
          destWarehouseId: adj.adjustment_type === 'DECREASE' ? adj.warehouse_id : null,
          sourcePool: adj.adjustment_type === 'INCREASE' ? (adj.pool as InventoryPoolType) : null,
          destPool: adj.adjustment_type === 'DECREASE' ? (adj.pool as InventoryPoolType) : null,
          referenceType: 'STOCK_ADJUSTMENT_REVERSAL',
          referenceId: adj.id,
          correlationId: adj.adjustment_number,
          reversedMovementId: adj.stock_movement_id ?? null,
          actorWorkerId: workerId,
          reason: `Reversal of ${adj.adjustment_number}: ${reason}`,
        });

        await tx.stockAdjustment.update({
          where: { id: adjustmentId },
          data: { status: 'REVERSED' },
        });
      },
      { timeout: 15000 }
    );

    const updated = await prisma.stockAdjustment.findUnique({
      where: { id: adjustmentId },
      include: {
        warehouse: true,
        variant: { include: { product: true } },
        requestedBy: true,
        approvedBy: true,
        rejectedBy: true,
      },
    });
    return this.mapAdjustment(updated!);
  }
}

export const stockAdjustmentService = new StockAdjustmentService();
