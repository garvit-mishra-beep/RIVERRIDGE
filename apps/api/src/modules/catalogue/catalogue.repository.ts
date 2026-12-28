import { prisma } from '../../lib/prisma';
import type { ProductSortOption } from '@riverridge/validation';

export interface ProductQueryFilters {
  category?: string;
  collection?: string;
  color?: string;
  size?: string;
  fit?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
}

export class CatalogueRepository {
  /**
   * Get all active categories with product counts.
   */
  async getCategories() {
    return prisma.category.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        _count: {
          select: {
            products: {
              where: { status: 'PUBLISHED' },
            },
          },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  /**
   * Get published collections with product counts.
   */
  async getCollections() {
    return prisma.collection.findMany({
      where: { isPublished: true },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        sortOrder: true,
        _count: {
          select: {
            collectionProducts: {
              where: { product: { status: 'PUBLISHED' } },
            },
          },
        },
      },
      orderBy: { sortOrder: 'asc' },
    });
  }

  /**
   * Get single published collection by slug.
   */
  async getCollectionBySlug(slug: string) {
    return prisma.collection.findFirst({
      where: { slug, isPublished: true },
      include: {
        collectionProducts: {
          where: {
            product: { status: 'PUBLISHED' },
          },
          include: {
            product: {
              include: {
                category: true,
                media: {
                  where: { isPrimary: true },
                  take: 1,
                },
                variants: {
                  where: { status: 'PUBLISHED' },
                  select: {
                    id: true,
                    sku: true,
                    color: true,
                    colorHex: true,
                    size: true,
                    retailPricePaise: true,
                    mrpPaise: true,
                  },
                },
              },
            },
          },
          orderBy: { sortOrder: 'asc' },
        },
      },
    });
  }

  /**
   * Query published products with filtering, sorting, and pagination.
   */
  async getProducts(
    filters: ProductQueryFilters,
    sort: ProductSortOption,
    page: number,
    limit: number
  ) {
    const where: any = {
      status: 'PUBLISHED',
    };

    if (filters.category) {
      where.category = { slug: filters.category };
    }

    if (filters.collection) {
      where.collectionProducts = {
        some: {
          collection: { slug: filters.collection, isPublished: true },
        },
      };
    }

    if (filters.fit) {
      where.fit = { contains: filters.fit, mode: 'insensitive' };
    }

    // Variant-level conditions (Color, Size, Price)
    const variantConditions: any = {
      status: 'PUBLISHED',
    };

    if (filters.color) {
      const colors = filters.color.split(',').map((c) => c.trim()).filter(Boolean);
      if (colors.length > 0) {
        variantConditions.color = { in: colors, mode: 'insensitive' };
      }
    }

    if (filters.size) {
      const sizes = filters.size.split(',').map((s) => s.trim()).filter(Boolean);
      if (sizes.length > 0) {
        variantConditions.size = { in: sizes };
      }
    }

    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
      variantConditions.retailPricePaise = {};
      if (filters.minPrice !== undefined) {
        variantConditions.retailPricePaise.gte = filters.minPrice;
      }
      if (filters.maxPrice !== undefined) {
        variantConditions.retailPricePaise.lte = filters.maxPrice;
      }
    }

    if (Object.keys(variantConditions).length > 1) {
      // Must match an actual single variant satisfying color AND size AND price
      where.variants = {
        some: variantConditions,
      };
    }

    // Determine sorting
    let orderBy: any = [{ isNewArrival: 'desc' }, { publishedAt: 'desc' }, { createdAt: 'desc' }];
    if (sort === 'newest') {
      orderBy = [{ isNewArrival: 'desc' }, { publishedAt: 'desc' }, { createdAt: 'desc' }];
    } else if (sort === 'name-asc') {
      orderBy = [{ name: 'asc' }];
    } else if (sort === 'featured') {
      orderBy = [{ isFeatured: 'desc' }, { featuredOrder: 'asc' }, { createdAt: 'desc' }];
    }

    const [totalItems, products] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy,
        include: {
          category: {
            select: { id: true, name: true, slug: true },
          },
          media: {
            orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
          },
          variants: {
            where: { status: 'PUBLISHED' },
            select: {
              id: true,
              sku: true,
              color: true,
              colorHex: true,
              size: true,
              retailPricePaise: true,
              mrpPaise: true,
              stockPositions: {
                where: {
                  pool: { in: ['ONLINE', 'SHARED'] },
                },
                select: {
                  available: true,
                },
              },
            },
          },
        },
      }),
    ]);

    return { totalItems, products };
  }

  /**
   * Get single published product by slug with complete details.
   */
  async getProductBySlug(slug: string) {
    return prisma.product.findFirst({
      where: {
        slug,
        status: 'PUBLISHED',
      },
      include: {
        category: {
          select: { id: true, name: true, slug: true },
        },
        assignedSizeGuide: {
          include: {
            category: {
              select: { name: true, slug: true },
            },
          },
        },
        media: {
          orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
        },
        variants: {
          where: { status: 'PUBLISHED' },
          select: {
            id: true,
            sku: true,
            color: true,
            colorHex: true,
            size: true,
            retailPricePaise: true,
            mrpPaise: true,
            weightGrams: true,
            stockPositions: {
              where: {
                pool: { in: ['ONLINE', 'SHARED'] },
              },
              select: {
                available: true,
              },
            },
          },
          orderBy: [{ color: 'asc' }, { size: 'asc' }],
        },
        collectionProducts: {
          where: {
            collection: { isPublished: true },
          },
          include: {
            collection: {
              select: { id: true, name: true, slug: true },
            },
          },
        },
      },
    });
  }

  /**
   * Search published products using text query.
   */
  async searchProducts(
    searchQuery: string,
    filters: ProductQueryFilters,
    sort: ProductSortOption,
    page: number,
    limit: number
  ) {
    const terms = searchQuery.trim();
    const where: any = {
      status: 'PUBLISHED',
      OR: [
        { name: { contains: terms, mode: 'insensitive' } },
        { description: { contains: terms, mode: 'insensitive' } },
        { fabricInfo: { contains: terms, mode: 'insensitive' } },
        { category: { name: { contains: terms, mode: 'insensitive' } } },
        { brand: { contains: terms, mode: 'insensitive' } },
      ],
    };

    if (filters.category) {
      where.category = { slug: filters.category };
    }

    if (filters.color) {
      where.variants = {
        some: {
          color: { equals: filters.color, mode: 'insensitive' },
          status: 'PUBLISHED',
        },
      };
    }

    let orderBy: any = [{ createdAt: 'desc' }];
    if (sort === 'name-asc') {
      orderBy = [{ name: 'asc' }];
    }

    const [totalItems, products] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy,
        include: {
          category: {
            select: { id: true, name: true, slug: true },
          },
          media: {
            orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
          },
          variants: {
            where: { status: 'PUBLISHED' },
            select: {
              id: true,
              sku: true,
              color: true,
              colorHex: true,
              size: true,
              retailPricePaise: true,
              mrpPaise: true,
              stockPositions: {
                where: {
                  pool: { in: ['ONLINE', 'SHARED'] },
                },
                select: {
                  available: true,
                },
              },
            },
          },
        },
      }),
    ]);

    return { totalItems, products };
  }

  /**
   * Autocomplete search suggestions.
   */
  async getSearchSuggestions(query: string, limit: number = 5) {
    return prisma.product.findMany({
      where: {
        status: 'PUBLISHED',
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { productCode: { contains: query, mode: 'insensitive' } },
          { category: { name: { contains: query, mode: 'insensitive' } } },
        ],
      },
      take: limit,
      select: {
        name: true,
        slug: true,
        category: {
          select: { name: true },
        },
        variants: {
          where: { status: 'PUBLISHED' },
          take: 1,
          select: { retailPricePaise: true },
        },
        media: {
          where: { isPrimary: true },
          take: 1,
          select: { url: true },
        },
      },
    });
  }

  /**
   * Get distinct filter facets across available published catalogue.
   */
  async getFilterOptions(categorySlug?: string) {
    const where: any = {
      status: 'PUBLISHED',
    };
    if (categorySlug) {
      where.category = { slug: categorySlug };
    }

    const [categories, variants] = await Promise.all([
      prisma.category.findMany({
        where: { isActive: true },
        select: {
          name: true,
          slug: true,
          _count: {
            select: { products: { where: { status: 'PUBLISHED' } } },
          },
        },
      }),
      prisma.productVariant.findMany({
        where: {
          status: 'PUBLISHED',
          product: where,
        },
        select: {
          size: true,
          color: true,
          colorHex: true,
          retailPricePaise: true,
        },
      }),
    ]);

    const sizeSet = new Set<string>();
    const colorMap = new Map<string, string>();
    let minPaise = Infinity;
    let maxPaise = 0;

    for (const v of variants) {
      sizeSet.add(v.size);
      if (!colorMap.has(v.color)) {
        colorMap.set(v.color, v.colorHex);
      }
      if (v.retailPricePaise < minPaise) minPaise = v.retailPricePaise;
      if (v.retailPricePaise > maxPaise) maxPaise = v.retailPricePaise;
    }

    return {
      categories: categories.map((c) => ({
        name: c.name,
        slug: c.slug,
        count: c._count.products,
      })),
      sizes: Array.from(sizeSet),
      colors: Array.from(colorMap.entries()).map(([name, hex]) => ({ name, hex })),
      fits: ['Tailored Fit', 'Classic Fit', 'Relaxed Fit', 'Slim Fit'],
      priceRange: {
        minPaise: minPaise === Infinity ? 0 : minPaise,
        maxPaise: maxPaise === 0 ? 1000000 : maxPaise,
      },
    };
  }

  /**
   * Get size guide by category slug.
   */
  async getSizeGuideByCategory(categorySlug: string) {
    return prisma.sizeGuide.findFirst({
      where: {
        category: { slug: categorySlug },
      },
      include: {
        category: {
          select: { name: true, slug: true },
        },
      },
    });
  }

  /**
   * Get all available size guides.
   */
  async getSizeGuides() {
    return prisma.sizeGuide.findMany({
      include: {
        category: {
          select: { name: true, slug: true },
        },
      },
    });
  }

  /**
   * Get public merchandising configuration (no private worker fields).
   */
  async getMerchandisingConfig() {
    return prisma.merchandisingConfig.findUnique({
      where: { key: 'HOMEPAGE_PRIMARY' },
      select: {
        heroEyebrow: true,
        heroTitle: true,
        heroSubtitle: true,
        heroCtaLabel: true,
        heroCtaHref: true,
        campaignBannerTitle: true,
        campaignBannerSubtitle: true,
        campaignBannerActive: true,
        updatedAt: true,
      },
    });
  }

  /**
   * Calculate public availability for a specific SKU.
   * Derives stock strictly from eligible ONLINE and SHARED pools.
   */
  async getSkuAvailability(sku: string) {
    const variant = await prisma.productVariant.findUnique({
      where: { sku },
      select: {
        id: true,
        sku: true,
        status: true,
        stockPositions: {
          where: {
            pool: { in: ['ONLINE', 'SHARED'] },
          },
          select: {
            available: true,
          },
        },
      },
    });

    if (!variant || variant.status !== 'PUBLISHED') {
      return null;
    }

    const totalAvailable = variant.stockPositions.reduce(
      (sum, pos) => sum + Math.max(0, pos.available),
      0
    );

    let status: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' = 'OUT_OF_STOCK';
    if (totalAvailable > 5) {
      status = 'IN_STOCK';
    } else if (totalAvailable > 0) {
      status = 'LOW_STOCK';
    }

    return {
      sku: variant.sku,
      status,
      isAvailable: totalAvailable > 0,
    };
  }
}
