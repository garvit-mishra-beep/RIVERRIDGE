import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { prisma } from '../../lib/prisma';
import { materialCoreService, round2 } from './material-core.service';

function makeErr(statusCode: number, code: string, message: string) {
  return Object.assign(new Error(message), { statusCode, code });
}

export class RawMaterialsService {
  async listMaterials(query: {
    page?: number;
    pageSize?: number;
    category?: string;
    search?: string;
    isActive?: boolean;
    includeCost?: boolean;
  }) {
    const page = Math.max(1, query.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, query.pageSize ?? 25));
    const where: Prisma.RawMaterialWhereInput = {};
    if (query.category) where.category = query.category as any;
    if (query.isActive !== undefined) where.isActive = query.isActive;
    if (query.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { materialCode: { contains: s, mode: 'insensitive' } },
        { name: { contains: s, mode: 'insensitive' } },
        { fabricColor: { contains: s, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.rawMaterial.findMany({
        where,
        orderBy: { materialCode: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          stockPositions: true,
          _count: { select: { batches: true, supplierMaterials: true } },
        },
      }),
      prisma.rawMaterial.count({ where }),
    ]);

    return {
      items: items.map((m) => {
        const physical = round2(m.stockPositions.reduce((s, p) => s + Number(p.physicalQuantity), 0));
        const available = round2(m.stockPositions.reduce((s, p) => s + Number(p.availableQuantity), 0));
        const reserved = round2(m.stockPositions.reduce((s, p) => s + Number(p.reservedQuantity), 0));
        const quarantined = round2(m.stockPositions.reduce((s, p) => s + Number(p.quarantinedQuantity), 0));
        const rejected = round2(m.stockPositions.reduce((s, p) => s + Number(p.rejectedQuantity), 0));
        return {
          ...m,
          standardCostPaise: query.includeCost ? m.standardCostPaise : null,
          reorderLevel: Number(m.reorderLevel),
          conversionFactor: Number(m.conversionFactor),
          widthInches: m.widthInches ? Number(m.widthInches) : null,
          shrinkagePercent: m.shrinkagePercent ? Number(m.shrinkagePercent) : null,
          totals: { physical, available, reserved, quarantined, rejected },
          batchCount: m._count.batches,
          supplierCount: m._count.supplierMaterials,
        };
      }),
      total,
      page,
      pageSize,
    };
  }

  async getMaterial(id: string, includeCost: boolean) {
    const m = await prisma.rawMaterial.findUnique({
      where: { id },
      include: {
        stockPositions: { include: { warehouse: { select: { id: true, code: true, name: true } } } },
        supplierMaterials: { include: { supplier: { select: { id: true, supplierCode: true, name: true, status: true } } } },
        batches: {
          orderBy: { receivedDate: 'desc' },
          take: 25,
          include: {
            supplier: { select: { supplierCode: true, name: true } },
            fabricRolls: { select: { id: true, rollCode: true, dyeLot: true, remainingLengthMeters: true, qualityStatus: true } },
          },
        },
      },
    });
    if (!m) throw makeErr(404, 'MATERIAL_NOT_FOUND', 'Raw material not found.');
    return {
      ...m,
      standardCostPaise: includeCost ? m.standardCostPaise : null,
      reorderLevel: Number(m.reorderLevel),
      conversionFactor: Number(m.conversionFactor),
      widthInches: m.widthInches ? Number(m.widthInches) : null,
      shrinkagePercent: m.shrinkagePercent ? Number(m.shrinkagePercent) : null,
      supplierMaterials: m.supplierMaterials.map((sm) => ({
        ...sm,
        quotedUnitPricePaise: includeCost ? sm.quotedUnitPricePaise : null,
        minOrderQuantity: Number(sm.minOrderQuantity),
        conversionFactor: Number(sm.conversionFactor),
        orderMultiple: Number(sm.orderMultiple),
      })),
      batches: m.batches.map((b) => ({
        ...b,
        unitCostPaise: includeCost ? b.unitCostPaise : null,
        initialQuantity: Number(b.initialQuantity),
        remainingQuantity: Number(b.remainingQuantity),
        quarantinedQuantity: Number(b.quarantinedQuantity),
        rejectedQuantity: Number(b.rejectedQuantity),
      })),
    };
  }

  async createMaterial(data: any) {
    try {
      return await prisma.rawMaterial.create({ data });
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw makeErr(409, 'DUPLICATE_MATERIAL_CODE', 'Material code already exists.');
      }
      throw err;
    }
  }

  async updateMaterial(id: string, data: any) {
    const existing = await prisma.rawMaterial.findUnique({ where: { id } });
    if (!existing) throw makeErr(404, 'MATERIAL_NOT_FOUND', 'Raw material not found.');
    try {
      return await prisma.rawMaterial.update({ where: { id }, data });
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw makeErr(409, 'DUPLICATE_MATERIAL_CODE', 'Material code already exists.');
      }
      throw err;
    }
  }

  async listBatches(query: { page?: number; pageSize?: number; materialId?: string; status?: string; search?: string }) {
    const page = Math.max(1, query.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, query.pageSize ?? 25));
    const where: Prisma.MaterialBatchWhereInput = {};
    if (query.materialId) where.materialId = query.materialId;
    if (query.status) where.inspectionStatus = query.status as any;
    if (query.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { batchCode: { contains: s, mode: 'insensitive' } },
        { supplierLotNumber: { contains: s, mode: 'insensitive' } },
      ];
    }
    const [items, total] = await Promise.all([
      prisma.materialBatch.findMany({
        where,
        orderBy: { receivedDate: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          material: { select: { materialCode: true, name: true, category: true, uom: true } },
          supplier: { select: { supplierCode: true, name: true } },
          warehouse: { select: { code: true, name: true } },
          _count: { select: { fabricRolls: true } },
        },
      }),
      prisma.materialBatch.count({ where }),
    ]);
    return {
      items: items.map((b) => ({
        ...b,
        initialQuantity: Number(b.initialQuantity),
        remainingQuantity: Number(b.remainingQuantity),
        quarantinedQuantity: Number(b.quarantinedQuantity),
        rejectedQuantity: Number(b.rejectedQuantity),
        rollCount: b._count.fabricRolls,
      })),
      total,
      page,
      pageSize,
    };
  }

  async listRolls(query: { page?: number; pageSize?: number; dyeLot?: string; qualityStatus?: string; search?: string }) {
    const page = Math.max(1, query.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, query.pageSize ?? 25));
    const where: Prisma.FabricRollWhereInput = {};
    if (query.dyeLot) where.dyeLot = { contains: query.dyeLot, mode: 'insensitive' };
    if (query.qualityStatus) where.qualityStatus = query.qualityStatus;
    if (query.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { rollCode: { contains: s, mode: 'insensitive' } },
        { dyeLot: { contains: s, mode: 'insensitive' } },
        { fabricType: { contains: s, mode: 'insensitive' } },
      ];
    }
    const [items, total] = await Promise.all([
      prisma.fabricRoll.findMany({
        where,
        orderBy: { receivedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          materialBatch: { select: { batchCode: true, material: { select: { materialCode: true, name: true } } } },
          warehouse: { select: { code: true, name: true } },
        },
      }),
      prisma.fabricRoll.count({ where }),
    ]);
    return {
      items: items.map((r) => ({
        ...r,
        widthInches: Number(r.widthInches),
        initialLengthMeters: Number(r.initialLengthMeters),
        remainingLengthMeters: Number(r.remainingLengthMeters),
        weightKg: r.weightKg ? Number(r.weightKg) : null,
      })),
      total,
      page,
      pageSize,
    };
  }

  async lookupRollByCode(rollCode: string) {
    const roll = await prisma.fabricRoll.findUnique({
      where: { rollCode },
      include: {
        materialBatch: {
          include: {
            material: { select: { id: true, materialCode: true, name: true, category: true, uom: true } },
            supplier: { select: { id: true, supplierCode: true, name: true } },
          },
        },
        warehouse: { select: { id: true, code: true, name: true } },
      },
    });
    if (!roll) throw makeErr(404, 'ROLL_NOT_FOUND', `Fabric roll '${rollCode}' not found.`);
    return {
      id: roll.id,
      rollCode: roll.rollCode,
      fabricType: roll.fabricType,
      color: roll.color,
      dyeLot: roll.dyeLot,
      widthInches: Number(roll.widthInches),
      gsm: roll.gsm,
      initialLengthMeters: Number(roll.initialLengthMeters),
      remainingLengthMeters: Number(roll.remainingLengthMeters),
      qualityStatus: roll.qualityStatus,
      storageLocation: roll.storageLocation,
      warehouse: roll.warehouse,
      batchCode: roll.materialBatch.batchCode,
      material: roll.materialBatch.material,
      supplierCode: roll.materialBatch.supplier.supplierCode,
      receivedAt: roll.receivedAt,
    };
  }

  async listDyeLots() {
    return prisma.dyeLot.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        material: { select: { materialCode: true, name: true } },
        supplier: { select: { supplierCode: true, name: true } },
      },
    });
  }

  async listMovements(query: { materialId?: string; page?: number; pageSize?: number }) {
    const page = Math.max(1, query.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, query.pageSize ?? 50));
    const where: Prisma.MaterialMovementWhereInput = query.materialId ? { materialId: query.materialId } : {};
    const [items, total] = await Promise.all([
      prisma.materialMovement.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          material: { select: { materialCode: true, name: true } },
          materialBatch: { select: { batchCode: true } },
          fabricRoll: { select: { rollCode: true } },
        },
      }),
      prisma.materialMovement.count({ where }),
    ]);
    return {
      items: items.map((m) => ({
        ...m,
        quantity: Number(m.quantity),
        previousBalance: m.previousBalance ? Number(m.previousBalance) : null,
        resultingBalance: m.resultingBalance ? Number(m.resultingBalance) : null,
      })),
      total,
      page,
      pageSize,
    };
  }

  async listReservations() {
    const items = await prisma.materialReservation.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        material: { select: { materialCode: true, name: true, uom: true } },
        materialBatch: { select: { batchCode: true } },
        fabricRoll: { select: { rollCode: true } },
      },
    });
    return items.map((r) => ({
      ...r,
      reservedQuantity: Number(r.reservedQuantity),
      consumedQuantity: Number(r.consumedQuantity),
      releasedQuantity: Number(r.releasedQuantity),
    }));
  }

  async reserveMaterial(
    data: { productionOrderId: string; materialId: string; warehouseId: string; materialBatchId?: string | null; fabricRollId?: string | null; quantity: number },
    actorWorkerId: string
  ) {
    return prisma.$transaction(
      (tx) => materialCoreService.reserveMaterialTx(tx, { ...data, actorWorkerId }),
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted }
    );
  }

  async releaseReservation(id: string, warehouseId: string, actorWorkerId: string) {
    return prisma.$transaction(
      (tx) => materialCoreService.releaseReservationTx(tx, id, warehouseId, actorWorkerId),
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted }
    );
  }

  async listTransfers() {
    const items = await prisma.materialTransfer.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { material: { select: { materialCode: true, name: true } } },
    });
    return items.map((t) => ({
      ...t,
      quantity: Number(t.quantity),
      receivedQuantity: Number(t.receivedQuantity),
      discrepancyQuantity: Number(t.discrepancyQuantity),
    }));
  }

  async createAndDispatchTransfer(
    data: {
      sourceWarehouseId: string;
      destWarehouseId: string;
      sourceZoneId?: string | null;
      destZoneId?: string | null;
      materialId: string;
      materialBatchId?: string | null;
      fabricRollId?: string | null;
      quantity: number;
      idempotencyKey?: string;
      notes?: string | null;
    },
    actorWorkerId: string
  ) {
    if (data.sourceWarehouseId === data.destWarehouseId) {
      throw makeErr(400, 'SAME_WAREHOUSE_TRANSFER', 'Source and destination warehouses must be different.');
    }
    return prisma.$transaction(async (tx) => {
      if (data.idempotencyKey) {
        const existing = await tx.materialTransfer.findUnique({ where: { idempotencyKey: data.idempotencyKey } });
        if (existing) return existing;
      }
      const mat = await tx.rawMaterial.findUnique({ where: { id: data.materialId } });
      if (!mat) throw makeErr(404, 'MATERIAL_NOT_FOUND', 'Raw material not found.');

      const qty = round2(data.quantity);
      const srcPos = await materialCoreService.lockStockPositionTx(tx, data.materialId, data.sourceWarehouseId, mat.uom);
      if (round2(srcPos.available_quantity) < qty) {
        throw makeErr(409, 'INSUFFICIENT_AVAILABLE_FOR_TRANSFER', `Only ${round2(srcPos.available_quantity)} available at source warehouse.`);
      }

      const newSrcPhys = round2(Number(srcPos.physical_quantity) - qty);
      const newSrcAvail = round2(Number(srcPos.available_quantity) - qty);
      const newSrcTransit = round2(Number(srcPos.in_transit_quantity) + qty);

      await tx.$executeRaw`
        UPDATE material_stock_positions
        SET physical_quantity = ${newSrcPhys},
            available_quantity = ${newSrcAvail},
            in_transit_quantity = ${newSrcTransit},
            updated_at = NOW()
        WHERE id = ${srcPos.id}
      `;

      const transfer = await tx.materialTransfer.create({
        data: {
          transferNumber: `MTR-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
          sourceWarehouseId: data.sourceWarehouseId,
          destWarehouseId: data.destWarehouseId,
          sourceZoneId: data.sourceZoneId ?? null,
          destZoneId: data.destZoneId ?? null,
          materialId: data.materialId,
          materialBatchId: data.materialBatchId ?? null,
          fabricRollId: data.fabricRollId ?? null,
          quantity: qty,
          uom: mat.uom,
          status: 'IN_TRANSIT',
          requestedByWorkerId: actorWorkerId,
          approvedByWorkerId: actorWorkerId,
          dispatchedAt: new Date(),
          idempotencyKey: data.idempotencyKey ?? null,
          notes: data.notes ?? null,
        },
      });

      await tx.materialMovement.create({
        data: {
          movementNumber: `MMT-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 5).toUpperCase()}`,
          movementType: 'TRANSFER_OUT',
          materialId: data.materialId,
          materialBatchId: data.materialBatchId ?? null,
          fabricRollId: data.fabricRollId ?? null,
          sourceWarehouseId: data.sourceWarehouseId,
          destWarehouseId: data.destWarehouseId,
          quantity: qty,
          previousBalance: round2(srcPos.physical_quantity),
          resultingBalance: newSrcPhys,
          qualityClassification: 'IN_TRANSIT',
          uom: mat.uom,
          referenceType: 'MATERIAL_TRANSFER',
          referenceId: transfer.id,
          actorWorkerId,
          reason: 'Raw material inter-warehouse transfer dispatch',
        },
      });

      return transfer;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async receiveTransfer(
    transferId: string,
    data: { receivedQuantity: number; discrepancyQuantity: number; idempotencyKey?: string },
    actorWorkerId: string
  ) {
    return prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<any>>`
        SELECT * FROM material_transfers WHERE id = ${transferId} FOR UPDATE
      `;
      const tr = rows[0];
      if (!tr) throw makeErr(404, 'TRANSFER_NOT_FOUND', 'Material transfer not found.');
      if (tr.status === 'RECEIVED') return tr;
      if (tr.status !== 'IN_TRANSIT') {
        throw makeErr(409, 'INVALID_TRANSFER_STATE', `Transfer is ${tr.status}, expected IN_TRANSIT.`);
      }

      const qty = round2(tr.quantity);
      const recv = round2(data.receivedQuantity);
      const disc = round2(data.discrepancyQuantity);
      if (Math.abs(recv + disc - qty) > 0.01) {
        throw makeErr(400, 'TRANSFER_RECEIPT_MISMATCH', `Received (${recv}) + Discrepancy (${disc}) must equal dispatched (${qty}).`);
      }

      const srcPos = await materialCoreService.lockStockPositionTx(tx, tr.material_id, tr.source_warehouse_id, tr.uom);
      const destPos = await materialCoreService.lockStockPositionTx(tx, tr.material_id, tr.dest_warehouse_id, tr.uom);

      await tx.$executeRaw`
        UPDATE material_stock_positions
        SET in_transit_quantity = GREATEST(0, in_transit_quantity - ${qty}),
            updated_at = NOW()
        WHERE id = ${srcPos.id}
      `;

      const newDestPhys = round2(Number(destPos.physical_quantity) + recv);
      const newDestAvail = round2(Number(destPos.available_quantity) + recv);
      await tx.$executeRaw`
        UPDATE material_stock_positions
        SET physical_quantity = ${newDestPhys},
            available_quantity = ${newDestAvail},
            updated_at = NOW()
        WHERE id = ${destPos.id}
      `;

      if (tr.material_batch_id) {
        await tx.materialBatch.update({
          where: { id: tr.material_batch_id },
          data: { warehouseId: tr.dest_warehouse_id },
        });
      }
      if (tr.fabric_roll_id) {
        await tx.fabricRoll.update({
          where: { id: tr.fabric_roll_id },
          data: { warehouseId: tr.dest_warehouse_id },
        });
      }

      const updated = await tx.materialTransfer.update({
        where: { id: tr.id },
        data: {
          receivedQuantity: recv,
          discrepancyQuantity: disc,
          status: 'RECEIVED',
          receivedAt: new Date(),
        },
      });

      await tx.materialMovement.create({
        data: {
          movementNumber: `MMR-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 5).toUpperCase()}`,
          movementType: 'TRANSFER_IN',
          materialId: tr.material_id,
          materialBatchId: tr.material_batch_id,
          fabricRollId: tr.fabric_roll_id,
          sourceWarehouseId: tr.source_warehouse_id,
          destWarehouseId: tr.dest_warehouse_id,
          quantity: recv,
          previousBalance: round2(destPos.physical_quantity),
          resultingBalance: newDestPhys,
          qualityClassification: 'AVAILABLE',
          uom: tr.uom,
          referenceType: 'MATERIAL_TRANSFER',
          referenceId: tr.id,
          actorWorkerId,
          reason: disc > 0 ? `Transfer received with ${disc} discrepancy` : 'Transfer received',
        },
      });

      return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async listAdjustments() {
    const items = await prisma.materialAdjustment.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { material: { select: { materialCode: true, name: true } } },
    });
    return items.map((a) => ({ ...a, quantityDelta: Number(a.quantityDelta) }));
  }

  async createAdjustment(data: any, actorWorkerId: string) {
    const mat = await prisma.rawMaterial.findUnique({ where: { id: data.materialId } });
    if (!mat) throw makeErr(404, 'MATERIAL_NOT_FOUND', 'Raw material not found.');
    return prisma.materialAdjustment.create({
      data: {
        adjustmentNumber: `MAJ-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
        warehouseId: data.warehouseId,
        materialId: data.materialId,
        materialBatchId: data.materialBatchId ?? null,
        fabricRollId: data.fabricRollId ?? null,
        adjustmentType: data.adjustmentType,
        quantityDelta: round2(data.quantityDelta),
        uom: mat.uom,
        reason: data.reason,
        notes: data.notes ?? null,
        status: 'PENDING',
        requestedByWorkerId: actorWorkerId,
        idempotencyKey: data.idempotencyKey ?? null,
      },
    });
  }

  async approveAdjustment(adjustmentId: string, actorWorkerId: string) {
    return prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<any>>`
        SELECT * FROM material_adjustments WHERE id = ${adjustmentId} FOR UPDATE
      `;
      const adj = rows[0];
      if (!adj) throw makeErr(404, 'ADJUSTMENT_NOT_FOUND', 'Material adjustment not found.');
      if (adj.status === 'APPROVED') return adj;
      if (adj.status !== 'PENDING') throw makeErr(409, 'INVALID_ADJUSTMENT_STATE', `Adjustment is ${adj.status}.`);

      await materialCoreService.adjustMaterialStockTx(tx, {
        warehouseId: adj.warehouse_id,
        materialId: adj.material_id,
        materialBatchId: adj.material_batch_id,
        fabricRollId: adj.fabric_roll_id,
        quantityDelta: Number(adj.quantity_delta),
        reason: adj.reason,
        referenceType: 'MATERIAL_ADJUSTMENT',
        referenceId: adj.id,
        actorWorkerId,
      });

      return tx.materialAdjustment.update({
        where: { id: adj.id },
        data: { status: 'APPROVED', approvedByWorkerId: actorWorkerId, approvedAt: new Date() },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async listCounts() {
    const items = await prisma.materialCount.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { material: { select: { materialCode: true, name: true } } },
    });
    return items.map((c) => ({
      ...c,
      expectedQuantity: Number(c.expectedQuantity),
      countedQuantity: c.countedQuantity ? Number(c.countedQuantity) : null,
      discrepancyQuantity: Number(c.discrepancyQuantity),
    }));
  }

  async createCount(data: { warehouseId: string; materialId: string; countType: string; notes?: string | null }, actorWorkerId: string) {
    const mat = await prisma.rawMaterial.findUnique({ where: { id: data.materialId } });
    if (!mat) throw makeErr(404, 'MATERIAL_NOT_FOUND', 'Raw material not found.');
    const pos = await prisma.materialStockPosition.findUnique({
      where: { materialId_warehouseId: { materialId: data.materialId, warehouseId: data.warehouseId } },
    });
    const expected = pos ? round2(pos.physicalQuantity) : 0;
    return prisma.materialCount.create({
      data: {
        countNumber: `MCT-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
        warehouseId: data.warehouseId,
        materialId: data.materialId,
        countType: data.countType,
        status: 'OPEN',
        expectedQuantity: expected,
        uom: mat.uom,
        createdByWorkerId: actorWorkerId,
        notes: data.notes ?? null,
      },
    });
  }

  async reconcileCount(countId: string, data: { countedQuantity: number; idempotencyKey?: string; notes?: string | null }, actorWorkerId: string) {
    return prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<any>>`
        SELECT * FROM material_counts WHERE id = ${countId} FOR UPDATE
      `;
      const cnt = rows[0];
      if (!cnt) throw makeErr(404, 'COUNT_NOT_FOUND', 'Material count not found.');
      if (cnt.status === 'RECONCILED') return cnt;

      const counted = round2(data.countedQuantity);
      const expected = round2(cnt.expected_quantity);
      const discrepancy = round2(counted - expected);

      if (discrepancy !== 0) {
        await materialCoreService.adjustMaterialStockTx(tx, {
          warehouseId: cnt.warehouse_id,
          materialId: cnt.material_id,
          quantityDelta: discrepancy,
          reason: `Physical count reconciliation (${cnt.count_number})`,
          referenceType: 'MATERIAL_COUNT',
          referenceId: cnt.id,
          actorWorkerId,
        });
      }

      return tx.materialCount.update({
        where: { id: cnt.id },
        data: {
          countedQuantity: counted,
          discrepancyQuantity: discrepancy,
          status: 'RECONCILED',
          reconciledAt: new Date(),
          approvedByWorkerId: actorWorkerId,
          idempotencyKey: data.idempotencyKey ?? null,
          notes: data.notes ?? cnt.notes,
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async listSupplierReturns() {
    const items = await prisma.supplierReturn.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        supplier: { select: { supplierCode: true, name: true } },
        material: { select: { materialCode: true, name: true } },
      },
    });
    return items.map((r) => ({ ...r, quantity: Number(r.quantity), creditAmountPaise: Number(r.creditAmountPaise) }));
  }

  async createSupplierReturn(data: any, actorWorkerId: string) {
    const mat = await prisma.rawMaterial.findUnique({ where: { id: data.materialId } });
    if (!mat) throw makeErr(404, 'MATERIAL_NOT_FOUND', 'Raw material not found.');
    return prisma.supplierReturn.create({
      data: {
        returnNumber: `SRT-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
        supplierId: data.supplierId,
        purchaseOrderId: data.purchaseOrderId ?? null,
        goodsReceiptId: data.goodsReceiptId ?? null,
        materialId: data.materialId,
        materialBatchId: data.materialBatchId ?? null,
        fabricRollId: data.fabricRollId ?? null,
        quantity: round2(data.quantity),
        uom: mat.uom,
        reason: data.reason,
        creditAmountPaise: BigInt(data.creditAmountPaise ?? 0),
        status: 'REQUESTED',
        requestedByWorkerId: actorWorkerId,
        notes: data.notes ?? null,
      },
    });
  }

  async dispatchSupplierReturn(returnId: string, warehouseId: string, actorWorkerId: string) {
    return prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<any>>`
        SELECT * FROM supplier_returns WHERE id = ${returnId} FOR UPDATE
      `;
      const sr = rows[0];
      if (!sr) throw makeErr(404, 'SUPPLIER_RETURN_NOT_FOUND', 'Supplier return not found.');
      if (sr.status === 'DISPATCHED') return sr;

      const qty = round2(sr.quantity);
      const pos = await materialCoreService.lockStockPositionTx(tx, sr.material_id, warehouseId, sr.uom);
      const prevPhys = round2(pos.physical_quantity);
      const prevRej = round2(pos.rejected_quantity);
      if (prevRej < qty) {
        throw makeErr(409, 'INSUFFICIENT_REJECTED_STOCK', `Only ${prevRej} rejected units available to return to supplier.`);
      }

      const newPhys = round2(prevPhys - qty);
      const newRej = round2(prevRej - qty);
      await tx.$executeRaw`
        UPDATE material_stock_positions
        SET physical_quantity = ${newPhys},
            rejected_quantity = ${newRej},
            updated_at = NOW()
        WHERE id = ${pos.id}
      `;

      const updated = await tx.supplierReturn.update({
        where: { id: sr.id },
        data: { status: 'DISPATCHED', approvedByWorkerId: actorWorkerId, dispatchedAt: new Date() },
      });

      await tx.materialMovement.create({
        data: {
          movementNumber: `MSRT-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 5).toUpperCase()}`,
          movementType: 'SUPPLIER_RETURN',
          materialId: sr.material_id,
          materialBatchId: sr.material_batch_id,
          fabricRollId: sr.fabric_roll_id,
          sourceWarehouseId: warehouseId,
          quantity: qty,
          previousBalance: prevPhys,
          resultingBalance: newPhys,
          qualityClassification: 'REJECTED',
          uom: sr.uom,
          referenceType: 'SUPPLIER_RETURN',
          referenceId: sr.id,
          actorWorkerId,
          reason: sr.reason,
        },
      });

      return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }
}

export const rawMaterialsService = new RawMaterialsService();
