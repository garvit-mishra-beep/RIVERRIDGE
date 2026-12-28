import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'crypto';
import { prisma } from '../../apps/api/src/lib/prisma';
import { inventoryCoreService } from '../../apps/api/src/modules/inventory/inventory-core.service';
import { stockTransferService } from '../../apps/api/src/modules/inventory/stock-transfer.service';
import { stockAdjustmentService } from '../../apps/api/src/modules/inventory/stock-adjustment.service';
import { stockCountService } from '../../apps/api/src/modules/inventory/stock-count.service';
import { ReservationService } from '../../apps/api/src/modules/inventory/reservation.service';

describe('Phase 10 — PostgreSQL Inventory Concurrency & Mathematical Invariants (15 Scenarios)', () => {
  const reservationService = new ReservationService();
  let workerId = '';
  let wh1Id = '';
  let wh2Id = '';
  let variantId = '';

  beforeAll(async () => {
    const worker = await prisma.worker.findUniqueOrThrow({ where: { employeeCode: 'EMP-001' } });
    workerId = worker.id;
    const whs = await prisma.warehouse.findMany({ orderBy: { code: 'asc' }, take: 2 });
    wh1Id = whs[0].id;
    wh2Id = whs[1].id;
    const pos = await prisma.stockPosition.findFirstOrThrow({
      where: { warehouseId: wh1Id, pool: 'SHARED', available: { gte: 15 } },
    });
    variantId = pos.variantId;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('S01: Concurrent pool transfers on same SKU/warehouse never violate available >= 0', async () => {
    const before = await prisma.stockPosition.findUniqueOrThrow({
      where: { warehouseId_variantId_pool: { warehouseId: wh1Id, variantId, pool: 'SHARED' } },
    });
    const reqQty = Math.max(1, Math.floor(before.available / 2) + 1);

    const results = await Promise.allSettled([
      inventoryCoreService.executePoolTransferTx(workerId, {
        warehouseId: wh1Id,
        variantId,
        sourcePool: 'SHARED',
        destPool: 'ONLINE',
        quantity: reqQty,
        reason: 'Concurrent pool race 1',
      }),
      inventoryCoreService.executePoolTransferTx(workerId, {
        warehouseId: wh1Id,
        variantId,
        sourcePool: 'SHARED',
        destPool: 'WHOLESALE',
        quantity: reqQty,
        reason: 'Concurrent pool race 2',
      }),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    expect(fulfilled.length).toBe(1);

    const after = await prisma.stockPosition.findUniqueOrThrow({
      where: { warehouseId_variantId_pool: { warehouseId: wh1Id, variantId, pool: 'SHARED' } },
    });
    expect(after.available).toBeGreaterThanOrEqual(0);
  });

  it('S02: Opposite-direction pool transfers deadlock-free under deterministic lock ordering', async () => {
    const res = await Promise.allSettled([
      inventoryCoreService.executePoolTransferTx(workerId, {
        warehouseId: wh1Id,
        variantId,
        sourcePool: 'ONLINE',
        destPool: 'SHARED',
        quantity: 1,
        reason: 'Deadlock test A->B',
      }),
      inventoryCoreService.executePoolTransferTx(workerId, {
        warehouseId: wh1Id,
        variantId,
        sourcePool: 'SHARED',
        destPool: 'ONLINE',
        quantity: 1,
        reason: 'Deadlock test B->A',
      }),
    ]);
    // Both may succeed or one fail on stock, neither deadlocks (40P01)
    for (const r of res) {
      if (r.status === 'rejected') {
        expect((r.reason as any).code).not.toBe('40P01');
      }
    }
  });

  it('S03: Concurrent checkout reservation vs pool transfer protects reserved stock', async () => {
    const sessId = `chk-p10-${randomUUID().slice(0, 8)}`;
    const pos = await prisma.stockPosition.findFirstOrThrow({
      where: { warehouseId: wh1Id, pool: 'ONLINE', available: { gte: 2 } },
    });
    const reserved = await reservationService.reserveStock(sessId, [{ variantId: pos.variantId, quantity: 1 }]);
    expect(reserved).toHaveLength(1);

    // Attempt to transfer entire saleableOnHand (which includes reserved) from the EXACT reserved warehouse/pool must fail
    const resItem = reserved[0];
    const lockedPos = await prisma.stockPosition.findUniqueOrThrow({
      where: {
        warehouseId_variantId_pool: {
          warehouseId: resItem.warehouseId,
          variantId: resItem.variantId,
          pool: resItem.pool,
        },
      },
    });
    await expect(
      inventoryCoreService.executePoolTransferTx(workerId, {
        warehouseId: resItem.warehouseId,
        variantId: resItem.variantId,
        sourcePool: resItem.pool,
        destPool: 'WHOLESALE',
        quantity: lockedPos.saleableOnHand,
        reason: 'Must not steal reserved stock',
      })
    ).rejects.toThrow();

    await reservationService.releaseCheckoutReservations(sessId, 'TEST_CLEANUP');
  });

  it('S04: Duplicate idempotencyKey on pool transfer executes once only', async () => {
    const key = `idem-p10-${randomUUID()}`;
    const r1 = await inventoryCoreService.executePoolTransferTx(workerId, {
      warehouseId: wh1Id,
      variantId,
      sourcePool: 'SHARED',
      destPool: 'ONLINE',
      quantity: 1,
      reason: 'Idempotent test',
      idempotencyKey: key,
    });
    const r2 = await inventoryCoreService.executePoolTransferTx(workerId, {
      warehouseId: wh1Id,
      variantId,
      sourcePool: 'SHARED',
      destPool: 'ONLINE',
      quantity: 1,
      reason: 'Idempotent test',
      idempotencyKey: key,
    });
    expect(r1.idempotentReplay).toBe(false);
    expect(r2.idempotentReplay).toBe(true);
    // Restore
    await inventoryCoreService.executePoolTransferTx(workerId, {
      warehouseId: wh1Id,
      variantId,
      sourcePool: 'ONLINE',
      destPool: 'SHARED',
      quantity: 1,
      reason: 'Restore idempotent test',
    });
  });

  it('S05: Concurrent dispatch attempts on same transfer execute once only', async () => {
    const trf = await stockTransferService.createTransfer(workerId, {
      sourceWarehouseId: wh1Id,
      destWarehouseId: wh2Id,
      reason: 'Concurrent dispatch guard',
      submitImmediately: true,
      items: [{ variantId, sourcePool: 'SHARED', destPool: 'SHARED', requestedQty: 1 }],
    });
    await stockTransferService.approveTransfer(workerId, trf.id);

    const res = await Promise.allSettled([
      stockTransferService.dispatchTransfer(workerId, trf.id),
      stockTransferService.dispatchTransfer(workerId, trf.id),
    ]);
    expect(res.filter((r) => r.status === 'fulfilled')).toHaveLength(1);

    const item = trf.items[0];
    await stockTransferService.receiveTransfer(workerId, trf.id, {
      items: [{ transferItemId: item.id, receivedQty: 1, damagedQty: 0 }],
    });
  });

  it('S06: Concurrent receive attempts on same transfer execute once only', async () => {
    const trf = await stockTransferService.createTransfer(workerId, {
      sourceWarehouseId: wh1Id,
      destWarehouseId: wh2Id,
      reason: 'Concurrent receive guard',
      submitImmediately: true,
      items: [{ variantId, sourcePool: 'SHARED', destPool: 'SHARED', requestedQty: 1 }],
    });
    await stockTransferService.approveTransfer(workerId, trf.id);
    await stockTransferService.dispatchTransfer(workerId, trf.id);

    const item = trf.items[0];
    const res = await Promise.allSettled([
      stockTransferService.receiveTransfer(workerId, trf.id, {
        items: [{ transferItemId: item.id, receivedQty: 1, damagedQty: 0 }],
      }),
      stockTransferService.receiveTransfer(workerId, trf.id, {
        items: [{ transferItemId: item.id, receivedQty: 1, damagedQty: 0 }],
      }),
    ]);
    expect(res.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  });

  it('S07: Over-receipt above dispatchedQty is strictly rejected', async () => {
    const trf = await stockTransferService.createTransfer(workerId, {
      sourceWarehouseId: wh1Id,
      destWarehouseId: wh2Id,
      reason: 'Over-receipt test',
      submitImmediately: true,
      items: [{ variantId, sourcePool: 'SHARED', destPool: 'SHARED', requestedQty: 1 }],
    });
    await stockTransferService.approveTransfer(workerId, trf.id);
    await stockTransferService.dispatchTransfer(workerId, trf.id);

    const item = trf.items[0];
    await expect(
      stockTransferService.receiveTransfer(workerId, trf.id, {
        items: [{ transferItemId: item.id, receivedQty: 2, damagedQty: 0 }],
      })
    ).rejects.toThrow();

    await stockTransferService.receiveTransfer(workerId, trf.id, {
      items: [{ transferItemId: item.id, receivedQty: 1, damagedQty: 0 }],
    });
  });

  it('S08: Concurrent adjustment approval executes once only', async () => {
    const adj = await stockAdjustmentService.requestAdjustment(workerId, {
      warehouseId: wh1Id,
      variantId,
      pool: 'SHARED',
      adjustmentType: 'INCREASE',
      quantityDelta: 1,
      reason: 'Concurrent approval test',
    });

    const res = await Promise.allSettled([
      stockAdjustmentService.approveAdjustment(workerId, adj.id, ['INVENTORY_ADJUST_APPROVE']),
      stockAdjustmentService.approveAdjustment(workerId, adj.id, ['INVENTORY_ADJUST_APPROVE']),
    ]);
    expect(res.filter((r) => r.status === 'fulfilled')).toHaveLength(1);

    await stockAdjustmentService.reverseAdjustment(workerId, adj.id, 'Cleanup concurrent test');
  });

  it('S09: QC_RELEASE without QUALITY_APPROVE permission is strictly blocked', async () => {
    const adj = await stockAdjustmentService.requestAdjustment(workerId, {
      warehouseId: wh1Id,
      variantId,
      pool: 'SHARED',
      adjustmentType: 'QC_RELEASE',
      quantityDelta: 1,
      reason: 'Unauthorized QC release attempt',
    });
    await expect(
      stockAdjustmentService.approveAdjustment(workerId, adj.id, ['INVENTORY_ADJUST_APPROVE'])
    ).rejects.toThrow(/QUALITY_APPROVE/);
    await stockAdjustmentService.rejectAdjustment(workerId, adj.id, 'Cleanup unauthorized test');
  });

  it('S10: Double reversal of an applied adjustment is strictly rejected', async () => {
    const adj = await stockAdjustmentService.requestAdjustment(workerId, {
      warehouseId: wh1Id,
      variantId,
      pool: 'SHARED',
      adjustmentType: 'INCREASE',
      quantityDelta: 1,
      reason: 'Double reversal test',
    });
    await stockAdjustmentService.approveAdjustment(workerId, adj.id, ['INVENTORY_ADJUST_APPROVE']);
    const res = await Promise.allSettled([
      stockAdjustmentService.reverseAdjustment(workerId, adj.id, 'Rev 1'),
      stockAdjustmentService.reverseAdjustment(workerId, adj.id, 'Rev 2'),
    ]);
    expect(res.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  });

  it('S11: Decrease adjustment cannot reduce saleableOnHand below reserved + committed', async () => {
    const pos = await prisma.stockPosition.findFirstOrThrow({
      where: { committed: { gt: 0 } },
    });
    const adj = await stockAdjustmentService.requestAdjustment(workerId, {
      warehouseId: pos.warehouseId,
      variantId: pos.variantId,
      pool: pos.pool as any,
      adjustmentType: 'DECREASE',
      quantityDelta: -(pos.available + 1),
      reason: 'Attempt to breach committed stock',
    });
    await expect(
      stockAdjustmentService.approveAdjustment(workerId, adj.id, ['INVENTORY_ADJUST_APPROVE'])
    ).rejects.toThrow();
    await stockAdjustmentService.rejectAdjustment(workerId, adj.id, 'Expected invariant block');
  });

  it('S12: Concurrent stock count approvals execute once only', async () => {
    const cnt = await stockCountService.createCount(workerId, {
      warehouseId: wh1Id,
      countType: 'SPOT',
      variantIds: [variantId],
      pool: 'SHARED',
    });
    const item = cnt.items[0];
    await stockCountService.recordItems(workerId, cnt.id, [
      { countItemId: item.id, countedQty: item.expectedQtyAtCutoff },
    ]);
    await stockCountService.submitCount(workerId, cnt.id);

    const res = await Promise.allSettled([
      stockCountService.approveCount(workerId, cnt.id),
      stockCountService.approveCount(workerId, cnt.id),
    ]);
    expect(res.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  });

  it('S13: Non-saleable quarantine/damaged/rejected units never leak into available', async () => {
    const before = await prisma.stockPosition.findUniqueOrThrow({
      where: { warehouseId_variantId_pool: { warehouseId: wh1Id, variantId, pool: 'SHARED' } },
    });
    const adj = await stockAdjustmentService.requestAdjustment(workerId, {
      warehouseId: wh1Id,
      variantId,
      pool: 'SHARED',
      adjustmentType: 'DAMAGE_WRITE_OFF',
      quantityDelta: 1,
      reason: 'Damage segregation test',
    });
    await stockAdjustmentService.approveAdjustment(workerId, adj.id, ['INVENTORY_ADJUST_APPROVE']);
    const after = await prisma.stockPosition.findUniqueOrThrow({
      where: { warehouseId_variantId_pool: { warehouseId: wh1Id, variantId, pool: 'SHARED' } },
    });
    expect(after.damaged).toBe(before.damaged + 1);
    expect(after.available).toBe(before.available - 1);

    // Restore 1 unit via INCREASE and scrap the test damaged unit
    const scrapAdj = await stockAdjustmentService.requestAdjustment(workerId, {
      warehouseId: wh1Id,
      variantId,
      pool: 'SHARED',
      adjustmentType: 'SCRAP',
      quantityDelta: 1,
      reason: 'Cleanup damage test',
    });
    await stockAdjustmentService.approveAdjustment(workerId, scrapAdj.id, ['INVENTORY_ADJUST_APPROVE']);
    const incAdj = await stockAdjustmentService.requestAdjustment(workerId, {
      warehouseId: wh1Id,
      variantId,
      pool: 'SHARED',
      adjustmentType: 'INCREASE',
      quantityDelta: 1,
      reason: 'Restore balance after damage test',
    });
    await stockAdjustmentService.approveAdjustment(workerId, incAdj.id, ['INVENTORY_ADJUST_APPROVE']);
  });

  it('S14: Movement-aware count reconciliation adjusts accurately when intervening movement occurs', async () => {
    const cnt = await stockCountService.createCount(workerId, {
      warehouseId: wh1Id,
      countType: 'CYCLE',
      variantIds: [variantId],
      pool: 'SHARED',
    });
    const item = cnt.items[0];
    // Count matches cutoff
    await stockCountService.recordItems(workerId, cnt.id, [
      { countItemId: item.id, countedQty: item.expectedQtyAtCutoff },
    ]);
    await stockCountService.submitCount(workerId, cnt.id);

    // Intervening +1 pool transfer into SHARED before count approval
    await inventoryCoreService.executePoolTransferTx(workerId, {
      warehouseId: wh1Id,
      variantId,
      sourcePool: 'ONLINE',
      destPool: 'SHARED',
      quantity: 1,
      reason: 'Intervening movement during open count',
    });

    const approved = await stockCountService.approveCount(workerId, cnt.id);
    expect(approved.items[0].interveningNetMovementQty).toBe(1);

    // Restore 1 unit back to ONLINE
    await inventoryCoreService.executePoolTransferTx(workerId, {
      warehouseId: wh1Id,
      variantId,
      sourcePool: 'SHARED',
      destPool: 'ONLINE',
      quantity: 1,
      reason: 'Restore intervening movement test',
    });
  });

  it('S15: All stock_positions satisfy non-negative and available invariants after all concurrency tests', async () => {
    const violations = await prisma.$queryRaw<Array<{ cnt: string }>>`
      SELECT COUNT(*)::text as cnt FROM stock_positions
      WHERE saleable_on_hand < 0 OR reserved < 0 OR committed < 0 OR available < 0
         OR quarantined < 0 OR damaged < 0 OR rejected < 0 OR in_transit < 0
         OR available <> (saleable_on_hand - reserved - committed)
    `;
    expect(Number(violations[0].cnt)).toBe(0);
  });
});
