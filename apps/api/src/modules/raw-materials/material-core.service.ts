import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { prisma } from '../../lib/prisma';

export type TxClient = Prisma.TransactionClient;

export function round2(n: number | Prisma.Decimal): number {
  const num = typeof n === 'number' ? n : Number(n.toString());
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

function makeErr(statusCode: number, code: string, message: string) {
  return Object.assign(new Error(message), { statusCode, code });
}

function nextMovementNumber(prefix = 'MMV'): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 6).toUpperCase()}`;
}

export class MaterialCoreService {
  /**
   * Lock and return the material stock position for (materialId, warehouseId).
   * Creates a zeroed position if none exists yet.
   */
  async lockStockPositionTx(tx: TxClient, materialId: string, warehouseId: string, uom: string) {
    await tx.$executeRaw`
      INSERT INTO material_stock_positions (id, material_id, warehouse_id, physical_quantity, reserved_quantity, available_quantity, quarantined_quantity, rejected_quantity, in_transit_quantity, issued_quantity, uom, updated_at)
      VALUES (${randomUUID()}, ${materialId}, ${warehouseId}, 0, 0, 0, 0, 0, 0, 0, ${uom}::"MaterialUom", NOW())
      ON CONFLICT (material_id, warehouse_id) DO NOTHING
    `;
    const rows = await tx.$queryRaw<
      Array<{
        id: string;
        physical_quantity: Prisma.Decimal;
        reserved_quantity: Prisma.Decimal;
        available_quantity: Prisma.Decimal;
        quarantined_quantity: Prisma.Decimal;
        rejected_quantity: Prisma.Decimal;
        in_transit_quantity: Prisma.Decimal;
        issued_quantity: Prisma.Decimal;
        uom: string;
      }>
    >`
      SELECT id, physical_quantity, reserved_quantity, available_quantity, quarantined_quantity, rejected_quantity, in_transit_quantity, issued_quantity, uom
      FROM material_stock_positions
      WHERE material_id = ${materialId} AND warehouse_id = ${warehouseId}
      FOR UPDATE
    `;
    return rows[0];
  }

  /**
   * Receive incoming material into Quarantine (if requiresInspection) or Available stock.
   * Creates MaterialBatch, optional DyeLot and FabricRolls, and records PURCHASE_RECEIPT movement.
   */
  async receiveMaterialTx(
    tx: TxClient,
    params: {
      materialId: string;
      supplierId: string;
      purchaseOrderId?: string | null;
      goodsReceiptId?: string | null;
      warehouseId: string;
      storageZoneId?: string | null;
      quantity: number;
      unitCostPaise: number;
      supplierLotNumber?: string | null;
      dyeLot?: string | null;
      requiresInspection: boolean;
      actorWorkerId: string;
      correlationId?: string;
      rolls?: Array<{
        rollCode: string;
        supplierRollRef?: string | null;
        lengthMeters: number;
        widthInches: number;
        gsm: number;
        color: string;
        weightKg?: number | null;
      }>;
    }
  ) {
    const qty = round2(params.quantity);
    if (qty <= 0) throw makeErr(400, 'INVALID_QUANTITY', 'Receipt quantity must be positive.');

    const material = await tx.rawMaterial.findUnique({ where: { id: params.materialId } });
    if (!material) throw makeErr(404, 'MATERIAL_NOT_FOUND', 'Raw material not found.');

    if (params.rolls && params.rolls.length > 0) {
      const rollSum = round2(params.rolls.reduce((s, r) => s + r.lengthMeters, 0));
      if (Math.abs(rollSum - qty) > 0.01) {
        throw makeErr(
          400,
          'ROLL_BATCH_MISMATCH',
          `Sum of fabric roll lengths (${rollSum}) must equal batch received quantity (${qty}).`
        );
      }
    }

    const pos = await this.lockStockPositionTx(tx, params.materialId, params.warehouseId, material.uom);
    const prevPhys = round2(pos.physical_quantity);
    const prevQuar = round2(pos.quarantined_quantity);
    const prevAvail = round2(pos.available_quantity);

    const newPhys = round2(prevPhys + qty);
    const newQuar = params.requiresInspection ? round2(prevQuar + qty) : prevQuar;
    const newAvail = params.requiresInspection ? prevAvail : round2(prevAvail + qty);

    await tx.$executeRaw`
      UPDATE material_stock_positions
      SET physical_quantity = ${newPhys},
          quarantined_quantity = ${newQuar},
          available_quantity = ${newAvail},
          updated_at = NOW()
      WHERE id = ${pos.id}
    `;

    const batchCode = `MB-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 5).toUpperCase()}`;
    const batch = await tx.materialBatch.create({
      data: {
        batchCode,
        materialId: params.materialId,
        supplierId: params.supplierId,
        purchaseOrderId: params.purchaseOrderId ?? null,
        goodsReceiptId: params.goodsReceiptId ?? null,
        supplierLotNumber: params.supplierLotNumber ?? null,
        initialQuantity: qty,
        remainingQuantity: qty,
        quarantinedQuantity: params.requiresInspection ? qty : 0,
        rejectedQuantity: 0,
        uom: material.uom,
        unitCostPaise: params.unitCostPaise,
        inspectionStatus: params.requiresInspection ? 'QUARANTINE' : 'ACCEPTED',
        warehouseId: params.warehouseId,
        storageZoneId: params.storageZoneId ?? null,
      },
    });

    if (params.dyeLot) {
      const existingLot = await tx.dyeLot.findUnique({ where: { lotCode: params.dyeLot } });
      if (!existingLot) {
        await tx.dyeLot.create({
          data: {
            lotCode: params.dyeLot,
            materialId: params.materialId,
            materialBatchId: batch.id,
            supplierId: params.supplierId,
            shadeCode: params.rolls?.[0]?.color ?? material.fabricColor ?? 'STANDARD',
            approvalStatus: params.requiresInspection ? 'PENDING' : 'APPROVED',
          },
        });
      }
    }

    const createdRolls = [];
    if (params.rolls && params.rolls.length > 0) {
      for (const r of params.rolls) {
        const roll = await tx.fabricRoll.create({
          data: {
            rollCode: r.rollCode,
            materialBatchId: batch.id,
            fabricType: material.name,
            color: r.color,
            dyeLot: params.dyeLot ?? params.supplierLotNumber ?? batchCode,
            supplierRollRef: r.supplierRollRef ?? null,
            widthInches: r.widthInches,
            gsm: r.gsm,
            weightKg: r.weightKg ?? null,
            unitCostPaise: params.unitCostPaise,
            initialLengthMeters: round2(r.lengthMeters),
            remainingLengthMeters: round2(r.lengthMeters),
            qualityStatus: params.requiresInspection ? 'QUARANTINE' : 'AVAILABLE',
            warehouseId: params.warehouseId,
            storageZoneId: params.storageZoneId ?? null,
          },
        });
        createdRolls.push(roll);
      }
    }

    await tx.materialMovement.create({
      data: {
        movementNumber: nextMovementNumber('RCPT'),
        movementType: 'PURCHASE_RECEIPT',
        materialId: params.materialId,
        materialBatchId: batch.id,
        destWarehouseId: params.warehouseId,
        storageZoneId: params.storageZoneId ?? null,
        quantity: qty,
        previousBalance: prevPhys,
        resultingBalance: newPhys,
        qualityClassification: params.requiresInspection ? 'QUARANTINE' : 'AVAILABLE',
        correlationId: params.correlationId ?? null,
        uom: material.uom,
        referenceType: 'GOODS_RECEIPT',
        referenceId: params.goodsReceiptId ?? params.purchaseOrderId ?? batch.id,
        actorWorkerId: params.actorWorkerId,
        reason: params.requiresInspection ? 'Goods receipt into quality hold' : 'Goods receipt into available stock',
      },
    });

    return { batch, rolls: createdRolls };
  }

  /**
   * Inspect a quarantined MaterialBatch: transitions quarantined_quantity into accepted (available)
   * or rejected_quantity without ever double-counting physical_quantity.
   */
  async inspectBatchOutcomeTx(
    tx: TxClient,
    params: {
      batchId: string;
      acceptedQuantity: number;
      rejectedQuantity: number;
      quarantinedQuantity: number;
      actorWorkerId: string;
      notes?: string | null;
      rollDecisions?: Array<{ rollId: string; qualityStatus: 'AVAILABLE' | 'QUARANTINE' | 'REJECTED' }>;
    }
  ) {
    const batchRows = await tx.$queryRaw<
      Array<{
        id: string;
        material_id: string;
        warehouse_id: string;
        purchase_order_id: string | null;
        quarantined_quantity: Prisma.Decimal;
        uom: string;
      }>
    >`
      SELECT id, material_id, warehouse_id, purchase_order_id, quarantined_quantity, uom
      FROM material_batches
      WHERE id = ${params.batchId}
      FOR UPDATE
    `;
    const batch = batchRows[0];
    if (!batch) throw makeErr(404, 'BATCH_NOT_FOUND', 'Material batch not found.');

    const currentQuar = round2(batch.quarantined_quantity);
    const accepted = round2(params.acceptedQuantity);
    const rejected = round2(params.rejectedQuantity);
    const remainQuar = round2(params.quarantinedQuantity);

    if (currentQuar <= 0) {
      throw makeErr(409, 'NO_QUARANTINE_TO_INSPECT', 'Material batch has no quarantined quantity pending inspection.');
    }
    if (Math.abs(accepted + rejected + remainQuar - currentQuar) > 0.01) {
      throw makeErr(
        400,
        'INSPECTION_QTY_MISMATCH',
        `Accepted (${accepted}) + Rejected (${rejected}) + Quarantined (${remainQuar}) must equal current quarantined quantity (${currentQuar}).`
      );
    }

    const pos = await this.lockStockPositionTx(tx, batch.material_id, batch.warehouse_id, batch.uom);
    const posQuar = round2(pos.quarantined_quantity);
    const posAvail = round2(pos.available_quantity);
    const posRej = round2(pos.rejected_quantity);

    const releasedFromQuar = round2(accepted + rejected);
    if (posQuar < releasedFromQuar - 0.01) {
      throw makeErr(409, 'QUARANTINE_BALANCE_CONFLICT', 'Warehouse quarantine balance is insufficient for inspection outcome.');
    }

    const newPosQuar = round2(posQuar - releasedFromQuar);
    const newPosAvail = round2(posAvail + accepted);
    const newPosRej = round2(posRej + rejected);

    await tx.$executeRaw`
      UPDATE material_stock_positions
      SET quarantined_quantity = ${newPosQuar},
          available_quantity = ${newPosAvail},
          rejected_quantity = ${newPosRej},
          updated_at = NOW()
      WHERE id = ${pos.id}
    `;

    const nextStatus =
      remainQuar > 0 ? 'QUARANTINE' : accepted > 0 ? 'ACCEPTED' : 'REJECTED';

    await tx.materialBatch.update({
      where: { id: batch.id },
      data: {
        quarantinedQuantity: remainQuar,
        rejectedQuantity: { increment: rejected },
        inspectionStatus: nextStatus,
      },
    });

    if (params.rollDecisions && params.rollDecisions.length > 0) {
      for (const rd of params.rollDecisions) {
        await tx.fabricRoll.updateMany({
          where: { id: rd.rollId, materialBatchId: batch.id },
          data: { qualityStatus: rd.qualityStatus },
        });
      }
    } else if (remainQuar === 0) {
      await tx.fabricRoll.updateMany({
        where: { materialBatchId: batch.id, qualityStatus: 'QUARANTINE' },
        data: { qualityStatus: accepted > 0 ? 'AVAILABLE' : 'REJECTED' },
      });
    }

    if (batch.purchase_order_id) {
      const poItem = await tx.purchaseOrderItem.findFirst({
        where: { purchaseOrderId: batch.purchase_order_id, materialId: batch.material_id },
      });
      if (poItem) {
        await tx.purchaseOrderItem.update({
          where: { id: poItem.id },
          data: {
            acceptedQuantity: { increment: accepted },
            rejectedQuantity: { increment: rejected },
          },
        });
      }
    }

    if (accepted > 0) {
      await tx.materialMovement.create({
        data: {
          movementNumber: nextMovementNumber('QCREL'),
          movementType: 'QC_RELEASE',
          materialId: batch.material_id,
          materialBatchId: batch.id,
          destWarehouseId: batch.warehouse_id,
          quantity: accepted,
          previousBalance: posAvail,
          resultingBalance: newPosAvail,
          qualityClassification: 'AVAILABLE',
          uom: batch.uom as any,
          referenceType: 'QUALITY_INSPECTION',
          referenceId: batch.id,
          actorWorkerId: params.actorWorkerId,
          reason: params.notes ?? 'Incoming material QC acceptance release',
        },
      });
    }

    if (rejected > 0) {
      await tx.materialMovement.create({
        data: {
          movementNumber: nextMovementNumber('QCREJ'),
          movementType: 'QC_REJECT',
          materialId: batch.material_id,
          materialBatchId: batch.id,
          sourceWarehouseId: batch.warehouse_id,
          quantity: rejected,
          previousBalance: posRej,
          resultingBalance: newPosRej,
          qualityClassification: 'REJECTED',
          uom: batch.uom as any,
          referenceType: 'QUALITY_INSPECTION',
          referenceId: batch.id,
          actorWorkerId: params.actorWorkerId,
          reason: params.notes ?? 'Incoming material QC rejection',
        },
      });
    }

    return { batchId: batch.id, acceptedQuantity: accepted, rejectedQuantity: rejected, quarantinedQuantity: remainQuar, inspectionStatus: nextStatus };
  }

  /**
   * Reserve accepted available material (never quarantined or rejected).
   */
  async reserveMaterialTx(
    tx: TxClient,
    params: {
      productionOrderId: string;
      materialId: string;
      warehouseId: string;
      materialBatchId?: string | null;
      fabricRollId?: string | null;
      quantity: number;
      actorWorkerId: string;
    }
  ) {
    const qty = round2(params.quantity);
    if (qty <= 0) throw makeErr(400, 'INVALID_QUANTITY', 'Reservation quantity must be positive.');

    const material = await tx.rawMaterial.findUnique({ where: { id: params.materialId } });
    if (!material) throw makeErr(404, 'MATERIAL_NOT_FOUND', 'Raw material not found.');

    if (params.materialBatchId) {
      const batchRows = await tx.$queryRaw<
        Array<{ id: string; inspection_status: string; remaining_quantity: Prisma.Decimal; quarantined_quantity: Prisma.Decimal; rejected_quantity: Prisma.Decimal }>
      >`
        SELECT id, inspection_status, remaining_quantity, quarantined_quantity, rejected_quantity
        FROM material_batches
        WHERE id = ${params.materialBatchId}
        FOR UPDATE
      `;
      const b = batchRows[0];
      if (!b) throw makeErr(404, 'BATCH_NOT_FOUND', 'Material batch not found.');
      if (b.inspection_status === 'REJECTED' || b.inspection_status === 'QUARANTINE' || b.inspection_status === 'PENDING') {
        throw makeErr(409, 'BATCH_NOT_ELIGIBLE', `Cannot reserve material batch with status ${b.inspection_status}.`);
      }
      const eligible = round2(Number(b.remaining_quantity) - Number(b.quarantined_quantity) - Number(b.rejected_quantity));
      if (eligible < qty) {
        throw makeErr(409, 'INSUFFICIENT_BATCH_STOCK', `Batch has only ${eligible} eligible units available.`);
      }
    }

    if (params.fabricRollId) {
      const rollRows = await tx.$queryRaw<
        Array<{ id: string; quality_status: string; remaining_length_meters: Prisma.Decimal }>
      >`
        SELECT id, quality_status, remaining_length_meters
        FROM fabric_rolls
        WHERE id = ${params.fabricRollId}
        FOR UPDATE
      `;
      const r = rollRows[0];
      if (!r) throw makeErr(404, 'ROLL_NOT_FOUND', 'Fabric roll not found.');
      if (r.quality_status !== 'AVAILABLE') {
        throw makeErr(409, 'ROLL_NOT_ELIGIBLE', `Cannot reserve fabric roll with quality status ${r.quality_status}.`);
      }
      if (round2(r.remaining_length_meters) < qty) {
        throw makeErr(409, 'INSUFFICIENT_ROLL_LENGTH', `Fabric roll has only ${round2(r.remaining_length_meters)}m remaining.`);
      }
    }

    const pos = await this.lockStockPositionTx(tx, params.materialId, params.warehouseId, material.uom);
    const avail = round2(pos.available_quantity);
    if (avail < qty) {
      throw makeErr(409, 'INSUFFICIENT_MATERIAL_STOCK', `Available stock (${avail}) is less than requested reservation (${qty}).`);
    }

    const newAvail = round2(avail - qty);
    const newRes = round2(Number(pos.reserved_quantity) + qty);

    await tx.$executeRaw`
      UPDATE material_stock_positions
      SET available_quantity = ${newAvail},
          reserved_quantity = ${newRes},
          updated_at = NOW()
      WHERE id = ${pos.id}
    `;

    const reservation = await tx.materialReservation.create({
      data: {
        productionOrderId: params.productionOrderId,
        materialId: params.materialId,
        materialBatchId: params.materialBatchId ?? null,
        fabricRollId: params.fabricRollId ?? null,
        reservedQuantity: qty,
        uom: material.uom,
        status: 'RESERVED',
      },
    });

    await tx.materialMovement.create({
      data: {
        movementNumber: nextMovementNumber('MRES'),
        movementType: 'RESERVATION',
        materialId: params.materialId,
        materialBatchId: params.materialBatchId ?? null,
        fabricRollId: params.fabricRollId ?? null,
        sourceWarehouseId: params.warehouseId,
        quantity: qty,
        previousBalance: avail,
        resultingBalance: newAvail,
        qualityClassification: 'RESERVED',
        uom: material.uom,
        referenceType: 'MATERIAL_RESERVATION',
        referenceId: reservation.id,
        actorWorkerId: params.actorWorkerId,
        reason: 'Material reservation for production order',
      },
    });

    return reservation;
  }

  /**
   * Release an active MaterialReservation back to available stock.
   */
  async releaseReservationTx(tx: TxClient, reservationId: string, warehouseId: string, actorWorkerId: string) {
    const resRows = await tx.$queryRaw<
      Array<{ id: string; material_id: string; reserved_quantity: Prisma.Decimal; consumed_quantity: Prisma.Decimal; released_quantity: Prisma.Decimal; uom: string; status: string }>
    >`
      SELECT id, material_id, reserved_quantity, consumed_quantity, released_quantity, uom, status
      FROM material_reservations
      WHERE id = ${reservationId}
      FOR UPDATE
    `;
    const res = resRows[0];
    if (!res) throw makeErr(404, 'RESERVATION_NOT_FOUND', 'Material reservation not found.');
    if (res.status === 'RELEASED' || res.status === 'CONSUMED') {
      throw makeErr(409, 'RESERVATION_ALREADY_CLOSED', `Reservation is already ${res.status}.`);
    }

    const toRelease = round2(Number(res.reserved_quantity) - Number(res.consumed_quantity) - Number(res.released_quantity));
    if (toRelease <= 0) {
      throw makeErr(409, 'NOTHING_TO_RELEASE', 'No remaining reserved quantity to release.');
    }

    const pos = await this.lockStockPositionTx(tx, res.material_id, warehouseId, res.uom);
    const newRes = Math.max(0, round2(Number(pos.reserved_quantity) - toRelease));
    const newAvail = round2(Number(pos.available_quantity) + toRelease);

    await tx.$executeRaw`
      UPDATE material_stock_positions
      SET reserved_quantity = ${newRes},
          available_quantity = ${newAvail},
          updated_at = NOW()
      WHERE id = ${pos.id}
    `;

    const updated = await tx.materialReservation.update({
      where: { id: res.id },
      data: {
        releasedQuantity: { increment: toRelease },
        status: 'RELEASED',
      },
    });

    await tx.materialMovement.create({
      data: {
        movementNumber: nextMovementNumber('MREL'),
        movementType: 'RESERVATION_RELEASE',
        materialId: res.material_id,
        destWarehouseId: warehouseId,
        quantity: toRelease,
        previousBalance: round2(pos.available_quantity),
        resultingBalance: newAvail,
        qualityClassification: 'AVAILABLE',
        uom: res.uom as any,
        referenceType: 'MATERIAL_RESERVATION',
        referenceId: res.id,
        actorWorkerId,
        reason: 'Material reservation released',
      },
    });

    return updated;
  }

  /**
   * Adjust material stock atomically with non-negative and reservation-protection invariants.
   */
  async adjustMaterialStockTx(
    tx: TxClient,
    params: {
      warehouseId: string;
      materialId: string;
      materialBatchId?: string | null;
      fabricRollId?: string | null;
      quantityDelta: number;
      reason: string;
      referenceType: string;
      referenceId: string;
      actorWorkerId: string;
    }
  ) {
    const delta = round2(params.quantityDelta);
    if (delta === 0) throw makeErr(400, 'ZERO_ADJUSTMENT', 'Adjustment delta cannot be zero.');

    const material = await tx.rawMaterial.findUnique({ where: { id: params.materialId } });
    if (!material) throw makeErr(404, 'MATERIAL_NOT_FOUND', 'Raw material not found.');

    const pos = await this.lockStockPositionTx(tx, params.materialId, params.warehouseId, material.uom);
    const prevPhys = round2(pos.physical_quantity);
    const prevAvail = round2(pos.available_quantity);

    const newPhys = round2(prevPhys + delta);
    const newAvail = round2(prevAvail + delta);

    if (newPhys < 0 || newAvail < 0) {
      throw makeErr(
        409,
        'NEGATIVE_MATERIAL_STOCK',
        `Adjustment (${delta}) would violate non-negative stock or active reservations (available: ${prevAvail}, physical: ${prevPhys}).`
      );
    }

    await tx.$executeRaw`
      UPDATE material_stock_positions
      SET physical_quantity = ${newPhys},
          available_quantity = ${newAvail},
          updated_at = NOW()
      WHERE id = ${pos.id}
    `;

    if (params.materialBatchId) {
      const bRows = await tx.$queryRaw<Array<{ remaining_quantity: Prisma.Decimal }>>`
        SELECT remaining_quantity FROM material_batches WHERE id = ${params.materialBatchId} FOR UPDATE
      `;
      if (bRows[0]) {
        const nextBatchRem = round2(Number(bRows[0].remaining_quantity) + delta);
        if (nextBatchRem < 0) throw makeErr(409, 'NEGATIVE_BATCH_STOCK', 'Adjustment would make batch balance negative.');
        await tx.materialBatch.update({ where: { id: params.materialBatchId }, data: { remainingQuantity: nextBatchRem } });
      }
    }

    if (params.fabricRollId) {
      const rRows = await tx.$queryRaw<Array<{ remaining_length_meters: Prisma.Decimal }>>`
        SELECT remaining_length_meters FROM fabric_rolls WHERE id = ${params.fabricRollId} FOR UPDATE
      `;
      if (rRows[0]) {
        const nextRollRem = round2(Number(rRows[0].remaining_length_meters) + delta);
        if (nextRollRem < 0) throw makeErr(409, 'NEGATIVE_ROLL_LENGTH', 'Adjustment would make fabric roll length negative.');
        await tx.fabricRoll.update({
          where: { id: params.fabricRollId },
          data: {
            remainingLengthMeters: nextRollRem,
            qualityStatus: nextRollRem === 0 ? 'EXHAUSTED' : undefined,
          },
        });
      }
    }

    await tx.materialMovement.create({
      data: {
        movementNumber: nextMovementNumber('MADJ'),
        movementType: 'ADJUSTMENT',
        materialId: params.materialId,
        materialBatchId: params.materialBatchId ?? null,
        fabricRollId: params.fabricRollId ?? null,
        sourceWarehouseId: delta < 0 ? params.warehouseId : null,
        destWarehouseId: delta > 0 ? params.warehouseId : null,
        quantity: Math.abs(delta),
        previousBalance: prevPhys,
        resultingBalance: newPhys,
        qualityClassification: 'AVAILABLE',
        uom: material.uom,
        referenceType: params.referenceType,
        referenceId: params.referenceId,
        actorWorkerId: params.actorWorkerId,
        reason: params.reason,
      },
    });

    return { previousPhysical: prevPhys, resultingPhysical: newPhys, previousAvailable: prevAvail, resultingAvailable: newAvail };
  }

  /**
   * Future Phase 13/14/15 Integration Contracts (read-only / isolated service boundaries).
   */
  async getMaterialPlanningSnapshot(materialId: string) {
    const [material, stock, openPoItems, batches] = await Promise.all([
      prisma.rawMaterial.findUnique({ where: { id: materialId } }),
      prisma.materialStockPosition.findMany({ where: { materialId } }),
      prisma.purchaseOrderItem.findMany({
        where: { materialId, purchaseOrder: { status: { in: ['APPROVED', 'ISSUED', 'PARTIALLY_RECEIVED'] } } },
        include: { purchaseOrder: { select: { expectedDeliveryDate: true, poNumber: true } } },
      }),
      prisma.materialBatch.findMany({
        where: { materialId, inspectionStatus: 'ACCEPTED', remainingQuantity: { gt: 0 } },
        select: { id: true, batchCode: true, remainingQuantity: true, unitCostPaise: true, supplierLotNumber: true },
      }),
    ]);
    if (!material) throw makeErr(404, 'MATERIAL_NOT_FOUND', 'Raw material not found.');
    const available = round2(stock.reduce((s, p) => s + Number(p.availableQuantity), 0));
    const reserved = round2(stock.reduce((s, p) => s + Number(p.reservedQuantity), 0));
    const incoming = round2(openPoItems.reduce((s, i) => s + Math.max(0, Number(i.orderedQuantity) - Number(i.receivedQuantity)), 0));
    return {
      materialId: material.id,
      materialCode: material.materialCode,
      uom: material.uom,
      standardCostPaise: material.standardCostPaise,
      availableQuantity: available,
      reservedQuantity: reserved,
      shortageQuantity: Math.max(0, round2(Number(material.reorderLevel) - available)),
      incomingPurchaseQuantity: incoming,
      eligibleBatches: batches,
    };
  }
}

export const materialCoreService = new MaterialCoreService();
