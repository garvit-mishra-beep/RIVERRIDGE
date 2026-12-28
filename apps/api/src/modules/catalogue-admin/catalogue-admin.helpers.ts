import { formatPaiseToInr } from '@riverridge/utilities';
import type {
  AdminProductDetailDTO,
  AdminProductListItemDTO,
  AdminProductStatus,
  AdminVariantDTO,
  PublicationReadinessCheckItem,
  PublicationReadinessDTO,
} from '@riverridge/shared-types';

export interface WorkerActor {
  id: string;
  employeeCode: string;
  email: string;
  fullName: string;
  roles: Array<{ id: string; name: string }>;
  permissions: string[];
}

export function hasWorkerPermission(worker: WorkerActor, permissionCode: string): boolean {
  if (worker.roles.some((r) => r.name === 'OWNER')) return true;
  return worker.permissions.includes(permissionCode);
}

export function makeHttpError(statusCode: number, code: string, message: string, details?: unknown): Error {
  const err = new Error(message);
  (err as any).statusCode = statusCode;
  (err as any).code = code;
  if (details !== undefined) {
    (err as any).details = details;
  }
  return err;
}

export function evaluatePublicationReadiness(product: {
  id: string;
  name?: string | null;
  slug?: string | null;
  description?: string | null;
  category?: { isActive: boolean } | null;
  variants: Array<{
    status: string;
    retailPricePaise: number;
    mrpPaise: number;
  }>;
  media: Array<{ id: string }>;
}): PublicationReadinessDTO {
  const activeVariants = product.variants.filter((v) => v.status === 'PUBLISHED');
  const hasValidPricing =
    activeVariants.length > 0 &&
    activeVariants.every((v) => v.retailPricePaise > 0 && v.mrpPaise > 0 && v.retailPricePaise <= v.mrpPaise);

  const checks: PublicationReadinessCheckItem[] = [
    {
      key: 'name_and_slug',
      label: 'Product Name & Unique Slug',
      passed: Boolean(product.name && product.name.trim().length >= 3 && product.slug && product.slug.trim().length >= 3),
      message: product.name && product.slug ? 'Valid product name and slug configured.' : 'Missing valid name or slug.',
    },
    {
      key: 'active_category',
      label: 'Active Category Assignment',
      passed: Boolean(product.category && product.category.isActive),
      message: product.category?.isActive ? 'Assigned to an active category.' : 'Assigned category is inactive or missing.',
    },
    {
      key: 'description',
      label: 'Detailed Product Description',
      passed: Boolean(product.description && product.description.trim().length >= 10),
      message:
        product.description && product.description.trim().length >= 10
          ? 'Product description meets minimum length.'
          : 'Detailed description (min 10 chars) is required.',
    },
    {
      key: 'active_sku',
      label: 'At Least One Published SKU Variant',
      passed: activeVariants.length > 0,
      message:
        activeVariants.length > 0
          ? `${activeVariants.length} published SKU variant(s) present.`
          : 'At least one active/published SKU variant is required.',
    },
    {
      key: 'valid_retail_pricing',
      label: 'Valid Retail MRP & Selling Pricing',
      passed: hasValidPricing,
      message: hasValidPricing
        ? 'All published SKUs have valid positive retail pricing (<= MRP).'
        : 'All published SKUs must have positive retail price <= MRP.',
    },
    {
      key: 'primary_media',
      label: 'Product Media Assets',
      passed: product.media.length > 0,
      message:
        product.media.length > 0
          ? `${product.media.length} media asset(s) linked.`
          : 'At least one product image is required before publication.',
    },
  ];

  return {
    productId: product.id,
    isReady: checks.every((c) => c.passed),
    checks,
  };
}

export function mapVariantToAdminDto(v: any, includeWholesale: boolean): AdminVariantDTO {
  let onlineAvailable = 0;
  let wholesaleAvailable = 0;
  let sharedAvailable = 0;

  if (Array.isArray(v.stockPositions)) {
    for (const pos of v.stockPositions) {
      if (pos.pool === 'ONLINE') onlineAvailable += Math.max(0, pos.available);
      if (pos.pool === 'WHOLESALE') wholesaleAvailable += Math.max(0, pos.available);
      if (pos.pool === 'SHARED') sharedAvailable += Math.max(0, pos.available);
    }
  }

  const refCounts = v._count || {};
  const hasOperationalReferences =
    (refCounts.orderItems || 0) > 0 ||
    (refCounts.wholesaleOrderItems || 0) > 0 ||
    (refCounts.productionOrders || 0) > 0 ||
    (refCounts.manufacturingBatches || 0) > 0 ||
    (refCounts.stockMovements || 0) > 0 ||
    (refCounts.stockReservations || 0) > 0 ||
    (refCounts.bomOverrides || 0) > 0;

  return {
    id: v.id,
    productId: v.productId,
    sku: v.sku,
    color: v.color,
    colorHex: v.colorHex,
    size: v.size,
    mrpPaise: v.mrpPaise,
    mrpInr: formatPaiseToInr(v.mrpPaise),
    retailPricePaise: v.retailPricePaise,
    retailPriceInr: formatPaiseToInr(v.retailPricePaise),
    wholesalePricePaise: includeWholesale ? v.wholesalePricePaise : null,
    wholesalePriceInr: includeWholesale ? formatPaiseToInr(v.wholesalePricePaise) : null,
    barcode: v.barcode,
    weightGrams: v.weightGrams,
    status: v.status as AdminProductStatus,
    version: v.version ?? 1,
    onlineAvailable,
    wholesaleAvailable,
    sharedAvailable,
    hasOperationalReferences,
    wholesaleTiers:
      includeWholesale && Array.isArray(v.wholesalePricing)
        ? v.wholesalePricing.map((t: any) => ({
            id: t.id,
            variantId: t.variantId,
            buyerTier: t.buyerTier,
            minQuantity: t.minQuantity,
            unitPricePaise: t.unitPricePaise,
            unitPriceInr: formatPaiseToInr(t.unitPricePaise),
            effectiveFrom: t.effectiveFrom.toISOString(),
            effectiveTo: t.effectiveTo ? t.effectiveTo.toISOString() : null,
            isActive: t.isActive,
          }))
        : undefined,
    createdAt: v.createdAt.toISOString(),
    updatedAt: v.updatedAt.toISOString(),
  };
}

export function mapProductToListItemDto(p: any, includeWholesale: boolean): AdminProductListItemDTO {
  const variants = p.variants || [];
  const activeVariants = variants.filter((v: any) => v.status === 'PUBLISHED');
  const mediaList = p.media || [];
  const primaryMedia = mediaList.find((m: any) => m.isPrimary) || mediaList[0] || null;

  const retailPrices = variants.map((v: any) => v.retailPricePaise);
  const retailMin = retailPrices.length > 0 ? Math.min(...retailPrices) : 0;
  const retailMax = retailPrices.length > 0 ? Math.max(...retailPrices) : 0;
  const retailPriceRangeInr =
    retailPrices.length === 0
      ? 'Not Priced'
      : retailMin === retailMax
      ? formatPaiseToInr(retailMin)
      : `${formatPaiseToInr(retailMin)} - ${formatPaiseToInr(retailMax)}`;

  let wholesaleMin: number | null = null;
  let wholesaleRange: string | null = null;
  if (includeWholesale) {
    const wsPrices = variants.map((v: any) => v.wholesalePricePaise).filter((n: number) => n > 0);
    if (wsPrices.length > 0) {
      wholesaleMin = Math.min(...wsPrices);
      const wholesaleMax = Math.max(...wsPrices);
      wholesaleRange =
        wholesaleMin === wholesaleMax
          ? formatPaiseToInr(wholesaleMin)
          : `${formatPaiseToInr(wholesaleMin)} - ${formatPaiseToInr(wholesaleMax)}`;
    }
  }

  let totalOnlineAvailable = 0;
  for (const v of activeVariants) {
    for (const sp of v.stockPositions || []) {
      if (sp.pool === 'ONLINE' || sp.pool === 'SHARED') {
        totalOnlineAvailable += Math.max(0, sp.available);
      }
    }
  }

  return {
    id: p.id,
    productCode: p.productCode ?? null,
    name: p.name,
    slug: p.slug,
    category: {
      id: p.category?.id || '',
      name: p.category?.name || '',
      slug: p.category?.slug || '',
    },
    primaryImage: primaryMedia ? primaryMedia.url : null,
    variantCount: variants.length,
    activeVariantCount: activeVariants.length,
    retailPriceMinPaise: retailMin,
    retailPriceMaxPaise: retailMax,
    retailPriceRangeInr,
    wholesalePriceMinPaise: includeWholesale ? wholesaleMin : null,
    wholesalePriceRangeInr: includeWholesale ? wholesaleRange : null,
    status: p.status as AdminProductStatus,
    isFeatured: Boolean(p.isFeatured),
    isNewArrival: Boolean(p.isNewArrival),
    totalOnlineAvailable,
    hasMedia: mediaList.length > 0,
    collections: (p.collectionProducts || []).map((cp: any) => ({
      id: cp.collection.id,
      name: cp.collection.name,
      slug: cp.collection.slug,
    })),
    version: p.version ?? 1,
    updatedAt: p.updatedAt.toISOString(),
  };
}

export function mapProductToDetailDto(p: any, includeWholesale: boolean): AdminProductDetailDTO {
  const readiness = evaluatePublicationReadiness(p);
  return {
    id: p.id,
    productCode: p.productCode ?? null,
    name: p.name,
    slug: p.slug,
    shortDescription: p.shortDescription ?? null,
    description: p.description,
    category: {
      id: p.category.id,
      name: p.category.name,
      slug: p.category.slug,
    },
    status: p.status as AdminProductStatus,
    brand: p.brand,
    fabricInfo: p.fabricInfo ?? null,
    fit: p.fit ?? null,
    careInstructions: p.careInstructions ?? null,
    specificationsJson: (p.specificationsJson as Record<string, unknown>) ?? null,
    seoTitle: p.seoTitle ?? null,
    seoDescription: p.seoDescription ?? null,
    searchKeywords: p.searchKeywords || [],
    sizeGuideId: p.sizeGuideId ?? null,
    isFeatured: Boolean(p.isFeatured),
    featuredOrder: p.featuredOrder ?? null,
    isNewArrival: Boolean(p.isNewArrival),
    publishedAt: p.publishedAt ? p.publishedAt.toISOString() : null,
    archivedAt: p.archivedAt ? p.archivedAt.toISOString() : null,
    version: p.version ?? 1,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    variants: (p.variants || []).map((v: any) => mapVariantToAdminDto(v, includeWholesale)),
    media: (p.media || []).map((m: any) => ({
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
      sourceType: m.sourceType || 'SEED_ASSET',
      originalFilename: m.originalFilename ?? null,
      licenseNotes: m.licenseNotes ?? null,
      sortOrder: m.sortOrder,
      isPrimary: m.isPrimary,
      createdAt: m.createdAt.toISOString(),
    })),
    collections: (p.collectionProducts || []).map((cp: any) => ({
      id: cp.collection.id,
      name: cp.collection.name,
      slug: cp.collection.slug,
      sortOrder: cp.sortOrder,
    })),
    readiness,
  };
}
