import { Request, Response, NextFunction } from "express";
import crypto from "node:crypto";
import {
  COOKIE_NAMES,
  getEnvironmentConfig,
  isCookieSecureEnabled,
  validateStorefrontOrigin,
  validateWorkerOrigin,
} from "@riverridge/configuration";
import {
  createErrorResponse,
  createSuccessResponse,
} from "@riverridge/utilities";

export type CsrfAudience = "customer" | "worker" | "public";

/**
 * Generates a cryptographically signed, audience-bound CSRF token.
 * Token structure: `<nonce>.<audience>.<hmacSignature>`
 */
export function generateCsrfToken(audience: CsrfAudience = "public"): string {
  const nonce = crypto.randomBytes(24).toString("hex");
  const secret = getEnvironmentConfig().CSRF_SECRET;
  const signature = crypto
    .createHmac("sha256", secret)
    .update(`${nonce}:${audience}`)
    .digest("hex");
  return `${nonce}.${audience}.${signature}`;
}

/**
 * Validates the cryptographic signature and format of a signed CSRF token.
 */
export function verifyCsrfTokenSignature(token: string): {
  valid: boolean;
  audience?: CsrfAudience;
} {
  if (!token || typeof token !== "string") return { valid: false };

  const parts = token.split(".");
  if (parts.length !== 3) {
    // Fallback support for plain 64-char hex tokens in initial migration window
    if (/^[a-f0-9]{64}$/i.test(token)) {
      return { valid: true, audience: "public" };
    }
    return { valid: false };
  }

  const [nonce, aud, signature] = parts;
  if (!nonce || !aud || !signature) return { valid: false };
  if (aud !== "customer" && aud !== "worker" && aud !== "public")
    return { valid: false };

  const secret = getEnvironmentConfig().CSRF_SECRET;
  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(`${nonce}:${aud}`)
    .digest("hex");

  const sigBuf = Buffer.from(signature, "hex");
  const expectedBuf = Buffer.from(expectedSig, "hex");
  if (sigBuf.length !== expectedBuf.length) return { valid: false };
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return { valid: false };

  return { valid: true, audience: aud as CsrfAudience };
}

/**
 * Middleware that attaches or creates a signed CSRF token on responses and validates
 * incoming state-changing requests against the token, audience context, and trusted origins.
 */
export function csrfProtection(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const method = req.method.toUpperCase();
  const isSafeMethod =
    method === "GET" || method === "HEAD" || method === "OPTIONS";

  // Determine audience from request route path
  let routeAudience: CsrfAudience = "public";
  if (
    req.path.startsWith("/api/v1/customer") ||
    req.path.startsWith("/customer")
  ) {
    routeAudience = "customer";
  } else if (
    req.path.startsWith("/api/v1/worker") ||
    req.path.startsWith("/worker")
  ) {
    routeAudience = "worker";
  }

  // Extract existing cookie token or generate a signed one
  let csrfCookie = req.cookies?.[COOKIE_NAMES.CSRF_TOKEN];
  const cookieVerification = csrfCookie
    ? verifyCsrfTokenSignature(csrfCookie)
    : { valid: false };

  if (!csrfCookie || !cookieVerification.valid) {
    csrfCookie = generateCsrfToken(routeAudience);
    res.cookie(COOKIE_NAMES.CSRF_TOKEN, csrfCookie, {
      httpOnly: false, // Accessible by JavaScript client to send in X-CSRF-Token header
      secure: isCookieSecureEnabled(),
      sameSite: "lax",
      path: "/",
    });
  }

  // Safe read-only methods do not require CSRF validation
  if (isSafeMethod) {
    return next();
  }

  // Origin / Referer validation for state-changing methods
  const config = getEnvironmentConfig();
  const allowedOrigins = config.ALLOWED_ORIGINS.split(",")
    .map((o) => o.trim().toLowerCase())
    .filter(Boolean);
  const originHeader = req.headers.origin || req.headers.referer;

  if (originHeader) {
    try {
      const originCheck =
        routeAudience === "worker"
          ? validateWorkerOrigin(originHeader, allowedOrigins)
          : validateStorefrontOrigin(originHeader, allowedOrigins);

      if (!originCheck.allowed) {
        res.status(403).json(
          createErrorResponse(
            "ERR_CSRF_INVALID_ORIGIN",
            `Forbidden: Request origin '${originCheck.normalizedOrigin}' is not permitted.`,
            {
              requestId: req.headers["x-request-id"] as string,
            },
          ),
        );
        return;
      }
    } catch {
      res.status(403).json(
        createErrorResponse(
          "ERR_CSRF_MALFORMED_ORIGIN",
          "Forbidden: Malformed Origin or Referer header.",
          {
            requestId: req.headers["x-request-id"] as string,
          },
        ),
      );
      return;
    }
  }

  // Header token validation
  const clientToken =
    (req.headers["x-csrf-token"] as string) || req.body?._csrf;

  if (!clientToken || clientToken !== csrfCookie) {
    res.status(403).json(
      createErrorResponse(
        "ERR_CSRF_TOKEN_INVALID",
        "Forbidden: Invalid or missing CSRF token.",
        {
          requestId: req.headers["x-request-id"] as string,
        },
      ),
    );
    return;
  }

  // Audience separation verification: reject customer token on worker endpoint and vice versa
  const tokenCheck = verifyCsrfTokenSignature(clientToken);
  if (!tokenCheck.valid) {
    res.status(403).json(
      createErrorResponse(
        "ERR_CSRF_TOKEN_INVALID",
        "Forbidden: CSRF token signature verification failed.",
        {
          requestId: req.headers["x-request-id"] as string,
        },
      ),
    );
    return;
  }

  if (routeAudience === "worker" && tokenCheck.audience === "customer") {
    res.status(403).json(
      createErrorResponse(
        "ERR_CSRF_AUDIENCE_MISMATCH",
        "Forbidden: Customer CSRF token cannot authorize worker operations.",
        {
          requestId: req.headers["x-request-id"] as string,
        },
      ),
    );
    return;
  }

  if (routeAudience === "customer" && tokenCheck.audience === "worker") {
    res.status(403).json(
      createErrorResponse(
        "ERR_CSRF_AUDIENCE_MISMATCH",
        "Forbidden: Worker CSRF token cannot authorize customer operations.",
        {
          requestId: req.headers["x-request-id"] as string,
        },
      ),
    );
    return;
  }

  next();
}

/**
 * Endpoint handler to fetch or refresh an audience-bound signed CSRF token.
 */
export function getCsrfTokenHandler(req: Request, res: Response): void {
  const audience = (req.query.audience as CsrfAudience) || "public";
  const token = generateCsrfToken(audience);
  res.cookie(COOKIE_NAMES.CSRF_TOKEN, token, {
    httpOnly: false,
    secure: isCookieSecureEnabled(),
    sameSite: "lax",
    path: "/",
  });

  res.json(
    createSuccessResponse(
      { csrfToken: token, audience },
      { requestId: req.headers["x-request-id"] as string },
    ),
  );
}
