import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { recordAuditEvent } from '../../lib/audit';
import type {
  AdminProductQueryInput,
  AdminCreateProductInput,
  AdminUpdateProductInput,
  AdminDuplicateProductInput,
} from '@riverridge/validation';
import type {
  AdminProductDetailDTO,
  AdminProductListItemDTO,
  BulkCatalogueResultDTO,
  CatalogueAuditEntryDTO,
  CatalogueOverviewMetricsDTO,
  PaginationMeta,
  PublicationReadinessDTO,
} from '@riverridge/shared-types';
import {
  WorkerActor,
  hasWorkerPermission,
  makeHttpError,
  evaluatePublicationReadiness,
  mapProductToDetailDto,
  mapProductToListItemDto,
} from './catalogue-admin.helpers';
import { MediaStorageService } from './media-storage.service';

const PRODUCT_DETAIL_INCLUDE = {
  category: { select: { id: true, name: true, slug: true, isActive: true } },
  media: { orderBy: [{ isPrimary: 'desc' as const }, { sortOrder: 'asc' as const }] },
  collectionProducts: {
    include: {
      collection: { select: { id: true, name: true, slug: true } },
    },
    orderBy: { sortOrder: 'asc' as const },
  },
  variants: {
    orderBy: [{ color: 'asc' as const }, { size: 'asc' as const }],
    include: {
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
    },
  },
};

export class CatalogueAdminProductsService {
  constructor(private readonly mediaStorage: MediaStorageService = new MediaStorageService()) {}

  async getOverviewMetrics(): Promise<CatalogueOverviewMetricsDTO> {
    const [
      totalProducts,
      publishedProducts,
      draftProducts,
      pendingApprovalProducts,
      unpublishedProducts,
      archivedProducts,
      activeSkus,
      inactiveSkus,
      productsMissingMedia,
      productsMissingPricing,
      productsWithOnlineStock,
    ] = await Promise.all([
      prisma.product.count(),
      prisma.product.count({ where: { status: 'PUBLISHED' } }),
      prisma.product.count({ where: { status: 'DRAFT' } }),
      prisma.product.count({ where: { status: 'PENDING_APPROVAL' } }),
      prisma.product.count({ where: { status: 'UNPUBLISHED' } }),
      prisma.product.count({ where: { status: 'ARCHIVED' } }),
      prisma.productVariant.count({ where: { status: 'PUBLISHED' } }),
      prisma.productVariant.count({ where: { status: { not: 'PUBLISHED' } } }),
      prisma.product.count({
        where: { status: { not: 'ARCHIVED' }, media: { none: {} } },
      }),
      prisma.product.count({
        where: {
          status: { not: 'ARCHIVED' },
          OR: [
            { variants: { none: {} } },
            { variants: { some: { retailPricePaise: { lte: 0 } } } },
          ],
        },
      }),
      prisma.product.count({
        where: {
          status: 'PUBLISHED',
          variants: {
            some: {
              status: 'PUBLISHED',
              stockPositions: {
                some: {
                  pool: { in: ['ONLINE', 'SHARED'] },
                  available: { gt: 0 },
                },
              },
            },
          },
        },
      }),
    ]);

    return {
      totalProducts,
      publishedProducts,
      draftProducts,
      pendingApprovalProducts,
      unpublishedProducts,
      archivedProducts,
      activeSkus,
      inactiveSkus,
      productsMissingMedia,
      productsMissingPricing,
      productsAwaitingApproval: pendingApprovalProducts,
      productsNoOnlineStock: Math.max(0, publishedProducts - productsWithOnlineStock),
    };
  }

  async listProducts(
    worker: WorkerActor,
    query: AdminProductQueryInput
  ): Promise<{ products: AdminProductListItemDTO[]; pagination: PaginationMeta }> {
    const includeWholesale = hasWorkerPermission(worker, 'PRICING_WHOLESALE_READ');
    const where: Prisma.ProductWhereInput = {};

    if (query.search) {
      const q = query.search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { slug: { contains: q, mode: 'insensitive' } },
        { productCode: { contains: q, mode: 'insensitive' } },
        { variants: { some: { sku: { contains: q, mode: 'insensitive' } } } },
      ];
    }

    if (query.categoryId) {
      where.categoryId = query.categoryId;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.collectionId) {
      where.collectionProducts = { some: { collectionId: query.collectionId } };
    }

    if (query.hasMedia === 'true') {
      where.media = { some: {} };
    } else if (query.hasMedia === 'false') {
      where.media = { none: {} };
    }

    if (query.minPricePaise !== undefined || query.maxPricePaise !== undefined) {
      where.variants = {
        some: {
          retailPricePaise: {
            ...(query.minPricePaise !== undefined ? { gte: query.minPricePaise } : {}),
            ...(query.maxPricePaise !== undefined ? { lte: query.maxPricePaise } : {}),
          },
        },
      };
    }

    if (query.availability === 'IN_STOCK') {
      where.variants = {
        some: {
          status: 'PUBLISHED',
          stockPositions: { some: { pool: { in: ['ONLINE', 'SHARED'] }, available: { gt: 0 } } },
        },
      };
    } else if (query.availability === 'OUT_OF_STOCK') {
      where.NOT = {
        variants: {
          some: {
            status: 'PUBLISHED',
            stockPositions: { some: { pool: { in: ['ONLINE', 'SHARED'] }, available: { gt: 0 } } },
          },
        },
      };
    }

    const orderBy: Prisma.ProductOrderByWithRelationInput = {
      [query.sortBy]: query.sortDir,
    };

    const [totalItems, rows] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy,
        include: {
          category: { select: { id: true, name: true, slug: true } },
          media: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] },
          collectionProducts: {
            include: { collection: { select: { id: true, name: true, slug: true } } },
          },
          variants: {
            select: {
              id: true,
              status: true,
              retailPricePaise: true,
              wholesalePricePaise: true,
              stockPositions: {
                select: { pool: true, available: true },
              },
            },
          },
        },
      }),
    ]);

    const totalPages = Math.ceil(totalItems / query.limit) || 1;
    return {
      products: rows.map((p) => mapProductToListItemDto(p, includeWholesale)),
      pagination: {
        page: query.page,
        limit: query.limit,
        totalItems,
        totalPages,
        hasNextPage: query.page < totalPages,
        hasPrevPage: query.page > 1,
      },
    };
  }

  async getProductDetail(worker: WorkerActor, productId: string): Promise<AdminProductDetailDTO> {
    const includeWholesale = hasWorkerPermission(worker, 'PRICING_WHOLESALE_READ');
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: PRODUCT_DETAIL_INCLUDE,
    });
    if (!product) {
      throw makeHttpError(404, 'ERR_PRODUCT_NOT_FOUND', 'Product not found.');
    }
    return mapProductToDetailDto(product, includeWholesale);
  }

  async createProduct(
    worker: WorkerActor,
    input: AdminCreateProductInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<AdminProductDetailDTO> {
    const category = await prisma.category.findUnique({ where: { id: input.categoryId } });
    if (!category || !category.isActive) {
      throw makeHttpError(400, 'ERR_INVALID_CATEGORY', 'Selected category does not exist or is inactive.');
    }

    if (input.sizeGuideId) {
      const sg = await prisma.sizeGuide.findUnique({ where: { id: input.sizeGuideId } });
      if (!sg) {
        throw makeHttpError(400, 'ERR_INVALID_SIZE_GUIDE', 'Assigned size guide was not found.');
      }
    }

    try {
      const created = await prisma.$transaction(async (tx) => {
        const prod = await tx.product.create({
          data: {
            productCode: input.productCode,
            name: input.name,
            slug: input.slug,
            shortDescription: input.shortDescription ?? null,
            description: input.description,
            categoryId: input.categoryId,
            status: 'DRAFT',
            fabricInfo: input.fabricInfo ?? null,
            fit: input.fit ?? null,
            careInstructions: input.careInstructions ?? null,
            specificationsJson: (input.specificationsJson as Prisma.InputJsonValue) ?? undefined,
            seoTitle: input.seoTitle ?? null,
            seoDescription: input.seoDescription ?? null,
            searchKeywords: input.searchKeywords ?? [],
            sizeGuideId: input.sizeGuideId ?? null,
            isFeatured: input.isFeatured ?? false,
            isNewArrival: input.isNewArrival ?? false,
            version: 1,
          },
        });

        if (input.collectionIds && input.collectionIds.length > 0) {
          await tx.collectionProduct.createMany({
            data: input.collectionIds.map((colId, idx) => ({
              collectionId: colId,
              productId: prod.id,
              sortOrder: idx + 1,
            })),
            skipDuplicates: true,
          });
        }

        return prod;
      });

      await recordAuditEvent({
        actorType: 'WORKER',
        actorId: worker.id,
        action: 'CATALOG_PRODUCT_CREATED',
        resourceType: 'Product',
        resourceId: created.id,
        details: {
          productCode: created.productCode,
          slug: created.slug,
          status: created.status,
        },
        ipAddress,
        userAgent,
      });

      return this.getProductDetail(worker, created.id);
    } catch (err: any) {
      if (err?.code === 'P2002') {
        const target = String(err?.meta?.target || '');
        if (target.includes('product_code')) {
          throw makeHttpError(409, 'ERR_DUPLICATE_PRODUCT_CODE', `Product code '${input.productCode}' already exists.`);
        }
        throw makeHttpError(409, 'ERR_DUPLICATE_SLUG', `Product slug '${input.slug}' already exists.`);
      }
      throw err;
    }
  }

  async updateProduct(
    worker: WorkerActor,
    productId: string,
    input: AdminUpdateProductInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<AdminProductDetailDTO> {
    if (input.categoryId) {
      const category = await prisma.category.findUnique({ where: { id: input.categoryId } });
      if (!category || !category.isActive) {
        throw makeHttpError(400, 'ERR_INVALID_CATEGORY', 'Target category does not exist or is inactive.');
      }
    }

    if (input.sizeGuideId) {
      const sg = await prisma.sizeGuide.findUnique({ where: { id: input.sizeGuideId } });
      if (!sg) {
        throw makeHttpError(400, 'ERR_INVALID_SIZE_GUIDE', 'Assigned size guide was not found.');
      }
    }

    try {
      const before = await prisma.product.findUnique({ where: { id: productId } });
      if (!before) {
        throw makeHttpError(404, 'ERR_PRODUCT_NOT_FOUND', 'Product not found.');
      }

      await prisma.$transaction(async (tx) => {
        const res = await tx.product.updateMany({
          where: {
            id: productId,
            version: input.expectedVersion,
          },
          data: {
            ...(input.productCode !== undefined ? { productCode: input.productCode } : {}),
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.slug !== undefined ? { slug: input.slug } : {}),
            ...(input.shortDescription !== undefined ? { shortDescription: input.shortDescription } : {}),
            ...(input.description !== undefined ? { description: input.description } : {}),
            ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
            ...(input.fabricInfo !== undefined ? { fabricInfo: input.fabricInfo } : {}),
            ...(input.fit !== undefined ? { fit: input.fit } : {}),
            ...(input.careInstructions !== undefined ? { careInstructions: input.careInstructions } : {}),
            ...(input.specificationsJson !== undefined
              ? { specificationsJson: (input.specificationsJson as Prisma.InputJsonValue) ?? Prisma.JsonNull }
              : {}),
            ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle } : {}),
            ...(input.seoDescription !== undefined ? { seoDescription: input.seoDescription } : {}),
            ...(input.searchKeywords !== undefined ? { searchKeywords: input.searchKeywords } : {}),
            ...(input.sizeGuideId !== undefined ? { sizeGuideId: input.sizeGuideId } : {}),
            ...(input.isFeatured !== undefined ? { isFeatured: input.isFeatured } : {}),
            ...(input.isNewArrival !== undefined ? { isNewArrival: input.isNewArrival } : {}),
            version: { increment: 1 },
          },
        });

        if (res.count === 0) {
          throw makeHttpError(
            409,
            'ERR_CONCURRENT_MODIFICATION',
            'Product record was updated by another worker. Refresh to load latest version.'
          );
        }

        if (input.collectionIds !== undefined) {
          await tx.collectionProduct.deleteMany({ where: { productId } });
          if (input.collectionIds.length > 0) {
            await tx.collectionProduct.createMany({
              data: input.collectionIds.map((colId, idx) => ({
                collectionId: colId,
                productId,
                sortOrder: idx + 1,
              })),
              skipDuplicates: true,
            });
          }
        }
      });

      await recordAuditEvent({
        actorType: 'WORKER',
        actorId: worker.id,
        action: 'CATALOG_PRODUCT_UPDATED',
        resourceType: 'Product',
        resourceId: productId,
        details: {
          before: { name: before.name, slug: before.slug, version: before.version },
          after: { name: input.name ?? before.name, slug: input.slug ?? before.slug, version: input.expectedVersion + 1 },
        },
        ipAddress,
        userAgent,
      });

      return this.getProductDetail(worker, productId);
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw makeHttpError(409, 'ERR_DUPLICATE_CONFLICT', 'Product code or slug conflicts with another product.');
      }
      throw err;
    }
  }

  async duplicateProduct(
    worker: WorkerActor,
    sourceProductId: string,
    input: AdminDuplicateProductInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<AdminProductDetailDTO> {
    const source = await prisma.product.findUnique({
      where: { id: sourceProductId },
      include: {
        variants: true,
        media: { orderBy: { sortOrder: 'asc' } },
        collectionProducts: true,
      },
    });

    if (!source) {
      throw makeHttpError(404, 'ERR_PRODUCT_NOT_FOUND', 'Source product not found.');
    }

    const warehouses = await prisma.warehouse.findMany({ where: { isActive: true }, select: { id: true } });

    try {
      const duplicatedId = await prisma.$transaction(async (tx) => {
        const created = await tx.product.create({
          data: {
            productCode: input.newProductCode,
            name: input.newName,
            slug: input.newSlug,
            shortDescription: source.shortDescription,
            description: source.description,
            categoryId: source.categoryId,
            status: 'DRAFT', // Strictly begins in DRAFT
            brand: source.brand,
            fabricInfo: source.fabricInfo,
            fit: source.fit,
            careInstructions: source.careInstructions,
            specificationsJson: source.specificationsJson ?? undefined,
            seoTitle: source.seoTitle,
            seoDescription: source.seoDescription,
            searchKeywords: source.searchKeywords,
            sizeGuideId: source.sizeGuideId,
            isFeatured: false,
            isNewArrival: false,
            version: 1,
          },
        });

        // Copy collection memberships
        if (source.collectionProducts.length > 0) {
          await tx.collectionProduct.createMany({
            data: source.collectionProducts.map((cp) => ({
              collectionId: cp.collectionId,
              productId: created.id,
              sortOrder: cp.sortOrder,
            })),
            skipDuplicates: true,
          });
        }

        // Copy variants with fresh SKUs and ZERO stock (no imaginary physical garments)
        const variantIdMap = new Map<string, string>();
        if (input.copyVariants && source.variants.length > 0) {
          for (const srcVar of source.variants) {
            const colorAttr = await tx.productColorAttribute.findFirst({ where: { name: srcVar.color } });
            const colorCode = colorAttr?.code || srcVar.color.replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase();
            const newSku = `${input.newProductCode}-${colorCode}-${srcVar.size}`;

            const newVar = await tx.productVariant.create({
              data: {
                productId: created.id,
                sku: newSku,
                color: srcVar.color,
                colorHex: srcVar.colorHex,
                size: srcVar.size,
                mrpPaise: srcVar.mrpPaise,
                retailPricePaise: srcVar.retailPricePaise,
                wholesalePricePaise: srcVar.wholesalePricePaise,
                weightGrams: srcVar.weightGrams,
                status: 'DRAFT',
                version: 1,
              },
            });
            variantIdMap.set(srcVar.id, newVar.id);

            // Initialize 0-quantity stock positions across active warehouses & 3 pools
            const zeroPositions: Prisma.StockPositionCreateManyInput[] = [];
            for (const wh of warehouses) {
              for (const pool of ['ONLINE', 'WHOLESALE', 'SHARED'] as const) {
                zeroPositions.push({
                  warehouseId: wh.id,
                  variantId: newVar.id,
                  pool,
                  saleableOnHand: 0,
                  reserved: 0,
                  committed: 0,
                  available: 0,
                });
              }
            }
            if (zeroPositions.length > 0) {
              await tx.stockPosition.createMany({ data: zeroPositions });
            }
          }
        }

        // Copy reusable media relationships clearly marked COPIED_REFERENCE
        if (input.copyMedia && source.media.length > 0) {
          await tx.productMedia.createMany({
            data: source.media.map((m) => ({
              productId: created.id,
              variantId: m.variantId ? variantIdMap.get(m.variantId) ?? null : null,
              color: m.color,
              url: m.url,
              storageKey: m.storageKey,
              altText: m.altText,
              mediaType: m.mediaType,
              mimeType: m.mimeType,
              width: m.width,
              height: m.height,
              sizeBytes: m.sizeBytes,
              sourceType: 'COPIED_REFERENCE',
              originalFilename: m.originalFilename,
              licenseNotes: m.licenseNotes,
              sortOrder: m.sortOrder,
              isPrimary: m.isPrimary,
            })),
          });
        }

        return created.id;
      });

      await recordAuditEvent({
        actorType: 'WORKER',
        actorId: worker.id,
        action: 'CATALOG_PRODUCT_DUPLICATED',
        resourceType: 'Product',
        resourceId: duplicatedId,
        details: {
          sourceProductId,
          newProductCode: input.newProductCode,
          newSlug: input.newSlug,
        },
        ipAddress,
        userAgent,
      });

      return this.getProductDetail(worker, duplicatedId);
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw makeHttpError(409, 'ERR_DUPLICATE_CONFLICT', 'Duplication failed due to duplicate product code, slug, or SKU.');
      }
      throw err;
    }
  }

  async checkReadiness(productId: string): Promise<PublicationReadinessDTO> {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: {
        category: { select: { isActive: true } },
        variants: { select: { status: true, retailPricePaise: true, mrpPaise: true } },
        media: { select: { id: true } },
      },
    });
    if (!product) {
      throw makeHttpError(404, 'ERR_PRODUCT_NOT_FOUND', 'Product not found.');
    }
    return evaluatePublicationReadiness(product);
  }

  async submitForApproval(
    worker: WorkerActor,
    productId: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<AdminProductDetailDTO> {
    const prod = await prisma.product.findUnique({ where: { id: productId } });
    if (!prod) throw makeHttpError(404, 'ERR_PRODUCT_NOT_FOUND', 'Product not found.');
    if (prod.status === 'ARCHIVED') {
      throw makeHttpError(400, 'ERR_INVALID_LIFECYCLE_TRANSITION', 'Archived products cannot be submitted directly for approval.');
    }

    await prisma.product.update({
      where: { id: productId },
      data: { status: 'PENDING_APPROVAL', version: { increment: 1 } },
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: worker.id,
      action: 'CATALOG_PRODUCT_SUBMITTED_FOR_APPROVAL',
      resourceType: 'Product',
      resourceId: productId,
      details: { previousStatus: prod.status, newStatus: 'PENDING_APPROVAL' },
      ipAddress,
      userAgent,
    });

    return this.getProductDetail(worker, productId);
  }

  async publishProduct(
    worker: WorkerActor,
    productId: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<AdminProductDetailDTO> {
    const previousStatus = await prisma.$transaction(async (tx) => {
      // Lock product row to serialize against concurrent invalidating edits
      await tx.$queryRaw`SELECT id FROM products WHERE id = ${productId} FOR UPDATE`;

      const product = await tx.product.findUnique({
        where: { id: productId },
        include: {
          category: { select: { isActive: true } },
          variants: { select: { status: true, retailPricePaise: true, mrpPaise: true } },
          media: { select: { id: true } },
        },
      });

      if (!product) {
        throw makeHttpError(404, 'ERR_PRODUCT_NOT_FOUND', 'Product not found.');
      }

      const readiness = evaluatePublicationReadiness(product);
      if (!readiness.isReady) {
        const failedMsg = readiness.checks
          .filter((c) => !c.passed)
          .map((c) => c.message)
          .join(' ');
        throw makeHttpError(400, 'ERR_PUBLICATION_NOT_READY', `Product is not ready for publication: ${failedMsg}`, readiness.checks);
      }

      await tx.product.update({
        where: { id: productId },
        data: {
          status: 'PUBLISHED',
          publishedAt: product.publishedAt || new Date(),
          archivedAt: null,
          version: { increment: 1 },
        },
      });

      return product.status;
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: worker.id,
      action: 'CATALOG_PRODUCT_PUBLISHED',
      resourceType: 'Product',
      resourceId: productId,
      details: { previousStatus, newStatus: 'PUBLISHED' },
      ipAddress,
      userAgent,
    });

    return this.getProductDetail(worker, productId);
  }

  async unpublishProduct(
    worker: WorkerActor,
    productId: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<AdminProductDetailDTO> {
    const prod = await prisma.product.findUnique({ where: { id: productId } });
    if (!prod) throw makeHttpError(404, 'ERR_PRODUCT_NOT_FOUND', 'Product not found.');

    await prisma.product.update({
      where: { id: productId },
      data: {
        status: 'UNPUBLISHED',
        version: { increment: 1 },
      },
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: worker.id,
      action: 'CATALOG_PRODUCT_UNPUBLISHED',
      resourceType: 'Product',
      resourceId: productId,
      details: { previousStatus: prod.status, newStatus: 'UNPUBLISHED' },
      ipAddress,
      userAgent,
    });

    return this.getProductDetail(worker, productId);
  }

  async archiveProduct(
    worker: WorkerActor,
    productId: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<AdminProductDetailDTO> {
    const prevStatus = await prisma.$transaction(async (tx) => {
      const prod = await tx.product.findUnique({ where: { id: productId } });
      if (!prod) throw makeHttpError(404, 'ERR_PRODUCT_NOT_FOUND', 'Product not found.');

      await tx.product.update({
        where: { id: productId },
        data: {
          status: 'ARCHIVED',
          archivedAt: new Date(),
          isFeatured: false,
          isNewArrival: false,
          version: { increment: 1 },
        },
      });

      // Mark child variants ARCHIVED while leaving orders, stock ledger, and BOM intact
      await tx.productVariant.updateMany({
        where: { productId },
        data: { status: 'ARCHIVED', version: { increment: 1 } },
      });

      return prod.status;
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: worker.id,
      action: 'CATALOG_PRODUCT_ARCHIVED',
      resourceType: 'Product',
      resourceId: productId,
      details: { previousStatus: prevStatus, newStatus: 'ARCHIVED' },
      ipAddress,
      userAgent,
    });

    return this.getProductDetail(worker, productId);
  }

  /**
   * Safely deletes an unreferenced DRAFT product. Strictly blocks deletion if any operational history exists.
   */
  async deleteDraftProduct(
    worker: WorkerActor,
    productId: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<{ deleted: true; productId: string }> {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: {
        media: true,
        _count: {
          select: {
            boms: true,
            wishlistItems: true,
            reviews: true,
          },
        },
        variants: {
          include: {
            _count: {
              select: {
                orderItems: true,
                wholesaleOrderItems: true,
                productionOrders: true,
                manufacturingBatches: true,
                stockMovements: true,
                stockReservations: true,
                cartItems: true,
                bomOverrides: true,
              },
            },
            stockPositions: {
              select: { saleableOnHand: true, reserved: true, committed: true },
            },
          },
        },
      },
    });

    if (!product) {
      throw makeHttpError(404, 'ERR_PRODUCT_NOT_FOUND', 'Product not found.');
    }

    if (product.status !== 'DRAFT') {
      throw makeHttpError(
        409,
        'ERR_DELETION_NOT_PERMITTED',
        'Only unreferenced DRAFT products can be deleted. Use Archive instead.'
      );
    }

    const hasProductRefs =
      product._count.boms > 0 || product._count.wishlistItems > 0 || product._count.reviews > 0;
    const hasVariantRefs = product.variants.some(
      (v) =>
        v._count.orderItems > 0 ||
        v._count.wholesaleOrderItems > 0 ||
        v._count.productionOrders > 0 ||
        v._count.manufacturingBatches > 0 ||
        v._count.stockMovements > 0 ||
        v._count.stockReservations > 0 ||
        v._count.bomOverrides > 0 ||
        v.stockPositions.some((sp) => sp.saleableOnHand > 0 || sp.reserved > 0 || sp.committed > 0)
    );

    if (hasProductRefs || hasVariantRefs) {
      throw makeHttpError(
        409,
        'ERR_REFERENCED_RECORD',
        'Product has historical orders, BOMs, stock positions, or business references and cannot be deleted. Archive it instead.'
      );
    }

    // Track storageKeys to verify ref count before deleting files
    const candidateStorageKeys = Array.from(
      new Set(product.media.map((m) => m.storageKey).filter((k): k is string => Boolean(k)))
    );

    await prisma.$transaction(async (tx) => {
      const variantIds = product.variants.map((v) => v.id);
      if (variantIds.length > 0) {
        await tx.cartItem.deleteMany({ where: { variantId: { in: variantIds } } });
        await tx.stockPosition.deleteMany({ where: { variantId: { in: variantIds } } });
        await tx.productVariant.deleteMany({ where: { id: { in: variantIds } } });
      }
      await tx.product.delete({ where: { id: productId } });
    });

    for (const key of candidateStorageKeys) {
      const remaining = await prisma.productMedia.count({ where: { storageKey: key } });
      if (remaining === 0) {
        await this.mediaStorage.removeStoredFile(key);
      }
    }

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: worker.id,
      action: 'CATALOG_PRODUCT_DRAFT_DELETED',
      resourceType: 'Product',
      resourceId: productId,
      details: { productCode: product.productCode, slug: product.slug },
      ipAddress,
      userAgent,
    });

    return { deleted: true, productId };
  }

  async bulkOperation(
    worker: WorkerActor,
    input: { productIds: string[]; action: string; collectionId?: string },
    ipAddress?: string,
    userAgent?: string
  ): Promise<BulkCatalogueResultDTO> {
    if (
      (input.action === 'PUBLISH' || input.action === 'UNPUBLISH') &&
      !hasWorkerPermission(worker, 'CATALOG_PUBLISH')
    ) {
      throw makeHttpError(403, 'ERR_FORBIDDEN', 'Requires CATALOG_PUBLISH permission for bulk publication changes.');
    }
    if (input.action === 'ARCHIVE' && !hasWorkerPermission(worker, 'CATALOG_ARCHIVE')) {
      throw makeHttpError(403, 'ERR_FORBIDDEN', 'Requires CATALOG_ARCHIVE permission for bulk archival.');
    }
    if (
      (input.action === 'ASSIGN_COLLECTION' || input.action === 'REMOVE_COLLECTION') &&
      !hasWorkerPermission(worker, 'CATALOG_WRITE')
    ) {
      throw makeHttpError(403, 'ERR_FORBIDDEN', 'Requires CATALOG_WRITE permission for bulk collection assignment.');
    }

    const results: BulkCatalogueResultDTO['results'] = [];

    for (const pid of input.productIds) {
      try {
        if (input.action === 'PUBLISH') {
          await this.publishProduct(worker, pid, ipAddress, userAgent);
          results.push({ productId: pid, status: 'SUCCEEDED' });
        } else if (input.action === 'UNPUBLISH') {
          await this.unpublishProduct(worker, pid, ipAddress, userAgent);
          results.push({ productId: pid, status: 'SUCCEEDED' });
        } else if (input.action === 'ARCHIVE') {
          await this.archiveProduct(worker, pid, ipAddress, userAgent);
          results.push({ productId: pid, status: 'SUCCEEDED' });
        } else if (input.action === 'ASSIGN_COLLECTION') {
          if (!input.collectionId) {
            results.push({ productId: pid, status: 'FAILED', reason: 'Missing collectionId.' });
          } else {
            await prisma.collectionProduct.upsert({
              where: { collectionId_productId: { collectionId: input.collectionId, productId: pid } },
              update: {},
              create: { collectionId: input.collectionId, productId: pid, sortOrder: 0 },
            });
            results.push({ productId: pid, status: 'SUCCEEDED' });
          }
        } else if (input.action === 'REMOVE_COLLECTION') {
          if (!input.collectionId) {
            results.push({ productId: pid, status: 'FAILED', reason: 'Missing collectionId.' });
          } else {
            await prisma.collectionProduct.deleteMany({
              where: { collectionId: input.collectionId, productId: pid },
            });
            results.push({ productId: pid, status: 'SUCCEEDED' });
          }
        }
      } catch (err: any) {
        results.push({
          productId: pid,
          status: 'FAILED',
          reason: err?.message || 'Operation rejected.',
        });
      }
    }

    return {
      totalRequested: input.productIds.length,
      succeededCount: results.filter((r) => r.status === 'SUCCEEDED').length,
      failedCount: results.filter((r) => r.status === 'FAILED').length,
      skippedCount: results.filter((r) => r.status === 'SKIPPED').length,
      results,
    };
  }

  async getAuditHistory(productId?: string, limit = 50): Promise<CatalogueAuditEntryDTO[]> {
    const where: Prisma.AuditLogWhereInput = {
      action: { startsWith: 'CATALOG_' },
    };
    if (productId) {
      where.OR = [
        { resourceId: productId },
        { detailsJson: { path: ['productId'], equals: productId } },
      ];
    }

    const logs = await prisma.auditLog.findMany({
      where,
      orderBy: { timestamp: 'desc' },
      take: limit,
    });

    const workerIds = Array.from(
      new Set(logs.filter((l) => l.actorType === 'WORKER' && l.actorId).map((l) => l.actorId!))
    );
    const workers = workerIds.length
      ? await prisma.worker.findMany({
          where: { id: { in: workerIds } },
          select: { id: true, fullName: true, employeeCode: true },
        })
      : [];
    const workerMap = new Map(workers.map((w) => [w.id, `${w.fullName} (${w.employeeCode})`]));

    return logs.map((l) => ({
      id: l.id,
      actorType: l.actorType,
      actorId: l.actorId,
      actorName: l.actorId ? workerMap.get(l.actorId) || l.actorId : 'SYSTEM',
      action: l.action,
      resourceType: l.resourceType,
      resourceId: l.resourceId,
      correlationId: l.correlationId,
      detailsJson: (l.detailsJson as Record<string, unknown>) ?? null,
      timestamp: l.timestamp.toISOString(),
    }));
  }
}
