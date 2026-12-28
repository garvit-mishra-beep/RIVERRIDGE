import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'crypto';
import { prisma } from '../../apps/api/src/lib/prisma';
import { planningService } from '../../apps/api/src/modules/planning/planning.service';

describe('Phase 14 — Planning & Production Release Concurrency Suite (PostgreSQL)', () => {
  let workerId = '';
  let warehouseId = '';

  beforeAll(async () => {
    const w = await prisma.worker.findUniqueOrThrow({ where: { employeeCode: 'EMP-001' } });
    workerId = w.id;
    const wh = await prisma.warehouse.findFirstOrThrow({ orderBy: { code: 'asc' } });
    warehouseId = wh.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('C01: Concurrent production releases targeting same recommendation allow exactly one winner', async () => {
    const bom = await prisma.bOM.findFirstOrThrow({
      where: { versions: { some: { status: 'APPROVED' } } },
      include: {
        product: { include: { variants: { take: 1 } } },
        versions: { where: { status: 'APPROVED' }, take: 1 },
      },
    });
    const rec = await prisma.productionRecommendation.create({
      data: {
        recommendationCode: `REC-C14-${randomUUID().slice(0, 6).toUpperCase()}`,
        variantId: bom.product.variants[0].id,
        bomVersionId: bom.versions[0].id,
        demandPeriod: '30D',
        currentStock: 0,
        proposedQuantity: 5,
        status: 'PROPOSED',
      },
    });

    const results = await Promise.allSettled([
      planningService.releaseProductionOrder(
        {
          recommendationId: rec.id,
          warehouseId,
          idempotencyKey: `c14-1-${randomUUID()}`,
          priority: 'NORMAL',
          reserveMaterials: false,
        },
        workerId
      ),
      planningService.releaseProductionOrder(
        {
          recommendationId: rec.id,
          warehouseId,
          idempotencyKey: `c14-2-${randomUUID()}`,
          priority: 'NORMAL',
          reserveMaterials: false,
        },
        workerId
      ),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);
  });
});
