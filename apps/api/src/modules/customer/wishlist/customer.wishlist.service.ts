import { prisma } from '../../../lib/prisma';
import { WishlistSummaryDTO, WishlistItemDTO } from '@riverridge/shared-types';
import { AddToWishlistInput, MoveToBagInput } from '@riverridge/validation';
import { formatPaise } from '../../../lib/format';
import { CartService } from '../../cart/cart.service';

export class CustomerWishlistService {
  private cartService: CartService;

  constructor() {
    this.cartService = new CartService();
  }

  async getOrCreateWishlist(customerId?: string, sessionId?: string): Promise<string> {
    if (customerId) {
      let wl = await prisma.wishlist.findFirst({
        where: { customerId },
      });
      if (!wl) {
        wl = await prisma.wishlist.create({
          data: { customerId },
        });
      }
      return wl.id;
    }

    if (sessionId) {
      let wl = await prisma.wishlist.findFirst({
        where: { sessionId },
      });
      if (!wl) {
        wl = await prisma.wishlist.create({
          data: { sessionId },
        });
      }
      return wl.id;
    }

    throw new Error('Either customerId or sessionId must be provided for wishlist operations.');
  }

  async getWishlistSummary(customerId?: string, sessionId?: string): Promise<WishlistSummaryDTO> {
    if (!customerId && !sessionId) {
      return { id: '', itemCount: 0, items: [] };
    }

    const wishlist = await prisma.wishlist.findFirst({
      where: customerId ? { customerId } : { sessionId },
      include: {
        items: {
          include: {
            product: {
              include: {
                category: true,
                media: {
                  where: { isPrimary: true },
                  take: 1,
                },
                variants: {
                  include: {
                    stockPositions: {
                      where: { pool: { in: ['ONLINE', 'SHARED'] } },
                    },
                  },
                },
              },
            },
            variant: true,
          },
          orderBy: { addedAt: 'desc' },
        },
      },
    });

    if (!wishlist) {
      return { id: '', itemCount: 0, items: [] };
    }

    const items: WishlistItemDTO[] = wishlist.items.map((item) => {
      const p = item.product;
      const primaryMedia = p.media[0];
      const imageUrl = primaryMedia?.url || '/images/products/placeholder.jpg';

      // Find lowest retail price and MRP across active variants
      const activeVariants = p.variants.filter((v) => v.status === 'PUBLISHED');
      const lowestVariant = activeVariants.sort((a, b) => a.retailPricePaise - b.retailPricePaise)[0];
      const currentPricePaise = item.variant
        ? item.variant.retailPricePaise
        : lowestVariant?.retailPricePaise ?? 0;
      const mrpPaise = item.variant ? item.variant.mrpPaise : lowestVariant?.mrpPaise ?? 0;

      // Check indicative availability & publication state
      const isProductPublished = p.status === 'PUBLISHED';
      const isVariantPublished = item.variant ? item.variant.status === 'PUBLISHED' : activeVariants.length > 0;
      const totalAvailable = isProductPublished
        ? activeVariants.reduce((sum, v) => {
            const varAvail = v.stockPositions.reduce((pSum, sp) => pSum + sp.available, 0);
            return sum + varAvail;
          }, 0)
        : 0;

      const availableSizes = isProductPublished
        ? activeVariants
            .filter((v) => v.stockPositions.reduce((pSum, sp) => pSum + sp.available, 0) > 0)
            .map((v) => v.size)
        : [];

      return {
        id: item.id,
        wishlistId: wishlist.id,
        productId: item.productId,
        variantId: item.variantId,
        productName: p.name,
        slug: p.slug,
        categorySlug: p.category.slug,
        primaryImageUrl: imageUrl,
        currentPricePaise,
        currentPriceInr: formatPaise(currentPricePaise),
        mrpPaise,
        mrpInr: formatPaise(mrpPaise),
        isAvailable: isProductPublished && isVariantPublished && totalAvailable > 0,
        availableSizes,
        addedAt: item.addedAt.toISOString(),
      };
    });

    return {
      id: wishlist.id,
      itemCount: items.length,
      items,
    };
  }

  async addItem(
    input: AddToWishlistInput,
    customerId?: string,
    sessionId?: string
  ): Promise<{ summary: WishlistSummaryDTO; wishlistId: string }> {
    const wishlistId = await this.getOrCreateWishlist(customerId, sessionId);

    // Verify product exists
    const product = await prisma.product.findUnique({
      where: { id: input.productId },
    });

    if (!product) {
      const err = new Error('Product not found.');
      (err as any).statusCode = 404;
      (err as any).code = 'ERR_PRODUCT_NOT_FOUND';
      throw err;
    }

    // Check if item already exists in this wishlist (deduplicate)
    const existing = await prisma.wishlistItem.findFirst({
      where: {
        wishlistId,
        productId: input.productId,
        ...(input.variantId ? { variantId: input.variantId } : {}),
      },
    });

    if (!existing) {
      await prisma.wishlistItem.create({
        data: {
          wishlistId,
          productId: input.productId,
          variantId: input.variantId || null,
        },
      });
    }

    const summary = await this.getWishlistSummary(customerId, sessionId);
    return { summary, wishlistId };
  }

  async removeItem(
    productIdOrItemId: string,
    customerId?: string,
    sessionId?: string
  ): Promise<WishlistSummaryDTO> {
    const wishlistId = await this.getOrCreateWishlist(customerId, sessionId);

    // Remove matching item either by product_id or by wishlistItem id
    await prisma.wishlistItem.deleteMany({
      where: {
        wishlistId,
        OR: [{ id: productIdOrItemId }, { productId: productIdOrItemId }],
      },
    });

    return this.getWishlistSummary(customerId, sessionId);
  }

  async mergeWishlist(
    guestSessionId: string,
    customerId: string
  ): Promise<WishlistSummaryDTO> {
    const guestWishlist = await prisma.wishlist.findFirst({
      where: { sessionId: guestSessionId },
      include: { items: true },
    });

    if (!guestWishlist || guestWishlist.items.length === 0) {
      return this.getWishlistSummary(customerId);
    }

    const customerWishlistId = await this.getOrCreateWishlist(customerId);

    // Merge each guest item transactionally
    await prisma.$transaction(async (tx) => {
      for (const item of guestWishlist.items) {
        const existing = await tx.wishlistItem.findFirst({
          where: {
            wishlistId: customerWishlistId,
            productId: item.productId,
          },
        });

        if (!existing) {
          await tx.wishlistItem.create({
            data: {
              wishlistId: customerWishlistId,
              productId: item.productId,
              variantId: item.variantId,
            },
          });
        }
      }

      // Clear guest items after merge
      await tx.wishlistItem.deleteMany({
        where: { wishlistId: guestWishlist.id },
      });
      await tx.wishlist.delete({
        where: { id: guestWishlist.id },
      });
    });

    return this.getWishlistSummary(customerId);
  }

  async moveToBag(
    input: MoveToBagInput,
    customerId?: string,
    guestCartId?: string
  ): Promise<{ cart: any; wishlist: WishlistSummaryDTO }> {
    const variant = await prisma.productVariant.findUnique({
      where: { id: input.variantId },
      include: { product: true },
    });

    if (!variant || variant.status !== 'PUBLISHED' || variant.product.status !== 'PUBLISHED') {
      const err = new Error('This item is no longer published or available to move to bag.');
      (err as any).statusCode = 409;
      (err as any).code = 'ERR_PRODUCT_UNAVAILABLE';
      throw err;
    }

    // 1. Add item to cart via CartService
    const cart = await this.cartService.addItem({
      variantId: input.variantId,
      quantity: input.quantity,
      customerId,
      sessionId: guestCartId,
    });

    // 2. If requested, remove product from wishlist
    if (input.removeFromWishlist) {
      await this.removeItem(input.productId, customerId, undefined);
    }

    const wishlist = await this.getWishlistSummary(customerId);
    return { cart, wishlist };
  }
}
