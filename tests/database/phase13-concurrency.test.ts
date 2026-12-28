import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'crypto';
import { prisma } from '../../apps/api/src/lib/prisma';
import { engineeringService } from '../../apps/api/src/modules/engineering/engineering.service';

describe('Phase 13 — Engineering & BOM Concurrency Suite (PostgreSQL)', () => {
  let workerId = '';
  let productId = '';
  let materialId = '';

  beforeAll(async () => {
    const w = await prisma.worker.findUniqueOrThrow({ where: { employeeCode: 'EMP-001' } });
    workerId = w.id;
    const p = await prisma.product.findFirstOrThrow();
    productId = p.id;
    const m = await prisma.rawMaterial.findFirstOrThrow({ where: { isActive: true } });
    materialId = m.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('C01: Concurrent draft edits with optimistic lockVersion allow exactly one winner', async () => {
    const bom = await engineeringService.createBom({
      bomCode: `BOM-C13-${randomUUID().slice(0, 6).toUpperCase()}`,
      productId,
      name: 'Concurrency BOM',
    });
    const v1Id = bom.versions[0].id;

    const results = await Promise.allSettled([
      engineeringService.addBomComponent(v1Id, {
        materialId,
        componentDescription: 'Edit A',
        requiredQuantity: 1.5,
        uom: 'METERS',
        lockVersion: 1,
      }),
      engineeringService.addBomComponent(v1Id, {
        materialId,
        componentDescription: 'Edit B',
        requiredQuantity: 2.0,
        uom: 'METERS',
        lockVersion: 1,
      }),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);
  });

  it('C02: Concurrent ECR execution with same idempotencyKey creates only one revision', async () => {
    const bom = await engineeringService.createBom({
      bomCode: `BOM-ECR-${randomUUID().slice(0, 6).toUpperCase()}`,
      productId,
      name: 'ECR Concurrency BOM',
    });
    const ecr = await engineeringService.createEcr(
      {
        productId,
        bomId: bom.id,
        title: 'Concurrent ECR',
        reason: 'Test idempotency',
      },
      workerId
    );
    const key = `idem-ecr-${randomUUID()}`;

    const [r1, r2] = await Promise.all([
      engineeringService.executeEcr(ecr.id, key, workerId),
      engineeringService.executeEcr(ecr.id, key, workerId),
    ]);

    expect(r1.executedVersionId).toBe(r2.executedVersionId);
    const versions = await prisma.bOMVersion.count({ where: { bomId: bom.id } });
    expect(versions).toBe(2); // v1 + exactly 1 new revision v2
  });
});
