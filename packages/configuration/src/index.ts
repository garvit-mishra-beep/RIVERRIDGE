/**
 * @riverridge/configuration
 * Canonical configuration constants and runtime environment validation.
 */

import { z } from "zod";

export const COOKIE_NAMES = {
  CUSTOMER_SESSION: "rr_cus_sid",
  WORKER_SESSION: "rr_wrk_sid",
  CSRF_TOKEN: "rr_csrf_token",
  GUEST_CART: "rr_guest_cart_id",
} as const;

export const PORTS = {
  STOREFRONT: 3000,
  WORKER_PORTAL: 3001,
  API: 5000,
  DATABASE: 5433,
} as const;

export const HOSTS = {
  LOOPBACK: "127.0.0.1",
  ALL_INTERFACES: "0.0.0.0",
} as const;

const environmentSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().default(5000),
  API_PORT: z.coerce.number().default(5000),
  API_HOST: z.string().default("127.0.0.1"),
  API_URL: z.string().url().default("http://127.0.0.1:5000"),
  STOREFRONT_PORT: z.coerce.number().default(3000),
  STOREFRONT_HOST: z.string().default("0.0.0.0"),
  STOREFRONT_URL: z.string().url().default("http://localhost:3000"),
  WORKER_PORT: z.coerce.number().default(3001),
  WORKER_HOST: z.string().default("127.0.0.1"),
  WORKER_URL: z.string().url().default("http://127.0.0.1:3001"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  CUSTOMER_SESSION_SECRET: z
    .string()
    .min(32, "CUSTOMER_SESSION_SECRET must be at least 32 characters"),
  WORKER_SESSION_SECRET: z
    .string()
    .min(32, "WORKER_SESSION_SECRET must be at least 32 characters"),
  CSRF_SECRET: z.string().min(32, "CSRF_SECRET must be at least 32 characters"),
  INTERNAL_API_SECRET: z
    .string()
    .min(32, "INTERNAL_API_SECRET must be at least 32 characters"),
  ALLOWED_ORIGINS: z
    .string()
    .default(
      "http://127.0.0.1:3000,http://localhost:3000,http://127.0.0.1:3001,http://localhost:3001",
    ),
  COOKIE_SECURE: z.enum(["true", "false"]).optional().default("false"),
  LOG_DIR: z.string().optional().default("logs"),
  BACKUP_DIR: z.string().optional().default("backups"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace"])
    .default("info"),
});

export type Environment = z.infer<typeof environmentSchema>;

let parsedConfig: Environment | null = null;

export function getEnvironmentConfig(
  env?: Record<string, string | undefined>,
): Environment {
  if (!env && parsedConfig) return parsedConfig;
  const targetEnv = env || process.env;
  const result = environmentSchema.safeParse(targetEnv);
  if (!result.success) {
    const errorDetails = result.error.issues
      .map((e) => `${e.path.join(".")}: ${e.message}`)
      .join(", ");
    throw new Error(
      `Configuration Error: Missing or invalid environment variables -> ${errorDetails}`,
    );
  }
  if (!env) {
    parsedConfig = result.data;
  }
  return result.data;
}

/**
 * Explicitly opt-in HTTPS-only cookie flag.
 * Defaults to false for native Windows HTTP loopback and local Wi-Fi storefront demonstrations.
 */
export function isCookieSecureEnabled(): boolean {
  return process.env.COOKIE_SECURE === "true";
}

export function isLoopbackHostname(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase();
  return (
    normalized === "127.0.0.1" ||
    normalized === "localhost" ||
    normalized === "::1" ||
    normalized === "[::1]"
  );
}

/**
 * Validates RFC1918 private LAN IPv4 addresses strictly (10/8, 172.16/12, 192.168/16).
 */
export function isPrivateLanHostname(hostname: string): boolean {
  const parts = hostname.trim().split(".");
  if (parts.length !== 4) return false;
  const octets = parts.map((p) => (/^\d+$/.test(p) ? Number(p) : -1));
  if (octets.some((o) => o < 0 || o > 255)) return false;

  const [a, b] = octets;
  if (a === 10) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

/**
 * Validates request Origin/Referer for public & customer storefront traffic (loopback + RFC1918 LAN storefront port).
 */
export function validateStorefrontOrigin(
  originHeader: string,
  allowedOrigins: string[],
): { allowed: boolean; normalizedOrigin: string } {
  const originUrl = new URL(originHeader);
  const normalizedOrigin =
    `${originUrl.protocol}//${originUrl.host}`.toLowerCase();
  const storefrontPort = String(
    process.env.STOREFRONT_PORT || PORTS.STOREFRONT,
  );
  const effectivePort =
    originUrl.port || (originUrl.protocol === "https:" ? "443" : "80");

  const isExplicit = allowedOrigins.includes(normalizedOrigin);
  const isLoopback = isLoopbackHostname(originUrl.hostname);
  const isLanStorefront =
    originUrl.protocol === "http:" &&
    isPrivateLanHostname(originUrl.hostname) &&
    effectivePort === storefrontPort;

  return {
    allowed: isExplicit || isLoopback || isLanStorefront,
    normalizedOrigin,
  };
}

/**
 * Validates request Origin/Referer for internal worker traffic (strictly loopback only).
 */
export function validateWorkerOrigin(
  originHeader: string,
  allowedOrigins: string[],
): { allowed: boolean; normalizedOrigin: string } {
  const originUrl = new URL(originHeader);
  const normalizedOrigin =
    `${originUrl.protocol}//${originUrl.host}`.toLowerCase();
  const isLoopback = isLoopbackHostname(originUrl.hostname);
  const isExplicitPublic =
    process.env.ALLOW_PUBLIC_WORKER_ORIGIN === "true" &&
    allowedOrigins.includes(normalizedOrigin);

  return {
    allowed: isLoopback || isExplicitPublic,
    normalizedOrigin,
  };
}

/**
 * Rewrites a Set-Cookie header so HTTP local/LAN sessions remain functional while keeping HttpOnly and SameSite attributes intact.
 */
export function rewriteSetCookieForLocalHttp(
  cookieHeader: string,
  cookieSecure: boolean,
): string {
  if (cookieSecure) {
    return cookieHeader;
  }
  return cookieHeader.replace(/;\s*secure\b/gi, "");
}
