import { NextRequest, NextResponse } from "next/server";
import {
  isCookieSecureEnabled,
  rewriteSetCookieForLocalHttp,
  validateStorefrontOrigin,
} from "@riverridge/configuration";

const getApiBaseUrl = () => process.env.API_URL || "http://127.0.0.1:5000";

// Explicit method-and-route allowlist registry (REM-001)
// Deny-by-default policy: Only paths matching exact regex patterns below are forwarded.
const ALLOWLIST_RULES: Array<{ method: string; pattern: RegExp }> = [
  // 1. Public Routes (Direct & Catalog Prefixes)
  { method: "GET", pattern: /^\/api\/v1\/public\/health$/ },
  { method: "GET", pattern: /^\/api\/v1\/public\/csrf-token$/ },
  { method: "GET", pattern: /^\/api\/v1\/public\/(catalog\/)?categories$/ },
  { method: "GET", pattern: /^\/api\/v1\/public\/(catalog\/)?products$/ },
  {
    method: "GET",
    pattern: /^\/api\/v1\/public\/(catalog\/)?products\/featured$/,
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/public\/(catalog\/)?products\/new-in$/,
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/public\/(catalog\/)?products\/[a-zA-Z0-9_-]+$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/public\/(catalog\/)?collections$/ },
  {
    method: "GET",
    pattern: /^\/api\/v1\/public\/(catalog\/)?collections\/[a-zA-Z0-9_-]+$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/public\/(catalog\/)?search$/ },
  {
    method: "GET",
    pattern: /^\/api\/v1\/public\/(catalog\/)?search\/suggestions$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/public\/(catalog\/)?filters$/ },
  {
    method: "GET",
    pattern: /^\/api\/v1\/public\/(catalog\/|content\/)?size-guides$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/public\/(catalog\/)?merchandising$/ },
  { method: "GET", pattern: /^\/api\/v1\/public\/media\/[a-zA-Z0-9_-]+$/ },
  {
    method: "GET",
    pattern: /^\/api\/v1\/public\/(catalog\/)?availability\/[a-zA-Z0-9_-]+$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/public\/content\/policies$/ },
  {
    method: "GET",
    pattern: /^\/api\/v1\/public\/reviews\/product\/[a-zA-Z0-9_-]+$/,
  },

  // 2. Customer Auth Routes
  { method: "POST", pattern: /^\/api\/v1\/customer\/auth\/register$/ },
  { method: "POST", pattern: /^\/api\/v1\/customer\/auth\/login$/ },
  { method: "POST", pattern: /^\/api\/v1\/customer\/auth\/logout$/ },
  { method: "GET", pattern: /^\/api\/v1\/customer\/auth\/me$/ },
  { method: "POST", pattern: /^\/api\/v1\/customer\/auth\/password$/ },

  // 3. Customer Profile & Address Routes
  { method: "GET", pattern: /^\/api\/v1\/customer\/profile$/ },
  { method: "PATCH", pattern: /^\/api\/v1\/customer\/profile$/ },
  { method: "GET", pattern: /^\/api\/v1\/customer\/profile\/dashboard$/ },
  { method: "GET", pattern: /^\/api\/v1\/customer\/addresses$/ },
  { method: "POST", pattern: /^\/api\/v1\/customer\/addresses$/ },
  {
    method: "PATCH",
    pattern: /^\/api\/v1\/customer\/addresses\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "DELETE",
    pattern: /^\/api\/v1\/customer\/addresses\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "PATCH",
    pattern: /^\/api\/v1\/customer\/addresses\/[a-zA-Z0-9_-]+\/default$/,
  },
  {
    method: "PUT",
    pattern: /^\/api\/v1\/customer\/addresses\/[a-zA-Z0-9_-]+\/default$/,
  },

  // 4. Customer Wishlist Routes
  { method: "GET", pattern: /^\/api\/v1\/customer\/wishlist$/ },
  { method: "POST", pattern: /^\/api\/v1\/customer\/wishlist\/items$/ },
  {
    method: "DELETE",
    pattern: /^\/api\/v1\/customer\/wishlist\/items\/[a-zA-Z0-9_-]+$/,
  },
  { method: "POST", pattern: /^\/api\/v1\/customer\/wishlist\/merge$/ },
  { method: "POST", pattern: /^\/api\/v1\/customer\/wishlist\/move-to-bag$/ },

  // 5. Customer Review Routes
  { method: "POST", pattern: /^\/api\/v1\/customer\/reviews$/ },
  { method: "GET", pattern: /^\/api\/v1\/customer\/reviews\/me$/ },

  // 6. Customer Cart Routes
  { method: "GET", pattern: /^\/api\/v1\/customer\/cart$/ },
  { method: "POST", pattern: /^\/api\/v1\/customer\/cart\/items$/ },
  {
    method: "PATCH",
    pattern: /^\/api\/v1\/customer\/cart\/items\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "DELETE",
    pattern: /^\/api\/v1\/customer\/cart\/items\/[a-zA-Z0-9_-]+$/,
  },
  { method: "POST", pattern: /^\/api\/v1\/customer\/cart\/merge$/ },
  { method: "DELETE", pattern: /^\/api\/v1\/customer\/cart$/ },
  { method: "POST", pattern: /^\/api\/v1\/customer\/cart\/coupon$/ },
  { method: "DELETE", pattern: /^\/api\/v1\/customer\/cart\/coupon$/ },

  // 7. Customer Checkout & Payment Routes
  { method: "POST", pattern: /^\/api\/v1\/customer\/checkout\/initiate$/ },
  { method: "GET", pattern: /^\/api\/v1\/customer\/checkout\/[a-zA-Z0-9_-]+$/ },
  {
    method: "POST",
    pattern: /^\/api\/v1\/customer\/checkout\/[a-zA-Z0-9_-]+\/quote$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/customer\/checkout\/[a-zA-Z0-9_-]+\/reserve$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/customer\/checkout\/[a-zA-Z0-9_-]+\/release$/,
  },
  { method: "POST", pattern: /^\/api\/v1\/customer\/checkout\/quote$/ },
  { method: "POST", pattern: /^\/api\/v1\/customer\/checkout\/submit$/ },
  { method: "POST", pattern: /^\/api\/v1\/customer\/payment\/simulate$/ },
  { method: "POST", pattern: /^\/api\/v1\/customer\/payment\/[a-zA-Z0-9_-]+$/ },

  // 8. Customer Order, Tracking, Return & Refund Routes
  { method: "GET", pattern: /^\/api\/v1\/customer\/orders$/ },
  { method: "GET", pattern: /^\/api\/v1\/customer\/orders\/[a-zA-Z0-9_-]+$/ },
  {
    method: "GET",
    pattern: /^\/api\/v1\/customer\/orders\/[a-zA-Z0-9_-]+\/tracking$/,
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/customer\/orders\/[a-zA-Z0-9_-]+\/document$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/customer\/orders\/[a-zA-Z0-9_-]+\/buy-again$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/customer\/orders\/[a-zA-Z0-9_-]+\/cancel$/,
  },
  {
    method: "GET",
    pattern:
      /^\/api\/v1\/customer\/orders\/[a-zA-Z0-9_-]+\/returns\/eligibility$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/customer\/orders\/[a-zA-Z0-9_-]+\/returns$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/customer\/orders\/[a-zA-Z0-9_-]+\/exchanges$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/customer\/returns$/ },
  { method: "GET", pattern: /^\/api\/v1\/customer\/returns\/[a-zA-Z0-9_-]+$/ },
  {
    method: "GET",
    pattern:
      /^\/api\/v1\/customer\/returns\/order\/[a-zA-Z0-9_-]+\/eligibility$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/customer\/returns\/order\/[a-zA-Z0-9_-]+$/,
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/customer\/returns\/order\/[a-zA-Z0-9_-]+\/exchange$/,
  },
  { method: "GET", pattern: /^\/api\/v1\/customer\/refunds$/ },
  { method: "GET", pattern: /^\/api\/v1\/customer\/refunds\/[a-zA-Z0-9_-]+$/ },
];

function isAllowlisted(method: string, path: string): boolean {
  return ALLOWLIST_RULES.some(
    (rule) => rule.method === method && rule.pattern.test(path),
  );
}

async function proxyHandler(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<NextResponse> {
  const method = req.method;
  const resolvedParams = await context.params;
  const pathSegments = resolvedParams?.path || [];
  const targetPath = "/" + pathSegments.join("/");

  // 1. Path traversal & null byte sanitization
  if (
    targetPath.includes("..") ||
    targetPath.includes("%2e%2e") ||
    targetPath.includes("%2E%2E") ||
    targetPath.includes("\0") ||
    targetPath.includes("\\")
  ) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "ERR_INVALID_PATH",
          message:
            "Bad Request: Malformed or prohibited path traversal detected.",
          timestamp: new Date().toISOString(),
        },
      },
      { status: 400 },
    );
  }

  // 2. Strict Prohibition: Worker and Admin routes are unconditionally blocked
  if (
    targetPath.startsWith("/api/v1/worker") ||
    targetPath.startsWith("/api/v1/admin")
  ) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "ERR_FORBIDDEN_INGRESS",
          message:
            "Forbidden: Worker and administrative endpoints cannot be accessed via the Storefront proxy.",
          timestamp: new Date().toISOString(),
        },
      },
      { status: 403 },
    );
  }

  // 3. Deny-by-default allowlist verification
  if (!isAllowlisted(method, targetPath)) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "ERR_ROUTE_NOT_ALLOWLISTED",
          message: `Forbidden: Method ${method} on endpoint ${targetPath} is not allowlisted on the storefront proxy.`,
          timestamp: new Date().toISOString(),
        },
      },
      { status: 403 },
    );
  }

  // 3.5 State-changing Origin/Referer check (permits loopback and private RFC1918 LAN storefront origins)
  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    const originHeader =
      req.headers.get("origin") || req.headers.get("referer");
    if (originHeader) {
      const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
        .split(",")
        .map((o) => o.trim().toLowerCase())
        .filter(Boolean);
      try {
        const originCheck = validateStorefrontOrigin(
          originHeader,
          allowedOrigins,
        );
        if (!originCheck.allowed) {
          return NextResponse.json(
            {
              success: false,
              error: {
                code: "ERR_CSRF_INVALID_ORIGIN",
                message: `Forbidden: Request origin '${originCheck.normalizedOrigin}' is not permitted.`,
                timestamp: new Date().toISOString(),
              },
            },
            { status: 403 },
          );
        }
      } catch {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: "ERR_CSRF_MALFORMED_ORIGIN",
              message: "Forbidden: Malformed Origin or Referer header.",
              timestamp: new Date().toISOString(),
            },
          },
          { status: 403 },
        );
      }
    }
  }

  // 4. Payload Size Check (< 1MB standard, < 5MB for defect photo uploads)
  const contentLength = Number(req.headers.get("content-length") || 0);
  const maxPayloadSize = targetPath.includes("/returns")
    ? 5 * 1024 * 1024
    : 1 * 1024 * 1024;

  if (contentLength > maxPayloadSize) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "ERR_PAYLOAD_TOO_LARGE",
          message: `Payload Too Large: Maximum permitted size is ${maxPayloadSize / (1024 * 1024)}MB.`,
          timestamp: new Date().toISOString(),
        },
      },
      { status: 413 },
    );
  }

  // 5. Header & Cookie preparation
  const forwardHeaders = new Headers();
  forwardHeaders.set("Accept", req.headers.get("accept") || "application/json");
  forwardHeaders.set(
    "User-Agent",
    req.headers.get("user-agent") || "Riverridge-BFF-Proxy",
  );

  const contentType = req.headers.get("content-type");
  if (contentType) {
    forwardHeaders.set("Content-Type", contentType);
  }

  const idempotencyKey = req.headers.get("idempotency-key");
  if (idempotencyKey) {
    forwardHeaders.set("Idempotency-Key", idempotencyKey);
  }

  // Cookie forwarding: Forward only customer cookie (rr_cus_sid), guest cart (rr_guest_cart_id), guest wishlist (rr_guest_wishlist_id) and csrf token, strip worker cookies
  const cookies = req.cookies;
  const customerSession = cookies.get("rr_cus_sid")?.value;
  const guestCart = cookies.get("rr_guest_cart_id")?.value;
  const guestWishlist = cookies.get("rr_guest_wishlist_id")?.value;
  const csrfCookie = cookies.get("rr_csrf_token")?.value;

  const clientProvidedCsrf = req.headers.get("x-csrf-token");
  const activeCsrf = clientProvidedCsrf || csrfCookie;
  if (activeCsrf) {
    forwardHeaders.set("X-CSRF-Token", activeCsrf);
  }

  const cookieList: string[] = [];
  if (customerSession) {
    cookieList.push(`rr_cus_sid=${customerSession}`);
  }
  if (guestCart) {
    cookieList.push(`rr_guest_cart_id=${guestCart}`);
  }
  if (guestWishlist) {
    cookieList.push(`rr_guest_wishlist_id=${guestWishlist}`);
  }
  if (activeCsrf) {
    cookieList.push(`rr_csrf_token=${activeCsrf}`);
  }
  if (cookieList.length > 0) {
    forwardHeaders.set("Cookie", cookieList.join("; "));
  }

  const destinationUrl = `${getApiBaseUrl()}${targetPath}${req.nextUrl.search}`;

  try {
    let body: BodyInit | undefined = undefined;
    if (method !== "GET" && method !== "HEAD") {
      body = await req.arrayBuffer();
    }

    const apiResponse = await fetch(destinationUrl, {
      method,
      headers: forwardHeaders,
      body,
      cache: "no-store",
    });

    const responseBody = await apiResponse.arrayBuffer();
    const proxyResponse = new NextResponse(responseBody, {
      status: apiResponse.status,
      statusText: apiResponse.statusText,
    });

    // Pass through safe headers
    const contentTypeHeader = apiResponse.headers.get("content-type");
    if (contentTypeHeader) {
      proxyResponse.headers.set("Content-Type", contentTypeHeader);
    }

    // Set-Cookie rewrite: Forward clean single headers preserving HttpOnly/SameSite for loopback & LAN HTTP
    const setCookies =
      typeof (apiResponse.headers as any).getSetCookie === "function"
        ? (apiResponse.headers as any).getSetCookie()
        : apiResponse.headers.get("set-cookie")
          ? [apiResponse.headers.get("set-cookie")]
          : [];

    const cookieSecure = isCookieSecureEnabled();
    for (const cookieStr of setCookies) {
      if (cookieStr) {
        proxyResponse.headers.append(
          "Set-Cookie",
          rewriteSetCookieForLocalHttp(cookieStr, cookieSecure),
        );
      }
    }

    return proxyResponse;
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "ERR_BFF_GATEWAY_FAILURE",
          message: "Unable to communicate with internal API service.",
          timestamp: new Date().toISOString(),
        },
      },
      { status: 502 },
    );
  }
}

export const GET = proxyHandler;
export const POST = proxyHandler;
export const PATCH = proxyHandler;
export const PUT = proxyHandler;
export const DELETE = proxyHandler;
