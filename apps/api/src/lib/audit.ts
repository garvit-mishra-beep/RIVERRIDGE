import { prisma } from './prisma';
import { ActorType, Prisma } from '@prisma/client';
import { logger } from '../middleware/logger';

export interface AuditEventParams {
  actorType: 'CUSTOMER' | 'WORKER' | 'SYSTEM';
  actorId?: string | null;
  action: string;
  resourceType: string;
  resourceId: string;
  correlationId?: string | null;
  details?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

const REDACTED_KEYS = new Set([
  'password',
  'passwordhash',
  'newpassword',
  'currentpassword',
  'token',
  'sessiontoken',
  'secret',
  'cookie',
  'authorization',
]);

function sanitizeDetails(details: Record<string, unknown> | null | undefined): Record<string, unknown> | null {
  if (!details) return null;
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(details)) {
    if (REDACTED_KEYS.has(key.toLowerCase())) {
      clean[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      clean[key] = sanitizeDetails(value as Record<string, unknown>);
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

/**
 * Records an immutable security audit event into the PostgreSQL database.
 */
export async function recordAuditEvent(params: AuditEventParams): Promise<void> {
  try {
    const actorTypeEnum =
      params.actorType === 'CUSTOMER'
        ? ActorType.CUSTOMER
        : params.actorType === 'WORKER'
        ? ActorType.WORKER
        : ActorType.SYSTEM;

    const sanitized = sanitizeDetails(params.details);

    await prisma.auditLog.create({
      data: {
        actorType: actorTypeEnum,
        actorId: params.actorId || null,
        action: params.action,
        resourceType: params.resourceType,
        resourceId: params.resourceId,
        correlationId: params.correlationId || null,
        detailsJson: sanitized as Prisma.InputJsonValue,
        ipAddress: params.ipAddress || null,
        userAgent: params.userAgent || null,
      },
    });

    logger.info({
      event: 'AUDIT_LOG_RECORDED',
      action: params.action,
      actorType: params.actorType,
      actorId: params.actorId,
      resourceType: params.resourceType,
      resourceId: params.resourceId,
    });
  } catch (err) {
    logger.error({ err, event: 'AUDIT_LOG_FAILURE', action: params.action }, 'Failed to record audit log');
  }
}
