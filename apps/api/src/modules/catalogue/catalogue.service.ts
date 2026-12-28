import { CatalogueRepository, ProductQueryFilters } from './catalogue.repository';
import { formatPaiseToInr } from '@riverridge/utilities';
import type {
  PublicCategory,
  PublicProductListItem,
  PublicProductDetail,
  PublicProductVariant,
  PublicCollection,
  PublicFilterOptions,
  PublicAvailabilityResponse,
  SearchSuggestionItem,
  PublicSizeGuide,
} from '@riverridge/shared-types';
import type { ProductSortOption } from '@riverridge/validation';

export class CatalogueService {
  constructor(private readonly repo: CatalogueRepository = new CatalogueRepository()) {}

  /**
   * Helper: Map Prisma product to PublicProductListItem.
   */
  private mapToListItem(product: any): PublicProductListItem {
    // Primary & Secondary Image resolution
    const primaryImg = product.media?.find((m: any) => m.isPrimary)?.url ||
      product.media?.[0]?.url ||
      this.getFallbackImage(product.category?.slug);
    const secondaryImg = product.media?.find((m: any) => !m.isPrimary)?.url;

    // Price calculation from published variants
    const validVariants = product.variants || [];
    let minPricePaise = 0;
    let minMrpPaise = 0;

    if (validVariants.length > 0) {
      minPricePaise = Math.min(...validVariants.map((v: any) => v.retailPricePaise));
      minMrpPaise = Math.min(...validVariants.map((v: any) => v.mrpPaise));
    }

    const hasDiscount = minMrpPaise > minPricePaise;
    const discountPercent = hasDiscount
      ? Math.round(((minMrpPaise - minPricePaise) / minMrpPaise) * 100)
      : undefined;

    // Distinct colors and sizes
    const colorMap = new Map<string, string>();
    const sizeSet = new Set<string>();
    let totalStock = 0;

    for (const v of validVariants) {
      if (!colorMap.has(v.color)) {
        colorMap.set(v.color, v.colorHex);
      }
      sizeSet.add(v.size);
      if (v.stockPositions) {
        for (const pos of v.stockPositions) {
          totalStock += Math.max(0, pos.available);
        }
      }
    }

    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      brand: product.brand || 'RIVERRIDGE',
      category: {
        id: product.category?.id || '',
        name: product.category?.name || '',
        slug: product.category?.slug || '',
      },
      primaryImage: primaryImg,
      secondaryImage: secondaryImg,
      priceInr: formatPaiseToInr(minPricePaise),
      pricePaise: minPricePaise,
      mrpInr: minMrpPaise ? formatPaiseToInr(minMrpPaise) : undefined,
      mrpPaise: minMrpPaise || undefined,
      hasDiscount,
      discountPercent,
      colors: Array.from(colorMap.entries()).map(([name, hex]) => ({ name, hex })),
      sizes: Array.from(sizeSet),
      fabricInfo: product.fabricInfo,
      fit: product.fit,
      isNewIn: Boolean(product.isNewArrival),
      isFeatured: Boolean(product.isFeatured),
      isInStock: totalStock > 0,
    };
  }

  /**
   * Fallback image if product has no media.
   */
  private getFallbackImage(categorySlug?: string): string {
    if (categorySlug === 'shirts') return '/images/prod-oxford-shirt.jpg';
    if (categorySlug === 'trousers') return '/images/prod-pleat-trouser.jpg';
    return '/images/prod-heavyweight-tee.jpg';
  }

  async getCategories(): Promise<PublicCategory[]> {
    const categories = await this.repo.getCategories();
    return categories.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      productCount: c._count.products,
    }));
  }

  async getCollections(): Promise<PublicCollection[]> {
    const collections = await this.repo.getCollections();
    return collections.map((col) => ({
      id: col.id,
      name: col.name,
      slug: col.slug,
      description: col.description,
      sortOrder: col.sortOrder,
      productCount: col._count.collectionProducts,
      heroImage: '/images/hero-model.jpg',
    }));
  }

  async getCollectionBySlug(slug: string): Promise<{ collection: PublicCollection; products: PublicProductListItem[] } | null> {
    const col = await this.repo.getCollectionBySlug(slug);
    if (!col) return null;

    const products = col.collectionProducts.map((cp) => this.mapToListItem(cp.product));

    return {
      collection: {
        id: col.id,
        name: col.name,
        slug: col.slug,
        description: col.description,
        sortOrder: col.sortOrder,
        productCount: products.length,
        heroImage: '/images/hero-model.jpg',
      },
      products,
    };
  }

  async getProducts(
    filters: ProductQueryFilters,
    sort: ProductSortOption,
    page: number,
    limit: number
  ): Promise<{ products: PublicProductListItem[]; totalItems: number; totalPages: number }> {
    const { totalItems, products } = await this.repo.getProducts(filters, sort, page, limit);
    return {
      products: products.map((p) => this.mapToListItem(p)),
      totalItems,
      totalPages: Math.ceil(totalItems / limit) || 1,
    };
  }

  async getFeaturedProducts(limit: number = 4): Promise<PublicProductListItem[]> {
    const { products } = await this.repo.getProducts({}, 'featured', 1, limit);
    return products.map((p) => this.mapToListItem(p));
  }

  async getNewInProducts(limit: number = 8): Promise<PublicProductListItem[]> {
    const { products } = await this.repo.getProducts({}, 'newest', 1, limit);
    return products.map((p) => this.mapToListItem(p));
  }

  async getProductBySlug(slug: string): Promise<PublicProductDetail | null> {
    const product = await this.repo.getProductBySlug(slug);
    if (!product) return null;

    const variants: PublicProductVariant[] = (product.variants || []).map((v) => {
      let totalAvailable = 0;
      if (v.stockPositions) {
        for (const pos of v.stockPositions) {
          totalAvailable += Math.max(0, pos.available);
        }
      }

      let availability: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' = 'OUT_OF_STOCK';
      if (totalAvailable > 5) {
        availability = 'IN_STOCK';
      } else if (totalAvailable > 0) {
        availability = 'LOW_STOCK';
      }

      return {
        id: v.id,
        sku: v.sku,
        color: v.color,
        colorHex: v.colorHex,
        size: v.size,
        priceInr: formatPaiseToInr(v.retailPricePaise),
        pricePaise: v.retailPricePaise,
        mrpInr: v.mrpPaise ? formatPaiseToInr(v.mrpPaise) : undefined,
        mrpPaise: v.mrpPaise,
        availability,
        isInStock: totalAvailable > 0,
        weightGrams: v.weightGrams,
      };
    });

    const colorMap = new Map<string, string>();
    const sizeSet = new Set<string>();
    for (const v of variants) {
      if (!colorMap.has(v.color)) {
        colorMap.set(v.color, v.colorHex);
      }
      sizeSet.add(v.size);
    }

    // Related products (from same category)
    const { products: relatedDb } = await this.repo.getProducts(
      { category: product.category.slug },
      'featured',
      1,
      5
    );
    const relatedProducts = relatedDb
      .filter((p) => p.id !== product.id)
      .slice(0, 4)
      .map((p) => this.mapToListItem(p));

    // Product assigned size guide, falling back to category size guide
    const sizeGuideDb =
      (product as any).assignedSizeGuide ||
      (await this.repo.getSizeGuideByCategory(product.category.slug));
    let sizeGuide: PublicSizeGuide | null = null;
    if (sizeGuideDb) {
      sizeGuide = {
        id: sizeGuideDb.id,
        name: sizeGuideDb.name,
        unit: sizeGuideDb.unit,
        measurements: (sizeGuideDb.measurementsJson as any[]) || [],
      };
    }

    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description,
      brand: product.brand || 'RIVERRIDGE',
      category: product.category,
      fabricInfo: product.fabricInfo,
      fit: product.fit,
      careInstructions: product.careInstructions,
      images: (product.media || []).map((m) => ({
        id: m.id,
        url: m.url,
        altText: m.altText,
        isPrimary: m.isPrimary,
        variantId: m.variantId,
      })),
      variants,
      colors: Array.from(colorMap.entries()).map(([name, hex]) => ({ name, hex })),
      sizes: Array.from(sizeSet),
      sizeGuide,
      collections: (product.collectionProducts || []).map((cp) => cp.collection),
      relatedProducts,
    };
  }

  async searchProducts(
    query: string,
    filters: ProductQueryFilters,
    sort: ProductSortOption,
    page: number,
    limit: number
  ): Promise<{ products: PublicProductListItem[]; totalItems: number; totalPages: number }> {
    const { totalItems, products } = await this.repo.searchProducts(
      query,
      filters,
      sort,
      page,
      limit
    );
    return {
      products: products.map((p) => this.mapToListItem(p)),
      totalItems,
      totalPages: Math.ceil(totalItems / limit) || 1,
    };
  }

  async getSearchSuggestions(query: string, limit: number = 5): Promise<SearchSuggestionItem[]> {
    const results = await this.repo.getSearchSuggestions(query, limit);
    return results.map((item) => ({
      name: item.name,
      slug: item.slug,
      category: item.category.name,
      priceInr: item.variants[0]?.retailPricePaise
        ? formatPaiseToInr(item.variants[0].retailPricePaise)
        : '',
      primaryImage: item.media[0]?.url || '/images/prod-oxford-shirt.jpg',
    }));
  }

  async getFilterOptions(categorySlug?: string): Promise<PublicFilterOptions> {
    const options = await this.repo.getFilterOptions(categorySlug);
    return {
      ...options,
      priceRange: {
        ...options.priceRange,
        minInr: formatPaiseToInr(options.priceRange.minPaise),
        maxInr: formatPaiseToInr(options.priceRange.maxPaise),
      },
    };
  }

  async getSizeGuides(): Promise<PublicSizeGuide[]> {
    const guides = await this.repo.getSizeGuides();
    return guides.map((g) => ({
      id: g.id,
      name: g.name,
      unit: g.unit,
      measurements: (g.measurementsJson as any[]) || [],
    }));
  }

  async getSizeGuideByCategory(categorySlug: string): Promise<PublicSizeGuide | null> {
    const guide = await this.repo.getSizeGuideByCategory(categorySlug);
    if (!guide) return null;
    return {
      id: guide.id,
      name: guide.name,
      unit: guide.unit,
      measurements: (guide.measurementsJson as any[]) || [],
    };
  }

  async getMerchandisingConfig() {
    const config = await this.repo.getMerchandisingConfig();
    if (!config) {
      return {
        heroEyebrow: 'Direct From Atelier',
        heroTitle: 'Refined Menswear for Everyday Distinction',
        heroSubtitle: 'Timeless pieces, thoughtfully made. Engineered from raw natural fibres in our dedicated manufacturing workshop.',
        heroCtaLabel: 'Shop New In',
        heroCtaHref: '/new-in',
        campaignBannerTitle: null,
        campaignBannerSubtitle: null,
        campaignBannerActive: false,
      };
    }
    return {
      heroEyebrow: config.heroEyebrow,
      heroTitle: config.heroTitle,
      heroSubtitle: config.heroSubtitle,
      heroCtaLabel: config.heroCtaLabel,
      heroCtaHref: config.heroCtaHref,
      campaignBannerTitle: config.campaignBannerTitle,
      campaignBannerSubtitle: config.campaignBannerSubtitle,
      campaignBannerActive: config.campaignBannerActive,
    };
  }

  async getSkuAvailability(sku: string): Promise<PublicAvailabilityResponse | null> {
    return this.repo.getSkuAvailability(sku);
  }
}
