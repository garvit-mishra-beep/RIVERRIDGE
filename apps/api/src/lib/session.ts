import crypto from "node:crypto";
import { prisma } from "./prisma";
import {
  getEnvironmentConfig,
  isCookieSecureEnabled,
} from "@riverridge/configuration";
import { PrincipalType } from "@prisma/client";

export interface ValidatedPrincipal {
  audience: "CUSTOMER" | "WORKER";
  sessionId: string;
  sessionToken: string;
  customer?: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    phone: string | null;
    status: string;
    isVerified: boolean;
  };
  worker?: {
    id: string;
    employeeCode: string;
    email: string;
    fullName: string;
    department: string;
    status: string;
    roles: Array<{ id: string; name: string; isSystemRole: boolean }>;
    permissions: string[];
  };
}

export const CUSTOMER_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days rolling window
export const CUSTOMER_IDLE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours idle expiration
export const CUSTOMER_ABSOLUTE_MAX_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days absolute maximum lifetime

export const WORKER_SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours strict shift duration (absolute maximum)
export const WORKER_IDLE_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours idle expiration

function getSecretForAudience(audience: "CUSTOMER" | "WORKER"): string {
  const config = getEnvironmentConfig();
  return audience === "CUSTOMER"
    ? config.CUSTOMER_SESSION_SECRET
    : config.WORKER_SESSION_SECRET;
}

/**
 * Signs a raw session token with HMAC-SHA256 using the audience-specific secret.
 * Output format: `<token>.<signature>`
 */
export function signSessionToken(
  token: string,
  audience: "CUSTOMER" | "WORKER",
): string {
  const secret = getSecretForAudience(audience);
  const signature = crypto
    .createHmac("sha256", secret)
    .update(token)
    .digest("hex");
  return `${token}.${signature}`;
}

/**
 * Verifies and unsigns a cookie value using the audience-specific secret.
 * Returns raw token if signature is valid, or null if invalid or tampered.
 */
export function unsignSessionToken(
  signedValue: string,
  audience: "CUSTOMER" | "WORKER",
): string | null {
  if (!signedValue || typeof signedValue !== "string") return null;
  const lastDotIndex = signedValue.lastIndexOf(".");
  if (lastDotIndex === -1) return null;

  const token = signedValue.substring(0, lastDotIndex);
  const signature = signedValue.substring(lastDotIndex + 1);

  if (!token || !signature) return null;

  const secret = getSecretForAudience(audience);
  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(token)
    .digest("hex");

  const sigBuffer = Buffer.from(signature, "hex");
  const expectedBuffer = Buffer.from(expectedSignature, "hex");

  if (sigBuffer.length !== expectedBuffer.length) return null;
  if (!crypto.timingSafeEqual(sigBuffer, expectedBuffer)) return null;

  return token;
}

/**
 * Creates a persistent PostgreSQL session for a Customer.
 */
export async function createCustomerSession(
  customerId: string,
  ipAddress?: string,
  userAgent?: string,
): Promise<{ token: string; signedCookie: string; expiresAt: Date }> {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + CUSTOMER_SESSION_TTL_MS);

  await prisma.session.create({
    data: {
      sessionToken: rawToken,
      principalType: PrincipalType.CUSTOMER,
      customerId,
      audience: "CUSTOMER",
      expiresAt,
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
      isRevoked: false,
    },
  });

  const signedCookie = signSessionToken(rawToken, "CUSTOMER");
  return { token: rawToken, signedCookie, expiresAt };
}

/**
 * Creates a persistent PostgreSQL session for a Worker.
 */
export async function createWorkerSession(
  workerId: string,
  ipAddress?: string,
  userAgent?: string,
): Promise<{ token: string; signedCookie: string; expiresAt: Date }> {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + WORKER_SESSION_TTL_MS);

  await prisma.session.create({
    data: {
      sessionToken: rawToken,
      principalType: PrincipalType.WORKER,
      workerId,
      audience: "WORKER",
      expiresAt,
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
      isRevoked: false,
    },
  });

  const signedCookie = signSessionToken(rawToken, "WORKER");
  return { token: rawToken, signedCookie, expiresAt };
}

const ROLE_PERM_CACHE_TTL_MS = 60_000;
const SESSION_TOUCH_INTERVAL_MS = 60_000;
const rolePermissionCache = new Map<
  string,
  { codes: string[]; expiresAt: number }
>();

export function invalidateRolePermissionCache(roleId?: string): void {
  if (roleId) {
    for (const key of rolePermissionCache.keys()) {
      if (key === roleId || key.startsWith(`${roleId}:`)) {
        rolePermissionCache.delete(key);
      }
    }
  } else {
    rolePermissionCache.clear();
  }
}

async function getRolePermissionCodes(
  roleId: string,
  updatedAt: Date,
): Promise<string[]> {
  const cacheKey = `${roleId}:${updatedAt.getTime()}`;
  const now = Date.now();
  const cached = rolePermissionCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.codes;
  }
  const rows = await prisma.rolePermission.findMany({
    where: { roleId },
    select: { permission: { select: { code: true } } },
  });
  const codes = rows.map((r) => r.permission.code);
  rolePermissionCache.set(cacheKey, {
    codes,
    expiresAt: now + ROLE_PERM_CACHE_TTL_MS,
  });
  return codes;
}

/**
 * Validates a signed cookie against PostgreSQL for the specified audience.
 * Enforces audience match, expiration, revocation, and active account status.
 */
export async function validateSession(
  signedCookieValue: string | undefined,
  audience: "CUSTOMER" | "WORKER",
): Promise<ValidatedPrincipal | null> {
  if (!signedCookieValue) return null;

  const rawToken = unsignSessionToken(signedCookieValue, audience);
  if (!rawToken) return null;

  const now = new Date();

  if (audience === "CUSTOMER") {
    const session = await prisma.session.findUnique({
      where: { sessionToken: rawToken },
      select: {
        id: true,
        isRevoked: true,
        expiresAt: true,
        audience: true,
        createdAt: true,
        updatedAt: true,
        customer: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            phone: true,
            status: true,
            isVerified: true,
          },
        },
      },
    });

    if (
      !session ||
      session.isRevoked ||
      session.expiresAt <= now ||
      session.audience !== "CUSTOMER"
    )
      return null;
    if (!session.customer || session.customer.status !== "ACTIVE") return null;

    const idleElapsed = now.getTime() - session.updatedAt.getTime();
    if (idleElapsed > CUSTOMER_IDLE_TTL_MS) {
      await prisma.session.update({
        where: { id: session.id },
        data: { isRevoked: true },
      });
      return null;
    }

    const totalAge = now.getTime() - session.createdAt.getTime();
    if (totalAge > CUSTOMER_ABSOLUTE_MAX_TTL_MS) {
      await prisma.session.update({
        where: { id: session.id },
        data: { isRevoked: true },
      });
      return null;
    }

    const timeUntilExpiry = session.expiresAt.getTime() - now.getTime();
    if (timeUntilExpiry < CUSTOMER_SESSION_TTL_MS / 2) {
      const maxExpiry = new Date(
        session.createdAt.getTime() + CUSTOMER_ABSOLUTE_MAX_TTL_MS,
      );
      const proposedExpiry = new Date(now.getTime() + CUSTOMER_SESSION_TTL_MS);
      const newExpiresAt =
        proposedExpiry < maxExpiry ? proposedExpiry : maxExpiry;
      await prisma.session.update({
        where: { id: session.id },
        data: { expiresAt: newExpiresAt, updatedAt: now },
      });
    } else if (idleElapsed > SESSION_TOUCH_INTERVAL_MS) {
      await prisma.session.update({
        where: { id: session.id },
        data: { updatedAt: now },
      });
    }

    return {
      audience: "CUSTOMER",
      sessionId: session.id,
      sessionToken: rawToken,
      customer: session.customer,
    };
  } else {
    const session = await prisma.session.findUnique({
      where: { sessionToken: rawToken },
      select: {
        id: true,
        isRevoked: true,
        expiresAt: true,
        audience: true,
        updatedAt: true,
        worker: {
          select: {
            id: true,
            employeeCode: true,
            email: true,
            fullName: true,
            department: true,
            status: true,
            workerRoles: {
              select: {
                role: {
                  select: {
                    id: true,
                    name: true,
                    isSystemRole: true,
                    updatedAt: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (
      !session ||
      session.isRevoked ||
      session.expiresAt <= now ||
      session.audience !== "WORKER"
    )
      return null;
    if (!session.worker || session.worker.status !== "ACTIVE") return null;

    const idleElapsed = now.getTime() - session.updatedAt.getTime();
    if (idleElapsed > WORKER_IDLE_TTL_MS) {
      await prisma.session.update({
        where: { id: session.id },
        data: { isRevoked: true },
      });
      return null;
    }

    if (idleElapsed > SESSION_TOUCH_INTERVAL_MS) {
      await prisma.session.update({
        where: { id: session.id },
        data: { updatedAt: now },
      });
    }

    const roles = session.worker.workerRoles.map((wr) => ({
      id: wr.role.id,
      name: wr.role.name,
      isSystemRole: wr.role.isSystemRole,
    }));
    const permLists = await Promise.all(
      session.worker.workerRoles.map((wr) =>
        getRolePermissionCodes(wr.role.id, wr.role.updatedAt),
      ),
    );
    const permissionsSet = new Set<string>();
    for (const codes of permLists) {
      for (const code of codes) permissionsSet.add(code);
    }

    return {
      audience: "WORKER",
      sessionId: session.id,
      sessionToken: rawToken,
      worker: {
        id: session.worker.id,
        employeeCode: session.worker.employeeCode,
        email: session.worker.email,
        fullName: session.worker.fullName,
        department: session.worker.department,
        status: session.worker.status,
        roles,
        permissions: Array.from(permissionsSet),
      },
    };
  }
}

/**
 * Revokes an individual session.
 */
export async function revokeSession(
  signedCookieValue: string | undefined,
  audience: "CUSTOMER" | "WORKER",
): Promise<boolean> {
  if (!signedCookieValue) return false;
  const rawToken = unsignSessionToken(signedCookieValue, audience);
  if (!rawToken) return false;

  const result = await prisma.session.updateMany({
    where: { sessionToken: rawToken, audience },
    data: { isRevoked: true },
  });

  return result.count > 0;
}

/**
 * Revokes all sessions for a specific user (e.g. on deactivation, role change, or password change).
 */
export async function revokeAllUserSessions(
  userId: string,
  audience: "CUSTOMER" | "WORKER",
): Promise<number> {
  const where =
    audience === "CUSTOMER" ? { customerId: userId } : { workerId: userId };

  const result = await prisma.session.updateMany({
    where: {
      ...where,
      audience,
      isRevoked: false,
    },
    data: { isRevoked: true },
  });

  return result.count;
}

/**
 * Returns standard cookie serialization options for customer session.
 */
export function getCustomerCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    secure: isCookieSecureEnabled(),
    sameSite: "lax" as const,
    path: "/",
    expires: expiresAt,
  };
}

/**
 * Returns standard cookie serialization options for worker session.
 */
export function getWorkerCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    secure: isCookieSecureEnabled(),
    sameSite: "lax" as const,
    path: "/",
    expires: expiresAt,
  };
}
