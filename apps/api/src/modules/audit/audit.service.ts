import { ActorType, Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { escapeCsvCell } from '../analytics/analytics.service';

export interface AuditListQuery {
  page?: number;
  limit?: number;
  search?: string;
  actorType?: string;
  action?: string;
  resourceType?: string;
  dateFrom?: string;
  dateTo?: string;
}

export class AuditService {
  private buildWhere(query: AuditListQuery): Prisma.AuditLogWhereInput {
    const where: Prisma.AuditLogWhereInput = {};

    if (query.actorType && ['WORKER', 'CUSTOMER', 'SYSTEM'].includes(query.actorType)) {
      where.actorType = query.actorType as ActorType;
    }

    if (query.action?.trim()) {
      where.action = { contains: query.action.trim(), mode: 'insensitive' };
    }

    if (query.resourceType?.trim()) {
      where.resourceType = { contains: query.resourceType.trim(), mode: 'insensitive' };
    }

    if (query.dateFrom || query.dateTo) {
      where.timestamp = {};
      if (query.dateFrom) {
        const d = new Date(query.dateFrom);
        if (!Number.isNaN(d.getTime())) where.timestamp.gte = d;
      }
      if (query.dateTo) {
        const d = new Date(query.dateTo);
        if (!Number.isNaN(d.getTime())) where.timestamp.lte = d;
      }
    }

    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { action: { contains: term, mode: 'insensitive' } },
        { resourceType: { contains: term, mode: 'insensitive' } },
        { resourceId: { contains: term, mode: 'insensitive' } },
        { actorId: { contains: term, mode: 'insensitive' } },
        { correlationId: { contains: term, mode: 'insensitive' } },
        { ipAddress: { contains: term, mode: 'insensitive' } },
      ];
    }

    return where;
  }

  async listLogs(query: AuditListQuery) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 25));
    const where = this.buildWhere(query);

    const [items, total, workerEvents, customerEvents, systemEvents] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { timestamp: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.auditLog.count({ where }),
      prisma.auditLog.count({ where: { actorType: 'WORKER' } }),
      prisma.auditLog.count({ where: { actorType: 'CUSTOMER' } }),
      prisma.auditLog.count({ where: { actorType: 'SYSTEM' } }),
    ]);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      summary: {
        totalEvents: workerEvents + customerEvents + systemEvents,
        workerEvents,
        customerEvents,
        systemEvents,
      },
    };
  }

  async exportCsv(query: AuditListQuery): Promise<string> {
    const where = this.buildWhere(query);
    const rows = await prisma.auditLog.findMany({
      where,
      orderBy: { timestamp: 'desc' },
      take: 5000,
    });

    const header = [
      'Timestamp',
      'ActorType',
      'ActorId',
      'Action',
      'ResourceType',
      'ResourceId',
      'CorrelationId',
      'IPAddress',
      'Details',
    ];

    const lines = [header.map(escapeCsvCell).join(',')];
    for (const row of rows) {
      lines.push(
        [
          row.timestamp.toISOString(),
          row.actorType,
          row.actorId ?? '',
          row.action,
          row.resourceType,
          row.resourceId,
          row.correlationId ?? '',
          row.ipAddress ?? '',
          row.detailsJson ? JSON.stringify(row.detailsJson) : '',
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }

    return lines.join('\n');
  }
}

export const auditService = new AuditService();
