import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { createApp } from "../../apps/api/src/app";
import { COOKIE_NAMES } from "@riverridge/configuration";
import { prisma } from "../../apps/api/src/lib/prisma";
import { getPersonaPlaintextPassword } from "../../apps/api/src/lib/credentials";

describe("Customer Order History, Tracking & Document Integration", () => {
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
  let arjunOrder: any;
  let otherOrder: any;

  beforeAll(async () => {
    // 1. Log in as seeded customer Arjun Sharma (who owns many seeded orders)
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

    // Find an order belonging to Arjun Sharma
    arjunOrder = await prisma.retailOrder.findFirst({
      where: { customer: { email: "arjun.sharma@example.com" } },
      include: { items: true, fulfilments: { include: { shipments: true } } },
    });
    expect(arjunOrder).toBeDefined();

    // Find an order belonging to someone else
    otherOrder = await prisma.retailOrder.findFirst({
      where: { customer: { email: { not: "arjun.sharma@example.com" } } },
    });
    expect(otherOrder).toBeDefined();
  });

  it("GET /api/v1/customer/orders returns paginated orders for authenticated customer", async () => {
    const res = await request(app)
      .get("/api/v1/customer/orders?page=1&limit=5")
      .set("Cookie", sessionCookieArjun);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.meta.pagination).toBeDefined();
    expect(res.body.meta.pagination.page).toBe(1);
    expect(res.body.meta.pagination.limit).toBe(5);
  });

  it("GET /api/v1/customer/orders filters orders by status", async () => {
    const res = await request(app)
      .get("/api/v1/customer/orders?status=DELIVERED")
      .set("Cookie", sessionCookieArjun);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    res.body.data.forEach((ord: any) => {
      expect(ord.orderStatus).toBe("DELIVERED");
    });
  });

  it("GET /api/v1/customer/orders/:orderNumber returns full specification of customer order", async () => {
    const res = await request(app)
      .get(`/api/v1/customer/orders/${arjunOrder.orderNumber}`)
      .set("Cookie", sessionCookieArjun);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.orderNumber).toBe(arjunOrder.orderNumber);
    expect(res.body.data.items.length).toBeGreaterThan(0);
    expect(res.body.data.shippingAddress).toBeDefined();
    expect(res.body.data.totalAmountInr).toBeDefined();
  });

  it("GET /api/v1/customer/orders/:orderNumber/tracking returns tracking timeline from recorded events", async () => {
    const res = await request(app)
      .get(`/api/v1/customer/orders/${arjunOrder.orderNumber}/tracking`)
      .set("Cookie", sessionCookieArjun);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.orderNumber).toBe(arjunOrder.orderNumber);
    expect(Array.isArray(res.body.data.timeline)).toBe(true);
    expect(res.body.data.timeline.length).toBeGreaterThan(0);
  });

  it("GET /api/v1/customer/orders/:orderNumber/document returns printable demonstration summary", async () => {
    const res = await request(app)
      .get(`/api/v1/customer/orders/${arjunOrder.orderNumber}/document`)
      .set("Cookie", sessionCookieArjun);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.order.orderNumber).toBe(arjunOrder.orderNumber);
    expect(res.body.data.documentType).toBe("DEMONSTRATION_ORDER_SUMMARY");
    expect(res.body.data.documentNotice).toContain("demonstration");
  });

  it("POST /api/v1/customer/orders/:orderNumber/buy-again revalidates catalog status and adds to bag", async () => {
    const { token, cookie } = await getCsrf();

    const res = await request(app)
      .post(`/api/v1/customer/orders/${arjunOrder.orderNumber}/buy-again`)
      .set("Cookie", [sessionCookieArjun, cookie].join("; "))
      .set("X-CSRF-Token", token);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data.items)).toBe(true);
    expect(res.body.data.totalAddedCount).toBeGreaterThan(0);
  });

  it("Enforces cross-customer isolation on orders (strictly 404 for unowned orders)", async () => {
    // Arjun attempts to query someone else's order
    const detailRes = await request(app)
      .get(`/api/v1/customer/orders/${otherOrder.orderNumber}`)
      .set("Cookie", sessionCookieArjun);
    expect(detailRes.status).toBe(404);

    const trackingRes = await request(app)
      .get(`/api/v1/customer/orders/${otherOrder.orderNumber}/tracking`)
      .set("Cookie", sessionCookieArjun);
    expect(trackingRes.status).toBe(404);

    const docRes = await request(app)
      .get(`/api/v1/customer/orders/${otherOrder.orderNumber}/document`)
      .set("Cookie", sessionCookieArjun);
    expect(docRes.status).toBe(404);

    const { token, cookie } = await getCsrf();
    const cancelRes = await request(app)
      .post(`/api/v1/customer/orders/${otherOrder.orderNumber}/cancel`)
      .set("Cookie", [sessionCookieArjun, cookie].join("; "))
      .set("X-CSRF-Token", token)
      .send({ reason: "Hacking attempt" });
    expect(cancelRes.status).toBe(404);
  });
});
