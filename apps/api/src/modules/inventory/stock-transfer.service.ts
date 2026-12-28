import { prisma } from '../../lib/prisma';
import { recordAuditEvent } from '../../lib/audit';
import { randomUUID } from 'crypto';
import { inventoryCoreService, makeDomainError } from './inventory-core.service';
import type { InventoryPoolType, StockTransferDTO } from '@riverridge/shared-types';

export class StockTransferService {
  async listTransfers(status?: string): Promise<StockTransferDTO[]> {
    const rows = await prisma.stockTransfer.findMany({
      where: status ? { status: status as any } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        sourceWarehouse: true,
        destWarehouse: true,
        requestedBy: true,
        approvedBy: true,
        dispatchedBy: true,
        receivedBy: true,
        items: {
          include: {
            variant: { include: { product: true } },
          },
        },
      },
    });
    return rows.map((t) => this.mapTransfer(t));
  }

  async getTransfer(transferId: string): Promise<StockTransferDTO> {
    const t = await prisma.stockTransfer.findUnique({
      where: { id: transferId },
      include: {
        sourceWarehouse: true,
        destWarehouse: true,
        requestedBy: true,
        approvedBy: true,
        dispatchedBy: true,
        receivedBy: true,
        items: {
          include: {
            variant: { include: { product: true } },
          },
        },
      },
    });
    if (!t) throw makeDomainError('Stock transfer not found.', 404, 'ERR_TRANSFER_NOT_FOUND');
    return this.mapTransfer(t);
  }

  private mapTransfer(t: any): StockTransferDTO {
    return {
      id: t.id,
      transferNumber: t.transferNumber,
      sourceWarehouseId: t.sourceWarehouseId,
      sourceWarehouseCode: t.sourceWarehouse.code,
      sourceWarehouseName: t.sourceWarehouse.name,
      destWarehouseId: t.destWarehouseId,
      destWarehouseCode: t.destWarehouse.code,
      destWarehouseName: t.destWarehouse.name,
      status: t.status,
      reason: t.reason,
      notes: t.notes,
      requestedByName: t.requestedBy.fullName,
      approvedByName: t.approvedBy?.fullName ?? null,
      dispatchedByName: t.dispatchedBy?.fullName ?? null,
      receivedByName: t.receivedBy?.fullName ?? null,
      requestedAt: t.requestedAt?.toISOString() ?? null,
      approvedAt: t.approvedAt?.toISOString() ?? null,
      dispatchedAt: t.dispatchedAt?.toISOString() ?? null,
      receivedAt: t.receivedAt?.toISOString() ?? null,
      completedAt: t.completedAt?.toISOString() ?? null,
      createdAt: t.createdAt.toISOString(),
      items: t.items.map((i: any) => ({
        id: i.id,
        variantId: i.variantId,
        sku: i.variant.sku,
        productName: i.variant.product.name,
        sourcePool: i.sourcePool as InventoryPoolType,
        destPool: i.destPool as InventoryPoolType,
        requestedQty: i.requestedQty,
        dispatchedQty: i.dispatchedQty,
        receivedQty: i.receivedQty,
        damagedQty: i.damagedQty,
        discrepancyQty: i.discrepancyQty,
        discrepancyReason: i.discrepancyReason,
      })),
    };
  }

  async createTransfer(
    workerId: string,
    input: {
      sourceWarehouseId: string;
      destWarehouseId: string;
      reason: string;
      notes?: string | null;
      submitImmediately?: boolean;
      items: Array<{
        variantId: string;
        batchId?: string | null;
        sourcePool: InventoryPoolType;
        destPool: InventoryPoolType;
        requestedQty: number;
      }>;
    }
  ): Promise<StockTransferDTO> {
    if (input.sourceWarehouseId === input.destWarehouseId) {
      throw makeDomainError('Source and destination warehouses must differ.', 400, 'ERR_SAME_WAREHOUSE');
    }

    const transferNumber = `TRF-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 6).toUpperCase()}`;
    const status = input.submitImmediately ? 'REQUESTED' : 'DRAFT';

    const created = await prisma.stockTransfer.create({
      data: {
        transferNumber,
        sourceWarehouseId: input.sourceWarehouseId,
        destWarehouseId: input.destWarehouseId,
        status,
        reason: input.reason,
        notes: input.notes ?? null,
        requestedByWorkerId: workerId,
        requestedAt: input.submitImmediately ? new Date() : null,
        items: {
          create: input.items.map((item) => ({
            variantId: item.variantId,
            batchId: item.batchId ?? null,
            sourcePool: item.sourcePool,
            destPool: item.destPool,
            requestedQty: item.requestedQty,
          })),
        },
      },
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'STOCK_TRANSFER_CREATED',
      resourceType: 'StockTransfer',
      resourceId: created.id,
      details: { transferNumber, status },
    });

    return this.getTransfer(created.id);
  }

  async submitTransfer(workerId: string, transferId: string): Promise<StockTransferDTO> {
    const trf = await prisma.stockTransfer.findUnique({ where: { id: transferId } });
    if (!trf) throw makeDomainError('Stock transfer not found.', 404, 'ERR_TRANSFER_NOT_FOUND');
    if (trf.status !== 'DRAFT') {
      throw makeDomainError(`Cannot submit transfer in status ${trf.status}.`, 409, 'ERR_INVALID_STATE');
    }
    await prisma.stockTransfer.update({
      where: { id: transferId },
      data: { status: 'REQUESTED', requestedAt: new Date() },
    });
    return this.getTransfer(transferId);
  }

  async approveTransfer(workerId: string, transferId: string): Promise<StockTransferDTO> {
    const trf = await prisma.stockTransfer.findUnique({ where: { id: transferId } });
    if (!trf) throw makeDomainError('Stock transfer not found.', 404, 'ERR_TRANSFER_NOT_FOUND');
    if (!['DRAFT', 'REQUESTED'].includes(trf.status)) {
      throw makeDomainError(`Cannot approve transfer in status ${trf.status}.`, 409, 'ERR_INVALID_STATE');
    }
    await prisma.stockTransfer.update({
      where: { id: transferId },
      data: { status: 'APPROVED', approvedByWorkerId: workerId, approvedAt: new Date() },
    });
    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'STOCK_TRANSFER_APPROVED',
      resourceType: 'StockTransfer',
      resourceId: transferId,
      details: { transferNumber: trf.transferNumber },
    });
    return this.getTransfer(transferId);
  }

  /**
   * Dispatch transfer from source warehouse:
   * - Locks source & destination StockPositions deterministically
   * - Verifies source available >= requestedQty (protects reserved/committed!)
   * - Deducts source saleable_on_hand & available
   * - Increments destination in_transit (conserving global physical units!)
   * - Writes WAREHOUSE_TRANSFER_DISPATCH StockMovement
   */
  async dispatchTransfer(workerId: string, transferId: string): Promise<StockTransferDTO> {
    await prisma.$transaction(
      async (tx) => {
        const lockedTrf = (await tx.$queryRaw`
          SELECT id, transfer_number, source_warehouse_id, dest_warehouse_id, status::text as status, reason
          FROM stock_transfers
          WHERE id = ${transferId}
          FOR UPDATE
        `) as any[];
        if (lockedTrf.length === 0) {
          throw makeDomainError('Stock transfer not found.', 404, 'ERR_TRANSFER_NOT_FOUND');
        }
        const trf = lockedTrf[0];
        if (trf.status !== 'APPROVED') {
          throw makeDomainError(`Transfer must be APPROVED before dispatch (current: ${trf.status}).`, 409, 'ERR_INVALID_STATE');
        }

        const items = await tx.stockTransferItem.findMany({
          where: { transferId },
          orderBy: { variantId: 'asc' },
        });

        for (const item of items) {
          // Deterministic lock order on (warehouseId, variantId, pool)
          const srcPos = await inventoryCoreService.lockOrCreateStockPosition(
            tx,
            trf.source_warehouse_id,
            item.variantId,
            item.sourcePool as InventoryPoolType
          );
          const dstPos = await inventoryCoreService.lockOrCreateStockPosition(
            tx,
            trf.dest_warehouse_id,
            item.variantId,
            item.destPool as InventoryPoolType
          );

          if (srcPos.available < item.requestedQty) {
            throw makeDomainError(
              `Insufficient available stock in source warehouse for variant ${item.variantId} (${item.sourcePool}). Available: ${srcPos.available}, Requested: ${item.requestedQty}`,
              409,
              'ERR_INSUFFICIENT_AVAILABLE_STOCK'
            );
          }

          await tx.$executeRaw`
            UPDATE stock_positions
            SET saleable_on_hand = saleable_on_hand - ${item.requestedQty},
                available = available - ${item.requestedQty},
                version = version + 1,
                updated_at = NOW()
            WHERE id = ${srcPos.id} AND available >= ${item.requestedQty}
          `;

          await tx.$executeRaw`
            UPDATE stock_positions
            SET in_transit = in_transit + ${item.requestedQty},
                version = version + 1,
                updated_at = NOW()
            WHERE id = ${dstPos.id}
          `;

          await tx.stockTransferItem.update({
            where: { id: item.id },
            data: { dispatchedQty: item.requestedQty },
          });

          await inventoryCoreService.recordMovement(tx, {
            movementType: 'WAREHOUSE_TRANSFER_DISPATCH',
            variantId: item.variantId,
            quantity: item.requestedQty,
            sourceWarehouseId: trf.source_warehouse_id,
            destWarehouseId: trf.dest_warehouse_id,
            sourcePool: item.sourcePool as InventoryPoolType,
            destPool: item.destPool as InventoryPoolType,
            batchId: item.batchId,
            referenceType: 'STOCK_TRANSFER',
            referenceId: transferId,
            correlationId: trf.transfer_number,
            actorWorkerId: workerId,
            reason: `Dispatched transfer ${trf.transfer_number}: ${trf.reason}`,
          });
        }

        await tx.stockTransfer.update({
          where: { id: transferId },
          data: {
            status: 'IN_TRANSIT',
            dispatchedByWorkerId: workerId,
            dispatchedAt: new Date(),
          },
        });
      },
      { timeout: 15000 }
    );

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'STOCK_TRANSFER_DISPATCHED',
      resourceType: 'StockTransfer',
      resourceId: transferId,
    });

    return this.getTransfer(transferId);
  }

  /**
   * Receive transfer at destination warehouse:
   * - Decrements destination in_transit by dispatchedQty
   * - Increments destination saleable_on_hand & available by receivedQty
   * - Increments destination damaged by damagedQty (if damaged in transit)
   * - Records discrepancyQty if receivedQty + damagedQty < dispatchedQty
   */
  async receiveTransfer(
    workerId: string,
    transferId: string,
    input: {
      notes?: string | null;
      items: Array<{
        transferItemId: string;
        receivedQty: number;
        damagedQty: number;
        discrepancyReason?: string | null;
      }>;
    }
  ): Promise<StockTransferDTO> {
    await prisma.$transaction(
      async (tx) => {
        const lockedTrf = (await tx.$queryRaw`
          SELECT id, transfer_number, source_warehouse_id, dest_warehouse_id, status::text as status, reason
          FROM stock_transfers
          WHERE id = ${transferId}
          FOR UPDATE
        `) as any[];
        if (lockedTrf.length === 0) {
          throw makeDomainError('Stock transfer not found.', 404, 'ERR_TRANSFER_NOT_FOUND');
        }
        const trf = lockedTrf[0];
        if (!['DISPATCHED', 'IN_TRANSIT', 'PARTIALLY_RECEIVED'].includes(trf.status)) {
          throw makeDomainError(
            `Transfer must be IN_TRANSIT or DISPATCHED to receive (current: ${trf.status}).`,
            409,
            'ERR_INVALID_STATE'
          );
        }

        const dbItems = await tx.stockTransferItem.findMany({
          where: { transferId },
          orderBy: { variantId: 'asc' },
        });
        const itemMap = new Map(dbItems.map((i) => [i.id, i]));

        let hasDiscrepancy = false;

        for (const rec of input.items) {
          const item = itemMap.get(rec.transferItemId);
          if (!item) {
            throw makeDomainError(`Transfer item ${rec.transferItemId} not found.`, 404, 'ERR_TRANSFER_ITEM_NOT_FOUND');
          }

          const totalAccounted = rec.receivedQty + rec.damagedQty;
          if (totalAccounted > item.dispatchedQty) {
            throw makeDomainError(
              `Received (${rec.receivedQty}) + Damaged (${rec.damagedQty}) cannot exceed Dispatched (${item.dispatchedQty}).`,
              400,
              'ERR_OVER_RECEIPT'
            );
          }

          const discrepancyQty = item.dispatchedQty - totalAccounted;
          if (discrepancyQty > 0 || rec.damagedQty > 0) {
            hasDiscrepancy = true;
          }

          const dstPos = await inventoryCoreService.lockOrCreateStockPosition(
            tx,
            trf.dest_warehouse_id,
            item.variantId,
            item.destPool as InventoryPoolType
          );

          if (dstPos.in_transit < item.dispatchedQty) {
            throw makeDomainError(
              `In-transit balance mismatch for ${item.variantId}.`,
              409,
              'ERR_IN_TRANSIT_MISMATCH'
            );
          }

          await tx.$executeRaw`
            UPDATE stock_positions
            SET in_transit = in_transit - ${item.dispatchedQty},
                saleable_on_hand = saleable_on_hand + ${rec.receivedQty},
                available = available + ${rec.receivedQty},
                damaged = damaged + ${rec.damagedQty},
                version = version + 1,
                updated_at = NOW()
            WHERE id = ${dstPos.id}
          `;

          await tx.stockTransferItem.update({
            where: { id: item.id },
            data: {
              receivedQty: rec.receivedQty,
              damagedQty: rec.damagedQty,
              discrepancyQty,
              discrepancyReason: rec.discrepancyReason ?? null,
            },
          });

          if (rec.receivedQty > 0) {
            await inventoryCoreService.recordMovement(tx, {
              movementType: 'WAREHOUSE_TRANSFER_RECEIPT',
              variantId: item.variantId,
              quantity: rec.receivedQty,
              sourceWarehouseId: trf.source_warehouse_id,
              destWarehouseId: trf.dest_warehouse_id,
              sourcePool: item.sourcePool as InventoryPoolType,
              destPool: item.destPool as InventoryPoolType,
              batchId: item.batchId,
              referenceType: 'STOCK_TRANSFER',
              referenceId: transferId,
              correlationId: trf.transfer_number,
              actorWorkerId: workerId,
              reason: `Received transfer ${trf.transfer_number}`,
            });
          }

          if (rec.damagedQty > 0) {
            await inventoryCoreService.recordMovement(tx, {
              movementType: 'DAMAGE',
              variantId: item.variantId,
              quantity: rec.damagedQty,
              sourceWarehouseId: trf.source_warehouse_id,
              destWarehouseId: trf.dest_warehouse_id,
              destPool: item.destPool as InventoryPoolType,
              referenceType: 'STOCK_TRANSFER',
              referenceId: transferId,
              correlationId: trf.transfer_number,
              qualityStatusBefore: 'IN_TRANSIT',
              qualityStatusAfter: 'DAMAGED',
              actorWorkerId: workerId,
              reason: rec.discrepancyReason || `Damaged in transit (${trf.transfer_number})`,
            });
          }
        }

        const now = new Date();
        await tx.stockTransfer.update({
          where: { id: transferId },
          data: {
            status: hasDiscrepancy ? 'DISCREPANCY' : 'COMPLETED',
            receivedByWorkerId: workerId,
            receivedAt: now,
            completedAt: now,
            ...(input.notes ? { notes: input.notes } : {}),
          },
        });
      },
      { timeout: 15000 }
    );

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'STOCK_TRANSFER_RECEIVED',
      resourceType: 'StockTransfer',
      resourceId: transferId,
    });

    return this.getTransfer(transferId);
  }

  async cancelTransfer(workerId: string, transferId: string): Promise<StockTransferDTO> {
    const trf = await prisma.stockTransfer.findUnique({ where: { id: transferId } });
    if (!trf) throw makeDomainError('Stock transfer not found.', 404, 'ERR_TRANSFER_NOT_FOUND');
    if (['DISPATCHED', 'IN_TRANSIT', 'PARTIALLY_RECEIVED', 'RECEIVED', 'COMPLETED', 'DISCREPANCY'].includes(trf.status)) {
      throw makeDomainError(`Cannot cancel transfer after dispatch (status: ${trf.status}).`, 409, 'ERR_CANNOT_CANCEL_DISPATCHED');
    }
    await prisma.stockTransfer.update({
      where: { id: transferId },
      data: { status: 'CANCELLED' },
    });
    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'STOCK_TRANSFER_CANCELLED',
      resourceType: 'StockTransfer',
      resourceId: transferId,
    });
    return this.getTransfer(transferId);
  }
}

export const stockTransferService = new StockTransferService();
