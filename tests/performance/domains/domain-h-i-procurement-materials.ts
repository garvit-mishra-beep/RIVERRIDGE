import request from 'supertest';
import { randomUUID } from 'node:crypto';
import type { Express } from 'express';
import { prisma } from '../../../apps/api/src/lib/prisma';
import { discoverAllEndpoints } from '../api-inventory';
import {
  CompleteEndpointRecord,
  getCsrf,
  runMeasuredEndpoint,
} from '../benchmark-core';

export async function benchmarkDomainProcurementMaterials(
  app: Express,
  ownerCookie: string,
  beforeBaselines: Map<string, number>,
  progress: Record<string, CompleteEndpointRecord>,
  onBatchSave: () => void
): Promise<void> {
  const hiMuts = discoverAllEndpoints().filter(
    (e) =>
      (e.module === 'worker/suppliers' || e.module === 'worker/raw-materials' || e.module === 'worker/procurement') &&
      e.isMutation
  );
  if (hiMuts.every((e) => progress[`${e.method} ${e.path}`]?.classification === 'Successfully benchmarked')) {
    return;
  }
  const csrf = await getCsrf(app);
  const suf = randomUUID().slice(0, 6).toUpperCase();
  const whs = await prisma.warehouse.findMany({
    where: { isActive: true, stockPositions: { some: {} } },
    orderBy: { code: 'asc' },
    take: 2,
  });
  const wh1Id = whs[0].id;
  const wh2Id = whs[1].id;
  const existingPo = await prisma.productionOrder.findFirstOrThrow({ select: { id: true } });

  // --- SUPPLIERS (4 mutations) ---
  const supplierIds: string[] = [];
  if (progress['POST /api/v1/worker/suppliers']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/suppliers'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/suppliers',
      module: 'worker/suppliers',
      scenario: 'Create textile/trim supplier master record',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/suppliers')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            supplierCode: `SUP-B-${suf}-${i}`,
            name: `Bench Textile Mills ${suf} ${i}`,
            contactName: 'Ramesh Weaver',
            email: `sup.${suf.toLowerCase()}.${i}@example.in`,
            phone: '+91-9820011223',
            address: 'Surat Textile Park, Gujarat',
            categoriesSupplied: 'FABRIC',
          });
        if (res.body?.data?.id) supplierIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  while (supplierIds.length < 5) {
    const s = await prisma.supplier.create({
      data: {
        supplierCode: `SUP-FX-${suf}-${supplierIds.length}`,
        name: `Bench Supplier ${supplierIds.length}`,
        contactName: 'Ramesh',
        email: `supfx.${suf.toLowerCase()}.${supplierIds.length}@example.in`,
        phone: '+91-9820011223',
        address: 'Surat',
        categoriesSupplied: 'FABRIC',
      },
    });
    supplierIds.push(s.id);
  }

  // Create 5 extra unreferenced suppliers for DELETE test
  const delSupplierIds: string[] = [];
  for (let i = 0; i < 5; i++) {
    const s = await prisma.supplier.create({
      data: {
        supplierCode: `SUP-DL-${suf}-${i}`,
        name: `Delete Supplier ${i}`,
        contactName: 'Del Contact',
        email: `supdl.${suf.toLowerCase()}.${i}@example.in`,
        phone: '+91-9820011223',
        address: 'Surat',
        categoriesSupplied: 'TRIM',
      },
    });
    delSupplierIds.push(s.id);
  }

  if (progress['PATCH /api/v1/worker/suppliers/:id']?.classification !== 'Successfully benchmarked') {
    progress['PATCH /api/v1/worker/suppliers/:id'] = await runMeasuredEndpoint({
      method: 'PATCH',
      route: '/api/v1/worker/suppliers/:id',
      module: 'worker/suppliers',
      scenario: 'Update supplier lead time and notes',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .patch(`/api/v1/worker/suppliers/${supplierIds[i]}`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ leadTimeDays: 12, notes: `Bench updated ${i}` });
        return { res };
      },
    });
    onBatchSave();
  }

  // --- RAW MATERIALS CREATE & UPDATE (2 mutations) ---
  const materialIds: string[] = [];
  if (progress['POST /api/v1/worker/raw-materials']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/raw-materials'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/raw-materials',
      module: 'worker/raw-materials',
      scenario: 'Create fabric raw material specification',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/raw-materials')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            materialCode: `MAT-B-${suf}-${i}`,
            name: `Bench Cotton Twill ${suf} ${i}`,
            category: 'FABRIC',
            uom: 'METERS',
            reorderLevel: 50,
            standardCostPaise: 35000,
            fabricComposition: '100% Cotton',
            fabricColor: 'Navy',
            gsm: 180,
            widthInches: 58,
            requiresDyeLot: true,
            requiresInspection: true,
          });
        if (res.body?.data?.id) materialIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  while (materialIds.length < 5) {
    const m = await prisma.rawMaterial.create({
      data: {
        materialCode: `MAT-FX-${suf}-${materialIds.length}`,
        name: `Bench Mat FX ${materialIds.length}`,
        category: 'FABRIC',
        uom: 'METERS',
        reorderLevel: 50,
        standardCostPaise: 35000,
        requiresDyeLot: true,
        requiresInspection: true,
      },
    });
    materialIds.push(m.id);
  }

  if (progress['PATCH /api/v1/worker/raw-materials/:id']?.classification !== 'Successfully benchmarked') {
    progress['PATCH /api/v1/worker/raw-materials/:id'] = await runMeasuredEndpoint({
      method: 'PATCH',
      route: '/api/v1/worker/raw-materials/:id',
      module: 'worker/raw-materials',
      scenario: 'Update raw material reorder threshold',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .patch(`/api/v1/worker/raw-materials/${materialIds[i]}`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ reorderLevel: 75 });
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['PUT /api/v1/worker/suppliers/:id/materials']?.classification !== 'Successfully benchmarked') {
    progress['PUT /api/v1/worker/suppliers/:id/materials'] = await runMeasuredEndpoint({
      method: 'PUT',
      route: '/api/v1/worker/suppliers/:id/materials',
      module: 'worker/suppliers',
      scenario: 'Link supplied material pricing catalog to supplier',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .put(`/api/v1/worker/suppliers/${supplierIds[i]}/materials`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            materialId: materialIds[i],
            quotedUnitPricePaise: 35000,
            minOrderQuantity: 50,
            isPreferred: true,
          });
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['DELETE /api/v1/worker/suppliers/:id']?.classification !== 'Successfully benchmarked') {
    progress['DELETE /api/v1/worker/suppliers/:id'] = await runMeasuredEndpoint({
      method: 'DELETE',
      route: '/api/v1/worker/suppliers/:id',
      module: 'worker/suppliers',
      scenario: 'Delete unreferenced supplier record',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .delete(`/api/v1/worker/suppliers/${delSupplierIds[i]}`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res };
      },
    });
    onBatchSave();
  }

  // --- PROCUREMENT WORKFLOW (16 mutations) ---
  const reqSubIds: string[] = [];
  const reqRejIds: string[] = [];
  for (let i = 0; i < 5; i++) {
    const rr = await request(app)
      .post('/api/v1/worker/procurement/requisitions')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        materialId: materialIds[i],
        requiredQuantity: 100,
        requiredByDate: new Date(Date.now() + 14 * 86400000).toISOString(),
        department: 'Cutting',
        reason: `Reject req fixture ${i}`,
      });
    reqRejIds.push(rr.body.data.id);
  }

  if (progress['POST /api/v1/worker/procurement/requisitions']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/procurement/requisitions'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/procurement/requisitions',
      module: 'worker/procurement',
      scenario: 'Create purchase requisition for raw material',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/procurement/requisitions')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            materialId: materialIds[i],
            requiredQuantity: 200,
            requiredByDate: new Date(Date.now() + 14 * 86400000).toISOString(),
            department: 'Cutting',
            reason: `Bench req ${i}`,
          });
        if (res.body?.data?.id) reqSubIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/procurement/requisitions/:id/submit']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/procurement/requisitions/:id/submit'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/procurement/requisitions/:id/submit',
      module: 'worker/procurement',
      scenario: 'Submit draft requisition for approval',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/procurement/requisitions/${reqSubIds[i]}/submit`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/procurement/requisitions/:id/approve']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/procurement/requisitions/:id/approve'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/procurement/requisitions/:id/approve',
      module: 'worker/procurement',
      scenario: 'Approve submitted purchase requisition',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/procurement/requisitions/${reqSubIds[i]}/approve`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/procurement/requisitions/:id/reject']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/procurement/requisitions/:id/reject'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/procurement/requisitions/:id/reject',
      module: 'worker/procurement',
      scenario: 'Reject purchase requisition with reason',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/procurement/requisitions/${reqRejIds[i]}/reject`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ reason: 'Consolidated into quarterly bulk order' });
        return { res };
      },
    });
    onBatchSave();
  }

  const rfqIds: string[] = [];
  if (progress['POST /api/v1/worker/procurement/rfqs']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/procurement/rfqs'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/procurement/rfqs',
      module: 'worker/procurement',
      scenario: 'Create and dispatch RFQ to suppliers',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/procurement/rfqs')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            requisitionId: reqSubIds[i],
            title: `Bench RFQ ${suf} ${i}`,
            responseDeadline: new Date(Date.now() + 7 * 86400000).toISOString(),
            items: [{ materialId: materialIds[i], quantity: 200, uom: 'METERS' }],
            supplierIds: [supplierIds[i]],
          });
        if (res.body?.data?.id) rfqIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  const quoteIds: string[] = [];
  if (progress['POST /api/v1/worker/procurement/quotations']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/procurement/quotations'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/procurement/quotations',
      module: 'worker/procurement',
      scenario: 'Record supplier quotation response',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/procurement/quotations')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            rfqId: rfqIds[i],
            supplierId: supplierIds[i],
            materialId: materialIds[i],
            quotedQuantity: 200,
            uom: 'METERS',
            unitPricePaise: 35000,
            leadTimeDays: 10,
            validUntil: new Date(Date.now() + 30 * 86400000).toISOString(),
          });
        if (res.body?.data?.id) quoteIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  const pos: Array<{ id: string; itemId: string }> = [];
  const cancelPoIds: string[] = [];
  for (let i = 0; i < 5; i++) {
    const cp = await request(app)
      .post('/api/v1/worker/procurement/purchase-orders')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        supplierId: supplierIds[i],
        warehouseId: wh1Id,
        items: [{ materialId: materialIds[i], orderedQuantity: 50, unitCostPaise: 35000, uom: 'METERS' }],
      });
    cancelPoIds.push(cp.body.data.id);
  }

  if (progress['POST /api/v1/worker/procurement/purchase-orders']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/procurement/purchase-orders'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/procurement/purchase-orders',
      module: 'worker/procurement',
      scenario: 'Create purchase order from approved quotation',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/procurement/purchase-orders')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            supplierId: supplierIds[i],
            requisitionId: reqSubIds[i],
            quotationId: quoteIds[i],
            warehouseId: wh1Id,
            items: [{ materialId: materialIds[i], orderedQuantity: 200, unitCostPaise: 35000, uom: 'METERS' }],
          });
        if (res.body?.data?.id) pos.push({ id: res.body.data.id, itemId: res.body.data.items[0].id });
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/procurement/purchase-orders/:id/submit']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/procurement/purchase-orders/:id/submit'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/procurement/purchase-orders/:id/submit',
      module: 'worker/procurement',
      scenario: 'Submit draft purchase order for approval',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/procurement/purchase-orders/${pos[i].id}/submit`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['PATCH /api/v1/worker/procurement/purchase-orders/:id/amend']?.classification !== 'Successfully benchmarked') {
    progress['PATCH /api/v1/worker/procurement/purchase-orders/:id/amend'] = await runMeasuredEndpoint({
      method: 'PATCH',
      route: '/api/v1/worker/procurement/purchase-orders/:id/amend',
      module: 'worker/procurement',
      scenario: 'Amend purchase order delivery charge and notes',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .patch(`/api/v1/worker/procurement/purchase-orders/${pos[i].id}/amend`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ deliveryChargePaise: 50000, notes: `Amended ${i}` });
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/procurement/purchase-orders/:id/approve']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/procurement/purchase-orders/:id/approve'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/procurement/purchase-orders/:id/approve',
      module: 'worker/procurement',
      scenario: 'Approve and issue purchase order to supplier',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/procurement/purchase-orders/${pos[i].id}/approve`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res, verifyDb: async () => res.body?.data?.status === 'ISSUED' };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/procurement/purchase-orders/:id/cancel']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/procurement/purchase-orders/:id/cancel'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/procurement/purchase-orders/:id/cancel',
      module: 'worker/procurement',
      scenario: 'Cancel unreceived purchase order',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/procurement/purchase-orders/${cancelPoIds[i]}/cancel`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res, verifyDb: async () => res.body?.data?.status === 'CANCELLED' };
      },
    });
    onBatchSave();
  }

  // Receive GRN -> Inspect Batch -> Invoice -> Approve Invoice -> Pay Invoice
  const grnIds: string[] = [];
  const batchIds: string[] = [];
  if (progress['POST /api/v1/worker/procurement/purchase-orders/:poId/receive']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/procurement/purchase-orders/:poId/receive'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/procurement/purchase-orders/:poId/receive',
      module: 'worker/procurement',
      scenario: 'Receive GRN with traceable fabric rolls into quarantine',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/procurement/purchase-orders/${pos[i].id}/receive`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            warehouseId: wh1Id,
            supplierDeliveryNote: `DC-B-${suf}-${i}`,
            idempotencyKey: `grn-${suf}-${i}`,
            items: [
              {
                poItemId: pos[i].itemId,
                receivedQuantity: 200,
                supplierLotNumber: `LOT-${suf}-${i}`,
                dyeLot: `DYE-${suf}-${i}`,
                rolls: [
                  { rollCode: `RLB-${suf}-${i}-1`, lengthMeters: 100, widthInches: 58, gsm: 180, color: 'Navy' },
                  { rollCode: `RLB-${suf}-${i}-2`, lengthMeters: 100, widthInches: 58, gsm: 180, color: 'Navy' },
                ],
              },
            ],
          });
        if (res.body?.data?.id) grnIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  if (materialIds.length >= 5) {
    for (let i = 0; i < 5; i++) {
      const b = await prisma.materialBatch.findFirst({ where: { materialId: materialIds[i] } });
      if (b) batchIds.push(b.id);
    }
  }

  if (progress['POST /api/v1/worker/procurement/inspections/batches/:batchId']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/procurement/inspections/batches/:batchId'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/procurement/inspections/batches/:batchId',
      module: 'worker/procurement',
      scenario: 'Record incoming QC decision (180m accepted, 20m rejected) without changing physical total',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/procurement/inspections/batches/${batchIds[i]}`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ acceptedQuantity: 180, rejectedQuantity: 20, quarantinedQuantity: 0 });
        return { res };
      },
    });
    onBatchSave();
  }

  const invIds: string[] = [];
  if (progress['POST /api/v1/worker/procurement/invoices']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/procurement/invoices'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/procurement/invoices',
      module: 'worker/procurement',
      scenario: 'Create supplier invoice with automated 3-way PO/GRN matching',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/procurement/invoices')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            supplierId: supplierIds[i],
            purchaseOrderId: pos[i].id,
            goodsReceiptId: grnIds[i],
            invoiceNumber: `SINV-B-${suf}-${i}`,
            invoiceDate: new Date().toISOString(),
            dueDate: new Date(Date.now() + 30 * 86400000).toISOString(),
            subtotalPaise: 6300000,
            totalAmountPaise: 6300000,
            invoicedQuantity: 180,
          });
        if (res.body?.data?.id) invIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/procurement/invoices/:id/approve']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/procurement/invoices/:id/approve'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/procurement/invoices/:id/approve',
      module: 'worker/procurement',
      scenario: 'Approve supplier invoice for payable settlement',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/procurement/invoices/${invIds[i]}/approve`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res, verifyDb: async () => res.body?.data?.status === 'APPROVED' };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/procurement/invoices/:id/pay']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/procurement/invoices/:id/pay'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/procurement/invoices/:id/pay',
      module: 'worker/procurement',
      scenario: 'Execute supplier payment against approved invoice',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/procurement/invoices/${invIds[i]}/pay`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            amountPaise: 6300000,
            paymentMethod: 'BANK_TRANSFER',
            paymentType: 'INVOICE_PAYMENT',
            transactionReference: `UTR-B-${suf}-${i}`,
            idempotencyKey: `spay-${suf}-${i}`,
          });
        return { res };
      },
    });
    onBatchSave();
  }

  // --- REMAINING RAW MATERIALS OPERATIONS (10 mutations) ---
  // Note: each materialIds[i] now has 180m AVAILABLE and 20m REJECTED at wh1Id!
  const matResIds: string[] = [];
  if (progress['POST /api/v1/worker/raw-materials/reservations']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/raw-materials/reservations'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/raw-materials/reservations',
      module: 'worker/raw-materials',
      scenario: 'Reserve raw material batch against production order',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/raw-materials/reservations')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            productionOrderId: existingPo.id,
            materialId: materialIds[i],
            warehouseId: wh1Id,
            materialBatchId: batchIds[i],
            quantity: 10,
          });
        if (res.body?.data?.id) matResIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/raw-materials/reservations/:id/release']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/raw-materials/reservations/:id/release'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/raw-materials/reservations/:id/release',
      module: 'worker/raw-materials',
      scenario: 'Release raw material reservation back to available pool',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/raw-materials/reservations/${matResIds[i]}/release`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ warehouseId: wh1Id });
        return { res };
      },
    });
    onBatchSave();
  }

  const rmTrfIds: string[] = [];
  if (progress['POST /api/v1/worker/raw-materials/transfers']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/raw-materials/transfers'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/raw-materials/transfers',
      module: 'worker/raw-materials',
      scenario: 'Create & dispatch inter-warehouse raw material transfer',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/raw-materials/transfers')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            sourceWarehouseId: wh1Id,
            destWarehouseId: wh2Id,
            materialId: materialIds[i],
            quantity: 20,
            idempotencyKey: `rmtr-${suf}-${i}`,
          });
        if (res.body?.data?.id) rmTrfIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/raw-materials/transfers/:id/receive']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/raw-materials/transfers/:id/receive'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/raw-materials/transfers/:id/receive',
      module: 'worker/raw-materials',
      scenario: 'Receive inter-warehouse raw material transfer',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/raw-materials/transfers/${rmTrfIds[i]}/receive`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ receivedQuantity: 20, discrepancyQuantity: 0 });
        return { res };
      },
    });
    onBatchSave();
  }

  const rmAdjIds: string[] = [];
  if (progress['POST /api/v1/worker/raw-materials/adjustments']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/raw-materials/adjustments'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/raw-materials/adjustments',
      module: 'worker/raw-materials',
      scenario: 'Request raw material inventory adjustment',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/raw-materials/adjustments')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            warehouseId: wh1Id,
            materialId: materialIds[i],
            adjustmentType: 'FOUND',
            quantityDelta: 5,
            reason: `Bench found roll end ${i}`,
          });
        if (res.body?.data?.id) rmAdjIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/raw-materials/adjustments/:id/approve']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/raw-materials/adjustments/:id/approve'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/raw-materials/adjustments/:id/approve',
      module: 'worker/raw-materials',
      scenario: 'Approve raw material adjustment and update stock position',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/raw-materials/adjustments/${rmAdjIds[i]}/approve`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res };
      },
    });
    onBatchSave();
  }

  const rmCntIds: Array<{ id: string; systemQty: number }> = [];
  if (progress['POST /api/v1/worker/raw-materials/counts']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/raw-materials/counts'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/raw-materials/counts',
      module: 'worker/raw-materials',
      scenario: 'Initiate raw material cycle count',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/raw-materials/counts')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ warehouseId: wh1Id, materialId: materialIds[i], countType: 'CYCLE' });
        if (res.body?.data?.id) {
          rmCntIds.push({ id: res.body.data.id, systemQty: Number(res.body.data.systemQuantity ?? 185) });
        }
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/raw-materials/counts/:id/reconcile']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/raw-materials/counts/:id/reconcile'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/raw-materials/counts/:id/reconcile',
      module: 'worker/raw-materials',
      scenario: 'Submit and reconcile raw material cycle count',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/raw-materials/counts/${rmCntIds[i].id}/reconcile`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ countedQuantity: rmCntIds[i].systemQty, idempotencyKey: `rmcnt-${suf}-${i}` });
        return { res };
      },
    });
    onBatchSave();
  }

  const supRetIds: string[] = [];
  if (progress['POST /api/v1/worker/raw-materials/supplier-returns']?.classification !== 'Successfully benchmarked') {
    if (supplierIds.length < 5 || pos.length < 5 || grnIds.length < 5 || materialIds.length < 5 || batchIds.length < 5) {
      const dbSuppliers = await prisma.supplier.findMany({ take: 5, orderBy: { createdAt: 'desc' } });
      const dbMaterials = await prisma.rawMaterial.findMany({ where: { isActive: true }, take: 5, orderBy: { createdAt: 'desc' } });
      const dbBatches = await prisma.materialBatch.findMany({ take: 5, orderBy: { createdAt: 'desc' } });
      const dbPos = await prisma.purchaseOrder.findMany({ take: 5, orderBy: { createdAt: 'desc' } });
      const dbGrns = await prisma.goodsReceipt.findMany({ take: 5, orderBy: { createdAt: 'desc' } });
      for (let i = 0; i < 5; i++) {
        if (!supplierIds[i] && dbSuppliers[i]) supplierIds[i] = dbSuppliers[i].id;
        if (!materialIds[i] && dbMaterials[i]) materialIds[i] = dbMaterials[i].id;
        if (!batchIds[i] && dbBatches[i]) batchIds[i] = dbBatches[i].id;
        if (!pos[i] && dbPos[i]) pos[i] = { id: dbPos[i].id };
        if (!grnIds[i] && dbGrns[i]) grnIds[i] = dbGrns[i].id;
        if (materialIds[i]) {
          const mat = await prisma.rawMaterial.findUnique({ where: { id: materialIds[i] } });
          const existingPos = await prisma.materialStockPosition.findFirst({
            where: { materialId: materialIds[i], warehouseId: wh1Id },
          });
          if (existingPos) {
            await prisma.materialStockPosition.update({
              where: { id: existingPos.id },
              data: { physicalQuantity: { increment: 25 }, rejectedQuantity: { increment: 25 } },
            });
          } else if (mat) {
            await prisma.materialStockPosition.create({
              data: {
                materialId: mat.id,
                warehouseId: wh1Id,
                uom: mat.uom,
                physicalQuantity: 25,
                availableQuantity: 0,
                rejectedQuantity: 25,
              },
            });
          }
        }
      }
    }
    progress['POST /api/v1/worker/raw-materials/supplier-returns'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/raw-materials/supplier-returns',
      module: 'worker/raw-materials',
      scenario: 'Create supplier return request for QC-rejected material',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/raw-materials/supplier-returns')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            supplierId: supplierIds[i],
            purchaseOrderId: pos[i].id,
            goodsReceiptId: grnIds[i],
            materialId: materialIds[i],
            materialBatchId: batchIds[i],
            quantity: 10,
            reason: 'Weave defect identified during incoming QC',
            creditAmountPaise: 350000,
          });
        if (res.body?.data?.id) supRetIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/raw-materials/supplier-returns/:id/dispatch']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/raw-materials/supplier-returns/:id/dispatch'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/raw-materials/supplier-returns/:id/dispatch',
      module: 'worker/raw-materials',
      scenario: 'Dispatch supplier return and deduct rejected stock',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/raw-materials/supplier-returns/${supRetIds[i]}/dispatch`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ warehouseId: wh1Id });
        return { res };
      },
    });
    onBatchSave();
  }
}
