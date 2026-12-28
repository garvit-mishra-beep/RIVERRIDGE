import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'crypto';
import { createApp } from '../../apps/api/src/app';
import { COOKIE_NAMES } from '@riverridge/configuration';
import { getPersonaPlaintextPassword } from '../../apps/api/src/lib/credentials';
import { hashPassword } from '../../apps/api/src/lib/password';
import { prisma } from '../../apps/api/src/lib/prisma';

const OWNER_PASSWORD = getPersonaPlaintextPassword('OWNER');
const CUST_PASSWORD = getPersonaPlaintextPassword('CUSTOMER');

describe('Phase 12 — Procurement, Suppliers, Raw Materials, Rolls, QC & Payables (Integration)', () => {
  const app = createApp();

  async function getCsrf() {
    const res = await request(app).get('/api/v1/public/csrf-token');
    const cookie = res.headers['set-cookie']?.find((c: string) =>
      c.startsWith(`${COOKIE_NAMES.CSRF_TOKEN}=`)
    );
    return { token: res.body.data.csrfToken as string, cookie: cookie?.split(';')[0] || '' };
  }

  let ownerCookie = '';
  let customerCookie = '';
  let limitedCookie = '';
  let limitedWorkerId = '';
  let limitedRoleId = '';
  let wh1Id = '';
  let wh2Id = '';

  beforeAll(async () => {
    const csrf1 = await getCsrf();
    const loginRes = await request(app)
      .post('/api/v1/worker/auth/login')
      .set('Cookie', csrf1.cookie)
      .set('X-CSRF-Token', csrf1.token)
      .send({ identifier: 'EMP-001', password: OWNER_PASSWORD });
    ownerCookie = loginRes.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.WORKER_SESSION}=`))?.split(';')[0] || '';

    const csrf2 = await getCsrf();
    const custRes = await request(app)
      .post('/api/v1/customer/auth/login')
      .set('Cookie', csrf2.cookie)
      .set('X-CSRF-Token', csrf2.token)
      .send({ email: 'arjun.sharma@example.com', password: CUST_PASSWORD });
    customerCookie = custRes.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.CUSTOMER_SESSION}=`))?.split(';')[0] || '';

    const procReadPerm = await prisma.permission.findUniqueOrThrow({ where: { code: 'PROCUREMENT_READ' } });
    const role = await prisma.role.create({
      data: { name: `P12_VIEWER_${randomUUID().slice(0, 6)}`, description: 'Limited procurement viewer' },
    });
    limitedRoleId = role.id;
    await prisma.rolePermission.create({ data: { roleId: role.id, permissionId: procReadPerm.id } });
    const pwHash = await hashPassword('LimitedPass123!');
    const w = await prisma.worker.create({
      data: {
        employeeCode: `EMP-P12-${randomUUID().slice(0, 4).toUpperCase()}`,
        fullName: 'Limited Procurement Viewer',
        email: `p12.viewer.${randomUUID().slice(0, 6)}@riverridge.local`,
        passwordHash: pwHash,
        department: 'Procurement',
        status: 'ACTIVE',
      },
    });
    limitedWorkerId = w.id;
    await prisma.workerRole.create({ data: { workerId: w.id, roleId: role.id } });

    const csrf3 = await getCsrf();
    const limRes = await request(app)
      .post('/api/v1/worker/auth/login')
      .set('Cookie', csrf3.cookie)
      .set('X-CSRF-Token', csrf3.token)
      .send({ identifier: w.employeeCode, password: 'LimitedPass123!' });
    limitedCookie = limRes.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.WORKER_SESSION}=`))?.split(';')[0] || '';

    const whs = await prisma.warehouse.findMany({ orderBy: { code: 'asc' }, take: 2 });
    wh1Id = whs[0].id;
    wh2Id = whs[1].id;
  });

  afterAll(async () => {
    if (limitedWorkerId) await prisma.worker.delete({ where: { id: limitedWorkerId } }).catch(() => {});
    if (limitedRoleId) await prisma.role.delete({ where: { id: limitedRoleId } }).catch(() => {});
    await prisma.$disconnect();
  });

  it('01. Enforces worker authentication, customer audience isolation, RBAC & private cost redaction', async () => {
    const unauth = await request(app).get('/api/v1/worker/procurement/dashboard');
    expect(unauth.status).toBe(401);

    const custBlocked = await request(app)
      .get('/api/v1/worker/procurement/dashboard')
      .set('Cookie', customerCookie);
    expect(custBlocked.status).toBe(401);

    // Limited viewer can read dashboard but outstandingPayablesPaise is redacted (null)
    const limDash = await request(app)
      .get('/api/v1/worker/procurement/dashboard')
      .set('Cookie', limitedCookie);
    expect(limDash.status).toBe(200);
    expect(limDash.body.data.outstandingPayablesPaise).toBeNull();

    // Limited viewer cannot access invoices or execute payments or create suppliers
    const limInv = await request(app)
      .get('/api/v1/worker/procurement/invoices')
      .set('Cookie', limitedCookie);
    expect(limInv.status).toBe(403);

    const csrf = await getCsrf();
    const limSup = await request(app)
      .post('/api/v1/worker/suppliers')
      .set('Cookie', `${limitedCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ supplierCode: 'SUP-UNAUTH', name: 'Blocked', contactName: 'X', email: 'x@x.in', phone: '1234567', address: 'Addr', categoriesSupplied: 'FABRIC' });
    expect(limSup.status).toBe(403);
  });

  it('02. Executes complete 1,000m Cotton Oxford procurement lifecycle: Suppliers, Quotes, PO, Partial GRNs, Rolls, QC Hold/Release, 3-Way Match & Payment', async () => {
    const suffix = randomUUID().slice(0, 6).toUpperCase();
    const csrf = await getCsrf();

    // 1. Create Supplier & Raw Material
    const supRes = await request(app)
      .post('/api/v1/worker/suppliers')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        supplierCode: `SUP-OX-${suffix}`,
        name: `LoomCraft Mills ${suffix}`,
        contactName: 'Ramesh Weaver',
        email: `loom.${suffix.toLowerCase()}@example.in`,
        phone: '+91-9820011223',
        address: 'Surat Textile Park, Gujarat',
        categoriesSupplied: 'FABRIC',
        leadTimeDays: 10,
        paymentTerms: 'NET_30',
      });
    expect(supRes.status).toBe(201);
    const supplierId = supRes.body.data.id;

    const matRes = await request(app)
      .post('/api/v1/worker/raw-materials')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        materialCode: `MAT-OX-${suffix}`,
        name: 'Cotton Oxford Fabric — White',
        category: 'FABRIC',
        uom: 'METERS',
        reorderLevel: 100,
        standardCostPaise: 40000,
        fabricComposition: '100% Combed Cotton',
        fabricColor: 'White',
        gsm: 165,
        widthInches: 58,
        requiresDyeLot: true,
        requiresInspection: true,
      });
    expect(matRes.status).toBe(201);
    const materialId = matRes.body.data.id;

    // 2. Requisition -> Approve -> RFQ -> Quotations -> Compare
    const reqRes = await request(app)
      .post('/api/v1/worker/procurement/requisitions')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        materialId,
        requiredQuantity: 1000,
        requiredByDate: new Date(Date.now() + 14 * 86400000).toISOString(),
        department: 'Cutting',
        reason: 'Sovereign Oxford shirt production',
      });
    expect(reqRes.status).toBe(201);
    const reqId = reqRes.body.data.id;

    const appReq = await request(app)
      .post(`/api/v1/worker/procurement/requisitions/${reqId}/approve`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({});
    expect(appReq.status).toBe(200);

    const qtRes = await request(app)
      .post('/api/v1/worker/procurement/quotations')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        supplierId,
        materialId,
        quotedQuantity: 1000,
        uom: 'METERS',
        unitPricePaise: 40000,
        leadTimeDays: 10,
        validUntil: new Date(Date.now() + 30 * 86400000).toISOString(),
      });
    expect(qtRes.status).toBe(201);
    const quotationId = qtRes.body.data.id;

    const cmpRes = await request(app)
      .get(`/api/v1/worker/procurement/quotations/compare?materialId=${materialId}`)
      .set('Cookie', ownerCookie);
    expect(cmpRes.status).toBe(200);
    expect(cmpRes.body.data[0].totalLandedPaise).toBe(40000000);

    // 3. Create PO from quotation & Approve/Issue
    const poRes = await request(app)
      .post('/api/v1/worker/procurement/purchase-orders')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        supplierId,
        requisitionId: reqId,
        quotationId,
        warehouseId: wh1Id,
        items: [{ materialId, orderedQuantity: 1000, unitCostPaise: 40000, uom: 'METERS' }],
      });
    expect(poRes.status).toBe(201);
    const poId = poRes.body.data.id;
    const poItemId = poRes.body.data.items[0].id;

    // Duplicate quotation conversion must be rejected
    const dupPo = await request(app)
      .post('/api/v1/worker/procurement/purchase-orders')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        supplierId,
        quotationId,
        items: [{ materialId, orderedQuantity: 1000, unitCostPaise: 40000, uom: 'METERS' }],
      });
    expect(dupPo.status).toBe(409);

    const appPo = await request(app)
      .post(`/api/v1/worker/procurement/purchase-orders/${poId}/approve`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({});
    expect(appPo.status).toBe(200);
    expect(appPo.body.data.status).toBe('ISSUED');

    // 4. First partial GRN: 600m across 2 rolls into Quarantine
    const roll1Code = `RL1-${suffix}`;
    const roll2Code = `RL2-${suffix}`;
    const grn1 = await request(app)
      .post(`/api/v1/worker/procurement/purchase-orders/${poId}/receive`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        warehouseId: wh1Id,
        supplierDeliveryNote: `DC-1-${suffix}`,
        idempotencyKey: `grn1-${suffix}`,
        items: [
          {
            poItemId,
            receivedQuantity: 600,
            supplierLotNumber: `LOT1-${suffix}`,
            dyeLot: `DYE1-${suffix}`,
            rolls: [
              { rollCode: roll1Code, lengthMeters: 300, widthInches: 58, gsm: 165, color: 'White' },
              { rollCode: roll2Code, lengthMeters: 300, widthInches: 58, gsm: 165, color: 'White' },
            ],
          },
        ],
      });
    expect(grn1.status).toBe(201);

    // Check stock: physical=600, quarantined=600, available=0
    const matAfterGrn1 = await request(app)
      .get(`/api/v1/worker/raw-materials/${materialId}`)
      .set('Cookie', ownerCookie);
    const pos1 = matAfterGrn1.body.data.stockPositions.find((p: any) => p.warehouseId === wh1Id);
    expect(Number(pos1.physicalQuantity)).toBe(600);
    expect(Number(pos1.quarantinedQuantity)).toBe(600);
    expect(Number(pos1.availableQuantity)).toBe(0);

    // Roll lookup works
    const rollLookup = await request(app)
      .get(`/api/v1/worker/raw-materials/rolls/lookup/${roll1Code}`)
      .set('Cookie', ownerCookie);
    expect(rollLookup.status).toBe(200);
    expect(rollLookup.body.data.qualityStatus).toBe('QUARANTINE');

    // 5. Incoming QC: 580m accepted, 20m rejected (physical stays 600!)
    const batchId = matAfterGrn1.body.data.batches[0].id;
    const qcRes = await request(app)
      .post(`/api/v1/worker/procurement/inspections/batches/${batchId}`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ acceptedQuantity: 580, rejectedQuantity: 20, quarantinedQuantity: 0 });
    expect(qcRes.status).toBe(200);

    const matAfterQc = await request(app)
      .get(`/api/v1/worker/raw-materials/${materialId}`)
      .set('Cookie', ownerCookie);
    const posAfterQc = matAfterQc.body.data.stockPositions.find((p: any) => p.warehouseId === wh1Id);
    expect(Number(posAfterQc.physicalQuantity)).toBe(600);
    expect(Number(posAfterQc.availableQuantity)).toBe(580);
    expect(Number(posAfterQc.rejectedQuantity)).toBe(20);
    expect(Number(posAfterQc.quarantinedQuantity)).toBe(0);

    // 6. Second partial GRN: 400m -> PO becomes RECEIVED; excess GRN rejected
    const grn2 = await request(app)
      .post(`/api/v1/worker/procurement/purchase-orders/${poId}/receive`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        warehouseId: wh1Id,
        supplierDeliveryNote: `DC-2-${suffix}`,
        idempotencyKey: `grn2-${suffix}`,
        items: [{ poItemId, receivedQuantity: 400 }],
      });
    expect(grn2.status).toBe(201);

    const excessGrn = await request(app)
      .post(`/api/v1/worker/procurement/purchase-orders/${poId}/receive`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        warehouseId: wh1Id,
        supplierDeliveryNote: `DC-3-${suffix}`,
        idempotencyKey: `grn3-${suffix}`,
        items: [{ poItemId, receivedQuantity: 10 }],
      });
    expect(excessGrn.status).toBe(409);

    // 7. Transfer 100m from wh1 -> wh2 and receive
    const trRes = await request(app)
      .post('/api/v1/worker/raw-materials/transfers')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ sourceWarehouseId: wh1Id, destWarehouseId: wh2Id, materialId, quantity: 100, idempotencyKey: `tr-${suffix}` });
    expect(trRes.status).toBe(201);

    const trRecv = await request(app)
      .post(`/api/v1/worker/raw-materials/transfers/${trRes.body.data.id}/receive`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ receivedQuantity: 100, discrepancyQuantity: 0 });
    expect(trRecv.status).toBe(200);

    // 8. Supplier Invoice (3-way match) & Simulated Partial Payment
    const invRes = await request(app)
      .post('/api/v1/worker/procurement/invoices')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        supplierId,
        purchaseOrderId: poId,
        goodsReceiptId: grn1.body.data.id,
        invoiceNumber: `SINV-${suffix}`,
        invoiceDate: new Date().toISOString(),
        dueDate: new Date(Date.now() + 30 * 86400000).toISOString(),
        subtotalPaise: 23200000,
        totalAmountPaise: 23200000,
        invoicedQuantity: 580,
      });
    expect(invRes.status).toBe(201);
    const invId = invRes.body.data.id;

    const pay1 = await request(app)
      .post(`/api/v1/worker/procurement/invoices/${invId}/pay`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        amountPaise: 10000000,
        paymentMethod: 'BANK_TRANSFER',
        paymentType: 'INVOICE_PAYMENT',
        transactionReference: `UTR-${suffix}`,
        idempotencyKey: `pay1-${suffix}`,
      });
    expect(pay1.status).toBe(201);

    // Overpayment blocked
    const overPay = await request(app)
      .post(`/api/v1/worker/procurement/invoices/${invId}/pay`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        amountPaise: 20000000,
        paymentMethod: 'BANK_TRANSFER',
        paymentType: 'INVOICE_PAYMENT',
        transactionReference: `UTR-OVER-${suffix}`,
        idempotencyKey: `payover-${suffix}`,
      });
    expect(overPay.status).toBe(409);

    // Referenced supplier deletion blocked
    const delSup = await request(app)
      .delete(`/api/v1/worker/suppliers/${supplierId}`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token);
    expect(delSup.status).toBe(409);
  });
});
