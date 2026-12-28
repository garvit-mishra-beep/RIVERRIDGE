import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../../apps/api/src/app";
import { COOKIE_NAMES } from "@riverridge/configuration";
import { getPersonaPlaintextPassword } from "../../apps/api/src/lib/credentials";
import { prisma } from "../../apps/api/src/lib/prisma";
import { closeDbPool } from "../../apps/api/src/lib/db";

describe("Phase 19 — Complete Operational & Business Demonstration Rehearsal", () => {
  const app = createApp();

  let csrfToken = "";
  let csrfCookie = "";
  let customerCookie = "";
  let ownerCookie = "";
  let prodMgrCookie = "";
  let invMgrCookie = "";
  let qcCookie = "";

  let testVariantId = "";
  let testWarehouseId = "";
  let placedOrderId = "";
  let placedOrderNumber = "";

  const withCsrf = (sessionCookie = "") => ({
    Cookie: [csrfCookie, sessionCookie].filter(Boolean).join("; "),
    "X-CSRF-Token": csrfToken,
  });

  async function refreshCsrf(
    audience: "public" | "customer" | "worker" = "public",
  ) {
    const res = await request(app).get(
      `/api/v1/public/csrf-token?audience=${audience}`,
    );
    csrfToken = res.body.data.csrfToken as string;
    csrfCookie =
      res.headers["set-cookie"]
        ?.find((c: string) => c.startsWith(`${COOKIE_NAMES.CSRF_TOKEN}=`))
        ?.split(";")[0] || "";
  }

  async function loginWorker(
    identifier: string,
    personaKey: "OWNER" | "MANAGER" | "INVENTORY" | "QA",
  ) {
    await refreshCsrf("worker");
    const res = await request(app)
      .post("/api/v1/worker/auth/login")
      .set(withCsrf())
      .send({ identifier, password: getPersonaPlaintextPassword(personaKey) });
    expect(res.status).toBe(200);
    return (
      res.headers["set-cookie"]
        ?.find((c: string) => c.startsWith(`${COOKIE_NAMES.WORKER_SESSION}=`))
        ?.split(";")[0] || ""
    );
  }

  beforeAll(async () => {
    await refreshCsrf("customer");
    const custLogin = await request(app)
      .post("/api/v1/customer/auth/login")
      .set(withCsrf())
      .send({
        email: "arjun.sharma@example.com",
        password: getPersonaPlaintextPassword("CUSTOMER"),
      });
    expect(custLogin.status).toBe(200);
    customerCookie =
      custLogin.headers["set-cookie"]
        ?.find((c: string) => c.startsWith(`${COOKIE_NAMES.CUSTOMER_SESSION}=`))
        ?.split(";")[0] || "";

    ownerCookie = await loginWorker("EMP-001", "OWNER");
    prodMgrCookie = await loginWorker("EMP-002", "MANAGER");
    invMgrCookie = await loginWorker("EMP-003", "INVENTORY");
    qcCookie = await loginWorker("EMP-004", "QA");

    const pos = await prisma.stockPosition.findFirstOrThrow({
      where: {
        pool: "ONLINE",
        available: { gt: 5 },
        variant: {
          status: "PUBLISHED",
          product: { status: "PUBLISHED" },
        },
      },
      orderBy: { available: "desc" },
    });
    testVariantId = pos.variantId;
    testWarehouseId = pos.warehouseId;
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await closeDbPool();
  });

  it("S18: enforces RBAC separation & least-privilege grants across all 5 designated personas", async () => {
    // Customer blocked on Worker endpoints
    const custToWorker = await request(app)
      .get("/api/v1/worker/dashboard/summary")
      .set("Cookie", customerCookie);
    expect([401, 403]).toContain(custToWorker.status);

    // Owner allowed on Finance, Analytics, Admin Roles, Audit
    const [ownerFinance, ownerAnalytics, ownerRoles, ownerAudit] =
      await Promise.all([
        request(app)
          .get("/api/v1/worker/finance/accounts")
          .set("Cookie", ownerCookie),
        request(app)
          .get("/api/v1/worker/finance/analytics/executive")
          .set("Cookie", ownerCookie),
        request(app)
          .get("/api/v1/worker/admin/roles")
          .set("Cookie", ownerCookie),
        request(app)
          .get("/api/v1/worker/audit/logs")
          .set("Cookie", ownerCookie),
      ]);
    expect(ownerFinance.status).toBe(200);
    expect(ownerAnalytics.status).toBe(200);
    expect(ownerRoles.status).toBe(200);
    expect(ownerAudit.status).toBe(200);

    // Production Manager (EMP-002) allowed Engineering/Planning/MES, denied Finance & Worker Admin
    const [pmBom, pmPlanning, pmMes, pmFinance, pmAdmin] = await Promise.all([
      request(app)
        .get("/api/v1/worker/engineering/boms")
        .set("Cookie", prodMgrCookie),
      request(app)
        .get("/api/v1/worker/planning/runs")
        .set("Cookie", prodMgrCookie),
      request(app)
        .get("/api/v1/worker/mes/batches")
        .set("Cookie", prodMgrCookie),
      request(app)
        .get("/api/v1/worker/finance/accounts")
        .set("Cookie", prodMgrCookie),
      request(app)
        .get("/api/v1/worker/admin/workers")
        .set("Cookie", prodMgrCookie),
    ]);
    expect(pmBom.status).toBe(200);
    expect(pmPlanning.status).toBe(200);
    expect(pmMes.status).toBe(200);
    expect(pmFinance.status).toBe(403);
    expect(pmAdmin.status).toBe(403);

    // Inventory Manager (EMP-003) allowed Inventory/Warehouses, denied Finance & Wholesale
    const [invStock, invWh, invFinance] = await Promise.all([
      request(app)
        .get("/api/v1/worker/inventory/stock")
        .set("Cookie", invMgrCookie),
      request(app).get("/api/v1/worker/warehouses").set("Cookie", invMgrCookie),
      request(app)
        .get("/api/v1/worker/finance/accounts")
        .set("Cookie", invMgrCookie),
    ]);
    expect(invStock.status).toBe(200);
    expect(invWh.status).toBe(200);
    expect(invFinance.status).toBe(403);

    // QC Inspector (EMP-004) allowed MES batch read, denied Finance & Wholesale
    const [qcMes, qcFinance, qcWholesale] = await Promise.all([
      request(app).get("/api/v1/worker/mes/batches").set("Cookie", qcCookie),
      request(app)
        .get("/api/v1/worker/finance/accounts")
        .set("Cookie", qcCookie),
      request(app)
        .get("/api/v1/worker/wholesale/orders")
        .set("Cookie", qcCookie),
    ]);
    expect(qcMes.status).toBe(200);
    expect(qcFinance.status).toBe(403);
    expect(qcWholesale.status).toBe(403);
  });

  it("S27-S28: Customer Storefront discovery, cart, coupon, checkout reserve & simulated UPI payment", async () => {
    const [catRes, colRes, prodRes, searchRes] = await Promise.all([
      request(app).get("/api/v1/public/categories"),
      request(app).get("/api/v1/public/collections"),
      request(app).get("/api/v1/public/products"),
      request(app).get("/api/v1/public/search?q=Shirt"),
    ]);
    expect(catRes.status).toBe(200);
    expect(colRes.status).toBe(200);
    expect(prodRes.status).toBe(200);
    expect(searchRes.status).toBe(200);

    await refreshCsrf("customer");

    const addCartRes = await request(app)
      .post("/api/v1/customer/cart/items")
      .set(withCsrf(customerCookie))
      .send({ variantId: testVariantId, quantity: 1 });
    expect([200, 201]).toContain(addCartRes.status);

    const couponRes = await request(app)
      .post("/api/v1/customer/cart/coupon")
      .set(withCsrf(customerCookie))
      .send({ code: "AUTUMN20" });
    expect(couponRes.status).toBe(200);

    const initRes = await request(app)
      .post("/api/v1/customer/checkout/initiate")
      .set(withCsrf(customerCookie));
    expect(initRes.status).toBe(200);
    const checkoutId = initRes.body.data.checkoutId as string;

    const quoteRes = await request(app)
      .post(`/api/v1/customer/checkout/${checkoutId}/quote`)
      .set(withCsrf(customerCookie))
      .send({
        shippingAddress: {
          recipientName: "Arjun Sharma",
          phone: "9820012345",
          addressLine1: "18 Worli Sea Face",
          city: "Mumbai",
          state: "Maharashtra",
          postalCode: "400018",
          country: "IN",
        },
      });
    expect(quoteRes.status).toBe(200);

    const reserveRes = await request(app)
      .post(`/api/v1/customer/checkout/${checkoutId}/reserve`)
      .set(withCsrf(customerCookie));
    expect(reserveRes.status).toBe(200);

    const payRes = await request(app)
      .post(`/api/v1/customer/payment/${checkoutId}`)
      .set(withCsrf(customerCookie))
      .send({
        method: "UPI",
        scenario: "SUCCESS",
        upiVpa: "arjun.sharma@okicici",
      });
    expect(payRes.status).toBe(200);
    placedOrderId = payRes.body.data.order.id as string;
    placedOrderNumber = payRes.body.data.order.orderNumber as string;
    expect(placedOrderNumber).toMatch(/^RR-\d{6}-\d{4}$/);
  });

  it("S29-S30 & S38: Worker pick-pack/dispatch syncs customer order tracking & leaves audit logs", async () => {
    expect(placedOrderId).toBeTruthy();
    await refreshCsrf("worker");

    const pickRes = await request(app)
      .post(`/api/v1/worker/fulfilment/orders/${placedOrderId}/pick-pack`)
      .set(withCsrf(ownerCookie))
      .send({ warehouseId: testWarehouseId, stage: "PACKED" });
    expect([200, 201]).toContain(pickRes.status);

    const dispatchRes = await request(app)
      .post(`/api/v1/worker/fulfilment/orders/${placedOrderId}/dispatch`)
      .set(withCsrf(ownerCookie))
      .send({
        warehouseId: testWarehouseId,
        carrierName: "RIVERRIDGE Express",
        shippingMethod: "EXPRESS",
        idempotencyKey: `p19-disp-${placedOrderId}`,
      });
    expect([200, 201]).toContain(dispatchRes.status);
    expect(dispatchRes.body.data.orderStatus).toBe("SHIPPED");

    const trackRes = await request(app)
      .get(`/api/v1/customer/orders/${placedOrderNumber}/tracking`)
      .set("Cookie", customerCookie);
    expect(trackRes.status).toBe(200);

    const auditRes = await request(app)
      .get("/api/v1/worker/audit/logs")
      .set("Cookie", ownerCookie);
    expect(auditRes.status).toBe(200);
    expect(JSON.stringify(auditRes.body)).toContain("LOGIN_SUCCESS");
  });

  it("S31-S37: Verifies ERP operational views (Wholesale, Inventory, Procurement, Engineering, Planning, MES, Finance)", async () => {
    const [
      invOverview,
      wholesaleRes,
      suppliersRes,
      rawMatRes,
      poRes,
      engDashRes,
      planDashRes,
      mesDashRes,
      finPoliciesRes,
      finValuationRes,
      finProfitRes,
    ] = await Promise.all([
      request(app)
        .get("/api/v1/worker/inventory/overview")
        .set("Cookie", ownerCookie),
      request(app)
        .get("/api/v1/worker/wholesale/orders")
        .set("Cookie", ownerCookie),
      request(app).get("/api/v1/worker/suppliers").set("Cookie", ownerCookie),
      request(app)
        .get("/api/v1/worker/raw-materials")
        .set("Cookie", ownerCookie),
      request(app)
        .get("/api/v1/worker/procurement/purchase-orders")
        .set("Cookie", ownerCookie),
      request(app)
        .get("/api/v1/worker/engineering/dashboard")
        .set("Cookie", prodMgrCookie),
      request(app)
        .get("/api/v1/worker/planning/dashboard")
        .set("Cookie", prodMgrCookie),
      request(app)
        .get("/api/v1/worker/mes/dashboard")
        .set("Cookie", prodMgrCookie),
      request(app)
        .get("/api/v1/worker/finance/policies")
        .set("Cookie", ownerCookie),
      request(app)
        .get("/api/v1/worker/finance/valuation")
        .set("Cookie", ownerCookie),
      request(app)
        .get("/api/v1/worker/finance/profitability")
        .set("Cookie", ownerCookie),
    ]);

    expect(invOverview.status).toBe(200);
    expect(wholesaleRes.status).toBe(200);
    expect(suppliersRes.status).toBe(200);
    expect(rawMatRes.status).toBe(200);
    expect(poRes.status).toBe(200);
    expect(engDashRes.status).toBe(200);
    expect(planDashRes.status).toBe(200);
    expect(mesDashRes.status).toBe(200);
    expect(finPoliciesRes.status).toBe(200);
    expect(finValuationRes.status).toBe(200);
    expect(finProfitRes.status).toBe(200);

    // Confirm zero negative inventory positions across entire database
    const negStock = await prisma.stockPosition.count({
      where: {
        OR: [
          { saleableOnHand: { lt: 0 } },
          { reserved: { lt: 0 } },
          { committed: { lt: 0 } },
          { available: { lt: 0 } },
        ],
      },
    });
    expect(negStock).toBe(0);
  });
});
