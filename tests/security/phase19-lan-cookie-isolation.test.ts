import { describe, it, expect, afterEach } from "vitest";
import request from "supertest";
import { NextRequest } from "next/server";
import {
  isPrivateLanHostname,
  rewriteSetCookieForLocalHttp,
  validateStorefrontOrigin,
  validateWorkerOrigin,
} from "@riverridge/configuration";
import { createApp } from "../../apps/api/src/app";
import { getPersonaPlaintextPassword } from "../../apps/api/src/lib/credentials";
import { POST as storefrontProxyPost } from "../../apps/storefront/app/api/proxy/[...path]/route";
import { POST as workerProxyPost } from "../../apps/worker-portal/app/api/proxy/[...path]/route";

describe("Phase 19 LAN Cookie & Origin Isolation Security", () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalCookieSecure = process.env.COOKIE_SECURE;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    if (originalCookieSecure === undefined) {
      delete process.env.COOKIE_SECURE;
    } else {
      process.env.COOKIE_SECURE = originalCookieSecure;
    }
  });

  it("identifies RFC1918 private LAN IPv4 addresses strictly", () => {
    expect(isPrivateLanHostname("192.168.1.42")).toBe(true);
    expect(isPrivateLanHostname("10.0.0.15")).toBe(true);
    expect(isPrivateLanHostname("172.16.0.1")).toBe(true);
    expect(isPrivateLanHostname("172.31.255.254")).toBe(true);

    expect(isPrivateLanHostname("172.15.255.254")).toBe(false);
    expect(isPrivateLanHostname("172.32.0.1")).toBe(false);
    expect(isPrivateLanHostname("8.8.8.8")).toBe(false);
    expect(isPrivateLanHostname("192.168.1.999")).toBe(false);
    expect(isPrivateLanHostname("evil.example.com")).toBe(false);
  });

  it("permits loopback & RFC1918 LAN port 3000 origins on Storefront while blocking foreign origins", () => {
    const allowed = ["http://127.0.0.1:3000", "http://localhost:3000"];

    expect(
      validateStorefrontOrigin("http://localhost:3000", allowed).allowed,
    ).toBe(true);
    expect(
      validateStorefrontOrigin("http://192.168.1.50:3000", allowed).allowed,
    ).toBe(true);
    expect(
      validateStorefrontOrigin("http://10.20.30.40:3000", allowed).allowed,
    ).toBe(true);
    expect(
      validateStorefrontOrigin("http://172.18.0.5:3000", allowed).allowed,
    ).toBe(true);

    expect(
      validateStorefrontOrigin("http://192.168.1.50:3001", allowed).allowed,
    ).toBe(false);
    expect(
      validateStorefrontOrigin("http://192.168.1.50:5000", allowed).allowed,
    ).toBe(false);
    expect(
      validateStorefrontOrigin("https://192.168.1.50:3000", allowed).allowed,
    ).toBe(false);
    expect(
      validateStorefrontOrigin("https://evil.example.com", allowed).allowed,
    ).toBe(false);
  });

  it("restricts Worker Portal origin validation strictly to loopback hosts", () => {
    const allowed = ["http://127.0.0.1:3001", "http://localhost:3001"];

    expect(validateWorkerOrigin("http://127.0.0.1:3001", allowed).allowed).toBe(
      true,
    );
    expect(validateWorkerOrigin("http://localhost:3001", allowed).allowed).toBe(
      true,
    );
    expect(
      validateWorkerOrigin("http://192.168.1.50:3001", allowed).allowed,
    ).toBe(false);
    expect(
      validateWorkerOrigin("http://192.168.1.50:3000", allowed).allowed,
    ).toBe(false);
    expect(
      validateWorkerOrigin("https://evil.example.com", allowed).allowed,
    ).toBe(false);
  });

  it("rewrites Set-Cookie headers cleanly without Secure on HTTP LAN while keeping HttpOnly and SameSite", () => {
    const raw = "rr_cus_sid=abc.def; Path=/; HttpOnly; SameSite=Lax; Secure";
    const rewritten = rewriteSetCookieForLocalHttp(raw, false);
    expect(rewritten).not.toMatch(/;\s*Secure\b/i);
    expect(rewritten).toContain("HttpOnly");
    expect(rewritten).toContain("SameSite=Lax");

    expect(rewriteSetCookieForLocalHttp(raw, true)).toBe(raw);
  });

  it("omits Secure attribute in compiled NODE_ENV=production when COOKIE_SECURE=false and accepts customer LAN origin", async () => {
    process.env.NODE_ENV = "production";
    process.env.COOKIE_SECURE = "false";

    const app = createApp();
    const csrfRes = await request(app).get(
      "/api/v1/public/csrf-token?audience=customer",
    );
    expect(csrfRes.status).toBe(200);
    const csrfCookieHeader = csrfRes.headers["set-cookie"]?.[0] || "";
    expect(csrfCookieHeader).toContain("rr_csrf_token=");
    expect(csrfCookieHeader).not.toMatch(/;\s*Secure\b/i);

    const csrfToken = csrfRes.body.data.csrfToken as string;

    const loginRes = await request(app)
      .post("/api/v1/customer/auth/login")
      .set("Origin", "http://192.168.1.25:3000")
      .set("X-CSRF-Token", csrfToken)
      .set("Cookie", [`rr_csrf_token=${csrfToken}`])
      .send({
        email: "arjun.sharma@example.com",
        password: "invalid-password-for-origin-check",
      });

    // Request passes CSRF/Origin check and reaches auth validation (401 invalid creds), NOT 403 ERR_CSRF_INVALID_ORIGIN
    expect(loginRes.status).toBe(401);

    // Worker endpoint strictly rejects LAN Origin even with valid CSRF token
    const workerCsrfRes = await request(app).get(
      "/api/v1/public/csrf-token?audience=worker",
    );
    const workerCsrfToken = workerCsrfRes.body.data.csrfToken as string;
    const workerLanRes = await request(app)
      .post("/api/v1/worker/auth/login")
      .set("Origin", "http://192.168.1.25:3001")
      .set("X-CSRF-Token", workerCsrfToken)
      .set("Cookie", [`rr_csrf_token=${workerCsrfToken}`])
      .send({ email: "meera.patel@riverridge.internal", password: "test" });

    expect(workerLanRes.status).toBe(403);
    expect(["ERR_CORS_FORBIDDEN", "ERR_CSRF_INVALID_ORIGIN"]).toContain(
      workerLanRes.body.error.code,
    );

    // Guest cart & wishlist cookies in NODE_ENV=production must omit Secure when COOKIE_SECURE=false
    const cartRes = await request(app).get("/api/v1/customer/cart");
    expect(cartRes.status).toBe(200);
    const cartCookies = (cartRes.headers["set-cookie"] || []) as string[];
    expect(cartCookies.some((c) => c.includes("rr_guest_cart_id="))).toBe(true);
    for (const c of cartCookies) {
      expect(c).not.toMatch(/;\s*Secure\b/i);
    }

    const wishRes = await request(app).get("/api/v1/customer/wishlist");
    expect(wishRes.status).toBe(200);
    const wishCookies = (wishRes.headers["set-cookie"] || []) as string[];
    expect(wishCookies.some((c) => c.includes("rr_guest_wishlist_id="))).toBe(
      true,
    );
    for (const c of wishCookies) {
      expect(c).not.toMatch(/;\s*Secure\b/i);
    }
  });

  it("enforces LAN allow on Storefront BFF and strict loopback-only on Worker BFF", async () => {
    const foreignStoreReq = new NextRequest(
      "http://192.168.1.25:3000/api/proxy/api/v1/customer/auth/login",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://evil.example.com",
        },
        body: JSON.stringify({}),
      },
    );
    const foreignStoreRes = await storefrontProxyPost(foreignStoreReq, {
      params: Promise.resolve({
        path: ["api", "v1", "customer", "auth", "login"],
      }),
    });
    expect(foreignStoreRes.status).toBe(403);
    expect((await foreignStoreRes.json()).error.code).toBe(
      "ERR_CSRF_INVALID_ORIGIN",
    );

    const lanWorkerReq = new NextRequest(
      "http://127.0.0.1:3001/api/proxy/api/v1/worker/auth/login",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://192.168.1.25:3001",
        },
        body: JSON.stringify({}),
      },
    );
    const lanWorkerRes = await workerProxyPost(lanWorkerReq, {
      params: Promise.resolve({
        path: ["api", "v1", "worker", "auth", "login"],
      }),
    });
    expect(lanWorkerRes.status).toBe(403);
    expect((await lanWorkerRes.json()).error.code).toBe(
      "ERR_CSRF_INVALID_ORIGIN",
    );
  });

  it("fails closed in production when DEMO_OWNER_PASSWORD is not explicitly configured", () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevDemoPw = process.env.DEMO_OWNER_PASSWORD;
    try {
      process.env.NODE_ENV = "production";
      delete process.env.DEMO_OWNER_PASSWORD;
      expect(() => getPersonaPlaintextPassword("OWNER")).toThrow(
        /DEMO_OWNER_PASSWORD/i,
      );
    } finally {
      if (prevNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = prevNodeEnv;
      }
      if (prevDemoPw !== undefined) {
        process.env.DEMO_OWNER_PASSWORD = prevDemoPw;
      }
    }
  });
});
