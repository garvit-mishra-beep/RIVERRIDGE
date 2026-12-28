import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'crypto';
import { prisma } from '../../apps/api/src/lib/prisma';
import { procurementService } from '../../apps/api/src/modules/procurement/procurement.service';
import { materialCoreService } from '../../apps/api/src/modules/raw-materials/material-core.service';
import { suppliersService } from '../../apps/api/src/modules/suppliers/suppliers.service';

describe('Phase 12 — Procurement & Raw Material Concurrency Suite (PostgreSQL)', () => {
  let workerId = '';
  let warehouseId = '';
  let supplierId = '';
  let prodOrderId = '';

  beforeAll(async () => {
    const w = await prisma.worker.findUniqueOrThrow({ where: { employeeCode: 'EMP-001' } });
    workerId = w.id;
    const wh = await prisma.warehouse.findFirstOrThrow({ orderBy: { code: 'asc' } });
    warehouseId = wh.id;
    const sup = await prisma.supplier.findFirstOrThrow({ where: { status: 'ACTIVE' } });
    supplierId = sup.id;
    const po = await prisma.productionOrder.findFirstOrThrow();
    prodOrderId = po.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('C01: Concurrent duplicate supplier codes allow exactly one winner', async () => {
    const code = `SUP-CONC-${randomUUID().slice(0, 6).toUpperCase()}`;
    const results = await Promise.allSettled([
      suppliersService.createSupplier({
        supplierCode: code,
        name: 'Concurrent Mill A',
        contactName: 'A',
        email: `a.${code.toLowerCase()}@example.in`,
        phone: '9999999991',
        address: 'Surat',
        categoriesSupplied: 'FABRIC',
        leadTimeDays: 10,
        paymentTerms: 'NET_30',
      }),
      suppliersService.createSupplier({
        supplierCode: code,
        name: 'Concurrent Mill B',
        contactName: 'B',
        email: `b.${code.toLowerCase()}@example.in`,
        phone: '9999999992',
        address: 'Surat',
        categoriesSupplied: 'FABRIC',
        leadTimeDays: 10,
        paymentTerms: 'NET_30',
      }),
    ]);
    const ok = results.filter((r) => r.status === 'fulfilled');
    const fail = results.filter((r) => r.status === 'rejected');
    expect(ok).toHaveLength(1);
    expect(fail).toHaveLength(1);
  });

  it('C02: Concurrent partial receipts against remaining PO quantity never exceed ordered quantity', async () => {
    const mat = await prisma.rawMaterial.findFirstOrThrow({ where: { isActive: true } });
    const po = await procurementService.createPurchaseOrder(
      {
        supplierId,
        warehouseId,
        items: [{ materialId: mat.id, orderedQuantity: 50, unitCostPaise: 10000, uom: mat.uom }],
      },
      workerId
    );
    await procurementService.approvePurchaseOrder(po.id, workerId);
    const poItemId = po.items[0].id;

    const results = await Promise.allSettled([
      procurementService.createGoodsReceipt(
        po.id,
        {
          warehouseId,
          supplierDeliveryNote: 'DC-CONC-1',
          idempotencyKey: `conc-grn-1-${randomUUID()}`,
          items: [{ poItemId, receivedQuantity: 40 }],
        },
        workerId
      ),
      procurementService.createGoodsReceipt(
        po.id,
        {
          warehouseId,
          supplierDeliveryNote: 'DC-CONC-2',
          idempotencyKey: `conc-grn-2-${randomUUID()}`,
          items: [{ poItemId, receivedQuantity: 40 }],
        },
        workerId
      ),
    ]);

    const ok = results.filter((r) => r.status === 'fulfilled');
    const fail = results.filter((r) => r.status === 'rejected');
    expect(ok).toHaveLength(1);
    expect(fail).toHaveLength(1);

    const updatedItem = await prisma.purchaseOrderItem.findUniqueOrThrow({ where: { id: poItemId } });
    expect(Number(updatedItem.receivedQuantity)).toBe(40);
  });

  it('C03: Concurrent quality releases on same quarantined batch allow exactly one release', async () => {
    const mat = await prisma.rawMaterial.findFirstOrThrow({ where: { isActive: true } });
    const batch = await prisma.$transaction((tx) =>
      materialCoreService.receiveMaterialTx(tx, {
        materialId: mat.id,
        supplierId,
        warehouseId,
        quantity: 25,
        unitCostPaise: 10000,
        requiresInspection: true,
        actorWorkerId: workerId,
      })
    );

    const results = await Promise.allSettled([
      procurementService.inspectBatch(
        batch.batch.id,
        { acceptedQuantity: 25, rejectedQuantity: 0, quarantinedQuantity: 0 },
        workerId
      ),
      procurementService.inspectBatch(
        batch.batch.id,
        { acceptedQuantity: 25, rejectedQuantity: 0, quarantinedQuantity: 0 },
        workerId
      ),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);
  });

  it('C04: Concurrent reservations compete for remaining available material without negative stock', async () => {
    const suffix = randomUUID().slice(0, 6).toUpperCase();
    const mat = await prisma.rawMaterial.create({
      data: {
        materialCode: `MAT-C12-${suffix}`,
        name: `Concurrency Fabric ${suffix}`,
        category: 'FABRIC',
        uom: 'METERS',
        standardCostPaise: 25000,
        requiresInspection: false,
      },
    });
    await prisma.$transaction((tx) =>
      materialCoreService.receiveMaterialTx(tx, {
        materialId: mat.id,
        supplierId,
        warehouseId,
        quantity: 10,
        unitCostPaise: 25000,
        requiresInspection: false,
        actorWorkerId: workerId,
      })
    );

    const results = await Promise.allSettled([
      prisma.$transaction((tx) =>
        materialCoreService.reserveMaterialTx(tx, {
          productionOrderId: prodOrderId,
          materialId: mat.id,
          warehouseId,
          quantity: 8,
          actorWorkerId: workerId,
        })
      ),
      prisma.$transaction((tx) =>
        materialCoreService.reserveMaterialTx(tx, {
          productionOrderId: prodOrderId,
          materialId: mat.id,
          warehouseId,
          quantity: 8,
          actorWorkerId: workerId,
        })
      ),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);

    const pos = await prisma.materialStockPosition.findUniqueOrThrow({
      where: { materialId_warehouseId: { materialId: mat.id, warehouseId } },
    });
    expect(Number(pos.availableQuantity)).toBe(2);
    expect(Number(pos.reservedQuantity)).toBe(8);
  });

  it('C05: Concurrent supplier payments competing for remaining payable prevent overpayment', async () => {
    const inv = await prisma.supplierInvoice.create({
      data: {
        invoiceNumber: `SINV-C12-${randomUUID().slice(0, 6).toUpperCase()}`,
        supplierId,
        invoiceDate: new Date(),
        dueDate: new Date(Date.now() + 86400000),
        totalAmountPaise: 100000n,
        paidAmountPaise: 0n,
        status: 'APPROVED',
        threeWayMatchStatus: 'MATCHED',
      },
    });

    const results = await Promise.allSettled([
      procurementService.executePayment(
        inv.id,
        {
          amountPaise: 70000,
          paymentMethod: 'BANK_TRANSFER',
          paymentType: 'INVOICE_PAYMENT',
          transactionReference: `UTR-C1-${randomUUID()}`,
          idempotencyKey: `cpay-1-${randomUUID()}`,
        },
        workerId
      ),
      procurementService.executePayment(
        inv.id,
        {
          amountPaise: 70000,
          paymentMethod: 'BANK_TRANSFER',
          paymentType: 'INVOICE_PAYMENT',
          transactionReference: `UTR-C2-${randomUUID()}`,
          idempotencyKey: `cpay-2-${randomUUID()}`,
        },
        workerId
      ),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);

    const updated = await prisma.supplierInvoice.findUniqueOrThrow({ where: { id: inv.id } });
    expect(Number(updated.paidAmountPaise)).toBe(70000);
  });
});
