import { prisma } from '../../lib/prisma';
import { recordAuditEvent } from '../../lib/audit';
import { randomUUID } from 'crypto';
import type {
  InventoryOverviewDTO,
  InventoryPoolType,
  PoolReallocationRequestDTO,
  SkuInventoryDetailDTO,
  StockMovementDTO,
  StockPositionRowDTO,
} from '@riverridge/shared-types';

export function makeDomainError(message: string, statusCode: number, code: string): Error {
  const err = new Error(message);
  (err as unknown as { statusCode: number; code: string }).statusCode = statusCode;
  (err as unknown as { statusCode: number; code: string }).code = code;
  return err;
}

export class InventoryCoreService {
  /**
   * Ensure a StockPosition row exists for (warehouseId, variantId, pool) and lock it FOR UPDATE.
   */
  async lockOrCreateStockPosition(
    tx: any,
    warehouseId: string,
    variantId: string,
    pool: InventoryPoolType
  ): Promise<{
    id: string;
    warehouse_id: string;
    variant_id: string;
    pool: InventoryPoolType;
    saleable_on_hand: number;
    reserved: number;
    committed: number;
    available: number;
    quarantined: number;
    damaged: number;
    rejected: number;
    in_transit: number;
    low_stock_threshold: number;
    storage_zone_id: string | null;
    version: number;
  }> {
    // Upsert row if missing (e.g. newly added warehouse)
    await tx.$executeRaw`
      INSERT INTO stock_positions (
        id, warehouse_id, variant_id, pool,
        saleable_on_hand, reserved, committed, available,
        quarantined, damaged, rejected, in_transit, low_stock_threshold, version,
        created_at, updated_at
      )
      VALUES (
        ${randomUUID()}, ${warehouseId}, ${variantId}, ${pool}::"InventoryPool",
        0, 0, 0, 0,
        0, 0, 0, 0, 10, 0,
        NOW(), NOW()
      )
      ON CONFLICT (warehouse_id, variant_id, pool) DO NOTHING
    `;

    const rows = (await tx.$queryRaw`
      SELECT id, warehouse_id, variant_id, pool::text as pool,
             saleable_on_hand, reserved, committed, available,
             quarantined, damaged, rejected, in_transit, low_stock_threshold, storage_zone_id, version
      FROM stock_positions
      WHERE warehouse_id = ${warehouseId}
        AND variant_id = ${variantId}
        AND pool::text = ${pool}
      FOR UPDATE
    `) as any[];

    if (rows.length === 0) {
      throw makeDomainError('Stock position not found.', 404, 'ERR_STOCK_POSITION_NOT_FOUND');
    }
    return rows[0];
  }

  /**
   * Write an immutable StockMovement ledger entry.
   */
  async recordMovement(
    tx: any,
    input: {
      movementType: string;
      variantId: string;
      quantity: number;
      sourceWarehouseId?: string | null;
      destWarehouseId?: string | null;
      sourceStorageZoneId?: string | null;
      destStorageZoneId?: string | null;
      sourcePool?: InventoryPoolType | null;
      destPool?: InventoryPoolType | null;
      batchId?: string | null;
      referenceType?: string | null;
      referenceId?: string | null;
      correlationId?: string | null;
      reversedMovementId?: string | null;
      qualityStatusBefore?: string | null;
      qualityStatusAfter?: string | null;
      actorWorkerId?: string | null;
      reason?: string | null;
      idempotencyKey?: string | null;
    }
  ) {
    const movementNumber = `MOV-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 8).toUpperCase()}`;
    return tx.stockMovement.create({
      data: {
        movementNumber,
        movementType: input.movementType as any,
        variantId: input.variantId,
        quantity: input.quantity,
        sourceWarehouseId: input.sourceWarehouseId ?? null,
        destWarehouseId: input.destWarehouseId ?? null,
        sourceStorageZoneId: input.sourceStorageZoneId ?? null,
        destStorageZoneId: input.destStorageZoneId ?? null,
        sourcePool: (input.sourcePool as any) ?? null,
        destPool: (input.destPool as any) ?? null,
        batchId: input.batchId ?? null,
        referenceType: input.referenceType ?? null,
        referenceId: input.referenceId ?? null,
        correlationId: input.correlationId ?? null,
        reversedMovementId: input.reversedMovementId ?? null,
        qualityStatusBefore: input.qualityStatusBefore ?? null,
        qualityStatusAfter: input.qualityStatusAfter ?? null,
        actorWorkerId: input.actorWorkerId ?? null,
        reason: input.reason ?? null,
        idempotencyKey: input.idempotencyKey ?? null,
      },
    });
  }

  /**
   * Canonical Inventory Overview across all pools and warehouses.
   */
  async getOverview(): Promise<InventoryOverviewDTO> {
    const [poolAgg, whAgg, warehouses, lowCount, oosCount, pendingTransfers, pendingAdjustments, activeCounts] =
      await Promise.all([
        prisma.stockPosition.groupBy({
          by: ['pool'],
          _sum: {
            saleableOnHand: true,
            reserved: true,
            committed: true,
            available: true,
            quarantined: true,
            damaged: true,
            rejected: true,
            inTransit: true,
          },
        }),
        prisma.stockPosition.groupBy({
          by: ['warehouseId'],
          _sum: {
            saleableOnHand: true,
            reserved: true,
            committed: true,
            available: true,
            quarantined: true,
            damaged: true,
            rejected: true,
            inTransit: true,
          },
        }),
        prisma.warehouse.findMany({ orderBy: { code: 'asc' } }),
        prisma.$queryRaw<Array<{ cnt: string }>>`
          SELECT COUNT(*)::text as cnt FROM stock_positions WHERE available > 0 AND available <= low_stock_threshold
        `,
        prisma.$queryRaw<Array<{ cnt: string }>>`
          SELECT COUNT(*)::text as cnt FROM stock_positions WHERE available = 0
        `,
        prisma.stockTransfer.count({
          where: { status: { in: ['DRAFT', 'REQUESTED', 'APPROVED', 'DISPATCHED', 'IN_TRANSIT', 'PARTIALLY_RECEIVED'] } },
        }),
        prisma.stockAdjustment.count({ where: { status: 'PENDING_APPROVAL' } }),
        prisma.stockCount.count({ where: { status: { in: ['DRAFT', 'IN_PROGRESS', 'SUBMITTED'] } } }),
      ]);

    const poolOrder: InventoryPoolType[] = ['ONLINE', 'WHOLESALE', 'SHARED'];
    const pools = poolOrder.map((pool) => {
      const found = poolAgg.find((p) => p.pool === pool);
      return {
        pool,
        saleableOnHand: found?._sum.saleableOnHand ?? 0,
        reserved: found?._sum.reserved ?? 0,
        committed: found?._sum.committed ?? 0,
        available: found?._sum.available ?? 0,
        quarantined: found?._sum.quarantined ?? 0,
        damaged: found?._sum.damaged ?? 0,
        rejected: found?._sum.rejected ?? 0,
        inTransit: found?._sum.inTransit ?? 0,
      };
    });

    const totalSaleableOnHand = pools.reduce((s, p) => s + p.saleableOnHand, 0);
    const totalReserved = pools.reduce((s, p) => s + p.reserved, 0);
    const totalCommitted = pools.reduce((s, p) => s + p.committed, 0);
    const totalAvailable = pools.reduce((s, p) => s + p.available, 0);
    const totalQuarantined = pools.reduce((s, p) => s + p.quarantined, 0);
    const totalDamaged = pools.reduce((s, p) => s + p.damaged, 0);
    const totalRejected = pools.reduce((s, p) => s + p.rejected, 0);
    const totalInTransit = pools.reduce((s, p) => s + p.inTransit, 0);
    const totalPhysicalOnHand = totalSaleableOnHand + totalQuarantined + totalDamaged + totalRejected;

    const onlineAvail = pools.find((p) => p.pool === 'ONLINE')?.available ?? 0;
    const wholesaleAvail = pools.find((p) => p.pool === 'WHOLESALE')?.available ?? 0;
    const sharedAvail = pools.find((p) => p.pool === 'SHARED')?.available ?? 0;

    const whRows = warehouses.map((wh) => {
      const found = whAgg.find((w) => w.warehouseId === wh.id);
      const q = found?._sum.quarantined ?? 0;
      const d = found?._sum.damaged ?? 0;
      const r = found?._sum.rejected ?? 0;
      return {
        warehouseId: wh.id,
        code: wh.code,
        name: wh.name,
        warehouseType: wh.warehouseType,
        saleableOnHand: found?._sum.saleableOnHand ?? 0,
        available: found?._sum.available ?? 0,
        reserved: found?._sum.reserved ?? 0,
        committed: found?._sum.committed ?? 0,
        nonSaleable: q + d + r,
        inTransit: found?._sum.inTransit ?? 0,
      };
    });

    return {
      totalPhysicalOnHand,
      totalSaleableOnHand,
      totalAvailable,
      totalReserved,
      totalCommitted,
      totalQuarantined,
      totalDamaged,
      totalRejected,
      totalInTransit,
      storefrontSellableTotal: onlineAvail + sharedAvail,
      wholesaleSellableTotal: wholesaleAvail + sharedAvail,
      lowStockSkuCount: Number(lowCount[0]?.cnt ?? 0),
      outOfStockSkuCount: Number(oosCount[0]?.cnt ?? 0),
      pendingTransferCount: pendingTransfers,
      pendingAdjustmentCount: pendingAdjustments,
      activeCountSessions: activeCounts,
      pools,
      warehouses: whRows,
    };
  }

  /**
   * Server-paginated, filterable Finished Goods Stock Table.
   */
  async listStockPositions(params: {
    page?: number;
    pageSize?: number;
    search?: string;
    warehouseId?: string;
    pool?: InventoryPoolType;
    stockState?: 'ALL' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'NON_SALEABLE' | 'IN_TRANSIT';
  }) {
    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 25));

    const where: any = {};
    if (params.warehouseId) where.warehouseId = params.warehouseId;
    if (params.pool) where.pool = params.pool;
    if (params.search && params.search.trim().length > 0) {
      const q = params.search.trim();
      where.variant = {
        OR: [
          { sku: { contains: q, mode: 'insensitive' } },
          { barcode: { contains: q, mode: 'insensitive' } },
          { product: { name: { contains: q, mode: 'insensitive' } } },
          { product: { productCode: { contains: q, mode: 'insensitive' } } },
        ],
      };
    }
    if (params.stockState === 'OUT_OF_STOCK') {
      where.available = 0;
    } else if (params.stockState === 'NON_SALEABLE') {
      where.OR = [{ quarantined: { gt: 0 } }, { damaged: { gt: 0 } }, { rejected: { gt: 0 } }];
    } else if (params.stockState === 'IN_TRANSIT') {
      where.inTransit = { gt: 0 };
    } else if (params.stockState === 'LOW_STOCK') {
      where.available = { gt: 0, lte: 10 };
    }

    const [total, rows] = await Promise.all([
      prisma.stockPosition.count({ where }),
      prisma.stockPosition.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: [{ variant: { sku: 'asc' } }, { warehouse: { code: 'asc' } }, { pool: 'asc' }],
        include: {
          warehouse: true,
          storageZone: true,
          variant: {
            include: { product: true },
          },
        },
      }),
    ]);

    const items: StockPositionRowDTO[] = rows.map((r) => ({
      stockId: r.id,
      warehouseId: r.warehouseId,
      warehouseCode: r.warehouse.code,
      warehouseName: r.warehouse.name,
      storageZoneId: r.storageZoneId,
      storageZoneCode: r.storageZone?.code ?? null,
      variantId: r.variantId,
      productId: r.variant.productId,
      productCode: r.variant.product.productCode ?? '',
      productName: r.variant.product.name,
      sku: r.variant.sku,
      color: r.variant.color,
      colorHex: r.variant.colorHex,
      size: r.variant.size,
      barcode: r.variant.barcode,
      pool: r.pool as InventoryPoolType,
      physicalOnHand: r.saleableOnHand + r.quarantined + r.damaged + r.rejected,
      saleableOnHand: r.saleableOnHand,
      reserved: r.reserved,
      committed: r.committed,
      available: r.available,
      quarantined: r.quarantined,
      damaged: r.damaged,
      rejected: r.rejected,
      inTransit: r.inTransit,
      lowStockThreshold: r.lowStockThreshold,
      isLowStock: r.available > 0 && r.available <= r.lowStockThreshold,
      isOutOfStock: r.available === 0,
      updatedAt: r.updatedAt.toISOString(),
    }));

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  /**
   * Detailed SKU Stock View (by stockId or variantId).
   */
  async getSkuDetail(stockOrVariantId: string): Promise<SkuInventoryDetailDTO> {
    let variantId = stockOrVariantId;
    const byStock = await prisma.stockPosition.findUnique({
      where: { id: stockOrVariantId },
      select: { variantId: true },
    });
    if (byStock) {
      variantId = byStock.variantId;
    }

    const variant = await prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: true },
    });
    if (!variant) {
      throw makeDomainError('SKU variant not found.', 404, 'ERR_VARIANT_NOT_FOUND');
    }

    const [positions, batchBalances, reservations, movements] = await Promise.all([
      prisma.stockPosition.findMany({
        where: { variantId },
        orderBy: [{ warehouse: { code: 'asc' } }, { pool: 'asc' }],
        include: { warehouse: true, storageZone: true },
      }),
      prisma.stockBatchBalance.findMany({
        where: { variantId, quantity: { gt: 0 } },
        include: { warehouse: true, storageZone: true, batch: true },
      }),
      prisma.stockReservation.findMany({
        where: { variantId, status: { in: ['PENDING', 'COMMITTED'] } },
        orderBy: { createdAt: 'desc' },
        take: 25,
        include: { warehouse: true },
      }),
      prisma.stockMovement.findMany({
        where: { variantId },
        orderBy: { createdAt: 'desc' },
        take: 30,
        include: { sourceWarehouse: true, destWarehouse: true, batch: true },
      }),
    ]);

    const mappedPositions: StockPositionRowDTO[] = positions.map((r) => ({
      stockId: r.id,
      warehouseId: r.warehouseId,
      warehouseCode: r.warehouse.code,
      warehouseName: r.warehouse.name,
      storageZoneId: r.storageZoneId,
      storageZoneCode: r.storageZone?.code ?? null,
      variantId: r.variantId,
      productId: variant.productId,
      productCode: variant.product.productCode ?? '',
      productName: variant.product.name,
      sku: variant.sku,
      color: variant.color,
      colorHex: variant.colorHex,
      size: variant.size,
      barcode: variant.barcode,
      pool: r.pool as InventoryPoolType,
      physicalOnHand: r.saleableOnHand + r.quarantined + r.damaged + r.rejected,
      saleableOnHand: r.saleableOnHand,
      reserved: r.reserved,
      committed: r.committed,
      available: r.available,
      quarantined: r.quarantined,
      damaged: r.damaged,
      rejected: r.rejected,
      inTransit: r.inTransit,
      lowStockThreshold: r.lowStockThreshold,
      isLowStock: r.available > 0 && r.available <= r.lowStockThreshold,
      isOutOfStock: r.available === 0,
      updatedAt: r.updatedAt.toISOString(),
    }));

    const saleableOnHand = mappedPositions.reduce((s, p) => s + p.saleableOnHand, 0);
    const reserved = mappedPositions.reduce((s, p) => s + p.reserved, 0);
    const committed = mappedPositions.reduce((s, p) => s + p.committed, 0);
    const available = mappedPositions.reduce((s, p) => s + p.available, 0);
    const quarantined = mappedPositions.reduce((s, p) => s + p.quarantined, 0);
    const damaged = mappedPositions.reduce((s, p) => s + p.damaged, 0);
    const rejected = mappedPositions.reduce((s, p) => s + p.rejected, 0);
    const inTransit = mappedPositions.reduce((s, p) => s + p.inTransit, 0);
    const onlineAvail = mappedPositions.filter((p) => p.pool === 'ONLINE').reduce((s, p) => s + p.available, 0);
    const wholesaleAvail = mappedPositions.filter((p) => p.pool === 'WHOLESALE').reduce((s, p) => s + p.available, 0);
    const sharedAvail = mappedPositions.filter((p) => p.pool === 'SHARED').reduce((s, p) => s + p.available, 0);

    return {
      variantId: variant.id,
      productId: variant.productId,
      productCode: variant.product.productCode ?? '',
      productName: variant.product.name,
      sku: variant.sku,
      color: variant.color,
      colorHex: variant.colorHex,
      size: variant.size,
      barcode: variant.barcode,
      retailPriceInr: `₹${(variant.retailPricePaise / 100).toLocaleString('en-IN')}`,
      wholesalePriceInr: `₹${(variant.wholesalePricePaise / 100).toLocaleString('en-IN')}`,
      totals: {
        physicalOnHand: saleableOnHand + quarantined + damaged + rejected,
        saleableOnHand,
        reserved,
        committed,
        available,
        quarantined,
        damaged,
        rejected,
        inTransit,
        storefrontVisibleAvailable: onlineAvail + sharedAvail,
        wholesaleVisibleAvailable: wholesaleAvail + sharedAvail,
      },
      positions: mappedPositions,
      batchBalances: batchBalances.map((b) => ({
        id: b.id,
        warehouseId: b.warehouseId,
        warehouseCode: b.warehouse.code,
        storageZoneId: b.storageZoneId,
        storageZoneCode: b.storageZone?.code ?? null,
        batchId: b.batchId,
        batchCode: b.batch?.batchCode ?? null,
        pool: b.pool as InventoryPoolType,
        qualityStatus: b.qualityStatus,
        quantity: b.quantity,
      })),
      activeReservations: reservations.map((res) => ({
        id: res.id,
        reservationNumber: res.reservationNumber,
        warehouseCode: res.warehouse.code,
        pool: res.pool as InventoryPoolType,
        quantity: res.quantity,
        status: res.status,
        expiresAt: res.expiresAt.toISOString(),
        checkoutSessionId: res.checkoutSessionId,
      })),
      recentMovements: movements.map((m) => ({
        id: m.id,
        movementNumber: m.movementNumber,
        movementType: m.movementType,
        sourceWarehouseId: m.sourceWarehouseId,
        sourceWarehouseCode: m.sourceWarehouse?.code ?? null,
        destWarehouseId: m.destWarehouseId,
        destWarehouseCode: m.destWarehouse?.code ?? null,
        variantId: m.variantId,
        sku: variant.sku,
        productName: variant.product.name,
        batchId: m.batchId,
        batchCode: m.batch?.batchCode ?? null,
        sourcePool: (m.sourcePool as InventoryPoolType) ?? null,
        destPool: (m.destPool as InventoryPoolType) ?? null,
        quantity: m.quantity,
        referenceType: m.referenceType,
        referenceId: m.referenceId,
        correlationId: m.correlationId,
        reversedMovementId: m.reversedMovementId,
        qualityStatusBefore: m.qualityStatusBefore,
        qualityStatusAfter: m.qualityStatusAfter,
        actorWorkerId: m.actorWorkerId,
        reason: m.reason,
        createdAt: m.createdAt.toISOString(),
      })),
    };
  }

  /**
   * Inter-Pool Stock Transfer / Reallocation (same warehouse, e.g. SHARED <-> ONLINE <-> WHOLESALE).
   * Strictly protects reserved & committed stock: only `available` can move.
   */
  async transferBetweenPools(
    workerId: string,
    input: {
      warehouseId: string;
      variantId: string;
      sourcePool: InventoryPoolType;
      destPool: InventoryPoolType;
      quantity: number;
      reason: string;
      idempotencyKey?: string;
      requireApproval?: boolean;
    }
  ) {
    if (input.sourcePool === input.destPool) {
      throw makeDomainError('Source and destination pools must differ.', 400, 'ERR_SAME_POOL');
    }
    if (input.quantity <= 0) {
      throw makeDomainError('Transfer quantity must be positive.', 400, 'ERR_INVALID_QUANTITY');
    }

    if (input.requireApproval) {
      if (input.idempotencyKey) {
        const existing = await prisma.poolReallocationRequest.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
        });
        if (existing) return { mode: 'APPROVAL_REQUEST', request: existing };
      }

      const reqNumber = `PRL-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 6).toUpperCase()}`;
      const created = await prisma.poolReallocationRequest.create({
        data: {
          requestNumber: reqNumber,
          warehouseId: input.warehouseId,
          variantId: input.variantId,
          sourcePool: input.sourcePool,
          destPool: input.destPool,
          quantity: input.quantity,
          reason: input.reason,
          status: 'PENDING_APPROVAL',
          requestedByWorkerId: workerId,
          idempotencyKey: input.idempotencyKey ?? null,
        },
      });
      await recordAuditEvent({
        actorType: 'WORKER',
        actorId: workerId,
        action: 'POOL_REALLOCATION_REQUESTED',
        resourceType: 'PoolReallocationRequest',
        resourceId: created.id,
        details: { requestNumber: created.requestNumber, ...input },
      });
      return { mode: 'APPROVAL_REQUEST', request: created };
    }

    return this.executePoolTransferTx(workerId, input);
  }

  async executePoolTransferTx(
    workerId: string,
    input: {
      warehouseId: string;
      variantId: string;
      sourcePool: InventoryPoolType;
      destPool: InventoryPoolType;
      quantity: number;
      reason: string;
      idempotencyKey?: string;
      referenceType?: string;
      referenceId?: string;
    },
    txClient?: any
  ) {
    const runner = async (tx: any) => {
      if (input.idempotencyKey) {
        const existingMov = await tx.stockMovement.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
        });
        if (existingMov) {
          return { mode: 'APPLIED', movement: existingMov, idempotentReplay: true };
        }
      }

      // Deterministic lock order on pool name ASC
      const orderedPools = [input.sourcePool, input.destPool].sort();
      const lockedMap = new Map<InventoryPoolType, Awaited<ReturnType<InventoryCoreService['lockOrCreateStockPosition']>>>();
      for (const p of orderedPools) {
        lockedMap.set(p, await this.lockOrCreateStockPosition(tx, input.warehouseId, input.variantId, p));
      }

      const src = lockedMap.get(input.sourcePool)!;
      const dst = lockedMap.get(input.destPool)!;

      if (src.available < input.quantity) {
        throw makeDomainError(
          `Insufficient available stock in ${input.sourcePool} pool. Available: ${src.available}, Requested: ${input.quantity}`,
          409,
          'ERR_INSUFFICIENT_AVAILABLE_STOCK'
        );
      }

      await tx.$executeRaw`
        UPDATE stock_positions
        SET saleable_on_hand = saleable_on_hand - ${input.quantity},
            available = available - ${input.quantity},
            version = version + 1,
            updated_at = NOW()
        WHERE id = ${src.id} AND available >= ${input.quantity}
      `;

      await tx.$executeRaw`
        UPDATE stock_positions
        SET saleable_on_hand = saleable_on_hand + ${input.quantity},
            available = available + ${input.quantity},
            version = version + 1,
            updated_at = NOW()
        WHERE id = ${dst.id}
      `;

      const movement = await this.recordMovement(tx, {
        movementType: 'INTER_POOL_TRANSFER',
        variantId: input.variantId,
        quantity: input.quantity,
        sourceWarehouseId: input.warehouseId,
        destWarehouseId: input.warehouseId,
        sourcePool: input.sourcePool,
        destPool: input.destPool,
        referenceType: input.referenceType ?? 'POOL_TRANSFER',
        referenceId: input.referenceId ?? `${input.warehouseId}:${input.variantId}`,
        actorWorkerId: workerId,
        reason: input.reason,
        idempotencyKey: input.idempotencyKey ?? null,
      });

      await recordAuditEvent({
        actorType: 'WORKER',
        actorId: workerId,
        action: 'INVENTORY_POOL_TRANSFERRED',
        resourceType: 'StockPosition',
        resourceId: src.id,
        details: {
          warehouseId: input.warehouseId,
          variantId: input.variantId,
          sourcePool: input.sourcePool,
          destPool: input.destPool,
          quantity: input.quantity,
          movementId: movement.id,
        },
      });

      return { mode: 'APPLIED', movement, idempotentReplay: false };
    };

    if (txClient) return runner(txClient);
    return prisma.$transaction(runner, { timeout: 10000 });
  }

  async listPoolReallocations(status?: string): Promise<PoolReallocationRequestDTO[]> {
    const rows = await prisma.poolReallocationRequest.findMany({
      where: status ? { status: status as any } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        warehouse: true,
        variant: { include: { product: true } },
        requestedBy: true,
        approvedBy: true,
      },
    });
    return rows.map((r) => ({
      id: r.id,
      requestNumber: r.requestNumber,
      warehouseId: r.warehouseId,
      warehouseCode: r.warehouse.code,
      variantId: r.variantId,
      sku: r.variant.sku,
      productName: r.variant.product.name,
      sourcePool: r.sourcePool as InventoryPoolType,
      destPool: r.destPool as InventoryPoolType,
      quantity: r.quantity,
      reason: r.reason,
      status: r.status,
      requestedByName: r.requestedBy.fullName,
      approvedByName: r.approvedBy?.fullName ?? null,
      rejectionReason: r.rejectionReason,
      createdAt: r.createdAt.toISOString(),
      approvedAt: r.approvedAt?.toISOString() ?? null,
    }));
  }

  async approvePoolReallocation(workerId: string, requestId: string) {
    return prisma.$transaction(async (tx) => {
      const req = await tx.poolReallocationRequest.findUnique({ where: { id: requestId } });
      if (!req) throw makeDomainError('Pool reallocation request not found.', 404, 'ERR_REALLOC_NOT_FOUND');
      if (req.status !== 'PENDING_APPROVAL') {
        throw makeDomainError(`Cannot approve request in status ${req.status}.`, 409, 'ERR_INVALID_STATE');
      }

      await this.executePoolTransferTx(
        workerId,
        {
          warehouseId: req.warehouseId,
          variantId: req.variantId,
          sourcePool: req.sourcePool as InventoryPoolType,
          destPool: req.destPool as InventoryPoolType,
          quantity: req.quantity,
          reason: req.reason,
          referenceType: 'POOL_REALLOCATION_REQUEST',
          referenceId: req.id,
        },
        tx
      );

      return tx.poolReallocationRequest.update({
        where: { id: requestId },
        data: {
          status: 'APPLIED',
          approvedByWorkerId: workerId,
          approvedAt: new Date(),
        },
      });
    });
  }

  async rejectPoolReallocation(workerId: string, requestId: string, rejectionReason: string) {
    const req = await prisma.poolReallocationRequest.findUnique({ where: { id: requestId } });
    if (!req) throw makeDomainError('Pool reallocation request not found.', 404, 'ERR_REALLOC_NOT_FOUND');
    if (req.status !== 'PENDING_APPROVAL') {
      throw makeDomainError(`Cannot reject request in status ${req.status}.`, 409, 'ERR_INVALID_STATE');
    }
    return prisma.poolReallocationRequest.update({
      where: { id: requestId },
      data: {
        status: 'REJECTED',
        approvedByWorkerId: workerId,
        rejectionReason,
        approvedAt: new Date(),
      },
    });
  }

  async updateThreshold(
    workerId: string,
    stockId: string,
    input: { lowStockThreshold: number; storageZoneId?: string | null }
  ) {
    const updated = await prisma.stockPosition.update({
      where: { id: stockId },
      data: {
        lowStockThreshold: input.lowStockThreshold,
        ...(input.storageZoneId !== undefined ? { storageZoneId: input.storageZoneId } : {}),
      },
    });
    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'STOCK_THRESHOLD_UPDATED',
      resourceType: 'StockPosition',
      resourceId: stockId,
      details: input,
    });
    return updated;
  }

  async listMovements(params: {
    page?: number;
    pageSize?: number;
    variantId?: string;
    warehouseId?: string;
    movementType?: string;
    search?: string;
  }) {
    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 30));
    const where: any = {};
    if (params.variantId) where.variantId = params.variantId;
    if (params.movementType) where.movementType = params.movementType;
    if (params.warehouseId) {
      where.OR = [{ sourceWarehouseId: params.warehouseId }, { destWarehouseId: params.warehouseId }];
    }
    if (params.search?.trim()) {
      const q = params.search.trim();
      where.AND = [
        {
          OR: [
            { movementNumber: { contains: q, mode: 'insensitive' } },
            { reason: { contains: q, mode: 'insensitive' } },
            { variant: { sku: { contains: q, mode: 'insensitive' } } },
          ],
        },
      ];
    }

    const [total, rows] = await Promise.all([
      prisma.stockMovement.count({ where }),
      prisma.stockMovement.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: {
          sourceWarehouse: true,
          destWarehouse: true,
          variant: { include: { product: true } },
          batch: true,
        },
      }),
    ]);

    const items: StockMovementDTO[] = rows.map((m) => ({
      id: m.id,
      movementNumber: m.movementNumber,
      movementType: m.movementType,
      sourceWarehouseId: m.sourceWarehouseId,
      sourceWarehouseCode: m.sourceWarehouse?.code ?? null,
      destWarehouseId: m.destWarehouseId,
      destWarehouseCode: m.destWarehouse?.code ?? null,
      variantId: m.variantId,
      sku: m.variant.sku,
      productName: m.variant.product.name,
      batchId: m.batchId,
      batchCode: m.batch?.batchCode ?? null,
      sourcePool: (m.sourcePool as InventoryPoolType) ?? null,
      destPool: (m.destPool as InventoryPoolType) ?? null,
      quantity: m.quantity,
      referenceType: m.referenceType,
      referenceId: m.referenceId,
      correlationId: m.correlationId,
      reversedMovementId: m.reversedMovementId,
      qualityStatusBefore: m.qualityStatusBefore,
      qualityStatusAfter: m.qualityStatusAfter,
      actorWorkerId: m.actorWorkerId,
      reason: m.reason,
      createdAt: m.createdAt.toISOString(),
    }));

    return { items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
  }

  async listReservations(status?: string) {
    const rows = await prisma.stockReservation.findMany({
      where: status ? { status: status as any } : { status: { in: ['PENDING', 'COMMITTED'] } },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        warehouse: true,
        variant: { include: { product: true } },
        order: { select: { orderNumber: true, orderStatus: true } },
      },
    });
    return rows.map((r) => ({
      id: r.id,
      reservationNumber: r.reservationNumber,
      warehouseId: r.warehouseId,
      warehouseCode: r.warehouse.code,
      variantId: r.variantId,
      sku: r.variant.sku,
      productName: r.variant.product.name,
      pool: r.pool,
      quantity: r.quantity,
      status: r.status,
      expiresAt: r.expiresAt.toISOString(),
      checkoutSessionId: r.checkoutSessionId,
      orderNumber: r.order?.orderNumber ?? null,
      orderStatus: r.order?.orderStatus ?? null,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async listAlerts() {
    const [lowStockRows, outOfStockRows, quarantinedRows] = await Promise.all([
      prisma.$queryRaw<
        Array<{
          stock_id: string;
          warehouse_code: string;
          sku: string;
          product_name: string;
          pool: string;
          available: number;
          low_stock_threshold: number;
        }>
      >`
        SELECT sp.id as stock_id, w.code as warehouse_code, pv.sku, p.name as product_name,
               sp.pool::text as pool, sp.available, sp.low_stock_threshold
        FROM stock_positions sp
        JOIN warehouses w ON w.id = sp.warehouse_id
        JOIN product_variants pv ON pv.id = sp.variant_id
        JOIN products p ON p.id = pv.product_id
        WHERE sp.available > 0 AND sp.available <= sp.low_stock_threshold
        ORDER BY sp.available ASC, pv.sku ASC
        LIMIT 100
      `,
      prisma.$queryRaw<
        Array<{
          stock_id: string;
          warehouse_code: string;
          sku: string;
          product_name: string;
          pool: string;
        }>
      >`
        SELECT sp.id as stock_id, w.code as warehouse_code, pv.sku, p.name as product_name,
               sp.pool::text as pool
        FROM stock_positions sp
        JOIN warehouses w ON w.id = sp.warehouse_id
        JOIN product_variants pv ON pv.id = sp.variant_id
        JOIN products p ON p.id = pv.product_id
        WHERE sp.available = 0
        ORDER BY pv.sku ASC
        LIMIT 100
      `,
      prisma.$queryRaw<
        Array<{
          stock_id: string;
          warehouse_code: string;
          sku: string;
          product_name: string;
          pool: string;
          quarantined: number;
          damaged: number;
          rejected: number;
        }>
      >`
        SELECT sp.id as stock_id, w.code as warehouse_code, pv.sku, p.name as product_name,
               sp.pool::text as pool, sp.quarantined, sp.damaged, sp.rejected
        FROM stock_positions sp
        JOIN warehouses w ON w.id = sp.warehouse_id
        JOIN product_variants pv ON pv.id = sp.variant_id
        JOIN products p ON p.id = pv.product_id
        WHERE sp.quarantined > 0 OR sp.damaged > 0 OR sp.rejected > 0
        ORDER BY (sp.quarantined + sp.damaged + sp.rejected) DESC
        LIMIT 100
      `,
    ]);

    return {
      lowStock: lowStockRows,
      outOfStock: outOfStockRows,
      nonSaleable: quarantinedRows,
    };
  }

  async getOperationalReports() {
    const [overview, movementSummary] = await Promise.all([
      this.getOverview(),
      prisma.stockMovement.groupBy({
        by: ['movementType'],
        _count: { id: true },
        _sum: { quantity: true },
      }),
    ]);

    return {
      generatedAt: new Date().toISOString(),
      overview,
      movementSummary: movementSummary.map((m) => ({
        movementType: m.movementType,
        count: m._count.id,
        totalQuantity: m._sum.quantity ?? 0,
      })),
    };
  }

  /**
   * Commit eligible pool stock (e.g., WHOLESALE + SHARED for wholesale orders, or ONLINE + SHARED for exchanges).
   * Atomically increments `committed` and decrements `available` without touching `saleable_on_hand`.
   */
  async commitPoolStockTx(
    tx: any,
    workerId: string,
    input: {
      variantId: string;
      quantity: number;
      preferredPools: InventoryPoolType[];
      referenceType: string;
      referenceId: string;
      reason: string;
    }
  ): Promise<Array<{ warehouseId: string; pool: InventoryPoolType; quantity: number }>> {
    const poolList = input.preferredPools;
    const rows = (await tx.$queryRaw`
      SELECT id, warehouse_id, pool::text as pool, saleable_on_hand, reserved, committed, available
      FROM stock_positions
      WHERE variant_id = ${input.variantId}
        AND pool::text = ANY(${poolList}::text[])
      ORDER BY CASE WHEN pool::text = ${poolList[0]} THEN 1 ELSE 2 END, available DESC, id ASC
      FOR UPDATE
    `) as any[];

    const totalAvail = rows.reduce((s, r) => s + Number(r.available), 0);
    if (totalAvail < input.quantity) {
      throw makeDomainError(
        `Insufficient eligible stock in ${poolList.join('/')} pools for variant ${input.variantId}. Available: ${totalAvail}, Requested: ${input.quantity}`,
        409,
        'ERR_INSUFFICIENT_STOCK'
      );
    }

    let rem = input.quantity;
    const allocations: Array<{ warehouseId: string; pool: InventoryPoolType; quantity: number }> = [];

    for (const r of rows) {
      if (rem <= 0) break;
      if (Number(r.available) <= 0) continue;
      const alloc = Math.min(rem, Number(r.available));

      await tx.$executeRaw`
        UPDATE stock_positions
        SET committed = committed + ${alloc},
            available = available - ${alloc},
            version = version + 1,
            updated_at = NOW()
        WHERE id = ${r.id} AND available >= ${alloc}
      `;

      await this.recordMovement(tx, {
        movementType: 'COMMITMENT',
        variantId: input.variantId,
        quantity: alloc,
        destWarehouseId: r.warehouse_id,
        destPool: r.pool as InventoryPoolType,
        referenceType: input.referenceType,
        referenceId: input.referenceId,
        actorWorkerId: workerId,
        reason: input.reason,
      });

      allocations.push({ warehouseId: r.warehouse_id, pool: r.pool as InventoryPoolType, quantity: alloc });
      rem -= alloc;
    }

    return allocations;
  }

  /**
   * Release committed stock back to available (e.g., pre-dispatch order cancellation).
   */
  async releaseCommittedStockTx(
    tx: any,
    workerId: string,
    input: {
      variantId: string;
      quantity: number;
      preferredPools: InventoryPoolType[];
      referenceType: string;
      referenceId: string;
      reason: string;
    }
  ): Promise<void> {
    const poolList = input.preferredPools;
    const rows = (await tx.$queryRaw`
      SELECT id, warehouse_id, pool::text as pool, committed
      FROM stock_positions
      WHERE variant_id = ${input.variantId}
        AND pool::text = ANY(${poolList}::text[])
        AND committed > 0
      ORDER BY CASE WHEN pool::text = ${poolList[0]} THEN 1 ELSE 2 END, committed DESC, id ASC
      FOR UPDATE
    `) as any[];

    let rem = input.quantity;
    for (const r of rows) {
      if (rem <= 0) break;
      const rel = Math.min(rem, Number(r.committed));
      if (rel <= 0) continue;

      await tx.$executeRaw`
        UPDATE stock_positions
        SET committed = committed - ${rel},
            available = available + ${rel},
            version = version + 1,
            updated_at = NOW()
        WHERE id = ${r.id} AND committed >= ${rel}
      `;

      await this.recordMovement(tx, {
        movementType: 'COMMITMENT_RELEASE',
        variantId: input.variantId,
        quantity: rel,
        sourceWarehouseId: r.warehouse_id,
        sourcePool: r.pool as InventoryPoolType,
        referenceType: input.referenceType,
        referenceId: input.referenceId,
        actorWorkerId: workerId,
        reason: input.reason,
      });

      rem -= rel;
    }
  }

  /**
   * Deduct physical on-hand AND committed stock simultaneously upon physical carrier dispatch.
   * Never deducts physical stock before dispatch.
   */
  async dispatchCommittedStockTx(
    tx: any,
    workerId: string,
    input: {
      variantId: string;
      warehouseId?: string;
      quantity: number;
      preferredPools: InventoryPoolType[];
      referenceType: string;
      referenceId: string;
      correlationId?: string;
      reason: string;
    }
  ): Promise<void> {
    const poolList = input.preferredPools;
    const rows = (await tx.$queryRaw`
      SELECT id, warehouse_id, pool::text as pool, saleable_on_hand, committed
      FROM stock_positions
      WHERE variant_id = ${input.variantId}
        AND pool::text = ANY(${poolList}::text[])
        AND committed > 0
      ORDER BY
        CASE WHEN ${input.warehouseId ?? ''} <> '' AND warehouse_id = ${input.warehouseId ?? ''} THEN 0 ELSE 1 END,
        CASE WHEN pool::text = ${poolList[0]} THEN 1 ELSE 2 END,
        committed DESC, id ASC
      FOR UPDATE
    `) as any[];

    const totalCommitted = rows.reduce((s, r) => s + Number(r.committed), 0);
    if (totalCommitted < input.quantity) {
      throw makeDomainError(
        `Insufficient committed stock to dispatch variant ${input.variantId}. Committed: ${totalCommitted}, Requested: ${input.quantity}`,
        409,
        'ERR_INSUFFICIENT_COMMITTED_STOCK'
      );
    }

    let rem = input.quantity;
    for (const r of rows) {
      if (rem <= 0) break;
      const take = Math.min(rem, Number(r.committed), Number(r.saleable_on_hand));
      if (take <= 0) continue;

      await tx.$executeRaw`
        UPDATE stock_positions
        SET saleable_on_hand = saleable_on_hand - ${take},
            committed = committed - ${take},
            version = version + 1,
            updated_at = NOW()
        WHERE id = ${r.id} AND committed >= ${take} AND saleable_on_hand >= ${take}
      `;

      await this.recordMovement(tx, {
        movementType: 'DISPATCH',
        variantId: input.variantId,
        quantity: take,
        sourceWarehouseId: r.warehouse_id,
        sourcePool: r.pool as InventoryPoolType,
        referenceType: input.referenceType,
        referenceId: input.referenceId,
        correlationId: input.correlationId ?? null,
        actorWorkerId: workerId,
        reason: input.reason,
      });

      rem -= take;
    }

    if (rem > 0) {
      throw makeDomainError(
        `Unable to complete physical dispatch deduction for variant ${input.variantId} (remaining: ${rem}).`,
        409,
        'ERR_DISPATCH_DEDUCTION_FAILED'
      );
    }
  }

  /**
   * Receive returned customer goods strictly into Quarantine (non-saleable).
   */
  async receiveReturnToQuarantineTx(
    tx: any,
    workerId: string,
    input: {
      variantId: string;
      warehouseId: string;
      quantity: number;
      returnRequestId: string;
      returnNumber: string;
    }
  ): Promise<void> {
    const pos = await this.lockOrCreateStockPosition(tx, input.warehouseId, input.variantId, 'SHARED');
    await tx.$executeRaw`
      UPDATE stock_positions
      SET quarantined = quarantined + ${input.quantity},
          version = version + 1,
          updated_at = NOW()
      WHERE id = ${pos.id}
    `;

    await this.recordMovement(tx, {
      movementType: 'RETURN_RECEIPT',
      variantId: input.variantId,
      quantity: input.quantity,
      destWarehouseId: input.warehouseId,
      destPool: 'SHARED',
      referenceType: 'RETURN_REQUEST',
      referenceId: input.returnRequestId,
      correlationId: input.returnNumber,
      qualityStatusBefore: 'RETURNED_IN_TRANSIT',
      qualityStatusAfter: 'QUARANTINED',
      actorWorkerId: workerId,
      reason: `Return package received into Quarantine (${input.returnNumber})`,
    });
  }

  /**
   * Inspect & disposition quarantined return units into RESTOCK (SHARED/ONLINE), DAMAGED, or SCRAP.
   */
  async dispositionReturnQuarantineTx(
    tx: any,
    workerId: string,
    input: {
      variantId: string;
      warehouseId: string;
      restockQty: number;
      damagedQty: number;
      scrapQty: number;
      restockPool: 'SHARED' | 'ONLINE';
      returnRequestId: string;
      returnNumber: string;
    }
  ): Promise<void> {
    const total = input.restockQty + input.damagedQty + input.scrapQty;
    if (total <= 0) return;

    const sharedPos = await this.lockOrCreateStockPosition(tx, input.warehouseId, input.variantId, 'SHARED');
    if (sharedPos.quarantined < total) {
      throw makeDomainError(
        `Insufficient quarantined stock for return disposition. Quarantined: ${sharedPos.quarantined}, Requested: ${total}`,
        409,
        'ERR_INSUFFICIENT_QUARANTINE'
      );
    }

    await tx.$executeRaw`
      UPDATE stock_positions
      SET quarantined = quarantined - ${total},
          damaged = damaged + ${input.damagedQty},
          version = version + 1,
          updated_at = NOW()
      WHERE id = ${sharedPos.id} AND quarantined >= ${total}
    `;

    if (input.restockQty > 0) {
      const targetPos =
        input.restockPool === 'SHARED'
          ? sharedPos
          : await this.lockOrCreateStockPosition(tx, input.warehouseId, input.variantId, input.restockPool);

      await tx.$executeRaw`
        UPDATE stock_positions
        SET saleable_on_hand = saleable_on_hand + ${input.restockQty},
            available = available + ${input.restockQty},
            version = version + 1,
            updated_at = NOW()
        WHERE id = ${targetPos.id}
      `;

      await this.recordMovement(tx, {
        movementType: 'RESTOCKING',
        variantId: input.variantId,
        quantity: input.restockQty,
        destWarehouseId: input.warehouseId,
        destPool: input.restockPool,
        referenceType: 'RETURN_INSPECTION',
        referenceId: input.returnRequestId,
        correlationId: input.returnNumber,
        qualityStatusBefore: 'QUARANTINED',
        qualityStatusAfter: 'SALEABLE',
        actorWorkerId: workerId,
        reason: `Return QC passed & restocked to ${input.restockPool} (${input.returnNumber})`,
      });
    }

    if (input.damagedQty > 0) {
      await this.recordMovement(tx, {
        movementType: 'DAMAGE',
        variantId: input.variantId,
        quantity: input.damagedQty,
        destWarehouseId: input.warehouseId,
        destPool: 'SHARED',
        referenceType: 'RETURN_INSPECTION',
        referenceId: input.returnRequestId,
        correlationId: input.returnNumber,
        qualityStatusBefore: 'QUARANTINED',
        qualityStatusAfter: 'DAMAGED',
        actorWorkerId: workerId,
        reason: `Return classified DAMAGED during inspection (${input.returnNumber})`,
      });
    }

    if (input.scrapQty > 0) {
      await this.recordMovement(tx, {
        movementType: 'SCRAP',
        variantId: input.variantId,
        quantity: input.scrapQty,
        sourceWarehouseId: input.warehouseId,
        sourcePool: 'SHARED',
        referenceType: 'RETURN_INSPECTION',
        referenceId: input.returnRequestId,
        correlationId: input.returnNumber,
        qualityStatusBefore: 'QUARANTINED',
        qualityStatusAfter: 'SCRAPPED',
        actorWorkerId: workerId,
        reason: `Return scrapped during inspection (${input.returnNumber})`,
      });
    }
  }
}

export const inventoryCoreService = new InventoryCoreService();
