import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { createApp } from "../../apps/api/src/app";
import { COOKIE_NAMES } from "@riverridge/configuration";
import { prisma } from "../../apps/api/src/lib/prisma";
import { getPersonaPlaintextPassword } from "../../apps/api/src/lib/credentials";

describe("After-Sales Concurrency & Stock Integrity Integration", () => {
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
  let testOrder: any;
  let testOrderItem: any;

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

    // Find an order for Arjun in DELIVERED status
    testOrder = await prisma.retailOrder.findFirst({
      where: {
        customer: { email: "arjun.sharma@example.com" },
        orderStatus: "DELIVERED",
      },
      include: {
        items: true,
        fulfilments: { include: { shipments: true } },
      },
    });

    if (testOrder) {
      // Ensure delivered within 7 days
      const recentDate = new Date(Date.now() - 1 * 86400000);
      await prisma.retailOrder.update({
        where: { id: testOrder.id },
        data: { createdAt: recentDate, notes: null },
      });

      // Clear any prior return requests on this test order for a deterministic run
      const itemIds = testOrder.items.map((i: any) => i.id);
      await prisma.exchangeRequest.deleteMany({
        where: { returnItem: { orderItemId: { in: itemIds } } },
      });
      await prisma.returnItem.deleteMany({
        where: { orderItemId: { in: itemIds } },
      });
      await prisma.returnRequest.deleteMany({
        where: { retailOrderId: testOrder.id },
      });

      testOrderItem = testOrder.items[0];
    }
  });

  it("Concurrent return requests against single eligible unit prevents over-claiming", async () => {
    if (!testOrder || !testOrderItem) return;

    const { token: t1, cookie: c1 } = await getCsrf();
    const { token: t2, cookie: c2 } = await getCsrf();

    const qtyToClaim = testOrderItem.quantity;

    // Fire 2 simultaneous return requests attempting to return all eligible units
    const [res1, res2] = await Promise.all([
      request(app)
        .post(`/api/v1/customer/orders/${testOrder.orderNumber}/returns`)
        .set("Cookie", [sessionCookieArjun, c1].join("; "))
        .set("X-CSRF-Token", t1)
        .send({
          reason: "FIT_TOO_SMALL",
          items: [
            {
              orderItemId: testOrderItem.id,
              quantity: qtyToClaim,
              reason: "FIT_TOO_SMALL",
            },
          ],
        }),
      request(app)
        .post(`/api/v1/customer/orders/${testOrder.orderNumber}/returns`)
        .set("Cookie", [sessionCookieArjun, c2].join("; "))
        .set("X-CSRF-Token", t2)
        .send({
          reason: "FIT_TOO_LARGE",
          items: [
            {
              orderItemId: testOrderItem.id,
              quantity: qtyToClaim,
              reason: "FIT_TOO_LARGE",
            },
          ],
        }),
    ]);

    // At least one request must succeed and at least one must fail or be rejected
    const statuses = [res1.status, res2.status];
    expect(statuses).toContain(201);
    expect(statuses).toContain(400);

    const failedRes = res1.status === 400 ? res1 : res2;
    expect(failedRes.body.error.code).toMatch(
      /ERR_QUANTITY_EXCEEDED|ERR_RETURN_INELIGIBLE/,
    );
  });
});
