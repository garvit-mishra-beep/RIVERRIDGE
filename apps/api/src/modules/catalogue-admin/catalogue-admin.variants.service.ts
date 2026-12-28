import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { recordAuditEvent } from '../../lib/audit';
import { formatPaiseToInr } from '@riverridge/utilities';
import type {
  AdminGenerateVariantsInput,
  AdminUpdateVariantInput,
  AdminVariantRetailPriceInput,
  AdminWholesalePricingInput,
  AdminMediaMetadataUpdateInput,
} from '@riverridge/validation';
import type {
  AdminMediaDTO,
  AdminVariantDTO,
  AdminWholesaleTierDTO,
} from '@riverridge/shared-types';
import {
  WorkerActor,
  hasWorkerPermission,
  makeHttpError,
  mapVariantToAdminDto,
} from './catalogue-admin.helpers';
import { MediaStorageService } from './media-storage.service';

const VARIANT_INCLUDE = {
  stockPositions: { select: { pool: true, available: true } },
  wholesalePricing: { orderBy: [{ buyerTier: 'asc' as const }, { minQuantity: 'asc' as const }] },
  _count: {
    select: {
      orderItems: true,
      wholesaleOrderItems: true,
      productionOrders: true,
      manufacturingBatches: true,
      stockMovements: true,
      stockReservations: true,
      bomOverrides: true,
    },
  },
};

export class CatalogueAdminVariantsMediaService {
  constructor(private readonly mediaStorage: MediaStorageService = new MediaStorageService()) {}

  // ===========================================================================
  // 1. PRODUCT VARIANTS & SKU GENERATION
  // ===========================================================================

  async listVariants(worker: WorkerActor, productId: string): Promise<AdminVariantDTO[]> {
    const includeWholesale = hasWorkerPermission(worker, 'PRICING_WHOLESALE_READ');
    const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true } });
    if (!product) {
      throw makeHttpError(404, 'ERR_PRODUCT_NOT_FOUND', 'Product not found.');
    }

    const variants = await prisma.productVariant.findMany({
      where: { productId },
      orderBy: [{ color: 'asc' }, { size: 'asc' }],
      include: VARIANT_INCLUDE,
    });

    return variants.map((v) => mapVariantToAdminDto(v, includeWholesale));
  }

  async generateVariants(
    worker: WorkerActor,
    productId: string,
    input: AdminGenerateVariantsInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<AdminVariantDTO[]> {
    const canWriteWholesale = hasWorkerPermission(worker, 'PRICING_WHOLESALE_WRITE');

    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: { category: true },
    });
    if (!product) {
      throw makeHttpError(404, 'ERR_PRODUCT_NOT_FOUND', 'Product not found.');
    }

    // Validate all requested colours and sizes against canonical active attributes
    const [colors, sizes, warehouses] = await Promise.all([
      prisma.productColorAttribute.findMany({ where: { isActive: true } }),
      prisma.productSizeAttribute.findMany({
        where: {
          isActive: true,
          OR: [{ categoryId: product.categoryId }, { categoryId: null }],
        },
      }),
      prisma.warehouse.findMany({ where: { isActive: true }, select: { id: true } }),
    ]);

    const colorByCode = new Map(colors.map((c) => [c.code.toUpperCase(), c]));
    const sizeByCode = new Map(sizes.map((s) => [s.code.toUpperCase(), s]));

    // Validate payload combinations
    const seenKeys = new Set<string>();
    const validatedCombos = input.combinations.map((combo) => {
      const cAttr = colorByCode.get(combo.colorCode.toUpperCase());
      if (!cAttr) {
        throw makeHttpError(
          400,
          'ERR_INVALID_COLOR_ATTRIBUTE',
          `Colour attribute '${combo.colorCode}' does not exist or is inactive.`
        );
      }
      const sAttr = sizeByCode.get(combo.sizeCode.toUpperCase());
      if (!sAttr) {
        throw makeHttpError(
          400,
          'ERR_INVALID_SIZE_ATTRIBUTE',
          `Size attribute '${combo.sizeCode}' is invalid or inactive for category '${product.category.name}'.`
        );
      }
      if (combo.retailPricePaise > combo.mrpPaise) {
        throw makeHttpError(
          400,
          'ERR_INVALID_PRICING',
          `Retail price (${combo.retailPricePaise}) cannot exceed MRP (${combo.mrpPaise}) for ${cAttr.name} / ${sAttr.code}.`
        );
      }

      const comboKey = `${cAttr.name}::${sAttr.code}`;
      if (seenKeys.has(comboKey)) {
        throw makeHttpError(400, 'ERR_DUPLICATE_VARIANT_IN_BATCH', `Duplicate combination '${comboKey}' in request.`);
      }
      seenKeys.add(comboKey);

      const prefix =
        input.skuPrefix ||
        (product.productCode || `RR-${product.category.slug.slice(0, 4).toUpperCase()}-${product.id.slice(0, 4).toUpperCase()}`);
      const sku = `${prefix}-${cAttr.code}-${sAttr.code}`.toUpperCase();

      return {
        color: cAttr.name,
        colorHex: cAttr.hexCode,
        size: sAttr.code,
        sku,
        mrpPaise: combo.mrpPaise,
        retailPricePaise: combo.retailPricePaise,
        wholesalePricePaise:
          canWriteWholesale && combo.wholesalePricePaise && combo.wholesalePricePaise > 0
            ? combo.wholesalePricePaise
            : Math.max(1, Math.round(combo.retailPricePaise * 0.5)),
        barcode: combo.barcode ?? null,
        weightGrams: combo.weightGrams ?? null,
      };
    });

    try {
      const createdIds = await prisma.$transaction(async (tx) => {
        const ids: string[] = [];

        for (const v of validatedCombos) {
          // Check existing product-color-size combination
          const existingCombo = await tx.productVariant.findUnique({
            where: {
              productId_color_size: {
                productId,
                color: v.color,
                size: v.size,
              },
            },
          });

          if (existingCombo) {
            throw makeHttpError(
              409,
              'ERR_DUPLICATE_VARIANT',
              `Variant for colour '${v.color}' and size '${v.size}' already exists (SKU: ${existingCombo.sku}).`
            );
          }

          const createdVar = await tx.productVariant.create({
            data: {
              productId,
              sku: v.sku,
              color: v.color,
              colorHex: v.colorHex,
              size: v.size,
              mrpPaise: v.mrpPaise,
              retailPricePaise: v.retailPricePaise,
              wholesalePricePaise: v.wholesalePricePaise,
              barcode: v.barcode,
              weightGrams: v.weightGrams,
              status: 'PUBLISHED',
              version: 1,
            },
          });

          // Create strict 0-quantity stock positions (inventory cannot be manufactured here)
          const stockRows: Prisma.StockPositionCreateManyInput[] = [];
          for (const wh of warehouses) {
            for (const pool of ['ONLINE', 'WHOLESALE', 'SHARED'] as const) {
              stockRows.push({
                warehouseId: wh.id,
                variantId: createdVar.id,
                pool,
                saleableOnHand: 0,
                reserved: 0,
                committed: 0,
                available: 0,
              });
            }
          }
          if (stockRows.length > 0) {
            await tx.stockPosition.createMany({ data: stockRows });
          }

          ids.push(createdVar.id);
        }

        await tx.product.update({
          where: { id: productId },
          data: { version: { increment: 1 } },
        });

        return ids;
      });

      await recordAuditEvent({
        actorType: 'WORKER',
        actorId: worker.id,
        action: 'CATALOG_VARIANTS_GENERATED',
        resourceType: 'Product',
        resourceId: productId,
        details: {
          generatedCount: createdIds.length,
          skus: validatedCombos.map((c) => c.sku),
        },
        ipAddress,
        userAgent,
      });

      return this.listVariants(worker, productId);
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw makeHttpError(409, 'ERR_DUPLICATE_SKU', 'Duplicate SKU code or product variant combination rejected.');
      }
      throw err;
    }
  }

  async updateVariant(
    worker: WorkerActor,
    variantId: string,
    input: AdminUpdateVariantInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<AdminVariantDTO> {
    const includeWholesale = hasWorkerPermission(worker, 'PRICING_WHOLESALE_READ');
    const existing = await prisma.productVariant.findUnique({ where: { id: variantId } });
    if (!existing) {
      throw makeHttpError(404, 'ERR_VARIANT_NOT_FOUND', 'Variant SKU not found.');
    }

    const res = await prisma.productVariant.updateMany({
      where: {
        id: variantId,
        version: input.expectedVersion,
      },
      data: {
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.barcode !== undefined ? { barcode: input.barcode } : {}),
        ...(input.weightGrams !== undefined ? { weightGrams: input.weightGrams } : {}),
        version: { increment: 1 },
      },
    });

    if (res.count === 0) {
      throw makeHttpError(409, 'ERR_CONCURRENT_MODIFICATION', 'Variant was modified by another worker.');
    }

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: worker.id,
      action: 'CATALOG_VARIANT_UPDATED',
      resourceType: 'ProductVariant',
      resourceId: variantId,
      details: {
        sku: existing.sku,
        previousStatus: existing.status,
        newStatus: input.status ?? existing.status,
      },
      ipAddress,
      userAgent,
    });

    const updated = await prisma.productVariant.findUnique({
      where: { id: variantId },
      include: VARIANT_INCLUDE,
    });
    return mapVariantToAdminDto(updated, includeWholesale);
  }

  // ===========================================================================
  // 2. RETAIL & PRIVATE WHOLESALE PRICING
  // ===========================================================================

  async updateRetailPricing(
    worker: WorkerActor,
    variantId: string,
    input: AdminVariantRetailPriceInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<AdminVariantDTO> {
    const includeWholesale = hasWorkerPermission(worker, 'PRICING_WHOLESALE_READ');
    const existing = await prisma.productVariant.findUnique({ where: { id: variantId } });
    if (!existing) {
      throw makeHttpError(404, 'ERR_VARIANT_NOT_FOUND', 'Variant SKU not found.');
    }

    const where: Prisma.ProductVariantWhereInput = { id: variantId };
    if (input.expectedVersion !== undefined) {
      where.version = input.expectedVersion;
    }

    const res = await prisma.productVariant.updateMany({
      where,
      data: {
        mrpPaise: input.mrpPaise,
        retailPricePaise: input.retailPricePaise,
        version: { increment: 1 },
      },
    });

    if (res.count === 0) {
      throw makeHttpError(409, 'ERR_CONCURRENT_MODIFICATION', 'Variant price was updated by another worker.');
    }

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: worker.id,
      action: 'CATALOG_RETAIL_PRICE_UPDATED',
      resourceType: 'ProductVariant',
      resourceId: variantId,
      details: {
        sku: existing.sku,
        before: { mrpPaise: existing.mrpPaise, retailPricePaise: existing.retailPricePaise },
        after: { mrpPaise: input.mrpPaise, retailPricePaise: input.retailPricePaise },
      },
      ipAddress,
      userAgent,
    });

    const updated = await prisma.productVariant.findUnique({
      where: { id: variantId },
      include: VARIANT_INCLUDE,
    });
    return mapVariantToAdminDto(updated, includeWholesale);
  }

  async getWholesalePricing(variantId: string): Promise<{
    variantId: string;
    sku: string;
    wholesalePricePaise: number;
    wholesalePriceInr: string;
    tiers: AdminWholesaleTierDTO[];
  }> {
    const variant = await prisma.productVariant.findUnique({
      where: { id: variantId },
      include: {
        wholesalePricing: { orderBy: [{ buyerTier: 'asc' }, { minQuantity: 'asc' }] },
      },
    });
    if (!variant) {
      throw makeHttpError(404, 'ERR_VARIANT_NOT_FOUND', 'Variant SKU not found.');
    }

    return {
      variantId: variant.id,
      sku: variant.sku,
      wholesalePricePaise: variant.wholesalePricePaise,
      wholesalePriceInr: formatPaiseToInr(variant.wholesalePricePaise),
      tiers: variant.wholesalePricing.map((t) => ({
        id: t.id,
        variantId: t.variantId,
        buyerTier: t.buyerTier,
        minQuantity: t.minQuantity,
        unitPricePaise: t.unitPricePaise,
        unitPriceInr: formatPaiseToInr(t.unitPricePaise),
        effectiveFrom: t.effectiveFrom.toISOString(),
        effectiveTo: t.effectiveTo ? t.effectiveTo.toISOString() : null,
        isActive: t.isActive,
      })),
    };
  }

  async updateWholesalePricing(
    worker: WorkerActor,
    variantId: string,
    input: AdminWholesalePricingInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    const existing = await prisma.productVariant.findUnique({ where: { id: variantId } });
    if (!existing) {
      throw makeHttpError(404, 'ERR_VARIANT_NOT_FOUND', 'Variant SKU not found.');
    }

    await prisma.$transaction(async (tx) => {
      await tx.productVariant.update({
        where: { id: variantId },
        data: {
          wholesalePricePaise: input.wholesalePricePaise,
          version: { increment: 1 },
        },
      });

      if (input.tiers !== undefined) {
        await tx.wholesalePricing.deleteMany({ where: { variantId } });
        if (input.tiers.length > 0) {
          await tx.wholesalePricing.createMany({
            data: input.tiers.map((t) => ({
              variantId,
              buyerTier: t.buyerTier,
              minQuantity: t.minQuantity,
              unitPricePaise: t.unitPricePaise,
              effectiveFrom: t.effectiveFrom ? new Date(t.effectiveFrom) : new Date(),
              effectiveTo: t.effectiveTo ? new Date(t.effectiveTo) : null,
              isActive: t.isActive ?? true,
            })),
          });
        }
      }
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: worker.id,
      action: 'CATALOG_WHOLESALE_PRICE_UPDATED',
      resourceType: 'ProductVariant',
      resourceId: variantId,
      details: {
        sku: existing.sku,
        beforeWholesalePricePaise: existing.wholesalePricePaise,
        afterWholesalePricePaise: input.wholesalePricePaise,
        tierCount: input.tiers?.length ?? null,
      },
      ipAddress,
      userAgent,
    });

    return this.getWholesalePricing(variantId);
  }

  // ===========================================================================
  // 3. SECURE PRODUCT MEDIA MANAGEMENT
  // ===========================================================================

  async uploadProductMedia(
    worker: WorkerActor,
    productId: string,
    fileBuffer: Buffer,
    originalFilename: string,
    options: { altText?: string; variantId?: string | null; color?: string | null; isPrimary?: boolean },
    ipAddress?: string,
    userAgent?: string
  ): Promise<AdminMediaDTO> {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: { media: { select: { id: true, sortOrder: true } } },
    });
    if (!product) {
      throw makeHttpError(404, 'ERR_PRODUCT_NOT_FOUND', 'Product not found.');
    }

    if (options.variantId) {
      const variant = await prisma.productVariant.findFirst({
        where: { id: options.variantId, productId },
      });
      if (!variant) {
        throw makeHttpError(400, 'ERR_INVALID_VARIANT', 'Assigned variant does not belong to this product.');
      }
    }

    const processed = await this.mediaStorage.processAndStoreImage(fileBuffer);
    const maxSort = product.media.reduce((m, r) => Math.max(m, r.sortOrder), -1);
    const shouldBePrimary = options.isPrimary ?? product.media.length === 0;

    try {
      const media = await prisma.$transaction(async (tx) => {
        if (shouldBePrimary) {
          await tx.productMedia.updateMany({
            where: { productId },
            data: { isPrimary: false },
          });
        }

        const created = await tx.productMedia.create({
          data: {
            productId,
            variantId: options.variantId ?? null,
            color: options.color ?? null,
            url: '/images/pending-resolve', // Replaced below with canonical protected API path
            storageKey: processed.storageKey,
            altText: options.altText?.trim() || `${product.name} product view`,
            mediaType: 'IMAGE',
            mimeType: processed.mimeType,
            width: processed.width,
            height: processed.height,
            sizeBytes: processed.sizeBytes,
            sourceType: 'WORKER_UPLOAD',
            originalFilename: originalFilename.slice(0, 120),
            sortOrder: maxSort + 1,
            isPrimary: shouldBePrimary,
          },
        });

        const updated = await tx.productMedia.update({
          where: { id: created.id },
          data: { url: `/api/proxy/api/v1/public/media/${created.id}` },
        });

        return updated;
      });

      await recordAuditEvent({
        actorType: 'WORKER',
        actorId: worker.id,
        action: 'CATALOG_MEDIA_UPLOADED',
        resourceType: 'ProductMedia',
        resourceId: media.id,
        details: {
          productId,
          storageKey: processed.storageKey,
          width: processed.width,
          height: processed.height,
          sizeBytes: processed.sizeBytes,
        },
        ipAddress,
        userAgent,
      });

      return this.mapMediaDto(media);
    } catch (err) {
      // Safe rollback cleanup of orphaned disk asset
      await this.mediaStorage.removeStoredFile(processed.storageKey);
      throw err;
    }
  }

  async updateMediaMetadata(
    worker: WorkerActor,
    productId: string,
    mediaId: string,
    input: AdminMediaMetadataUpdateInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<AdminMediaDTO> {
    const media = await prisma.productMedia.findFirst({ where: { id: mediaId, productId } });
    if (!media) {
      throw makeHttpError(404, 'ERR_MEDIA_NOT_FOUND', 'Media asset not found for this product.');
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (input.isPrimary) {
        await tx.productMedia.updateMany({
          where: { productId },
          data: { isPrimary: false },
        });
      }

      return tx.productMedia.update({
        where: { id: mediaId },
        data: {
          ...(input.altText !== undefined ? { altText: input.altText } : {}),
          ...(input.color !== undefined ? { color: input.color } : {}),
          ...(input.variantId !== undefined ? { variantId: input.variantId } : {}),
          ...(input.isPrimary !== undefined ? { isPrimary: input.isPrimary } : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
          ...(input.licenseNotes !== undefined ? { licenseNotes: input.licenseNotes } : {}),
        },
      });
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: worker.id,
      action: 'CATALOG_MEDIA_UPDATED',
      resourceType: 'ProductMedia',
      resourceId: mediaId,
      details: { productId, isPrimary: updated.isPrimary, altText: updated.altText },
      ipAddress,
      userAgent,
    });

    return this.mapMediaDto(updated);
  }

  async reorderMedia(
    worker: WorkerActor,
    productId: string,
    mediaIds: string[],
    ipAddress?: string,
    userAgent?: string
  ): Promise<AdminMediaDTO[]> {
    await prisma.$transaction(async (tx) => {
      for (let i = 0; i < mediaIds.length; i++) {
        await tx.productMedia.updateMany({
          where: { id: mediaIds[i], productId },
          data: { sortOrder: i },
        });
      }
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: worker.id,
      action: 'CATALOG_MEDIA_REORDERED',
      resourceType: 'Product',
      resourceId: productId,
      details: { productId, orderedCount: mediaIds.length },
      ipAddress,
      userAgent,
    });

    const list = await prisma.productMedia.findMany({
      where: { productId },
      orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
    });
    return list.map((m) => this.mapMediaDto(m));
  }

  async removeMedia(
    worker: WorkerActor,
    productId: string,
    mediaId: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<{ removed: true; mediaId: string }> {
    const media = await prisma.productMedia.findFirst({ where: { id: mediaId, productId } });
    if (!media) {
      throw makeHttpError(404, 'ERR_MEDIA_NOT_FOUND', 'Media asset not found.');
    }

    await prisma.productMedia.delete({ where: { id: mediaId } });

    // Protect shared assets: only delete disk file if 0 remaining references exist
    if (media.storageKey) {
      const refCount = await prisma.productMedia.count({ where: { storageKey: media.storageKey } });
      if (refCount === 0) {
        await this.mediaStorage.removeStoredFile(media.storageKey);
      }
    }

    // Reassign primary flag if removed image was primary and another image exists
    if (media.isPrimary) {
      const next = await prisma.productMedia.findFirst({
        where: { productId },
        orderBy: { sortOrder: 'asc' },
      });
      if (next) {
        await prisma.productMedia.update({ where: { id: next.id }, data: { isPrimary: true } });
      }
    }

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: worker.id,
      action: 'CATALOG_MEDIA_REMOVED',
      resourceType: 'ProductMedia',
      resourceId: mediaId,
      details: { productId, storageKey: media.storageKey },
      ipAddress,
      userAgent,
    });

    return { removed: true, mediaId };
  }

  /**
   * Resolves media file bytes for serving. Public serving rejects non-PUBLISHED products.
   */
  async resolveMediaFileForServing(mediaId: string, allowDraft: boolean): Promise<{
    buffer: Buffer;
    mimeType: string;
  } | null> {
    const media = await prisma.productMedia.findUnique({
      where: { id: mediaId },
      include: { product: { select: { status: true } } },
    });

    if (!media || !media.storageKey) {
      return null;
    }

    if (!allowDraft && media.product.status !== 'PUBLISHED') {
      return null;
    }

    const buffer = await this.mediaStorage.readStoredFile(media.storageKey);
    if (!buffer) return null;

    return {
      buffer,
      mimeType: media.mimeType || 'image/webp',
    };
  }

  private mapMediaDto(m: any): AdminMediaDTO {
    return {
      id: m.id,
      productId: m.productId,
      variantId: m.variantId ?? null,
      color: m.color ?? null,
      url: m.url,
      altText: m.altText,
      mediaType: m.mediaType,
      mimeType: m.mimeType ?? null,
      width: m.width ?? null,
      height: m.height ?? null,
      sizeBytes: m.sizeBytes ?? null,
      sourceType: m.sourceType,
      originalFilename: m.originalFilename ?? null,
      licenseNotes: m.licenseNotes ?? null,
      sortOrder: m.sortOrder,
      isPrimary: m.isPrimary,
      createdAt: m.createdAt.toISOString(),
    };
  }
}
