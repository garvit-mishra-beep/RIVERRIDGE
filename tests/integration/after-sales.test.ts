import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { createApp } from "../../apps/api/src/app";
import { COOKIE_NAMES } from "@riverridge/configuration";
import { prisma } from "../../apps/api/src/lib/prisma";
import { getPersonaPlaintextPassword } from "../../apps/api/src/lib/credentials";

describe("Customer After-Sales Integration (Cancellations, Returns, Exchanges & Refunds)", () => {
  const app = createApp();

  async function getCsrf() {
    const res = await request(app).get("/api/v1/public/csrf-token");
    const rawCookie = res.headers["set-cookie"]?.find((c: string) =>
      c.startsWith(`${COOKIE_NAMES.CSRF_TOKEN}=`),
    );
    const cookie = rawCookie?.split(";")[0];
    const token = res.body.data.csrfToken;
    return { token, cookie };
  }

  let sessionCookieArjun: string;
  let deliveredOrder: any;
  let processingOrder: any;
  let otherOrder: any;
  let createdReturnNumber: string;

  beforeAll(async () => {
    // 1. Log in as Arjun Sharma
    const { token, cookie } = await getCsrf();
    const loginRes = await request(app)
      .post("/api/v1/customer/auth/login")
      .set("Cookie", cookie)
      .set("X-CSRF-Token", token)
      .send({
        email: "arjun.sharma@example.com",
        password: getPersonaPlaintextPassword("CUSTOMER"),
      });
    expect(loginRes.status).toBe(200);
    const rawCookie = loginRes.headers["set-cookie"]?.find((c: string) =>
      c.startsWith(`${COOKIE_NAMES.CUSTOMER_SESSION}=`),
    );
    sessionCookieArjun = rawCookie!.split(";")[0];

    // Find a DELIVERED order for Arjun
    deliveredOrder = await prisma.retailOrder.findFirst({
      where: {
        customer: { email: "arjun.sharma@example.com" },
        orderStatus: "DELIVERED",
      },
      include: {
        items: {
          include: {
            variant: {
              include: {
                product: {
                  include: {
                    variants: true,
                  },
                },
              },
            },
          },
        },
        fulfilments: { include: { shipments: true } },
      },
    });

    // Ensure the delivered order has a recent delivery date within 7 days so it is eligible
    if (deliveredOrder) {
      const recentDate = new Date(Date.now() - 2 * 86400000); // 2 days ago
      await prisma.retailOrder.update({
        where: { id: deliveredOrder.id },
        data: { createdAt: recentDate, notes: null },
      });

      // Clean up previous test returns for this order for test isolation
      const itemIds = deliveredOrder.items.map((i: any) => i.id);
      await prisma.exchangeRequest.deleteMany({
        where: { returnItem: { orderItemId: { in: itemIds } } },
      });
      await prisma.returnItem.deleteMany({
        where: { orderItemId: { in: itemIds } },
      });
      await prisma.returnRequest.deleteMany({
        where: { retailOrderId: deliveredOrder.id },
      });

      // Ensure the test order item has at least 2 units for both return and exchange tests
      if (deliveredOrder.items[0]) {
        await prisma.orderItem.update({
          where: { id: deliveredOrder.items[0].id },
          data: {
            quantity: Math.max(2, deliveredOrder.items[0].quantity),
            cancelledQuantity: 0,
            returnedQuantity: 0,
          },
        });
        deliveredOrder.items[0].quantity = Math.max(
          2,
          deliveredOrder.items[0].quantity,
        );
        deliveredOrder.items[0].cancelledQuantity = 0;
        deliveredOrder.items[0].returnedQuantity = 0;
      }
    }

    // Find or create a PROCESSING/CONFIRMED order for Arjun for cancellation testing (distinct from deliveredOrder)
    processingOrder = await prisma.retailOrder.findFirst({
      where: {
        id: { not: deliveredOrder?.id },
        customer: { email: "arjun.sharma@example.com" },
        orderStatus: { in: ["CONFIRMED", "PROCESSING"] },
      },
    });

    if (!processingOrder) {
      const anyOtherOrder = await prisma.retailOrder.findFirst({
        where: {
          id: { not: deliveredOrder?.id },
          customer: { email: "arjun.sharma@example.com" },
        },
      });
      if (anyOtherOrder) {
        processingOrder = await prisma.retailOrder.update({
          where: { id: anyOtherOrder.id },
          data: { orderStatus: "PROCESSING", notes: null },
        });
      }
    } else {
      await prisma.retailOrder.update({
        where: { id: processingOrder.id },
        data: { orderStatus: "PROCESSING", notes: null },
      });
    }

    // Find an order belonging to someone else
    otherOrder = await prisma.retailOrder.findFirst({
      where: { customer: { email: { not: "arjun.sharma@example.com" } } },
    });
  });

  it("POST /api/v1/customer/orders/:orderNumber/cancel submits pre-dispatch cancellation request for review", async () => {
    if (!processingOrder) return;
    const { token, cookie } = await getCsrf();

    const res = await request(app)
      .post(`/api/v1/customer/orders/${processingOrder.orderNumber}/cancel`)
      .set("Cookie", [sessionCookieArjun, cookie].join("; "))
      .set("X-CSRF-Token", token)
      .send({
        reason: "Ordered wrong colorway",
        comments: "Please cancel prior to dispatch.",
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.message).toContain("review");
    expect(res.body.data.reviewStatus).toBe("PENDING_REVIEW");
  });

  it("POST /api/v1/customer/orders/:orderNumber/cancel rejects cancellation of already DELIVERED order", async () => {
    if (!deliveredOrder) return;
    const { token, cookie } = await getCsrf();

    const res = await request(app)
      .post(`/api/v1/customer/orders/${deliveredOrder.orderNumber}/cancel`)
      .set("Cookie", [sessionCookieArjun, cookie].join("; "))
      .set("X-CSRF-Token", token)
      .send({
        reason: "Trying to cancel delivered order",
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("ERR_ORDER_NOT_CANCELLABLE");
  });

  it("GET /api/v1/customer/orders/:orderNumber/returns/eligibility calculates 7-day post-delivery eligibility", async () => {
    if (!deliveredOrder) return;

    const res = await request(app)
      .get(
        `/api/v1/customer/orders/${deliveredOrder.orderNumber}/returns/eligibility`,
      )
      .set("Cookie", sessionCookieArjun);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.orderNumber).toBe(deliveredOrder.orderNumber);
    expect(res.body.data.returnWindowDays).toBe(7);
    expect(res.body.data.isWithinReturnWindow).toBe(true);
    expect(res.body.data.isEligibleForReturn).toBe(true);
    expect(res.body.data.items.length).toBeGreaterThan(0);
  });

  it("POST /api/v1/customer/orders/:orderNumber/returns submits return request with status REQUESTED", async () => {
    if (!deliveredOrder) return;
    const { token, cookie } = await getCsrf();

    const orderItem =
      deliveredOrder.items.find(
        (i: any) => i.quantity > i.cancelledQuantity + i.returnedQuantity,
      ) || deliveredOrder.items[0];

    const res = await request(app)
      .post(`/api/v1/customer/orders/${deliveredOrder.orderNumber}/returns`)
      .set("Cookie", [sessionCookieArjun, cookie].join("; "))
      .set("X-CSRF-Token", token)
      .send({
        reason: "FIT_TOO_SMALL",
        comments: "Tighter fit across shoulders.",
        items: [
          {
            orderItemId: orderItem.id,
            quantity: 1,
            reason: "FIT_TOO_SMALL",
            conditionReported: "UNWORN_WITH_TAGS",
          },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.returnNumber).toMatch(/^RET-\d+/);
    expect(res.body.data.status).toBe("REQUESTED");
    expect(res.body.data.returnType).toBe("RETURN_FOR_REFUND");
    expect(res.body.data.items.length).toBe(1);

    createdReturnNumber = res.body.data.returnNumber;
  });

  it("POST /api/v1/customer/orders/:orderNumber/exchanges creates size exchange request with PENDING exchange state", async () => {
    if (!deliveredOrder) return;
    const { token, cookie } = await getCsrf();

    // Pick an order item with eligible units and find another variant of the same product
    const orderItem =
      deliveredOrder.items.find((i: any) => i.quantity > 0) ||
      deliveredOrder.items[0];
    const altVariant = orderItem.variant.product.variants.find(
      (v: any) => v.id !== orderItem.variantId,
    );

    if (altVariant) {
      const res = await request(app)
        .post(`/api/v1/customer/orders/${deliveredOrder.orderNumber}/exchanges`)
        .set("Cookie", [sessionCookieArjun, cookie].join("; "))
        .set("X-CSRF-Token", token)
        .send({
          orderItemId: orderItem.id,
          replacementVariantId: altVariant.id,
          quantity: 1,
          reason: "FIT_TOO_SMALL",
          comments: "Requesting next size up.",
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.returnType).toBe("EXCHANGE");
      expect(res.body.data.items[0].exchange).toBeDefined();
      expect(res.body.data.items[0].exchange?.replacementSku).toBe(
        altVariant.sku,
      );
    }
  });

  it("GET /api/v1/customer/returns lists all requests for customer", async () => {
    const res = await request(app)
      .get("/api/v1/customer/returns")
      .set("Cookie", sessionCookieArjun);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it("GET /api/v1/customer/returns/:returnNumber returns detailed specification", async () => {
    if (!createdReturnNumber) return;

    const res = await request(app)
      .get(`/api/v1/customer/returns/${createdReturnNumber}`)
      .set("Cookie", sessionCookieArjun);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.returnNumber).toBe(createdReturnNumber);
    expect(res.body.data.orderNumber).toBe(deliveredOrder.orderNumber);
    expect(res.body.data.status).toBe("REQUESTED");
  });

  it("GET /api/v1/customer/refunds returns customer settlement records", async () => {
    const res = await request(app)
      .get("/api/v1/customer/refunds")
      .set("Cookie", sessionCookieArjun);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it("Enforces cross-customer isolation on after-sales requests (strictly 404)", async () => {
    if (!otherOrder) return;
    const { token, cookie } = await getCsrf();

    // Arjun attempts to query return eligibility of someone else's order
    const eligRes = await request(app)
      .get(
        `/api/v1/customer/orders/${otherOrder.orderNumber}/returns/eligibility`,
      )
      .set("Cookie", sessionCookieArjun);
    expect(eligRes.status).toBe(404);

    // Arjun attempts to submit return on someone else's order
    const retRes = await request(app)
      .post(`/api/v1/customer/orders/${otherOrder.orderNumber}/returns`)
      .set("Cookie", [sessionCookieArjun, cookie].join("; "))
      .set("X-CSRF-Token", token)
      .send({
        reason: "Hacking",
        items: [
          {
            orderItemId: "00000000-0000-0000-0000-000000000000",
            quantity: 1,
            reason: "Hacking",
          },
        ],
      });
    expect(retRes.status).toBe(404);
  });
});
