import { InventoryPool, Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { prisma } from '../../lib/prisma';
import { recordAuditEvent } from '../../lib/audit';
import { inventoryCoreService } from '../inventory/inventory-core.service';
import { financeCoreService } from '../finance/finance-core.service';
import { makeMesErr } from './mes-core.service';

export class MesQualityReceiptService {
  async createInspection(
    data: {
      manufacturingBatchId: string;
      workOrderId?: string | null;
      templateId?: string | null;
      inspectionType: 'IN_PROCESS' | 'FINAL_FINISHED_GOODS';
      inspectedQuantity: number;
      approvedQuantity: number;
      reworkQuantity: number;
      rejectedQuantity: number;
      notes?: string | null;
      defects: Array<{
        defectCode: string;
        defectCategory: 'STITCHING' | 'MEASUREMENT' | 'FABRIC' | 'COLOR' | 'FINISHING' | 'PACKAGING';
        severity: 'MINOR' | 'MAJOR' | 'CRITICAL';
        affectedQuantity: number;
        description: string;
      }>;
    },
    workerId: string
  ) {
    if (data.approvedQuantity + data.reworkQuantity + data.rejectedQuantity !== data.inspectedQuantity) {
      throw makeMesErr(
        400,
        'INSPECTION_QUANTITY_MISMATCH',
        'Approved + rework + rejected quantities must equal inspected quantity.'
      );
    }

    return prisma.$transaction(async (tx) => {
      const bRows = await tx.$queryRaw<Array<any>>`
        SELECT id, planned_quantity, approved_quantity, rework_quantity, rejected_quantity
        FROM manufacturing_batches WHERE id = ${data.manufacturingBatchId} FOR UPDATE
      `;
      const batch = bRows[0];
      if (!batch) throw makeMesErr(404, 'BATCH_NOT_FOUND', 'Manufacturing batch not found.');

      if (data.inspectionType === 'FINAL_FINISHED_GOODS') {
        const alreadyAccounted = batch.approved_quantity + batch.rework_quantity + batch.rejected_quantity;
        if (alreadyAccounted + data.inspectedQuantity > batch.planned_quantity) {
          throw makeMesErr(
            409,
            'INSPECTION_EXCEEDS_BATCH',
            `Final inspection (${data.inspectedQuantity}) + accounted (${alreadyAccounted}) exceeds batch planned quantity (${batch.planned_quantity}).`
          );
        }
      }

      let templateId = data.templateId ?? null;
      if (!templateId) {
        const tmpl = await tx.inspectionTemplate.findFirst({ where: { inspectionType: data.inspectionType, isActive: true } });
        if (tmpl) {
          templateId = tmpl.id;
        } else {
          const createdTmpl = await tx.inspectionTemplate.create({
            data: {
              templateCode: `TPL-${data.inspectionType}-${Date.now().toString(36).toUpperCase()}`,
              title: `Standard ${data.inspectionType} Checklist`,
              inspectionType: data.inspectionType,
            },
          });
          templateId = createdTmpl.id;
        }
      }

      const result =
        data.rejectedQuantity + data.reworkQuantity === 0
          ? 'PASS'
          : data.approvedQuantity > 0
            ? 'CONDITIONAL_PASS'
            : 'FAIL';

      const inspection = await tx.qualityInspection.create({
        data: {
          inspectionNumber: `QCI-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
          templateId,
          inspectionType: data.inspectionType,
          manufacturingBatchId: batch.id,
          workOrderId: data.workOrderId ?? null,
          inspectorWorkerId: workerId,
          inspectedQuantity: data.inspectedQuantity,
          approvedQuantity: data.approvedQuantity,
          reworkQuantity: data.reworkQuantity,
          rejectedQuantity: data.rejectedQuantity,
          result,
          notes: data.notes ?? null,
        },
      });

      const createdDefects = [];
      for (const d of data.defects) {
        const def = await tx.defectRecord.create({
          data: {
            inspectionId: inspection.id,
            defectCode: d.defectCode,
            defectCategory: d.defectCategory,
            severity: d.severity,
            affectedQuantity: d.affectedQuantity,
            description: d.description,
          },
        });
        createdDefects.push(def);
      }

      if (data.inspectionType === 'FINAL_FINISHED_GOODS') {
        const nextApproved = batch.approved_quantity + data.approvedQuantity;
        const nextRework = batch.rework_quantity + data.reworkQuantity;
        const nextRejected = batch.rejected_quantity + data.rejectedQuantity;
        await tx.manufacturingBatch.update({
          where: { id: batch.id },
          data: {
            approvedQuantity: nextApproved,
            reworkQuantity: nextRework,
            rejectedQuantity: nextRejected,
            completedQuantity: nextApproved + nextRejected,
          },
        });
      }

      return { inspection, defects: createdDefects };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async executeRework(
    data: {
      defectId: string;
      quantityForRework: number;
      assignedWorkerId?: string | null;
      machineId?: string | null;
      instructions: string;
    },
    workerId: string
  ) {
    return prisma.$transaction(async (tx) => {
      const dRows = await tx.$queryRaw<Array<any>>`
        SELECT d.*, qi.manufacturing_batch_id FROM defect_records d
        JOIN quality_inspections qi ON qi.id = d.inspection_id
        WHERE d.id = ${data.defectId} FOR UPDATE
      `;
      const defect = dRows[0];
      if (!defect) throw makeMesErr(404, 'DEFECT_NOT_FOUND', 'Defect record not found.');
      if (defect.resolution_status === 'RESOLVED' || defect.resolution_status === 'SCRAPPED') {
        throw makeMesErr(409, 'DEFECT_ALREADY_CLOSED', 'Defect is already closed.');
      }

      const bRows = await tx.$queryRaw<Array<any>>`
        SELECT id, rework_quantity FROM manufacturing_batches WHERE id = ${defect.manufacturing_batch_id} FOR UPDATE
      `;
      const batch = bRows[0];
      if (!batch) throw makeMesErr(404, 'BATCH_NOT_FOUND', 'Manufacturing batch not found.');
      if (data.quantityForRework > batch.rework_quantity) {
        throw makeMesErr(409, 'REWORK_EXCEEDS_ELIGIBLE', `Requested rework (${data.quantityForRework}) exceeds batch rework pool (${batch.rework_quantity}).`);
      }

      const prevCount = await tx.reworkOrder.count({ where: { defectId: defect.id } });
      if (prevCount >= 3) {
        throw makeMesErr(409, 'MAX_REWORK_ATTEMPTS_EXCEEDED', 'Maximum rework attempts (3) reached; terminal rejection required.');
      }

      const rework = await tx.reworkOrder.create({
        data: {
          reworkNumber: `RWK-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
          defectId: defect.id,
          manufacturingBatchId: batch.id,
          machineId: data.machineId ?? null,
          quantityForRework: data.quantityForRework,
          attemptNumber: prevCount + 1,
          assignedWorkerId: data.assignedWorkerId ?? workerId,
          instructions: data.instructions,
          status: 'IN_PROGRESS',
        },
      });

      await tx.defectRecord.update({
        where: { id: defect.id },
        data: { resolutionStatus: 'REWORK_ASSIGNED' },
      });

      return rework;
    });
  }

  async reinspectRework(reworkId: string, data: { passedQuantity: number; rejectedQuantity: number; notes?: string | null }, workerId: string) {
    return prisma.$transaction(async (tx) => {
      const rRows = await tx.$queryRaw<Array<any>>`
        SELECT * FROM rework_orders WHERE id = ${reworkId} FOR UPDATE
      `;
      const rw = rRows[0];
      if (!rw) throw makeMesErr(404, 'REWORK_NOT_FOUND', 'Rework order not found.');
      if (rw.status === 'REINSPECTED') {
        throw makeMesErr(409, 'REWORK_ALREADY_REINSPECTED', 'Rework order has already been reinspected.');
      }
      if (data.passedQuantity + data.rejectedQuantity !== rw.quantity_for_rework) {
        throw makeMesErr(400, 'REINSPECTION_QUANTITY_MISMATCH', 'Passed + rejected must equal rework quantity.');
      }

      const bRows = await tx.$queryRaw<Array<any>>`
        SELECT id, rework_quantity, approved_quantity, rejected_quantity FROM manufacturing_batches WHERE id = ${rw.manufacturing_batch_id} FOR UPDATE
      `;
      const batch = bRows[0];
      if (!batch) throw makeMesErr(404, 'BATCH_NOT_FOUND', 'Manufacturing batch not found.');

      const nextRework = Math.max(0, batch.rework_quantity - rw.quantity_for_rework);
      const nextApproved = batch.approved_quantity + data.passedQuantity;
      const nextRejected = batch.rejected_quantity + data.rejectedQuantity;

      await tx.manufacturingBatch.update({
        where: { id: batch.id },
        data: {
          reworkQuantity: nextRework,
          approvedQuantity: nextApproved,
          rejectedQuantity: nextRejected,
          completedQuantity: nextApproved + nextRejected,
        },
      });

      const updatedRw = await tx.reworkOrder.update({
        where: { id: rw.id },
        data: { status: 'REINSPECTED', completedAt: new Date() },
      });

      await tx.defectRecord.update({
        where: { id: rw.defect_id },
        data: { resolutionStatus: data.rejectedQuantity === rw.quantity_for_rework ? 'SCRAPPED' : 'RESOLVED' },
      });

      await recordAuditEvent({
        actorType: 'WORKER',
        actorId: workerId,
        action: 'REWORK_REINSPECTED',
        resourceType: 'ReworkOrder',
        resourceId: rw.id,
      });

      return updatedRw;
    });
  }

  async createPackaging(
    data: {
      manufacturingBatchId: string;
      qualityInspectionId: string;
      packedQuantity: number;
      cartonCount: number;
      cartonCode?: string | null;
      idempotencyKey: string;
    },
    workerId: string
  ) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.packagingRecord.findUnique({ where: { idempotencyKey: data.idempotencyKey } });
      if (existing) return existing;

      const bRows = await tx.$queryRaw<Array<any>>`
        SELECT id, approved_quantity, packaged_quantity FROM manufacturing_batches WHERE id = ${data.manufacturingBatchId} FOR UPDATE
      `;
      const batch = bRows[0];
      if (!batch) throw makeMesErr(404, 'BATCH_NOT_FOUND', 'Manufacturing batch not found.');

      const qi = await tx.qualityInspection.findUnique({ where: { id: data.qualityInspectionId } });
      if (!qi || qi.manufacturingBatchId !== batch.id) {
        throw makeMesErr(404, 'INSPECTION_NOT_FOUND', 'Quality inspection not found for this batch.');
      }

      if (batch.packaged_quantity + data.packedQuantity > batch.approved_quantity) {
        throw makeMesErr(
          409,
          'PACKAGING_EXCEEDS_APPROVED',
          `Packaging (${data.packedQuantity}) + already packaged (${batch.packaged_quantity}) exceeds quality-approved units (${batch.approved_quantity}).`
        );
      }

      await tx.manufacturingBatch.update({
        where: { id: batch.id },
        data: { packagedQuantity: batch.packaged_quantity + data.packedQuantity },
      });

      return tx.packagingRecord.create({
        data: {
          packagingNumber: `PKG-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
          manufacturingBatchId: batch.id,
          qualityInspectionId: qi.id,
          packedQuantity: data.packedQuantity,
          cartonCount: data.cartonCount,
          cartonCode: data.cartonCode ?? `CTN-${randomUUID().slice(0, 6).toUpperCase()}`,
          packedByWorkerId: workerId,
          idempotencyKey: data.idempotencyKey,
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async receiveFinishedGoods(
    data: {
      manufacturingBatchId: string;
      qualityInspectionId: string;
      warehouseId: string;
      quantity: number;
      allocationPool?: 'ONLINE' | 'WHOLESALE' | 'SHARED';
      idempotencyKey: string;
    },
    workerId: string
  ) {
    const receiptResult = await prisma.$transaction(async (tx) => {
      const existing = await tx.finishedGoodsReceipt.findUnique({ where: { idempotencyKey: data.idempotencyKey } });
      if (existing) return { ...existing, totalCostPaise: Number(existing.totalCostPaise) };

      const bRows = await tx.$queryRaw<Array<any>>`
        SELECT id, production_order_id, variant_id, planned_quantity, approved_quantity, packaged_quantity, received_quantity
        FROM manufacturing_batches WHERE id = ${data.manufacturingBatchId} FOR UPDATE
      `;
      const batch = bRows[0];
      if (!batch) throw makeMesErr(404, 'BATCH_NOT_FOUND', 'Manufacturing batch not found.');

      const qi = await tx.qualityInspection.findUnique({ where: { id: data.qualityInspectionId } });
      if (!qi || qi.manufacturingBatchId !== batch.id || qi.approvedQuantity <= 0) {
        throw makeMesErr(409, 'QUALITY_APPROVAL_REQUIRED', 'Valid quality inspection with approved units is required before finished goods receipt.');
      }

      if (batch.received_quantity + data.quantity > batch.approved_quantity) {
        throw makeMesErr(
          409,
          'RECEIPT_EXCEEDS_APPROVED',
          `Receipt (${data.quantity}) + already received (${batch.received_quantity}) exceeds quality-approved units (${batch.approved_quantity}).`
        );
      }
      if (batch.received_quantity + data.quantity > batch.packaged_quantity) {
        throw makeMesErr(
          409,
          'PACKAGING_REQUIRED_BEFORE_RECEIPT',
          `Receipt (${batch.received_quantity + data.quantity}) exceeds packaged quantity (${batch.packaged_quantity}).`
        );
      }

      const po = await tx.productionOrder.findUniqueOrThrow({ where: { id: batch.production_order_id } });
      const pool = (data.allocationPool ?? po.allocationPool ?? 'SHARED') as InventoryPool;

      const stockPos = await inventoryCoreService.lockOrCreateStockPosition(tx, data.warehouseId, batch.variant_id, pool);
      await tx.stockPosition.update({
        where: { id: stockPos.id },
        data: {
          saleableOnHand: stockPos.saleable_on_hand + data.quantity,
          available: stockPos.available + data.quantity,
          version: { increment: 1 },
        },
      });

      const costSnap = await tx.manufacturingCost.findFirst({
        where: { manufacturingBatchId: batch.id },
        orderBy: { calculatedAt: 'desc' },
      });
      const unitCostPaise = costSnap?.costPerUnitPaise ?? 0;
      const totalCostPaise = BigInt(unitCostPaise * data.quantity);

      await tx.finishedGoodsBatch.create({
        data: {
          batchCode: `FGB-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
          productionOrderId: po.id,
          manufacturingBatchId: batch.id,
          variantId: batch.variant_id,
          warehouseId: data.warehouseId,
          qualityInspectionId: qi.id,
          receivedQuantity: data.quantity,
        },
      });

      await inventoryCoreService.recordMovement(tx, {
        movementType: 'MANUFACTURING_RECEIPT',
        variantId: batch.variant_id,
        quantity: data.quantity,
        destWarehouseId: data.warehouseId,
        destPool: pool,
        referenceType: 'ManufacturingBatch',
        referenceId: batch.id,
        reason: `Finished goods receipt from batch`,
        actorWorkerId: workerId,
      });

      const receipt = await tx.finishedGoodsReceipt.create({
        data: {
          receiptNumber: `FGR-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
          productionOrderId: po.id,
          manufacturingBatchId: batch.id,
          qualityInspectionId: qi.id,
          approvedQuantity: data.quantity,
          warehouseId: data.warehouseId,
          allocationPool: pool,
          totalCostPaise,
          idempotencyKey: data.idempotencyKey,
          receivedByWorkerId: workerId,
        },
      });

      const nextReceived = batch.received_quantity + data.quantity;
      await tx.manufacturingBatch.update({
        where: { id: batch.id },
        data: {
          receivedQuantity: nextReceived,
          status: nextReceived >= batch.approved_quantity && batch.approved_quantity > 0 ? 'COMPLETED' : 'IN_PROGRESS',
          completedAt: nextReceived >= batch.approved_quantity ? new Date() : null,
        },
      });

      await recordAuditEvent({
        actorType: 'WORKER',
        actorId: workerId,
        action: 'FINISHED_GOODS_RECEIVED',
        resourceType: 'FinishedGoodsReceipt',
        resourceId: receipt.id,
      });

      return { ...receipt, totalCostPaise: Number(receipt.totalCostPaise) };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

    if (receiptResult.totalCostPaise > 0) {
      await financeCoreService.postBusinessEvent({
        sourceEventKey: `FGR:${receiptResult.id}`,
        sourceType: 'FINISHED_GOODS_RECEIPT',
        sourceId: receiptResult.id,
        eventType: 'FG_RECEIPT_CAPITALIZATION',
        description: `Capitalize finished goods receipt ${receiptResult.receiptNumber}`,
        workerId,
        lines: [
          { accountCode: '1220', debitPaise: receiptResult.totalCostPaise, creditPaise: 0, description: 'FG Inventory Receipt' },
          { accountCode: '1210', debitPaise: 0, creditPaise: receiptResult.totalCostPaise, description: 'WIP Relief' },
        ],
      });
    }

    return receiptResult;
  }

  async calculateBatchCost(batchId: string) {
    const batch = await prisma.manufacturingBatch.findUnique({
      where: { id: batchId },
      include: {
        productionOrder: true,
        consumptions: true,
        workOrders: { include: { assignments: true } },
        reworkOrders: true,
      },
    });
    if (!batch) throw makeMesErr(404, 'BATCH_NOT_FOUND', 'Manufacturing batch not found.');

    const materialCost = batch.consumptions.reduce((s, c) => s + c.actualCostPaise, 0);
    const laborCost = batch.workOrders
      .flatMap((w) => w.assignments)
      .reduce((s, a) => s + Math.round(Number(a.assignedHours) * a.laborCostRatePaise), 0);
    const machineCost = batch.workOrders.filter((w) => w.machineId).length * 5000;
    const overheadCost = Math.round((materialCost + laborCost) * 0.12);
    const reworkCost = batch.reworkOrders.reduce((s, r) => s + r.materialCostPaise + r.laborMinutes * 250, 0);
    const totalCost = materialCost + laborCost + machineCost + overheadCost + reworkCost;
    const standardCost = Number(batch.productionOrder.estimatedCostPaise ?? 0n);
    const approved = Math.max(1, batch.approvedQuantity);

    const record = await prisma.manufacturingCost.create({
      data: {
        productionOrderId: batch.productionOrderId,
        manufacturingBatchId: batch.id,
        materialCostPaise: BigInt(materialCost),
        laborCostPaise: BigInt(laborCost),
        machineCostPaise: BigInt(machineCost),
        overheadCostPaise: BigInt(overheadCost),
        wastageCostPaise: 0n,
        reworkCostPaise: BigInt(reworkCost),
        totalManufacturingCostPaise: BigInt(totalCost),
        standardCostPaise: BigInt(standardCost),
        variancePaise: BigInt(totalCost - standardCost),
        isCostComplete: laborCost > 0 || materialCost > 0,
        approvedUnits: batch.approvedQuantity,
        costPerUnitPaise: Math.round(totalCost / approved),
      },
    });

    return {
      ...record,
      materialCostPaise: Number(record.materialCostPaise),
      laborCostPaise: Number(record.laborCostPaise),
      machineCostPaise: Number(record.machineCostPaise),
      overheadCostPaise: Number(record.overheadCostPaise),
      wastageCostPaise: Number(record.wastageCostPaise),
      reworkCostPaise: Number(record.reworkCostPaise),
      totalManufacturingCostPaise: Number(record.totalManufacturingCostPaise),
      standardCostPaise: Number(record.standardCostPaise),
      variancePaise: Number(record.variancePaise),
    };
  }

  async getBatchTraceability(batchId: string) {
    const batch = await prisma.manufacturingBatch.findUnique({
      where: { id: batchId },
      include: {
        productionOrder: true,
        variant: { include: { product: true } },
        workOrders: { orderBy: { stageSequence: 'asc' } },
        qualityInspections: { include: { defects: true } },
        reworkOrders: true,
        fgReceipts: true,
        fgBatches: true,
        manufacturingCosts: { orderBy: { calculatedAt: 'desc' }, take: 1 },
      },
    });
    if (!batch) throw makeMesErr(404, 'BATCH_NOT_FOUND', 'Manufacturing batch not found.');

    const [issues, cuttings, bundles, wipTransfers, packaging] = await Promise.all([
      prisma.materialIssue.findMany({ where: { productionOrderId: batch.productionOrderId } }),
      prisma.cuttingRecord.findMany({ where: { manufacturingBatchId: batch.id } }),
      prisma.garmentBundle.findMany({ where: { manufacturingBatchId: batch.id } }),
      prisma.wipTransfer.findMany({ where: { manufacturingBatchId: batch.id } }),
      prisma.packagingRecord.findMany({ where: { manufacturingBatchId: batch.id } }),
    ]);

    return {
      batch: { ...batch, productionOrder: { ...batch.productionOrder, estimatedCostPaise: Number(batch.productionOrder.estimatedCostPaise) } },
      issues,
      cuttings,
      bundles,
      wipTransfers,
      packaging,
    };
  }
}

export const mesQualityReceiptService = new MesQualityReceiptService();
