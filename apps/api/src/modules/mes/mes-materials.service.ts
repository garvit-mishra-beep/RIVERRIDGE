import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { prisma } from '../../lib/prisma';
import { materialCoreService, round2 } from '../raw-materials/material-core.service';
import { makeMesErr } from './mes-core.service';

export class MesMaterialsService {
  async issueMaterial(
    data: {
      productionOrderId: string;
      manufacturingBatchId?: string | null;
      materialId: string;
      warehouseId: string;
      materialBatchId?: string | null;
      fabricRollId?: string | null;
      quantity: number;
      isAdditionalIssue: boolean;
      reason?: string | null;
      receivedByWorkerId?: string | null;
      idempotencyKey: string;
    },
    workerId: string
  ) {
    const qty = round2(data.quantity);
    if (qty <= 0) throw makeMesErr(400, 'INVALID_QUANTITY', 'Issue quantity must be positive.');

    return prisma.$transaction(async (tx) => {
      const existing = await tx.materialIssue.findUnique({ where: { idempotencyKey: data.idempotencyKey } });
      if (existing) return existing;

      const po = await tx.productionOrder.findUnique({ where: { id: data.productionOrderId } });
      if (!po) throw makeMesErr(404, 'PRODUCTION_ORDER_NOT_FOUND', 'Production order not found.');
      if (po.status === 'CANCELLED' || po.status === 'COMPLETED') {
        throw makeMesErr(409, 'PRODUCTION_ORDER_CLOSED', `Cannot issue material to ${po.status} production order.`);
      }

      const material = await tx.rawMaterial.findUnique({ where: { id: data.materialId } });
      if (!material) throw makeMesErr(404, 'MATERIAL_NOT_FOUND', 'Raw material not found.');

      let unitCostPaise = material.standardCostPaise;

      if (data.materialBatchId) {
        const mbRows = await tx.$queryRaw<Array<{ id: string; inspection_status: string; remaining_quantity: Prisma.Decimal; unit_cost_paise: number }>>`
          SELECT id, inspection_status::text as inspection_status, remaining_quantity, unit_cost_paise FROM material_batches WHERE id = ${data.materialBatchId} FOR UPDATE
        `;
        const mb = mbRows[0];
        if (!mb) throw makeMesErr(404, 'MATERIAL_BATCH_NOT_FOUND', 'Material batch not found.');
        if (mb.inspection_status !== 'ACCEPTED') {
          throw makeMesErr(409, 'BATCH_NOT_ELIGIBLE', `Material batch is in ${mb.inspection_status} status and cannot be issued.`);
        }
        if (Number(mb.remaining_quantity) < qty) {
          throw makeMesErr(409, 'INSUFFICIENT_BATCH_QUANTITY', `Material batch has ${mb.remaining_quantity} remaining, requested ${qty}.`);
        }
        unitCostPaise = mb.unit_cost_paise;
        await tx.materialBatch.update({
          where: { id: mb.id },
          data: { remainingQuantity: round2(Number(mb.remaining_quantity) - qty) },
        });
      }

      if (data.fabricRollId) {
        const rollRows = await tx.$queryRaw<Array<{ id: string; quality_status: string; remaining_length_meters: Prisma.Decimal; unit_cost_paise: number }>>`
          SELECT id, quality_status, remaining_length_meters, unit_cost_paise FROM fabric_rolls WHERE id = ${data.fabricRollId} FOR UPDATE
        `;
        const roll = rollRows[0];
        if (!roll) throw makeMesErr(404, 'FABRIC_ROLL_NOT_FOUND', 'Fabric roll not found.');
        if (roll.quality_status !== 'AVAILABLE') {
          throw makeMesErr(409, 'FABRIC_ROLL_NOT_ELIGIBLE', `Fabric roll is ${roll.quality_status} and cannot be issued.`);
        }
        if (Number(roll.remaining_length_meters) < qty) {
          throw makeMesErr(409, 'INSUFFICIENT_ROLL_LENGTH', `Fabric roll has ${roll.remaining_length_meters}m remaining, requested ${qty}m.`);
        }
        if (roll.unit_cost_paise > 0) unitCostPaise = roll.unit_cost_paise;
        const nextLen = round2(Number(roll.remaining_length_meters) - qty);
        await tx.fabricRoll.update({
          where: { id: roll.id },
          data: { remainingLengthMeters: nextLen, qualityStatus: nextLen <= 0 ? 'EXHAUSTED' : 'AVAILABLE' },
        });
      }

      const pos = await materialCoreService.lockStockPositionTx(tx, data.materialId, data.warehouseId, material.uom);
      const phys = Number(pos.physical_quantity);
      const resv = Number(pos.reserved_quantity);
      const avail = Number(pos.available_quantity);

      // Check reservation for this PO
      const poRes = await tx.materialReservation.findFirst({
        where: { productionOrderId: data.productionOrderId, materialId: data.materialId, status: { in: ['RESERVED', 'PARTIALLY_CONSUMED'] } },
      });

      let usedFromReserved = 0;
      let usedFromAvailable = 0;

      if (!data.isAdditionalIssue && poRes) {
        const resRemaining = round2(Number(poRes.reservedQuantity) - Number(poRes.consumedQuantity));
        usedFromReserved = Math.min(qty, resRemaining, resv);
        usedFromAvailable = round2(qty - usedFromReserved);
      } else {
        usedFromAvailable = qty;
      }

      if (usedFromAvailable > avail) {
        throw makeMesErr(409, 'INSUFFICIENT_AVAILABLE_MATERIAL', `Available unreserved stock (${avail}) is less than required (${usedFromAvailable}).`);
      }
      if (phys < qty) {
        throw makeMesErr(409, 'INSUFFICIENT_PHYSICAL_MATERIAL', `Physical stock (${phys}) is less than issue quantity (${qty}).`);
      }

      await tx.materialStockPosition.update({
        where: { id: pos.id },
        data: {
          physicalQuantity: round2(phys - qty),
          reservedQuantity: round2(resv - usedFromReserved),
          availableQuantity: round2(avail - usedFromAvailable),
          issuedQuantity: round2(Number(pos.issued_quantity) + qty),
        },
      });

      if (poRes && usedFromReserved > 0) {
        const nextConsumed = round2(Number(poRes.consumedQuantity) + usedFromReserved);
        await tx.materialReservation.update({
          where: { id: poRes.id },
          data: {
            consumedQuantity: nextConsumed,
            status: nextConsumed >= Number(poRes.reservedQuantity) ? 'CONSUMED' : 'PARTIALLY_CONSUMED',
          },
        });
      }

      await tx.materialMovement.create({
        data: {
          movementNumber: `MMV-ISS-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
          movementType: 'PRODUCTION_ISSUE',
          materialId: data.materialId,
          materialBatchId: data.materialBatchId ?? null,
          fabricRollId: data.fabricRollId ?? null,
          sourceWarehouseId: data.warehouseId,
          quantity: qty,
          uom: material.uom,
          referenceType: 'ProductionOrder',
          referenceId: data.productionOrderId,
          reason: data.reason ?? 'Material issued to production',
          actorWorkerId: workerId,
        },
      });

      return tx.materialIssue.create({
        data: {
          issueNumber: `MIS-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
          productionOrderId: data.productionOrderId,
          manufacturingBatchId: data.manufacturingBatchId ?? null,
          materialId: data.materialId,
          materialBatchId: data.materialBatchId ?? null,
          fabricRollId: data.fabricRollId ?? null,
          warehouseId: data.warehouseId,
          issuedQuantity: qty,
          uom: material.uom,
          unitCostPaise,
          isAdditionalIssue: data.isAdditionalIssue,
          reason: data.reason ?? null,
          issuedByWorkerId: workerId,
          receivedByWorkerId: data.receivedByWorkerId ?? workerId,
          idempotencyKey: data.idempotencyKey,
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async recordConsumption(
    data: {
      workOrderId: string;
      materialIssueId: string;
      quantityConsumed: number;
      quantityWasted: number;
      wasteType?: 'PLANNED_WASTE' | 'EXCESS_WASTE' | 'REUSABLE_REMNANT' | 'UNUSABLE_SCRAP';
      reason?: string | null;
    },
    workerId: string
  ) {
    const consumed = round2(data.quantityConsumed);
    const wasted = round2(data.quantityWasted);
    if (consumed + wasted <= 0) throw makeMesErr(400, 'INVALID_QUANTITY', 'Consumed or wasted quantity must be positive.');

    return prisma.$transaction(async (tx) => {
      const issRows = await tx.$queryRaw<Array<any>>`
        SELECT * FROM material_issues WHERE id = ${data.materialIssueId} FOR UPDATE
      `;
      const iss = issRows[0];
      if (!iss) throw makeMesErr(404, 'MATERIAL_ISSUE_NOT_FOUND', 'Material issue record not found.');

      const wo = await tx.workOrder.findUnique({ where: { id: data.workOrderId } });
      if (!wo) throw makeMesErr(404, 'WORK_ORDER_NOT_FOUND', 'Work order not found.');

      const remainingHeld = round2(
        Number(iss.issued_quantity) - Number(iss.consumed_quantity) - Number(iss.returned_quantity) - Number(iss.wasted_quantity)
      );
      if (consumed + wasted > remainingHeld) {
        throw makeMesErr(
          409,
          'CONSUMPTION_EXCEEDS_ISSUED',
          `Consumed (${consumed}) + wasted (${wasted}) exceeds remaining production-held balance (${remainingHeld}).`
        );
      }

      await tx.materialIssue.update({
        where: { id: iss.id },
        data: {
          consumedQuantity: round2(Number(iss.consumed_quantity) + consumed),
          wastedQuantity: round2(Number(iss.wasted_quantity) + wasted),
        },
      });

      const consRec = await tx.materialConsumption.create({
        data: {
          workOrderId: wo.id,
          manufacturingBatchId: wo.manufacturingBatchId,
          materialId: iss.material_id,
          materialBatchId: iss.material_batch_id,
          fabricRollId: iss.fabric_roll_id,
          quantityConsumed: consumed,
          quantityWasted: wasted,
          uom: iss.uom,
          actualCostPaise: Math.round((consumed + wasted) * iss.unit_cost_paise),
          recordedByWorkerId: workerId,
        },
      });

      if (wasted > 0) {
        await tx.wasteRecord.create({
          data: {
            productionOrderId: iss.production_order_id,
            manufacturingBatchId: wo.manufacturingBatchId,
            materialId: iss.material_id,
            wasteType: data.wasteType ?? 'PLANNED_WASTE',
            quantity: wasted,
            uom: iss.uom,
            reason: data.reason ?? 'Recorded during production consumption',
            recordedByWorkerId: workerId,
          },
        });
      }

      return consRec;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async returnUnusedMaterial(data: { materialIssueId: string; quantity: number; condition: 'GOOD' | 'DAMAGED'; reason: string }, workerId: string) {
    const retQty = round2(data.quantity);
    if (retQty <= 0) throw makeMesErr(400, 'INVALID_QUANTITY', 'Return quantity must be positive.');

    return prisma.$transaction(async (tx) => {
      const issRows = await tx.$queryRaw<Array<any>>`
        SELECT * FROM material_issues WHERE id = ${data.materialIssueId} FOR UPDATE
      `;
      const iss = issRows[0];
      if (!iss) throw makeMesErr(404, 'MATERIAL_ISSUE_NOT_FOUND', 'Material issue record not found.');

      const remainingHeld = round2(
        Number(iss.issued_quantity) - Number(iss.consumed_quantity) - Number(iss.returned_quantity) - Number(iss.wasted_quantity)
      );
      if (retQty > remainingHeld) {
        throw makeMesErr(409, 'RETURN_EXCEEDS_HELD', `Return quantity (${retQty}) exceeds production-held balance (${remainingHeld}).`);
      }

      const pos = await materialCoreService.lockStockPositionTx(tx, iss.material_id, iss.warehouse_id, iss.uom);
      await tx.materialStockPosition.update({
        where: { id: pos.id },
        data: {
          physicalQuantity: round2(Number(pos.physical_quantity) + retQty),
          availableQuantity: data.condition === 'GOOD' ? round2(Number(pos.available_quantity) + retQty) : pos.available_quantity,
          quarantinedQuantity: data.condition === 'DAMAGED' ? round2(Number(pos.quarantined_quantity) + retQty) : pos.quarantined_quantity,
          issuedQuantity: Math.max(0, round2(Number(pos.issued_quantity) - retQty)),
        },
      });

      if (iss.material_batch_id && data.condition === 'GOOD') {
        await tx.materialBatch.update({
          where: { id: iss.material_batch_id },
          data: { remainingQuantity: { increment: retQty } },
        });
      }
      if (iss.fabric_roll_id && data.condition === 'GOOD') {
        await tx.fabricRoll.update({
          where: { id: iss.fabric_roll_id },
          data: { remainingLengthMeters: { increment: retQty }, qualityStatus: 'AVAILABLE' },
        });
      }

      await tx.materialIssue.update({
        where: { id: iss.id },
        data: { returnedQuantity: round2(Number(iss.returned_quantity) + retQty) },
      });

      await tx.materialMovement.create({
        data: {
          movementNumber: `MMV-RET-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
          movementType: 'PRODUCTION_RETURN',
          materialId: iss.material_id,
          materialBatchId: iss.material_batch_id,
          fabricRollId: iss.fabric_roll_id,
          destWarehouseId: iss.warehouse_id,
          quantity: retQty,
          uom: iss.uom,
          referenceType: 'MaterialIssue',
          referenceId: iss.id,
          reason: data.reason,
          actorWorkerId: workerId,
        },
      });

      return tx.materialIssue.findUniqueOrThrow({ where: { id: iss.id } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async createCuttingRecord(data: any, workerId: string) {
    const wo = await prisma.workOrder.findUnique({ where: { id: data.workOrderId } });
    if (!wo) throw makeMesErr(404, 'WORK_ORDER_NOT_FOUND', 'Cutting work order not found.');
    return prisma.cuttingRecord.create({
      data: {
        cuttingNumber: `CUT-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
        workOrderId: wo.id,
        manufacturingBatchId: wo.manufacturingBatchId,
        fabricRollId: data.fabricRollId ?? null,
        markerRef: data.markerRef ?? null,
        layersCount: data.layersCount ?? 1,
        plannedCutQty: data.plannedCutQty,
        actualCutQty: data.actualCutQty,
        fabricIssuedMeters: data.fabricIssuedMeters ?? 0,
        fabricConsumedMeters: data.fabricConsumedMeters ?? 0,
        cuttingLossMeters: data.cuttingLossMeters ?? 0,
        reusableRemnantMeters: data.reusableRemnantMeters ?? 0,
        defectivePanels: data.defectivePanels ?? 0,
        recordedByWorkerId: workerId,
      },
    });
  }

  async createBundle(data: { manufacturingBatchId: string; workOrderId?: string | null; quantity: number; locationCode?: string | null }) {
    const batch = await prisma.manufacturingBatch.findUnique({ where: { id: data.manufacturingBatchId } });
    if (!batch) throw makeMesErr(404, 'BATCH_NOT_FOUND', 'Manufacturing batch not found.');
    const code = `BND-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`;
    return prisma.garmentBundle.create({
      data: {
        bundleCode: code,
        manufacturingBatchId: batch.id,
        variantId: batch.variantId,
        workOrderId: data.workOrderId ?? null,
        quantity: data.quantity,
        locationCode: data.locationCode ?? 'CUTTING-TABLE',
        qrPayload: `RR:BUNDLE:${code}:${batch.batchNumber}`,
      },
    });
  }

  async splitBundle(bundleId: string, splitQuantity: number, locationCode?: string | null) {
    return prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<any>>`
        SELECT * FROM garment_bundles WHERE id = ${bundleId} FOR UPDATE
      `;
      const b = rows[0];
      if (!b) throw makeMesErr(404, 'BUNDLE_NOT_FOUND', 'Garment bundle not found.');
      if (b.status !== 'ACTIVE') throw makeMesErr(409, 'BUNDLE_NOT_ACTIVE', 'Only ACTIVE bundles can be split.');
      if (splitQuantity >= b.quantity) {
        throw makeMesErr(400, 'INVALID_SPLIT_QUANTITY', `Split quantity (${splitQuantity}) must be less than bundle quantity (${b.quantity}).`);
      }

      await tx.garmentBundle.update({
        where: { id: b.id },
        data: { quantity: b.quantity - splitQuantity },
      });
      const code = `BND-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`;
      return tx.garmentBundle.create({
        data: {
          bundleCode: code,
          manufacturingBatchId: b.manufacturing_batch_id,
          variantId: b.variant_id,
          workOrderId: b.work_order_id,
          parentBundleId: b.id,
          quantity: splitQuantity,
          stageName: b.stage_name,
          locationCode: locationCode ?? b.location_code,
          qrPayload: `RR:BUNDLE:${code}`,
        },
      });
    });
  }

  async mergeBundles(bundleIds: string[], locationCode?: string | null) {
    return prisma.$transaction(async (tx) => {
      const sorted = [...bundleIds].sort();
      const rows = await tx.$queryRaw<Array<any>>`
        SELECT * FROM garment_bundles WHERE id = ANY(${sorted}::text[]) ORDER BY id FOR UPDATE
      `;
      if (rows.length !== bundleIds.length) throw makeMesErr(404, 'BUNDLE_NOT_FOUND', 'One or more bundles not found.');

      const first = rows[0];
      for (const r of rows) {
        if (r.status !== 'ACTIVE') throw makeMesErr(409, 'BUNDLE_NOT_ACTIVE', 'All merged bundles must be ACTIVE.');
        if (r.manufacturing_batch_id !== first.manufacturing_batch_id || r.variant_id !== first.variant_id) {
          throw makeMesErr(400, 'INCOMPATIBLE_BUNDLES', 'Cannot merge bundles from different batches or SKU variants.');
        }
      }

      const totalQty = rows.reduce((s, r) => s + r.quantity, 0);
      await tx.garmentBundle.updateMany({ where: { id: { in: bundleIds } }, data: { status: 'MERGED' } });

      const code = `BND-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`;
      return tx.garmentBundle.create({
        data: {
          bundleCode: code,
          manufacturingBatchId: first.manufacturing_batch_id,
          variantId: first.variant_id,
          workOrderId: first.work_order_id,
          quantity: totalQty,
          stageName: first.stage_name,
          locationCode: locationCode ?? first.location_code,
          qrPayload: `RR:BUNDLE:${code}`,
        },
      });
    });
  }

  async createRemnant(data: { parentRollId: string; lengthMeters: number; returnToStock: boolean }, workerId: string) {
    const len = round2(data.lengthMeters);
    return prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<any>>`
        SELECT * FROM fabric_rolls WHERE id = ${data.parentRollId} FOR UPDATE
      `;
      const roll = rows[0];
      if (!roll) throw makeMesErr(404, 'FABRIC_ROLL_NOT_FOUND', 'Parent fabric roll not found.');
      if (Number(roll.remaining_length_meters) < len) {
        throw makeMesErr(409, 'INSUFFICIENT_ROLL_LENGTH', `Roll has ${roll.remaining_length_meters}m remaining, requested remnant ${len}m.`);
      }

      const mb = await tx.materialBatch.findUniqueOrThrow({ where: { id: roll.material_batch_id } });
      await tx.fabricRoll.update({
        where: { id: roll.id },
        data: { remainingLengthMeters: round2(Number(roll.remaining_length_meters) - len) },
      });

      if (data.returnToStock) {
        const pos = await materialCoreService.lockStockPositionTx(tx, mb.materialId, roll.warehouse_id, 'METERS');
        await tx.materialStockPosition.update({
          where: { id: pos.id },
          data: {
            physicalQuantity: round2(Number(pos.physical_quantity) + len),
            availableQuantity: round2(Number(pos.available_quantity) + len),
          },
        });
      }

      return tx.fabricRemnant.create({
        data: {
          remnantCode: `REM-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
          parentRollId: roll.id,
          materialId: mb.materialId,
          dyeLot: roll.dye_lot,
          warehouseId: roll.warehouse_id,
          lengthMeters: len,
          widthInches: roll.width_inches,
          unitCostPaise: roll.unit_cost_paise,
          status: data.returnToStock ? 'RETURNED_TO_STOCK' : 'AVAILABLE',
          createdByWorkerId: workerId,
        },
      });
    });
  }

  async listMaterialIssues(productionOrderId?: string) {
    return prisma.materialIssue.findMany({
      where: productionOrderId ? { productionOrderId } : undefined,
      orderBy: { issuedAt: 'desc' },
      take: 60,
    });
  }

  async listBundles(manufacturingBatchId?: string) {
    return prisma.garmentBundle.findMany({
      where: manufacturingBatchId ? { manufacturingBatchId } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 60,
    });
  }
}

export const mesMaterialsService = new MesMaterialsService();
