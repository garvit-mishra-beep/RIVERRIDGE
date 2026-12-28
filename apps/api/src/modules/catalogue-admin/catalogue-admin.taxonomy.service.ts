import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { recordAuditEvent } from '../../lib/audit';
import { formatPaiseToInr } from '@riverridge/utilities';
import type {
  AdminCategoryDTO,
  AdminCollectionDetailDTO,
  AdminCollectionDTO,
  AdminColorAttributeDTO,
  AdminCouponDTO,
  AdminProductStatus,
  AdminSizeAttributeDTO,
  AdminSizeGuideDTO,
  MerchandisingConfigDTO,
} from '@riverridge/shared-types';
import type {
  AdminCategoryCreateInput,
  AdminCategoryUpdateInput,
  AdminColorAttributeCreateInput,
  AdminSizeAttributeCreateInput,
  AdminSizeGuideInput,
  AdminCollectionCreateInput,
} from '@riverridge/validation';
import { WorkerActor, makeHttpError } from './catalogue-admin.helpers';

export class CatalogueAdminTaxonomyService {
  // ===========================================================================
  // 1. CATEGORIES (WITH CYCLE DETECTION)
  // ===========================================================================

  async listCategories(): Promise<AdminCategoryDTO[]> {
    const categories = await prisma.category.findMany({
      include: {
        parent: { select: { name: true } },
        _count: { select: { products: true } },
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });

    return categories.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      parentId: c.parentId,
      parentName: c.parent?.name ?? null,
      sortOrder: c.sortOrder,
      imageUrl: c.imageUrl,
      isActive: c.isActive,
      productCount: c._count.products,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    }));
  }

  async createCategory(
    worker: WorkerActor,
    input: AdminCategoryCreateInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<AdminCategoryDTO> {
    if (input.parentId) {
      const parent = await prisma.category.findUnique({ where: { id: input.parentId } });
      if (!parent) {
        throw makeHttpError(400, 'ERR_INVALID_PARENT_CATEGORY', 'Parent category not found.');
      }
    }

    try {
      const created = await prisma.category.create({
        data: {
          name: input.name,
          slug: input.slug,
          description: input.description ?? null,
          parentId: input.parentId ?? null,
          sortOrder: input.sortOrder ?? 0,
          imageUrl: input.imageUrl ?? null,
          isActive: input.isActive ?? true,
        },
        include: {
          parent: { select: { name: true } },
          _count: { select: { products: true } },
        },
      });

      await recordAuditEvent({
        actorType: 'WORKER',
        actorId: worker.id,
        action: 'CATALOG_CATEGORY_CREATED',
        resourceType: 'Category',
        resourceId: created.id,
        details: { name: created.name, slug: created.slug },
        ipAddress,
        userAgent,
      });

      return {
        id: created.id,
        name: created.name,
        slug: created.slug,
        description: created.description,
        parentId: created.parentId,
        parentName: created.parent?.name ?? null,
        sortOrder: created.sortOrder,
        imageUrl: created.imageUrl,
        isActive: created.isActive,
        productCount: created._count.products,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      };
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw makeHttpError(409, 'ERR_DUPLICATE_SLUG', `Category slug '${input.slug}' already exists.`);
      }
      throw err;
    }
  }

  async updateCategory(
    worker: WorkerActor,
    categoryId: string,
    input: AdminCategoryUpdateInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<AdminCategoryDTO> {
    const existing = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!existing) {
      throw makeHttpError(404, 'ERR_CATEGORY_NOT_FOUND', 'Category not found.');
    }

    if (input.parentId !== undefined && input.parentId !== null) {
      if (input.parentId === categoryId) {
        throw makeHttpError(400, 'ERR_CATEGORY_CYCLE', 'Category cannot be its own parent.');
      }

      // Walk ancestors from proposed parent to ensure no cycle back to categoryId
      let cursor: string | null = input.parentId;
      const visited = new Set<string>([categoryId]);
      while (cursor) {
        if (visited.has(cursor)) {
          throw makeHttpError(400, 'ERR_CATEGORY_CYCLE', 'Cyclic category hierarchy rejected.');
        }
        visited.add(cursor);
        const parentRow: { parentId: string | null } | null = await prisma.category.findUnique({
          where: { id: cursor },
          select: { parentId: true },
        });
        cursor = parentRow?.parentId ?? null;
      }
    }

    if (input.isActive === false) {
      const publishedProductsCount = await prisma.product.count({
        where: { categoryId, status: 'PUBLISHED' },
      });
      if (publishedProductsCount > 0) {
        throw makeHttpError(
          409,
          'ERR_CATEGORY_IN_USE',
          `Cannot deactivate category while ${publishedProductsCount} published product(s) remain assigned to it.`
        );
      }
    }

    try {
      const updated = await prisma.category.update({
        where: { id: categoryId },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.slug !== undefined ? { slug: input.slug } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.parentId !== undefined ? { parentId: input.parentId } : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
          ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
        include: {
          parent: { select: { name: true } },
          _count: { select: { products: true } },
        },
      });

      await recordAuditEvent({
        actorType: 'WORKER',
        actorId: worker.id,
        action: 'CATALOG_CATEGORY_UPDATED',
        resourceType: 'Category',
        resourceId: categoryId,
        details: { name: updated.name, slug: updated.slug, isActive: updated.isActive },
        ipAddress,
        userAgent,
      });

      return {
        id: updated.id,
        name: updated.name,
        slug: updated.slug,
        description: updated.description,
        parentId: updated.parentId,
        parentName: updated.parent?.name ?? null,
        sortOrder: updated.sortOrder,
        imageUrl: updated.imageUrl,
        isActive: updated.isActive,
        productCount: updated._count.products,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      };
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw makeHttpError(409, 'ERR_DUPLICATE_SLUG', 'Category slug already exists.');
      }
      throw err;
    }
  }

  // ===========================================================================
  // 2. CANONICAL COLOUR & SIZE ATTRIBUTES
  // ===========================================================================

  async listAttributes(): Promise<{
    colors: AdminColorAttributeDTO[];
    sizes: AdminSizeAttributeDTO[];
  }> {
    const [colors, sizes] = await Promise.all([
      prisma.productColorAttribute.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] }),
      prisma.productSizeAttribute.findMany({
        include: { category: { select: { name: true } } },
        orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
      }),
    ]);

    return {
      colors: colors.map((c) => ({
        id: c.id,
        code: c.code,
        name: c.name,
        hexCode: c.hexCode,
        swatchDescription: c.swatchDescription,
        sortOrder: c.sortOrder,
        isActive: c.isActive,
      })),
      sizes: sizes.map((s) => ({
        id: s.id,
        code: s.code,
        displayLabel: s.displayLabel,
        categoryId: s.categoryId,
        categoryName: s.category?.name ?? 'Universal',
        sortOrder: s.sortOrder,
        isActive: s.isActive,
      })),
    };
  }

  async createColorAttribute(
    worker: WorkerActor,
    input: AdminColorAttributeCreateInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<AdminColorAttributeDTO> {
    try {
      const created = await prisma.productColorAttribute.create({
        data: {
          code: input.code.toUpperCase(),
          name: input.name,
          hexCode: input.hexCode.toUpperCase(),
          swatchDescription: input.swatchDescription ?? null,
          sortOrder: input.sortOrder ?? 0,
          isActive: input.isActive ?? true,
        },
      });

      await recordAuditEvent({
        actorType: 'WORKER',
        actorId: worker.id,
        action: 'CATALOG_ATTRIBUTE_COLOR_CREATED',
        resourceType: 'ProductColorAttribute',
        resourceId: created.id,
        details: { code: created.code, name: created.name, hexCode: created.hexCode },
        ipAddress,
        userAgent,
      });

      return created;
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw makeHttpError(409, 'ERR_DUPLICATE_ATTRIBUTE', 'Colour code or name already exists.');
      }
      throw err;
    }
  }

  async toggleColorAttribute(worker: WorkerActor, id: string, isActive: boolean): Promise<AdminColorAttributeDTO> {
    const existing = await prisma.productColorAttribute.findUnique({ where: { id } });
    if (!existing) throw makeHttpError(404, 'ERR_NOT_FOUND', 'Colour attribute not found.');

    const updated = await prisma.productColorAttribute.update({
      where: { id },
      data: { isActive },
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: worker.id,
      action: 'CATALOG_ATTRIBUTE_COLOR_TOGGLED',
      resourceType: 'ProductColorAttribute',
      resourceId: id,
      details: { code: updated.code, isActive },
    });

    return updated;
  }

  async createSizeAttribute(
    worker: WorkerActor,
    input: AdminSizeAttributeCreateInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<AdminSizeAttributeDTO> {
    try {
      const created = await prisma.productSizeAttribute.create({
        data: {
          code: input.code.toUpperCase(),
          displayLabel: input.displayLabel,
          categoryId: input.categoryId ?? null,
          sortOrder: input.sortOrder ?? 0,
          isActive: input.isActive ?? true,
        },
        include: { category: { select: { name: true } } },
      });

      await recordAuditEvent({
        actorType: 'WORKER',
        actorId: worker.id,
        action: 'CATALOG_ATTRIBUTE_SIZE_CREATED',
        resourceType: 'ProductSizeAttribute',
        resourceId: created.id,
        details: { code: created.code, displayLabel: created.displayLabel, categoryId: created.categoryId },
        ipAddress,
        userAgent,
      });

      return {
        id: created.id,
        code: created.code,
        displayLabel: created.displayLabel,
        categoryId: created.categoryId,
        categoryName: created.category?.name ?? 'Universal',
        sortOrder: created.sortOrder,
        isActive: created.isActive,
      };
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw makeHttpError(409, 'ERR_DUPLICATE_ATTRIBUTE', 'Size code already exists for this category.');
      }
      throw err;
    }
  }

  async toggleSizeAttribute(worker: WorkerActor, id: string, isActive: boolean): Promise<AdminSizeAttributeDTO> {
    const existing = await prisma.productSizeAttribute.findUnique({ where: { id } });
    if (!existing) throw makeHttpError(404, 'ERR_NOT_FOUND', 'Size attribute not found.');

    const updated = await prisma.productSizeAttribute.update({
      where: { id },
      data: { isActive },
      include: { category: { select: { name: true } } },
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: worker.id,
      action: 'CATALOG_ATTRIBUTE_SIZE_TOGGLED',
      resourceType: 'ProductSizeAttribute',
      resourceId: id,
      details: { code: updated.code, isActive },
    });

    return {
      id: updated.id,
      code: updated.code,
      displayLabel: updated.displayLabel,
      categoryId: updated.categoryId,
      categoryName: updated.category?.name ?? 'Universal',
      sortOrder: updated.sortOrder,
      isActive: updated.isActive,
    };
  }

  // ===========================================================================
  // 3. SIZE GUIDES
  // ===========================================================================

  async listSizeGuides(): Promise<AdminSizeGuideDTO[]> {
    const list = await prisma.sizeGuide.findMany({
      include: {
        category: { select: { name: true } },
        product: { select: { name: true } },
      },
      orderBy: { name: 'asc' },
    });

    return list.map((g) => ({
      id: g.id,
      categoryId: g.categoryId,
      categoryName: g.category?.name ?? null,
      productId: g.productId,
      productName: g.product?.name ?? null,
      name: g.name,
      unit: g.unit,
      isBodyMeasurement: g.isBodyMeasurement,
      measurementsJson: (g.measurementsJson as Array<Record<string, string | number>>) || [],
      createdAt: g.createdAt.toISOString(),
      updatedAt: g.updatedAt.toISOString(),
    }));
  }

  async upsertSizeGuide(
    worker: WorkerActor,
    sizeGuideId: string | null,
    input: AdminSizeGuideInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<AdminSizeGuideDTO> {
    const data = {
      categoryId: input.categoryId ?? null,
      productId: input.productId ?? null,
      name: input.name,
      unit: input.unit,
      isBodyMeasurement: input.isBodyMeasurement,
      measurementsJson: input.measurementsJson as Prisma.InputJsonValue,
    };

    const record = sizeGuideId
      ? await prisma.sizeGuide.update({
          where: { id: sizeGuideId },
          data,
          include: { category: { select: { name: true } }, product: { select: { name: true } } },
        })
      : await prisma.sizeGuide.create({
          data,
          include: { category: { select: { name: true } }, product: { select: { name: true } } },
        });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: worker.id,
      action: sizeGuideId ? 'CATALOG_SIZE_GUIDE_UPDATED' : 'CATALOG_SIZE_GUIDE_CREATED',
      resourceType: 'SizeGuide',
      resourceId: record.id,
      details: { name: record.name, unit: record.unit, isBodyMeasurement: record.isBodyMeasurement },
      ipAddress,
      userAgent,
    });

    return {
      id: record.id,
      categoryId: record.categoryId,
      categoryName: record.category?.name ?? null,
      productId: record.productId,
      productName: record.product?.name ?? null,
      name: record.name,
      unit: record.unit,
      isBodyMeasurement: record.isBodyMeasurement,
      measurementsJson: (record.measurementsJson as Array<Record<string, string | number>>) || [],
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  }

  // ===========================================================================
  // 4. COLLECTIONS MANAGEMENT
  // ===========================================================================

  async listCollections(): Promise<AdminCollectionDTO[]> {
    const cols = await prisma.collection.findMany({
      include: {
        collectionProducts: {
          include: { product: { select: { status: true } } },
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });

    return cols.map((col) => ({
      id: col.id,
      name: col.name,
      slug: col.slug,
      description: col.description,
      imageUrl: col.imageUrl,
      isPublished: col.isPublished,
      isFeatured: col.isFeatured,
      scheduledPublishAt: col.scheduledPublishAt ? col.scheduledPublishAt.toISOString() : null,
      publishedAt: col.publishedAt ? col.publishedAt.toISOString() : null,
      archivedAt: col.archivedAt ? col.archivedAt.toISOString() : null,
      sortOrder: col.sortOrder,
      totalProductCount: col.collectionProducts.length,
      publishedProductCount: col.collectionProducts.filter((cp) => cp.product.status === 'PUBLISHED').length,
      createdAt: col.createdAt.toISOString(),
      updatedAt: col.updatedAt.toISOString(),
    }));
  }

  async getCollectionDetail(collectionId: string): Promise<AdminCollectionDetailDTO> {
    const col = await prisma.collection.findUnique({
      where: { id: collectionId },
      include: {
        collectionProducts: {
          orderBy: { sortOrder: 'asc' },
          include: {
            product: {
              include: {
                media: { where: { isPrimary: true }, take: 1 },
              },
            },
          },
        },
      },
    });

    if (!col) {
      throw makeHttpError(404, 'ERR_COLLECTION_NOT_FOUND', 'Collection not found.');
    }

    return {
      id: col.id,
      name: col.name,
      slug: col.slug,
      description: col.description,
      imageUrl: col.imageUrl,
      isPublished: col.isPublished,
      isFeatured: col.isFeatured,
      scheduledPublishAt: col.scheduledPublishAt ? col.scheduledPublishAt.toISOString() : null,
      publishedAt: col.publishedAt ? col.publishedAt.toISOString() : null,
      archivedAt: col.archivedAt ? col.archivedAt.toISOString() : null,
      sortOrder: col.sortOrder,
      totalProductCount: col.collectionProducts.length,
      publishedProductCount: col.collectionProducts.filter((cp) => cp.product.status === 'PUBLISHED').length,
      createdAt: col.createdAt.toISOString(),
      updatedAt: col.updatedAt.toISOString(),
      products: col.collectionProducts.map((cp) => ({
        productId: cp.product.id,
        name: cp.product.name,
        slug: cp.product.slug,
        productCode: cp.product.productCode,
        status: cp.product.status as AdminProductStatus,
        primaryImage: cp.product.media[0]?.url ?? null,
        sortOrder: cp.sortOrder,
      })),
    };
  }

  async createCollection(
    worker: WorkerActor,
    input: AdminCollectionCreateInput,
    ipAddress?: string,
    userAgent?: string
  ): Promise<AdminCollectionDetailDTO> {
    try {
      const col = await prisma.collection.create({
        data: {
          name: input.name,
          slug: input.slug,
          description: input.description ?? null,
          imageUrl: input.imageUrl ?? null,
          isPublished: input.isPublished ?? false,
          isFeatured: input.isFeatured ?? false,
          scheduledPublishAt: input.scheduledPublishAt ? new Date(input.scheduledPublishAt) : null,
          publishedAt: input.isPublished ? new Date() : null,
          sortOrder: input.sortOrder ?? 0,
        },
      });

      await recordAuditEvent({
        actorType: 'WORKER',
        actorId: worker.id,
        action: 'CATALOG_COLLECTION_CREATED',
        resourceType: 'Collection',
        resourceId: col.id,
        details: { name: col.name, slug: col.slug, isPublished: col.isPublished },
        ipAddress,
        userAgent,
      });

      return this.getCollectionDetail(col.id);
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw makeHttpError(409, 'ERR_DUPLICATE_SLUG', `Collection slug '${input.slug}' already exists.`);
      }
      throw err;
    }
  }

  async updateCollection(
    worker: WorkerActor,
    collectionId: string,
    input: Partial<AdminCollectionCreateInput> & { archived?: boolean },
    ipAddress?: string,
    userAgent?: string
  ): Promise<AdminCollectionDetailDTO> {
    const existing = await prisma.collection.findUnique({ where: { id: collectionId } });
    if (!existing) throw makeHttpError(404, 'ERR_COLLECTION_NOT_FOUND', 'Collection not found.');

    const updated = await prisma.collection.update({
      where: { id: collectionId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.slug !== undefined ? { slug: input.slug } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
        ...(input.isFeatured !== undefined ? { isFeatured: input.isFeatured } : {}),
        ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        ...(input.scheduledPublishAt !== undefined
          ? { scheduledPublishAt: input.scheduledPublishAt ? new Date(input.scheduledPublishAt) : null }
          : {}),
        ...(input.isPublished !== undefined
          ? {
              isPublished: input.isPublished,
              publishedAt: input.isPublished ? existing.publishedAt || new Date() : existing.publishedAt,
            }
          : {}),
        ...(input.archived ? { isPublished: false, archivedAt: new Date() } : {}),
      },
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: worker.id,
      action: 'CATALOG_COLLECTION_UPDATED',
      resourceType: 'Collection',
      resourceId: collectionId,
      details: { name: updated.name, isPublished: updated.isPublished },
      ipAddress,
      userAgent,
    });

    return this.getCollectionDetail(collectionId);
  }

  async setCollectionProducts(
    worker: WorkerActor,
    collectionId: string,
    products: Array<{ productId: string; sortOrder: number }>,
    ipAddress?: string,
    userAgent?: string
  ): Promise<AdminCollectionDetailDTO> {
    const existing = await prisma.collection.findUnique({ where: { id: collectionId } });
    if (!existing) throw makeHttpError(404, 'ERR_COLLECTION_NOT_FOUND', 'Collection not found.');

    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM collections WHERE id = ${collectionId} FOR UPDATE`;
      await tx.collectionProduct.deleteMany({ where: { collectionId } });
      if (products.length > 0) {
        await tx.collectionProduct.createMany({
          data: products.map((p, idx) => ({
            collectionId,
            productId: p.productId,
            sortOrder: p.sortOrder ?? idx + 1,
          })),
          skipDuplicates: true,
        });
      }
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: worker.id,
      action: 'CATALOG_COLLECTION_MEMBERS_UPDATED',
      resourceType: 'Collection',
      resourceId: collectionId,
      details: { productCount: products.length },
      ipAddress,
      userAgent,
    });

    return this.getCollectionDetail(collectionId);
  }

  // ===========================================================================
  // 5. MERCHANDISING CONFIGURATION
  // ===========================================================================

  async getMerchandisingConfig(): Promise<MerchandisingConfigDTO> {
    const config = await prisma.merchandisingConfig.upsert({
      where: { key: 'HOMEPAGE_PRIMARY' },
      update: {},
      create: { key: 'HOMEPAGE_PRIMARY' },
    });

    const [featuredProducts, featuredCollections, newArrivals] = await Promise.all([
      prisma.product.findMany({
        where: { isFeatured: true, status: { not: 'ARCHIVED' } },
        orderBy: [{ featuredOrder: 'asc' }, { updatedAt: 'desc' }],
        include: { media: { where: { isPrimary: true }, take: 1 } },
      }),
      prisma.collection.findMany({
        where: { isFeatured: true },
        orderBy: { sortOrder: 'asc' },
      }),
      prisma.product.findMany({
        where: { isNewArrival: true, status: { not: 'ARCHIVED' } },
        orderBy: { publishedAt: 'desc' },
      }),
    ]);

    return {
      id: config.id,
      key: config.key,
      heroEyebrow: config.heroEyebrow,
      heroTitle: config.heroTitle,
      heroSubtitle: config.heroSubtitle,
      heroCtaLabel: config.heroCtaLabel,
      heroCtaHref: config.heroCtaHref,
      campaignBannerTitle: config.campaignBannerTitle,
      campaignBannerSubtitle: config.campaignBannerSubtitle,
      campaignBannerActive: config.campaignBannerActive,
      updatedAt: config.updatedAt.toISOString(),
      featuredProducts: featuredProducts.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        status: p.status as AdminProductStatus,
        featuredOrder: p.featuredOrder,
        primaryImage: p.media[0]?.url ?? null,
      })),
      featuredCollections: featuredCollections.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        isPublished: c.isPublished,
        sortOrder: c.sortOrder,
      })),
      newArrivals: newArrivals.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        status: p.status as AdminProductStatus,
        publishedAt: p.publishedAt ? p.publishedAt.toISOString() : null,
      })),
    };
  }

  async updateMerchandisingConfig(
    worker: WorkerActor,
    input: {
      heroEyebrow?: string;
      heroTitle?: string;
      heroSubtitle?: string;
      heroCtaLabel?: string;
      heroCtaHref?: string;
      campaignBannerTitle?: string | null;
      campaignBannerSubtitle?: string | null;
      campaignBannerActive?: boolean;
      featuredProductIds?: string[];
      featuredCollectionIds?: string[];
      newArrivalProductIds?: string[];
    },
    ipAddress?: string,
    userAgent?: string
  ): Promise<MerchandisingConfigDTO> {
    await prisma.$transaction(async (tx) => {
      await tx.merchandisingConfig.upsert({
        where: { key: 'HOMEPAGE_PRIMARY' },
        update: {
          ...(input.heroEyebrow !== undefined ? { heroEyebrow: input.heroEyebrow } : {}),
          ...(input.heroTitle !== undefined ? { heroTitle: input.heroTitle } : {}),
          ...(input.heroSubtitle !== undefined ? { heroSubtitle: input.heroSubtitle } : {}),
          ...(input.heroCtaLabel !== undefined ? { heroCtaLabel: input.heroCtaLabel } : {}),
          ...(input.heroCtaHref !== undefined ? { heroCtaHref: input.heroCtaHref } : {}),
          ...(input.campaignBannerTitle !== undefined ? { campaignBannerTitle: input.campaignBannerTitle } : {}),
          ...(input.campaignBannerSubtitle !== undefined ? { campaignBannerSubtitle: input.campaignBannerSubtitle } : {}),
          ...(input.campaignBannerActive !== undefined ? { campaignBannerActive: input.campaignBannerActive } : {}),
          updatedByWorkerId: worker.id,
        },
        create: {
          key: 'HOMEPAGE_PRIMARY',
          heroEyebrow: input.heroEyebrow || 'Direct From Atelier',
          heroTitle: input.heroTitle || 'Refined Menswear for Everyday Distinction',
          heroSubtitle: input.heroSubtitle || 'Timeless pieces, thoughtfully made.',
          heroCtaLabel: input.heroCtaLabel || 'Shop New In',
          heroCtaHref: input.heroCtaHref || '/new-in',
          campaignBannerTitle: input.campaignBannerTitle ?? null,
          campaignBannerSubtitle: input.campaignBannerSubtitle ?? null,
          campaignBannerActive: input.campaignBannerActive ?? false,
          updatedByWorkerId: worker.id,
        },
      });

      if (input.featuredProductIds !== undefined) {
        await tx.product.updateMany({ data: { isFeatured: false, featuredOrder: null } });
        for (let i = 0; i < input.featuredProductIds.length; i++) {
          await tx.product.updateMany({
            where: { id: input.featuredProductIds[i], status: { not: 'ARCHIVED' } },
            data: { isFeatured: true, featuredOrder: i + 1 },
          });
        }
      }

      if (input.featuredCollectionIds !== undefined) {
        await tx.collection.updateMany({ data: { isFeatured: false } });
        if (input.featuredCollectionIds.length > 0) {
          await tx.collection.updateMany({
            where: { id: { in: input.featuredCollectionIds } },
            data: { isFeatured: true },
          });
        }
      }

      if (input.newArrivalProductIds !== undefined) {
        await tx.product.updateMany({ data: { isNewArrival: false } });
        if (input.newArrivalProductIds.length > 0) {
          await tx.product.updateMany({
            where: { id: { in: input.newArrivalProductIds }, status: { not: 'ARCHIVED' } },
            data: { isNewArrival: true },
          });
        }
      }
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: worker.id,
      action: 'CATALOG_MERCHANDISING_UPDATED',
      resourceType: 'MerchandisingConfig',
      resourceId: 'HOMEPAGE_PRIMARY',
      details: {
        featuredProductsCount: input.featuredProductIds?.length,
        featuredCollectionsCount: input.featuredCollectionIds?.length,
        campaignBannerActive: input.campaignBannerActive,
      },
      ipAddress,
      userAgent,
    });

    return this.getMerchandisingConfig();
  }

  // ===========================================================================
  // 6. PROMOTIONAL COUPONS ADMINISTRATION (PRESERVING USAGE COUNT & HISTORY)
  // ===========================================================================

  async listCoupons(): Promise<AdminCouponDTO[]> {
    const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
    return coupons.map((c) => this.mapCouponDto(c));
  }

  async createCoupon(
    worker: WorkerActor,
    input: any,
    ipAddress?: string,
    userAgent?: string
  ): Promise<AdminCouponDTO> {
    try {
      const created = await prisma.coupon.create({
        data: {
          code: input.code.toUpperCase(),
          description: input.description ?? null,
          discountType: input.discountType,
          discountValue: input.discountValue,
          minOrderValuePaise: input.minOrderValuePaise ?? 0,
          maxDiscountPaise: input.maxDiscountPaise ?? null,
          usageLimit: input.usageLimit ?? null,
          usageCount: 0,
          perCustomerLimit: input.perCustomerLimit ?? 1,
          applicableProductIds: input.applicableProductIds ?? undefined,
          applicableCategoryIds: input.applicableCategoryIds ?? undefined,
          startsAt: input.startsAt ? new Date(input.startsAt) : new Date(),
          expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
          isActive: input.isActive ?? true,
        },
      });

      await recordAuditEvent({
        actorType: 'WORKER',
        actorId: worker.id,
        action: 'CATALOG_COUPON_CREATED',
        resourceType: 'Coupon',
        resourceId: created.id,
        details: { code: created.code, discountType: created.discountType, discountValue: created.discountValue },
        ipAddress,
        userAgent,
      });

      return this.mapCouponDto(created);
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw makeHttpError(409, 'ERR_DUPLICATE_COUPON', `Coupon code '${input.code}' already exists.`);
      }
      throw err;
    }
  }

  async updateCoupon(
    worker: WorkerActor,
    couponId: string,
    input: any,
    ipAddress?: string,
    userAgent?: string
  ): Promise<AdminCouponDTO> {
    const existing = await prisma.coupon.findUnique({ where: { id: couponId } });
    if (!existing) throw makeHttpError(404, 'ERR_COUPON_NOT_FOUND', 'Coupon not found.');

    // Strictly NEVER reset usageCount when editing coupon configuration
    const updated = await prisma.coupon.update({
      where: { id: couponId },
      data: {
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.discountType !== undefined ? { discountType: input.discountType } : {}),
        ...(input.discountValue !== undefined ? { discountValue: input.discountValue } : {}),
        ...(input.minOrderValuePaise !== undefined ? { minOrderValuePaise: input.minOrderValuePaise } : {}),
        ...(input.maxDiscountPaise !== undefined ? { maxDiscountPaise: input.maxDiscountPaise } : {}),
        ...(input.usageLimit !== undefined ? { usageLimit: input.usageLimit } : {}),
        ...(input.perCustomerLimit !== undefined ? { perCustomerLimit: input.perCustomerLimit } : {}),
        ...(input.applicableProductIds !== undefined
          ? { applicableProductIds: input.applicableProductIds ?? Prisma.JsonNull }
          : {}),
        ...(input.applicableCategoryIds !== undefined
          ? { applicableCategoryIds: input.applicableCategoryIds ?? Prisma.JsonNull }
          : {}),
        ...(input.startsAt !== undefined ? { startsAt: new Date(input.startsAt) } : {}),
        ...(input.expiresAt !== undefined
          ? { expiresAt: input.expiresAt ? new Date(input.expiresAt) : null }
          : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: worker.id,
      action: 'CATALOG_COUPON_UPDATED',
      resourceType: 'Coupon',
      resourceId: couponId,
      details: {
        code: updated.code,
        isActive: updated.isActive,
        preservedUsageCount: updated.usageCount,
      },
      ipAddress,
      userAgent,
    });

    return this.mapCouponDto(updated);
  }

  private mapCouponDto(c: any): AdminCouponDTO {
    return {
      id: c.id,
      code: c.code,
      description: c.description ?? null,
      discountType: c.discountType,
      discountValue: c.discountValue,
      minOrderValuePaise: c.minOrderValuePaise,
      minOrderValueInr: formatPaiseToInr(c.minOrderValuePaise),
      maxDiscountPaise: c.maxDiscountPaise ?? null,
      maxDiscountInr: c.maxDiscountPaise ? formatPaiseToInr(c.maxDiscountPaise) : null,
      usageLimit: c.usageLimit ?? null,
      usageCount: c.usageCount,
      perCustomerLimit: c.perCustomerLimit,
      applicableProductIds: Array.isArray(c.applicableProductIds) ? c.applicableProductIds : null,
      applicableCategoryIds: Array.isArray(c.applicableCategoryIds) ? c.applicableCategoryIds : null,
      startsAt: c.startsAt.toISOString(),
      expiresAt: c.expiresAt ? c.expiresAt.toISOString() : null,
      isActive: c.isActive,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    };
  }
}
