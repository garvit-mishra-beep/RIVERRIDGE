import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { prisma } from '../../lib/prisma';

function makeErr(statusCode: number, code: string, message: string) {
  return Object.assign(new Error(message), { statusCode, code });
}

function round4(n: number | Prisma.Decimal): number {
  const num = typeof n === 'number' ? n : Number(n.toString());
  return Math.round((num + Number.EPSILON) * 10000) / 10000;
}

const LABOUR_RATE_PAISE_PER_MIN = 150; // ₹1.50/min synthetic demonstration labour rate
const OVERHEAD_PERCENT_OF_LABOUR = 0.4; // 40% factory overhead demonstration assumption

export class EngineeringService {
  async getDashboard(includeCosts: boolean) {
    const [
      totalBoms,
      draftVersions,
      submittedVersions,
      approvedVersions,
      supersededVersions,
      pendingEcrs,
      activeRoutes,
      totalProducts,
      productsWithApprovedBom,
      techPacks,
      missingCostCount,
    ] = await Promise.all([
      prisma.bOM.count(),
      prisma.bOMVersion.count({ where: { status: 'DRAFT', reviewStatus: 'DRAFT' } }),
      prisma.bOMVersion.count({ where: { status: 'DRAFT', reviewStatus: 'SUBMITTED' } }),
      prisma.bOMVersion.count({ where: { status: 'APPROVED' } }),
      prisma.bOMVersion.count({ where: { status: 'SUPERSEDED' } }),
      prisma.engineeringChangeRequest.count({ where: { status: { in: ['SUBMITTED', 'APPROVED'] } } }),
      prisma.manufacturingRoute.count({ where: { isActive: true } }),
      prisma.product.count(),
      prisma.bOM.findMany({
        where: { versions: { some: { status: 'APPROVED' } } },
        select: { productId: true },
        distinct: ['productId'],
      }),
      prisma.technicalPack.count(),
      prisma.costEstimate.count({ where: { hasMissingCosts: true } }),
    ]);

    return {
      totalBoms,
      draftVersions,
      awaitingReview: submittedVersions,
      approvedVersions,
      supersededVersions,
      pendingEcrs,
      activeRoutes,
      technicalPacks: techPacks,
      productsReadyCount: productsWithApprovedBom.length,
      productsMissingBomCount: Math.max(0, totalProducts - productsWithApprovedBom.length),
      missingCostEstimates: includeCosts ? missingCostCount : null,
    };
  }

  /**
   * Recursive DFS cycle detection: ensures adding childBomVersionId under parentBomId
   * cannot reach parentBomId (A -> B -> C -> A) and respects max depth 10.
   */
  private async assertNoBomCycleTx(tx: Prisma.TransactionClient, parentBomId: string, childBomVersionId: string) {
    const visited = new Set<string>([parentBomId]);
    let frontier = [childBomVersionId];
    let depth = 0;

    while (frontier.length > 0) {
      depth += 1;
      if (depth > 10) {
        throw makeErr(400, 'BOM_MAX_DEPTH_EXCEEDED', 'Multi-level BOM hierarchy cannot exceed 10 levels.');
      }
      const nextFrontier: string[] = [];
      for (const verId of frontier) {
        const ver = await tx.bOMVersion.findUnique({
          where: { id: verId },
          include: { components: { select: { childBomVersionId: true } } },
        });
        if (!ver) throw makeErr(404, 'CHILD_BOM_VERSION_NOT_FOUND', 'Referenced child BOM version not found.');
        if (visited.has(ver.bomId)) {
          throw makeErr(
            409,
            'CIRCULAR_BOM_DEPENDENCY',
            'Circular BOM dependency detected: adding this subassembly would create a cycle.'
          );
        }
        visited.add(ver.bomId);
        for (const comp of ver.components) {
          if (comp.childBomVersionId) nextFrontier.push(comp.childBomVersionId);
        }
      }
      frontier = nextFrontier;
    }
  }

  async listBoms(query: { page?: number; pageSize?: number; search?: string; bomType?: string }) {
    const page = Math.max(1, query.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, query.pageSize ?? 25));
    const where: Prisma.BOMWhereInput = {};
    if (query.bomType) where.bomType = query.bomType;
    if (query.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { bomCode: { contains: s, mode: 'insensitive' } },
        { name: { contains: s, mode: 'insensitive' } },
        { product: { name: { contains: s, mode: 'insensitive' } } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.bOM.findMany({
        where,
        orderBy: { bomCode: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          product: { select: { id: true, name: true, slug: true } },
          versions: {
            orderBy: { versionNumber: 'desc' },
            take: 3,
            include: { _count: { select: { components: true } } },
          },
        },
      }),
      prisma.bOM.count({ where }),
    ]);

    return {
      items: items.map((b) => ({
        ...b,
        outputQuantity: Number(b.outputQuantity),
      })),
      total,
      page,
      pageSize,
    };
  }

  async getBom(id: string, includeCosts: boolean) {
    const bom = await prisma.bOM.findUnique({
      where: { id },
      include: {
        product: { include: { variants: { select: { id: true, sku: true, size: true, color: true } } } },
        versions: {
          orderBy: { versionNumber: 'desc' },
          include: {
            components: {
              orderBy: { sequenceOrder: 'asc' },
              include: {
                material: { select: { id: true, materialCode: true, name: true, uom: true, standardCostPaise: true, isActive: true } },
                childBomVersion: { select: { id: true, versionNumber: true, bom: { select: { id: true, bomCode: true, name: true } } } },
                variantOverrides: true,
              },
            },
            costEstimates: { orderBy: { calculatedAt: 'desc' }, take: 5 },
          },
        },
      },
    });
    if (!bom) throw makeErr(404, 'BOM_NOT_FOUND', 'BOM not found.');
    return {
      ...bom,
      outputQuantity: Number(bom.outputQuantity),
      versions: bom.versions.map((v) => ({
        ...v,
        components: v.components.map((c) => ({
          ...c,
          requiredQuantity: Number(c.requiredQuantity),
          wastageAllowancePercent: Number(c.wastageAllowancePercent),
          estimatedUnitCostPaise: includeCosts ? c.estimatedUnitCostPaise : null,
          material: {
            ...c.material,
            standardCostPaise: includeCosts ? c.material.standardCostPaise : null,
          },
          variantOverrides: c.variantOverrides.map((ov) => ({
            ...ov,
            overrideQuantity: Number(ov.overrideQuantity),
          })),
        })),
        costEstimates: includeCosts ? v.costEstimates : [],
      })),
    };
  }

  async createBom(data: any) {
    return prisma.$transaction(async (tx) => {
      const prod = await tx.product.findUnique({ where: { id: data.productId } });
      if (!prod) throw makeErr(404, 'PRODUCT_NOT_FOUND', 'Product not found.');

      const bom = await tx.bOM.create({
        data: {
          bomCode: data.bomCode,
          productId: data.productId,
          variantId: data.variantId ?? null,
          name: data.name,
          bomType: data.bomType ?? 'PRODUCT',
          outputQuantity: round4(data.outputQuantity ?? 1),
          outputUom: data.outputUom ?? 'PIECES',
          routeId: data.routeId ?? null,
          status: 'DRAFT',
        },
      });

      const v1 = await tx.bOMVersion.create({
        data: {
          bomId: bom.id,
          versionNumber: 1,
          status: 'DRAFT',
          reviewStatus: 'DRAFT',
          revisionReason: data.revisionReason ?? 'Initial engineering draft',
        },
      });

      const updated = await tx.bOM.update({
        where: { id: bom.id },
        data: { currentVersionId: v1.id },
        include: { versions: true },
      });
      return updated;
    });
  }

  async addBomComponent(bomVersionId: string, data: any) {
    return prisma.$transaction(async (tx) => {
      const verRows = await tx.$queryRaw<Array<any>>`
        SELECT id, bom_id, status, review_status, lock_version
        FROM bom_versions WHERE id = ${bomVersionId} FOR UPDATE
      `;
      const ver = verRows[0];
      if (!ver) throw makeErr(404, 'BOM_VERSION_NOT_FOUND', 'BOM version not found.');
      if (ver.status !== 'DRAFT') {
        throw makeErr(409, 'BOM_VERSION_IMMUTABLE', `Cannot modify BOM version with status ${ver.status}. Create a new revision instead.`);
      }
      if (data.lockVersion !== undefined && data.lockVersion !== ver.lock_version) {
        throw makeErr(409, 'OPTIMISTIC_LOCK_CONFLICT', 'BOM draft was modified concurrently by another worker.');
      }

      const mat = await tx.rawMaterial.findUnique({ where: { id: data.materialId } });
      if (!mat) throw makeErr(404, 'MATERIAL_NOT_FOUND', 'Raw material not found.');

      if (data.childBomVersionId) {
        await this.assertNoBomCycleTx(tx, ver.bom_id, data.childBomVersionId);
      }

      const comp = await tx.bOMComponent.create({
        data: {
          bomVersionId: ver.id,
          materialId: data.materialId,
          childBomVersionId: data.childBomVersionId ?? null,
          componentRole: data.componentRole ?? 'PRIMARY',
          sequenceOrder: data.sequenceOrder ?? 1,
          componentDescription: data.componentDescription,
          requiredQuantity: round4(data.requiredQuantity),
          uom: data.uom,
          wastageAllowancePercent: data.wastageAllowancePercent ?? 5,
          manufacturingStage: data.manufacturingStage ?? 'CUTTING',
          estimatedUnitCostPaise: data.estimatedUnitCostPaise ?? mat.standardCostPaise,
          notes: data.notes ?? null,
        },
      });

      await tx.bOMVersion.update({
        where: { id: ver.id },
        data: { lockVersion: { increment: 1 } },
      });

      return comp;
    });
  }

  async addVariantOverride(componentId: string, data: any) {
    const comp = await prisma.bOMComponent.findUnique({
      where: { id: componentId },
      include: { bomVersion: true },
    });
    if (!comp) throw makeErr(404, 'COMPONENT_NOT_FOUND', 'BOM component not found.');
    if (comp.bomVersion.status !== 'DRAFT') {
      throw makeErr(409, 'BOM_VERSION_IMMUTABLE', 'Cannot add overrides to an approved or archived BOM version.');
    }
    return prisma.bOMVariantOverride.create({
      data: {
        bomComponentId: componentId,
        variantId: data.variantId ?? null,
        size: data.size ?? null,
        color: data.color ?? null,
        overrideQuantity: round4(data.overrideQuantity),
        overrideUom: data.overrideUom ?? null,
      },
    });
  }

  async submitBomVersion(bomVersionId: string) {
    const ver = await prisma.bOMVersion.findUnique({
      where: { id: bomVersionId },
      include: { components: true },
    });
    if (!ver) throw makeErr(404, 'BOM_VERSION_NOT_FOUND', 'BOM version not found.');
    if (ver.status !== 'DRAFT') {
      throw makeErr(409, 'INVALID_BOM_STATE', `Cannot submit BOM version in status ${ver.status}.`);
    }
    if (ver.components.length === 0) {
      throw makeErr(400, 'EMPTY_BOM', 'Cannot submit a BOM version with zero components.');
    }
    return prisma.bOMVersion.update({
      where: { id: bomVersionId },
      data: { reviewStatus: 'SUBMITTED', submittedAt: new Date(), lockVersion: { increment: 1 } },
    });
  }

  async approveBomVersion(bomVersionId: string, data: any, workerId: string) {
    return prisma.$transaction(async (tx) => {
      const verRows = await tx.$queryRaw<Array<any>>`
        SELECT id, bom_id, status, review_status, lock_version
        FROM bom_versions WHERE id = ${bomVersionId} FOR UPDATE
      `;
      const ver = verRows[0];
      if (!ver) throw makeErr(404, 'BOM_VERSION_NOT_FOUND', 'BOM version not found.');
      if (ver.status === 'APPROVED') return ver;
      if (ver.status !== 'DRAFT') {
        throw makeErr(409, 'INVALID_BOM_STATE', `Cannot approve BOM version in status ${ver.status}.`);
      }
      if (data.lockVersion !== undefined && data.lockVersion !== ver.lock_version) {
        throw makeErr(409, 'OPTIMISTIC_LOCK_CONFLICT', 'BOM draft changed since review.');
      }

      const components = await tx.bOMComponent.findMany({
        where: { bomVersionId: ver.id },
        include: { material: true },
      });
      if (components.length === 0) {
        throw makeErr(400, 'EMPTY_BOM', 'Cannot approve an empty BOM version.');
      }
      for (const c of components) {
        if (!c.material.isActive) {
          throw makeErr(409, 'INACTIVE_MATERIAL_IN_BOM', `Material ${c.material.materialCode} is inactive.`);
        }
        if (c.childBomVersionId) {
          await this.assertNoBomCycleTx(tx, ver.bom_id, c.childBomVersionId);
        }
      }

      const effectiveFrom = data.effectiveFrom ? new Date(data.effectiveFrom) : new Date();
      const effectiveTo = data.effectiveTo ? new Date(data.effectiveTo) : null;
      if (effectiveTo && effectiveTo <= effectiveFrom) {
        throw makeErr(400, 'INVALID_EFFECTIVE_RANGE', 'effectiveTo must be after effectiveFrom.');
      }

      // Supersede prior approved versions for the same BOM
      await tx.bOMVersion.updateMany({
        where: { bomId: ver.bom_id, status: 'APPROVED', id: { not: ver.id } },
        data: { status: 'SUPERSEDED', reviewStatus: 'SUPERSEDED', effectiveTo: effectiveFrom },
      });

      const approved = await tx.bOMVersion.update({
        where: { id: ver.id },
        data: {
          status: 'APPROVED',
          reviewStatus: 'APPROVED',
          effectiveFrom,
          effectiveTo,
          reviewerNotes: data.reviewerNotes ?? null,
          approvedByWorkerId: workerId,
          approvedAt: new Date(),
          lockVersion: { increment: 1 },
        },
      });

      await tx.bOM.update({
        where: { id: ver.bom_id },
        data: { status: 'ACTIVE', currentVersionId: ver.id },
      });

      // Persist immutable historical cost snapshot
      const cost = await this.computeCostTx(tx, ver.id, 1);
      await tx.costEstimate.create({
        data: {
          bomVersionId: ver.id,
          estimatedMaterialCostPaise: cost.materialCostPaise,
          estimatedLaborCostPaise: cost.labourCostPaise,
          estimatedOverheadCostPaise: cost.overheadCostPaise,
          estimatedWastageCostPaise: cost.wastageCostPaise,
          estimatedMachineCostPaise: cost.machineCostPaise,
          totalEstimatedCostPaise: cost.totalCostPaise,
          hasMissingCosts: cost.hasMissingCosts,
          snapshotType: 'APPROVED_SNAPSHOT',
          notes: 'Immutable cost snapshot captured at BOM approval',
        },
      });

      return approved;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async createRevision(bomId: string, revisionReason: string) {
    return prisma.$transaction(async (tx) => {
      const bomRows = await tx.$queryRaw<Array<any>>`
        SELECT id, current_version_id FROM boms WHERE id = ${bomId} FOR UPDATE
      `;
      const bom = bomRows[0];
      if (!bom) throw makeErr(404, 'BOM_NOT_FOUND', 'BOM not found.');

      const latest = await tx.bOMVersion.findFirst({
        where: { bomId },
        orderBy: { versionNumber: 'desc' },
        include: { components: { include: { variantOverrides: true } } },
      });
      const nextNum = (latest?.versionNumber ?? 0) + 1;

      const newVer = await tx.bOMVersion.create({
        data: {
          bomId,
          versionNumber: nextNum,
          status: 'DRAFT',
          reviewStatus: 'DRAFT',
          previousVersionId: latest?.id ?? null,
          revisionReason,
        },
      });

      if (latest) {
        for (const c of latest.components) {
          const newComp = await tx.bOMComponent.create({
            data: {
              bomVersionId: newVer.id,
              materialId: c.materialId,
              childBomVersionId: c.childBomVersionId,
              componentRole: c.componentRole,
              sequenceOrder: c.sequenceOrder,
              componentDescription: c.componentDescription,
              requiredQuantity: c.requiredQuantity,
              uom: c.uom,
              wastageAllowancePercent: c.wastageAllowancePercent,
              manufacturingStage: c.manufacturingStage,
              estimatedUnitCostPaise: c.estimatedUnitCostPaise,
              notes: c.notes,
            },
          });
          for (const ov of c.variantOverrides) {
            await tx.bOMVariantOverride.create({
              data: {
                bomComponentId: newComp.id,
                variantId: ov.variantId,
                size: ov.size,
                color: ov.color,
                overrideQuantity: ov.overrideQuantity,
                overrideUom: ov.overrideUom,
              },
            });
          }
        }
      }

      return newVer;
    });
  }

  async compareVersions(v1Id: string, v2Id: string) {
    const [v1, v2] = await Promise.all([
      prisma.bOMVersion.findUnique({ where: { id: v1Id }, include: { components: { include: { material: true } } } }),
      prisma.bOMVersion.findUnique({ where: { id: v2Id }, include: { components: { include: { material: true } } } }),
    ]);
    if (!v1 || !v2) throw makeErr(404, 'BOM_VERSION_NOT_FOUND', 'One or both BOM versions not found.');

    const map1 = new Map(v1.components.map((c) => [c.materialId, c]));
    const map2 = new Map(v2.components.map((c) => [c.materialId, c]));

    const added: any[] = [];
    const removed: any[] = [];
    const changed: any[] = [];

    for (const [matId, c2] of map2) {
      const c1 = map1.get(matId);
      if (!c1) {
        added.push({ materialCode: c2.material.materialCode, name: c2.material.name, quantity: Number(c2.requiredQuantity), uom: c2.uom });
      } else if (Number(c1.requiredQuantity) !== Number(c2.requiredQuantity) || Number(c1.wastageAllowancePercent) !== Number(c2.wastageAllowancePercent)) {
        changed.push({
          materialCode: c2.material.materialCode,
          name: c2.material.name,
          oldQty: Number(c1.requiredQuantity),
          newQty: Number(c2.requiredQuantity),
          oldWastage: Number(c1.wastageAllowancePercent),
          newWastage: Number(c2.wastageAllowancePercent),
        });
      }
    }
    for (const [matId, c1] of map1) {
      if (!map2.has(matId)) {
        removed.push({ materialCode: c1.material.materialCode, name: c1.material.name, quantity: Number(c1.requiredQuantity), uom: c1.uom });
      }
    }
    return { v1Number: v1.versionNumber, v2Number: v2.versionNumber, added, removed, changed };
  }

  /**
   * Recursive BOM Explosion: calculates net, allowance, and gross material requirements
   * for outputQuantity, traversing subassemblies without double-counting.
   */
  async explodeBom(bomVersionId: string, outputQuantity: number, variantId?: string) {
    const qty = round4(outputQuantity);
    if (qty <= 0) throw makeErr(400, 'INVALID_QUANTITY', 'Output quantity must be positive.');

    const aggregated = new Map<string, { materialId: string; materialCode: string; name: string; uom: string; netQuantity: number; wastageQuantity: number; grossQuantity: number }>();
    const visited = new Set<string>();

    const walk = async (verId: string, scaleFactor: number, depth: number) => {
      if (depth > 10) throw makeErr(400, 'BOM_MAX_DEPTH_EXCEEDED', 'BOM explosion exceeded maximum depth of 10.');
      if (visited.has(verId)) throw makeErr(409, 'CIRCULAR_BOM_DEPENDENCY', 'Cycle detected during BOM explosion.');
      visited.add(verId);

      const ver = await prisma.bOMVersion.findUnique({
        where: { id: verId },
        include: {
          bom: true,
          components: {
            include: {
              material: true,
              variantOverrides: true,
            },
          },
        },
      });
      if (!ver) throw makeErr(404, 'BOM_VERSION_NOT_FOUND', 'BOM version not found.');

      const bomOut = Number(ver.bom.outputQuantity) || 1;
      const effectiveScale = scaleFactor / bomOut;

      let variantSize: string | null = null;
      let variantColor: string | null = null;
      if (variantId) {
        const pv = await prisma.productVariant.findUnique({ where: { id: variantId } });
        variantSize = pv?.size ?? null;
        variantColor = pv?.color ?? null;
      }

      for (const comp of ver.components) {
        let baseQty = Number(comp.requiredQuantity);
        let uom = comp.uom;
        if (variantId) {
          const ov =
            comp.variantOverrides.find((o) => o.variantId === variantId) ??
            comp.variantOverrides.find((o) => (!o.size || o.size === variantSize) && (!o.color || o.color === variantColor));
          if (ov) {
            baseQty = Number(ov.overrideQuantity);
            if (ov.overrideUom) uom = ov.overrideUom;
          }
        }

        const net = round4(baseQty * effectiveScale);
        const allowPct = Number(comp.wastageAllowancePercent) / 100;
        const waste = round4(net * allowPct);
        const gross = round4(net + waste);

        if (comp.childBomVersionId) {
          await walk(comp.childBomVersionId, gross, depth + 1);
        } else {
          const key = `${comp.materialId}:${uom}`;
          const prev = aggregated.get(key);
          if (prev) {
            prev.netQuantity = round4(prev.netQuantity + net);
            prev.wastageQuantity = round4(prev.wastageQuantity + waste);
            prev.grossQuantity = round4(prev.grossQuantity + gross);
          } else {
            aggregated.set(key, {
              materialId: comp.materialId,
              materialCode: comp.material.materialCode,
              name: comp.material.name,
              uom,
              netQuantity: net,
              wastageQuantity: waste,
              grossQuantity: gross,
            });
          }
        }
      }
      visited.delete(verId);
    };

    await walk(bomVersionId, qty, 0);

    // Enrich with read-only Phase 12 material stock availability
    const lines = [];
    for (const item of aggregated.values()) {
      const stock = await prisma.materialStockPosition.findMany({ where: { materialId: item.materialId } });
      const available = round4(stock.reduce((s, p) => s + Number(p.availableQuantity), 0));
      const reserved = round4(stock.reduce((s, p) => s + Number(p.reservedQuantity), 0));
      lines.push({
        ...item,
        availableStock: available,
        reservedStock: reserved,
        indicativeShortage: Math.max(0, round4(item.grossQuantity - available)),
      });
    }
    return { bomVersionId, outputQuantity: qty, requirements: lines };
  }

  private async computeCostTx(tx: Prisma.TransactionClient, bomVersionId: string, outputQuantity: number) {
    const ver = await tx.bOMVersion.findUnique({
      where: { id: bomVersionId },
      include: {
        bom: true,
        components: { include: { material: true } },
      },
    });
    if (!ver) throw makeErr(404, 'BOM_VERSION_NOT_FOUND', 'BOM version not found.');

    let materialCostPaise = 0;
    let wastageCostPaise = 0;
    let hasMissingCosts = false;
    const bomOut = Number(ver.bom.outputQuantity) || 1;
    const scale = outputQuantity / bomOut;

    for (const c of ver.components) {
      const unitCost = c.material.standardCostPaise || c.estimatedUnitCostPaise || 0;
      if (unitCost <= 0) hasMissingCosts = true;
      const net = Number(c.requiredQuantity) * scale;
      const waste = net * (Number(c.wastageAllowancePercent) / 100);
      materialCostPaise += Math.round(net * unitCost);
      wastageCostPaise += Math.round(waste * unitCost);
    }

    let labourCostPaise = 0;
    if (ver.bom.routeId) {
      const stages = await tx.routeStage.findMany({ where: { routeId: ver.bom.routeId } });
      const totalSam = stages.reduce((s, st) => s + Number(st.samMinutes || Number(st.standardHours) * 60), 0);
      labourCostPaise = Math.round(totalSam * LABOUR_RATE_PAISE_PER_MIN * outputQuantity);
    }
    const overheadCostPaise = Math.round(labourCostPaise * OVERHEAD_PERCENT_OF_LABOUR);
    const machineCostPaise = 0;
    const totalCostPaise = materialCostPaise + wastageCostPaise + labourCostPaise + overheadCostPaise + machineCostPaise;

    return {
      materialCostPaise,
      wastageCostPaise,
      labourCostPaise,
      overheadCostPaise,
      machineCostPaise,
      totalCostPaise,
      hasMissingCosts,
    };
  }

  async calculateCostSheet(bomVersionId: string, outputQuantity = 1, saveSnapshot = false) {
    return prisma.$transaction(async (tx) => {
      const cost = await this.computeCostTx(tx, bomVersionId, outputQuantity);
      if (saveSnapshot) {
        await tx.costEstimate.create({
          data: {
            bomVersionId,
            estimatedMaterialCostPaise: cost.materialCostPaise,
            estimatedLaborCostPaise: cost.labourCostPaise,
            estimatedOverheadCostPaise: cost.overheadCostPaise,
            estimatedWastageCostPaise: cost.wastageCostPaise,
            estimatedMachineCostPaise: cost.machineCostPaise,
            totalEstimatedCostPaise: cost.totalCostPaise,
            hasMissingCosts: cost.hasMissingCosts,
            snapshotType: 'CURRENT',
          },
        });
      }
      return { bomVersionId, outputQuantity, ...cost };
    });
  }

  async whereUsed(materialId: string) {
    const direct = await prisma.bOMComponent.findMany({
      where: { materialId },
      include: {
        bomVersion: {
          include: {
            bom: { include: { product: { select: { id: true, name: true, slug: true } } } },
          },
        },
      },
    });
    return direct.map((c) => ({
      componentId: c.id,
      bomId: c.bomVersion.bomId,
      bomCode: c.bomVersion.bom.bomCode,
      bomName: c.bomVersion.bom.name,
      productId: c.bomVersion.bom.productId,
      productName: c.bomVersion.bom.product.name,
      versionNumber: c.bomVersion.versionNumber,
      versionStatus: c.bomVersion.status,
      requiredQuantity: Number(c.requiredQuantity),
      uom: c.uom,
    }));
  }

  // --- Material Substitutions ---
  async listSubstitutions() {
    const items = await prisma.materialSubstitution.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        originalMaterial: { select: { materialCode: true, name: true, uom: true } },
        substituteMaterial: { select: { materialCode: true, name: true, uom: true } },
      },
    });
    return items.map((s) => ({ ...s, conversionRatio: Number(s.conversionRatio) }));
  }

  async createSubstitution(data: any) {
    if (data.originalMaterialId === data.substituteMaterialId) {
      throw makeErr(400, 'SAME_MATERIAL_SUBSTITUTION', 'Original and substitute materials must be different.');
    }
    return prisma.materialSubstitution.create({
      data: {
        originalMaterialId: data.originalMaterialId,
        substituteMaterialId: data.substituteMaterialId,
        bomComponentId: data.bomComponentId ?? null,
        productId: data.productId ?? null,
        conversionRatio: round4(data.conversionRatio ?? 1),
        colorCompatible: data.colorCompatible ?? true,
        widthCompatible: data.widthCompatible ?? true,
        approvalStatus: 'PENDING',
        effectiveFrom: data.effectiveFrom ? new Date(data.effectiveFrom) : new Date(),
        effectiveTo: data.effectiveTo ? new Date(data.effectiveTo) : null,
        reason: data.reason,
      },
    });
  }

  async approveSubstitution(id: string, workerId: string) {
    return prisma.materialSubstitution.update({
      where: { id },
      data: { approvalStatus: 'APPROVED', approvedByWorkerId: workerId },
    });
  }

  // --- Engineering Change Requests ---
  async listEcrs() {
    return prisma.engineeringChangeRequest.findMany({ orderBy: { createdAt: 'desc' }, take: 50 });
  }

  async createEcr(data: any, workerId: string) {
    return prisma.engineeringChangeRequest.create({
      data: {
        ecrNumber: `ECR-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
        productId: data.productId,
        bomId: data.bomId ?? null,
        currentVersionId: data.currentVersionId ?? null,
        title: data.title,
        reason: data.reason,
        proposedChangesJson: data.proposedChangesJson ?? {},
        impactSummary: data.impactSummary ?? null,
        targetEffectiveDate: data.targetEffectiveDate ? new Date(data.targetEffectiveDate) : null,
        requestedByWorkerId: workerId,
        status: 'SUBMITTED',
      },
    });
  }

  async executeEcr(ecrId: string, idempotencyKey: string, workerId: string) {
    return prisma.$transaction(async (tx) => {
      const existingIdem = await tx.engineeringChangeRequest.findUnique({ where: { idempotencyKey } });
      if (existingIdem) return existingIdem;

      const rows = await tx.$queryRaw<Array<any>>`
        SELECT * FROM engineering_change_requests WHERE id = ${ecrId} FOR UPDATE
      `;
      const ecr = rows[0];
      if (!ecr) throw makeErr(404, 'ECR_NOT_FOUND', 'Engineering change request not found.');
      if (ecr.status === 'EXECUTED') {
        return tx.engineeringChangeRequest.findUniqueOrThrow({ where: { id: ecr.id } });
      }

      let executedVersionId = ecr.executed_version_id;
      if (ecr.bom_id && !executedVersionId) {
        const rev = await this.createRevision(ecr.bom_id, `ECR ${ecr.ecr_number}: ${ecr.title}`);
        executedVersionId = rev.id;
      }

      return tx.engineeringChangeRequest.update({
        where: { id: ecr.id },
        data: {
          status: 'EXECUTED',
          reviewedByWorkerId: workerId,
          executedVersionId,
          idempotencyKey,
        },
      });
    });
  }

  // --- Manufacturing Routes (DAG Validated) ---
  async listRoutes() {
    const routes = await prisma.manufacturingRoute.findMany({
      orderBy: { routeCode: 'asc' },
      include: { stages: { orderBy: { stageNumber: 'asc' } } },
    });
    return routes.map((r) => ({
      ...r,
      stages: r.stages.map((s) => ({
        ...s,
        standardHours: Number(s.standardHours),
        samMinutes: Number(s.samMinutes),
        setupMinutes: Number(s.setupMinutes),
      })),
    }));
  }

  async createRoute(data: any) {
    const stageNums = new Set(data.stages.map((s: any) => s.stageNumber));
    const adj = new Map<number, number>();
    for (const s of data.stages) {
      if (s.dependsOnStage !== undefined && s.dependsOnStage !== null) {
        if (!stageNums.has(s.dependsOnStage)) {
          throw makeErr(400, 'INVALID_ROUTE_DEPENDENCY', `Stage ${s.stageNumber} depends on missing stage ${s.dependsOnStage}.`);
        }
        if (s.dependsOnStage === s.stageNumber) {
          throw makeErr(409, 'CIRCULAR_ROUTE_DEPENDENCY', `Stage ${s.stageNumber} cannot depend on itself.`);
        }
        adj.set(s.stageNumber, s.dependsOnStage);
      }
    }
    // Check cycles in dependsOnStage chain
    for (const start of stageNums) {
      const seen = new Set<number>();
      let cur: number | undefined = start as number;
      while (cur !== undefined) {
        if (seen.has(cur)) throw makeErr(409, 'CIRCULAR_ROUTE_DEPENDENCY', 'Circular dependency detected in manufacturing route.');
        seen.add(cur);
        cur = adj.get(cur);
      }
    }

    return prisma.manufacturingRoute.create({
      data: {
        routeCode: data.routeCode,
        name: data.name,
        category: data.category,
        description: data.description ?? null,
        status: 'DRAFT',
        stages: {
          create: data.stages.map((s: any) => ({
            stageNumber: s.stageNumber,
            stageName: s.stageName,
            standardHours: s.standardHours,
            samMinutes: s.samMinutes ?? 0,
            setupMinutes: s.setupMinutes ?? 0,
            workCentre: s.workCentre ?? null,
            requiresQc: s.requiresQc ?? false,
            dependsOnStage: s.dependsOnStage ?? null,
            skillRequired: s.skillRequired ?? null,
          })),
        },
      },
      include: { stages: true },
    });
  }

  async approveRoute(routeId: string, workerId: string) {
    return prisma.manufacturingRoute.update({
      where: { id: routeId },
      data: { status: 'APPROVED', approvedByWorkerId: workerId, approvedAt: new Date() },
    });
  }

  // --- Technical Packs ---
  async listTechnicalPacks() {
    return prisma.technicalPack.findMany({ orderBy: { createdAt: 'desc' }, take: 50 });
  }

  async createTechnicalPack(data: any) {
    return prisma.technicalPack.create({
      data: {
        packCode: data.packCode,
        productId: data.productId,
        bomVersionId: data.bomVersionId ?? null,
        routeId: data.routeId ?? null,
        garmentDescription: data.garmentDescription ?? null,
        constructionDetails: data.constructionDetails ?? null,
        stitchingInstructions: data.stitchingInstructions ?? null,
        finishingInstructions: data.finishingInstructions ?? null,
        packagingInstructions: data.packagingInstructions ?? null,
        measurementsJson: data.measurementsJson ?? undefined,
        attachmentsJson: data.attachmentsJson ?? undefined,
        status: 'DRAFT',
      },
    });
  }

  async approveTechnicalPack(id: string, workerId: string) {
    return prisma.technicalPack.update({
      where: { id },
      data: { status: 'APPROVED', approvedByWorkerId: workerId, approvedAt: new Date() },
    });
  }

  // --- Production Readiness & Phase 14/15 Integration Contracts ---
  async checkReadiness(productId: string) {
    const [boms, techPacks] = await Promise.all([
      prisma.bOM.findMany({
        where: { productId },
        include: {
          versions: {
            where: { status: 'APPROVED' },
            orderBy: { versionNumber: 'desc' },
            take: 1,
            include: { components: { include: { material: true } } },
          },
        },
      }),
      prisma.technicalPack.findMany({ where: { productId } }),
    ]);

    const approvedBom = boms.find((b) => b.versions.length > 0);
    const approvedVer = approvedBom?.versions[0] ?? null;
    const hasInactiveMaterial = approvedVer ? approvedVer.components.some((c) => !c.material.isActive) : false;
    const hasRoute = Boolean(approvedBom?.routeId);
    const hasTechPack = techPacks.some((tp) => tp.status === 'APPROVED');

    let readinessStatus = 'ENGINEERING_INCOMPLETE';
    if (approvedVer && !hasInactiveMaterial) {
      readinessStatus = 'ENGINEERING_READY';
    } else if (boms.length > 0) {
      readinessStatus = 'AWAITING_APPROVAL';
    }

    return {
      productId,
      readinessStatus,
      hasApprovedBom: Boolean(approvedVer),
      approvedBomVersionId: approvedVer?.id ?? null,
      hasInactiveMaterial,
      hasRoute,
      hasApprovedTechPack: hasTechPack,
    };
  }
}

export const engineeringService = new EngineeringService();
