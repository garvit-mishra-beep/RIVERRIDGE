/**
 * @riverridge/validation
 * Universal Zod runtime validation schemas shared across Frontend, BFF & API.
 */

import { z } from 'zod';

// -----------------------------------------------------------------------------
// 1. Authentication Schemas
// -----------------------------------------------------------------------------

export const customerRegisterSchema = z.object({
  email: z.string().trim().email('Invalid email address').max(255),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long')
    .max(100, 'Password exceeds maximum length'),
  firstName: z.string().trim().min(1, 'First name is required').max(100),
  lastName: z.string().trim().min(1, 'Last name is required').max(100),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Invalid Indian 10-digit mobile number')
    .optional(),
});

export type CustomerRegisterInput = z.infer<typeof customerRegisterSchema>;

export const customerLoginSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export type CustomerLoginInput = z.infer<typeof customerLoginSchema>;

export const workerLoginSchema = z
  .object({
    email: z.string().trim().min(1, 'Email or employee code is required').optional(),
    identifier: z.string().trim().min(1, 'Identifier is required').optional(),
    password: z.string().min(1, 'Password is required'),
  })
  .refine((data) => !!(data.email || data.identifier), {
    message: 'Email or employee code is required',
    path: ['email'],
  });

export type WorkerLoginInput = z.infer<typeof workerLoginSchema>;

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters long')
    .max(128, 'New password must not exceed 128 characters')
    .regex(/[A-Z]/, 'New password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'New password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'New password must contain at least one numeric digit'),
});

export type PasswordChangeInput = z.infer<typeof passwordChangeSchema>;

export const workerCreateSchema = z.object({
  employeeCode: z.string().trim().min(3).max(20).regex(/^[A-Z0-9_-]+$/, 'Employee code must be alphanumeric'),
  email: z.string().trim().email('Invalid email address').max(255),
  fullName: z.string().trim().min(2, 'Full name is required').max(100),
  department: z.string().trim().min(2, 'Department is required').max(100),
  password: z.string().min(8, 'Password must be at least 8 characters long').max(128),
  roleIds: z.array(z.string().uuid('Invalid role ID')).min(1, 'At least one role must be assigned'),
});

export type WorkerCreateInput = z.infer<typeof workerCreateSchema>;

export const workerUpdateSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(100).optional(),
  department: z.string().trim().min(2, 'Department is required').max(100).optional(),
  roleIds: z.array(z.string().uuid('Invalid role ID')).optional(),
});

export type WorkerUpdateInput = z.infer<typeof workerUpdateSchema>;

export const workerStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED', 'DEACTIVATED']),
});

export type WorkerStatusInput = z.infer<typeof workerStatusSchema>;

export const roleCreateSchema = z.object({
  name: z.string().trim().min(2, 'Role name is required').max(50).regex(/^[A-Z0-9_]+$/, 'Role name must be uppercase alphanumeric and underscores'),
  description: z.string().trim().max(255).optional(),
  permissionIds: z.array(z.string().uuid('Invalid permission ID')).optional(),
});

export type RoleCreateInput = z.infer<typeof roleCreateSchema>;

export const roleUpdateSchema = z.object({
  name: z.string().trim().min(2, 'Role name is required').max(50).regex(/^[A-Z0-9_]+$/, 'Role name must be uppercase alphanumeric and underscores').optional(),
  description: z.string().trim().max(255).optional(),
});

export type RoleUpdateInput = z.infer<typeof roleUpdateSchema>;

export const rolePermissionsUpdateSchema = z.object({
  permissionIds: z.array(z.string().uuid('Invalid permission ID')),
});

export type RolePermissionsUpdateInput = z.infer<typeof rolePermissionsUpdateSchema>;

export const adminResetPasswordSchema = z.object({
  newPassword: z.string().min(8, 'Password must be at least 8 characters long').max(128),
});

export type AdminResetPasswordInput = z.infer<typeof adminResetPasswordSchema>;

// -----------------------------------------------------------------------------
// 2. Address Schemas
// -----------------------------------------------------------------------------

export const addressSchema = z.object({
  recipientName: z.string().trim().min(2, 'Recipient name is required').max(100),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, 'Invalid 10-digit phone number'),
  addressLine1: z.string().trim().min(5, 'Address line 1 is required').max(255),
  addressLine2: z.string().trim().max(255).optional(),
  landmark: z.string().trim().max(100).optional(),
  city: z.string().trim().min(2, 'City is required').max(100),
  state: z.string().trim().min(2, 'State is required').max(100),
  postalCode: z.string().trim().regex(/^\d{6}$/, 'Postal code must be a valid 6-digit Indian PIN code'),
  isDefault: z.boolean().default(false),
});

export type AddressInput = z.infer<typeof addressSchema>;

// -----------------------------------------------------------------------------
// 3. Cart & Checkout Schemas
// -----------------------------------------------------------------------------

export const cartItemAddSchema = z.object({
  variantId: z.string().uuid('Invalid variant identifier'),
  quantity: z.number().int().positive('Quantity must be at least 1').max(10, 'Maximum 10 units per SKU'),
});

export type CartItemAddInput = z.infer<typeof cartItemAddSchema>;

export const cartItemUpdateSchema = z.object({
  quantity: z.number().int().min(0, 'Quantity cannot be negative').max(10, 'Maximum 10 units per SKU'),
});

export type CartItemUpdateInput = z.infer<typeof cartItemUpdateSchema>;

// (Checkout quote schema defined in Phase 06 section below)

export const checkoutSubmitSchema = z.object({
  addressId: z.string().uuid('Invalid address identifier'),
  paymentMethod: z.enum(['CARD', 'UPI', 'NET_BANKING', 'COD']),
  couponCode: z.string().trim().max(30).optional(),
  notes: z.string().trim().max(500).optional(),
});

export type CheckoutSubmitInput = z.infer<typeof checkoutSubmitSchema>;

// -----------------------------------------------------------------------------
// 4. Product Review Schema
// -----------------------------------------------------------------------------

export const reviewSubmitSchema = z.object({
  productId: z.string().uuid('Invalid product identifier'),
  rating: z.number().int().min(1).max(5, 'Rating must be between 1 and 5 stars'),
  headline: z.string().trim().max(100).optional(),
  comment: z.string().trim().min(10, 'Review comment must be at least 10 characters').max(2000),
});

export type ReviewSubmitInput = z.infer<typeof reviewSubmitSchema>;

// -----------------------------------------------------------------------------
// 5. Query Pagination Schema
// -----------------------------------------------------------------------------

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().trim().max(100).optional(),
});

export type PaginationQueryInput = z.infer<typeof paginationQuerySchema>;

// -----------------------------------------------------------------------------
// 6. Public Product Catalogue Schemas (Phase 04)
// -----------------------------------------------------------------------------

export const productSortEnum = z.enum([
  'featured',
  'newest',
  'price-asc',
  'price-desc',
  'name-asc',
]);

export type ProductSortOption = z.infer<typeof productSortEnum>;

export const productListingQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(48).default(12),
  category: z.string().trim().max(100).optional(),
  collection: z.string().trim().max(100).optional(),
  sort: productSortEnum.default('featured'),
  color: z.string().trim().max(100).optional(),
  size: z.string().trim().max(50).optional(),
  fit: z.string().trim().max(50).optional(),
  minPrice: z.coerce.number().int().nonnegative().optional(),
  maxPrice: z.coerce.number().int().positive().optional(),
  inStock: z
    .enum(['true', 'false', '1', '0'])
    .transform((val) => val === 'true' || val === '1')
    .optional(),
});

export type ProductListingQueryInput = z.infer<typeof productListingQuerySchema>;

export const searchCatalogueQuerySchema = z.object({
  q: z.string().trim().min(1, 'Search query cannot be empty').max(100, 'Search query too long'),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(48).default(12),
  category: z.string().trim().max(100).optional(),
  sort: productSortEnum.default('featured'),
  color: z.string().trim().max(100).optional(),
  size: z.string().trim().max(50).optional(),
});

export type SearchCatalogueQueryInput = z.infer<typeof searchCatalogueQuerySchema>;

export const searchSuggestionsQuerySchema = z.object({
  q: z.string().trim().min(1, 'Prefix cannot be empty').max(50),
  limit: z.coerce.number().int().positive().max(10).default(5),
});

export type SearchSuggestionsQueryInput = z.infer<typeof searchSuggestionsQuerySchema>;

export const slugParamSchema = z.object({
  slug: z.string().trim().min(1).max(200).regex(/^[a-z0-9-]+$/, 'Invalid slug format'),
});

export type SlugParamInput = z.infer<typeof slugParamSchema>;

// =============================================================================
// PHASE 06: COMMERCE, CART, CHECKOUT & PAYMENT SCHEMAS
// =============================================================================

export const addToCartSchema = z.object({
  variantId: z.string().uuid('Invalid variant ID format'),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(10, 'Maximum 10 items per SKU allowed').default(1),
});

export type AddToCartInput = z.infer<typeof addToCartSchema>;

export const updateCartItemSchema = z.object({
  quantity: z.coerce.number().int().min(0, 'Quantity cannot be negative').max(10, 'Maximum 10 items per SKU allowed'),
});

export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;

export const cartItemParamSchema = z.object({
  itemId: z.string().uuid('Invalid item ID format'),
});

export type CartItemParamInput = z.infer<typeof cartItemParamSchema>;

export const applyCouponSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Coupon code cannot be empty')
    .max(50, 'Coupon code too long')
    .toUpperCase(),
});

export type ApplyCouponInput = z.infer<typeof applyCouponSchema>;

export const mergeCartSchema = z.object({
  guestSessionId: z.string().trim().min(1).optional(),
});

export type MergeCartInput = z.infer<typeof mergeCartSchema>;

export const checkoutAddressSchema = z.object({
  recipientName: z.string().trim().min(2, 'Recipient name must be at least 2 characters').max(100),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, 'Must be a valid 10-digit Indian phone number (starting with 6-9)'),
  addressLine1: z.string().trim().min(3, 'Address line 1 must be at least 3 characters').max(200),
  addressLine2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2, 'City name is required').max(100),
  state: z.string().trim().min(2, 'State name is required').max(100),
  postalCode: z.string().trim().regex(/^\d{6}$/, 'Must be a valid 6-digit Indian PIN code'),
  country: z.string().trim().default('IN'),
});

export type CheckoutAddressInput = z.infer<typeof checkoutAddressSchema>;

export const checkoutQuoteSchema = z.object({
  shippingAddress: checkoutAddressSchema,
  couponCode: z.string().trim().toUpperCase().optional(),
});

export type CheckoutQuoteInput = z.infer<typeof checkoutQuoteSchema>;

export const initiatePaymentSchema = z.object({
  method: z.enum(['UPI', 'CARD', 'COD']),
  scenario: z.enum(['SUCCESS', 'FAILURE', 'TIMEOUT']).default('SUCCESS'),
  upiVpa: z.string().trim().max(100).optional(),
  cardLast4: z.string().trim().regex(/^\d{4}$/, 'Card last 4 must be 4 digits').optional(),
  cardHolder: z.string().trim().max(100).optional(),
});

export type InitiatePaymentInput = z.infer<typeof initiatePaymentSchema>;

// -----------------------------------------------------------------------------
// 3. Customer Profile & Address Book Schemas (Phase 07)
// -----------------------------------------------------------------------------

export const updateCustomerProfileSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(100),
  lastName: z.string().trim().min(1, 'Last name is required').max(100),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Invalid Indian 10-digit mobile number')
    .nullable()
    .optional(),
});

export type UpdateCustomerProfileInput = z.infer<typeof updateCustomerProfileSchema>;

export const createAddressSchema = z.object({
  recipientName: z.string().trim().min(2, 'Recipient name must be at least 2 characters').max(100),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, 'Must be a valid 10-digit Indian phone number (starting with 6-9)'),
  addressLine1: z.string().trim().min(3, 'Address line 1 must be at least 3 characters').max(200),
  addressLine2: z.string().trim().max(200).optional().nullable(),
  city: z.string().trim().min(2, 'City name is required').max(100),
  state: z.string().trim().min(2, 'State name is required').max(100),
  postalCode: z.string().trim().regex(/^\d{6}$/, 'Must be a valid 6-digit Indian PIN code'),
  country: z.string().trim().default('IN'),
  addressType: z.enum(['HOME', 'WORK', 'OTHER']).default('HOME'),
  isDefaultShipping: z.boolean().default(false),
  isDefaultBilling: z.boolean().default(false),
});

export type CreateAddressInput = z.infer<typeof createAddressSchema>;

export const updateAddressSchema = createAddressSchema.partial();
export type UpdateAddressInput = z.infer<typeof updateAddressSchema>;

export const setDefaultAddressSchema = z.object({
  purpose: z.enum(['SHIPPING', 'BILLING', 'BOTH']),
});

export type SetDefaultAddressInput = z.infer<typeof setDefaultAddressSchema>;

// -----------------------------------------------------------------------------
// 4. Wishlist Schemas (Phase 07)
// -----------------------------------------------------------------------------

export const addToWishlistSchema = z.object({
  productId: z.string().uuid('Invalid product ID'),
  variantId: z.string().uuid('Invalid variant ID').optional().nullable(),
});

export type AddToWishlistInput = z.infer<typeof addToWishlistSchema>;

export const mergeWishlistSchema = z.object({
  guestSessionId: z.string().trim().min(1, 'Guest session ID is required'),
});

export type MergeWishlistInput = z.infer<typeof mergeWishlistSchema>;

export const moveToBagSchema = z.object({
  productId: z.string().uuid('Invalid product ID'),
  variantId: z.string().uuid('Invalid variant ID'),
  quantity: z.number().int().min(1).default(1),
  removeFromWishlist: z.boolean().default(true),
});

export type MoveToBagInput = z.infer<typeof moveToBagSchema>;

// -----------------------------------------------------------------------------
// 5. Order Query & After-Sales Schemas (Phase 07)
// -----------------------------------------------------------------------------

export const orderQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z.string().trim().optional(),
});

export type OrderQueryInput = z.infer<typeof orderQuerySchema>;

export const cancelOrderSchema = z.object({
  reason: z.string().trim().min(3, 'Cancellation reason is required (min 3 characters)').max(200),
  comments: z.string().trim().max(500, 'Comments cannot exceed 500 characters').optional().nullable(),
});

export type CancelOrderInput = z.infer<typeof cancelOrderSchema>;

export const returnItemSelectionSchema = z.object({
  orderItemId: z.string().trim().min(1, 'Invalid order item ID'),
  quantity: z.number().int().min(1, 'Quantity must be at least 1'),
  reason: z.string().trim().min(3, 'Return reason is required').max(200),
  conditionReported: z.string().trim().max(100).optional().nullable(),
});

export type ReturnItemSelectionInput = z.infer<typeof returnItemSelectionSchema>;

export const createReturnRequestSchema = z.object({
  items: z.array(returnItemSelectionSchema).min(1, 'At least one item must be selected for return'),
  reason: z.string().trim().min(3, 'Return reason is required').max(200),
  comments: z.string().trim().max(500).optional().nullable(),
});

export type CreateReturnRequestInput = z.infer<typeof createReturnRequestSchema>;

export const createExchangeRequestSchema = z.object({
  orderItemId: z.string().trim().min(1, 'Invalid order item ID'),
  quantity: z.number().int().min(1, 'Quantity must be at least 1'),
  replacementVariantId: z.string().uuid('Invalid replacement variant ID'),
  reason: z.string().trim().min(3, 'Exchange reason is required').max(200),
  comments: z.string().trim().max(500).optional().nullable(),
});

export type CreateExchangeRequestInput = z.infer<typeof createExchangeRequestSchema>;

// =============================================================================
// PHASE 08: WORKER DASHBOARD & WORKSPACE SCHEMAS
// =============================================================================

export const dashboardPeriodEnum = z.enum([
  'today',
  'last-7-days',
  'last-30-days',
  'current-month',
  'month-to-date',
  'previous-month',
  'current-quarter',
  'quarter-to-date',
  'current-year',
  'year-to-date',
  'custom',
]);

export const dashboardDateFilterSchema = z.object({
  period: dashboardPeriodEnum.optional().default('last-30-days'),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export type DashboardDateFilterInput = z.infer<typeof dashboardDateFilterSchema>;

export const dashboardSearchSchema = z.object({
  q: z.string().trim().min(2, 'Search query must be at least 2 characters').max(100),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10),
});

export type DashboardSearchInput = z.infer<typeof dashboardSearchSchema>;

// =============================================================================
// PHASE 09: WORKER CATALOGUE ADMINISTRATION, VARIANTS, PRICING, MEDIA & COUPONS
// =============================================================================

export const adminProductStatusEnum = z.enum([
  'DRAFT',
  'PENDING_APPROVAL',
  'PUBLISHED',
  'UNPUBLISHED',
  'ARCHIVED',
]);

export const adminProductQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  search: z.string().trim().max(100).optional(),
  categoryId: z.string().uuid().optional(),
  status: adminProductStatusEnum.optional(),
  collectionId: z.string().uuid().optional(),
  minPricePaise: z.coerce.number().int().min(0).optional(),
  maxPricePaise: z.coerce.number().int().min(0).optional(),
  hasMedia: z.enum(['true', 'false']).optional(),
  availability: z.enum(['IN_STOCK', 'OUT_OF_STOCK']).optional(),
  sortBy: z.enum(['updatedAt', 'name', 'createdAt', 'status']).optional().default('updatedAt'),
  sortDir: z.enum(['asc', 'desc']).optional().default('desc'),
});

export type AdminProductQueryInput = z.infer<typeof adminProductQuerySchema>;

export const adminCreateProductSchema = z.object({
  productCode: z
    .string()
    .trim()
    .min(3, 'Product code must be at least 3 characters')
    .max(40)
    .regex(/^[A-Z0-9_-]+$/, 'Product code must be uppercase alphanumeric with hyphens/underscores'),
  name: z.string().trim().min(3, 'Product name is required').max(150),
  slug: z
    .string()
    .trim()
    .min(3, 'Slug is required')
    .max(160)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  categoryId: z.string().uuid('Valid category ID is required'),
  shortDescription: z.string().trim().max(300).optional().nullable(),
  description: z.string().trim().min(10, 'Detailed description must be at least 10 characters').max(4000),
  fabricInfo: z.string().trim().max(300).optional().nullable(),
  fit: z.string().trim().max(100).optional().nullable(),
  careInstructions: z.string().trim().max(1000).optional().nullable(),
  specificationsJson: z.record(z.string(), z.unknown()).optional().nullable(),
  seoTitle: z.string().trim().max(160).optional().nullable(),
  seoDescription: z.string().trim().max(320).optional().nullable(),
  searchKeywords: z.array(z.string().trim().min(1).max(50)).max(20).optional().default([]),
  sizeGuideId: z.string().uuid().optional().nullable(),
  collectionIds: z.array(z.string().uuid()).max(20).optional().default([]),
  isFeatured: z.boolean().optional().default(false),
  isNewArrival: z.boolean().optional().default(false),
});

export type AdminCreateProductInput = z.infer<typeof adminCreateProductSchema>;

export const adminUpdateProductSchema = adminCreateProductSchema.partial().extend({
  expectedVersion: z.coerce.number().int().min(1, 'expectedVersion is required for optimistic concurrency control'),
});

export type AdminUpdateProductInput = z.infer<typeof adminUpdateProductSchema>;

export const adminDuplicateProductSchema = z.object({
  newProductCode: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .regex(/^[A-Z0-9_-]+$/, 'Product code must be uppercase alphanumeric with hyphens/underscores'),
  newName: z.string().trim().min(3).max(150),
  newSlug: z
    .string()
    .trim()
    .min(3)
    .max(160)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  copyVariants: z.boolean().optional().default(true),
  copyMedia: z.boolean().optional().default(true),
});

export type AdminDuplicateProductInput = z.infer<typeof adminDuplicateProductSchema>;

export const adminGenerateVariantsSchema = z.object({
  combinations: z
    .array(
      z.object({
        colorCode: z.string().trim().min(2).max(20),
        sizeCode: z.string().trim().min(1).max(20),
        mrpPaise: z.coerce.number().int().positive('MRP must be positive'),
        retailPricePaise: z.coerce.number().int().positive('Retail price must be positive'),
        wholesalePricePaise: z.coerce.number().int().min(0).optional().default(0),
        barcode: z.string().trim().max(40).optional().nullable(),
        weightGrams: z.coerce.number().int().positive().max(10000).optional().nullable(),
      })
    )
    .min(1, 'At least one colour-size combination must be selected')
    .max(60, 'Maximum 60 combinations per generation request'),
  skuPrefix: z
    .string()
    .trim()
    .min(2)
    .max(30)
    .regex(/^[A-Z0-9-]+$/)
    .optional(),
});

export type AdminGenerateVariantsInput = z.infer<typeof adminGenerateVariantsSchema>;

export const adminUpdateVariantSchema = z.object({
  expectedVersion: z.coerce.number().int().min(1),
  status: z.enum(['DRAFT', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED']).optional(),
  barcode: z.string().trim().max(40).optional().nullable(),
  weightGrams: z.coerce.number().int().positive().max(10000).optional().nullable(),
});

export type AdminUpdateVariantInput = z.infer<typeof adminUpdateVariantSchema>;

export const adminVariantRetailPriceSchema = z
  .object({
    expectedVersion: z.coerce.number().int().min(1).optional(),
    mrpPaise: z.coerce.number().int().positive('MRP must be positive (in paise)'),
    retailPricePaise: z.coerce.number().int().positive('Retail selling price must be positive (in paise)'),
  })
  .refine((data) => data.retailPricePaise <= data.mrpPaise, {
    message: 'Retail selling price cannot exceed MRP.',
    path: ['retailPricePaise'],
  });

export type AdminVariantRetailPriceInput = z.infer<typeof adminVariantRetailPriceSchema>;

export const adminWholesalePricingSchema = z.object({
  wholesalePricePaise: z.coerce.number().int().positive('Wholesale price must be positive (in paise)'),
  tiers: z
    .array(
      z.object({
        buyerTier: z.enum(['TIER_1', 'TIER_2', 'TIER_3']),
        minQuantity: z.coerce.number().int().min(1),
        unitPricePaise: z.coerce.number().int().positive(),
        effectiveFrom: z.string().datetime().optional(),
        effectiveTo: z.string().datetime().optional().nullable(),
        isActive: z.boolean().optional().default(true),
      })
    )
    .optional(),
});

export type AdminWholesalePricingInput = z.infer<typeof adminWholesalePricingSchema>;

export const adminCategoryCreateSchema = z.object({
  name: z.string().trim().min(2, 'Category name is required').max(100),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .regex(/^[a-z0-9-]+$/, 'Category slug must be lowercase alphanumeric with hyphens'),
  description: z.string().trim().max(500).optional().nullable(),
  parentId: z.string().uuid().optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional().default(0),
  imageUrl: z.string().trim().max(500).optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

export type AdminCategoryCreateInput = z.infer<typeof adminCategoryCreateSchema>;

export const adminCategoryUpdateSchema = adminCategoryCreateSchema.partial();

export type AdminCategoryUpdateInput = z.infer<typeof adminCategoryUpdateSchema>;

export const adminColorAttributeCreateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(10)
    .regex(/^[A-Z0-9]+$/, 'Color code must be uppercase alphanumeric'),
  name: z.string().trim().min(2).max(60),
  hexCode: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Color hex must be a valid 6-digit hex code (#RRGGBB)'),
  swatchDescription: z.string().trim().max(200).optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).optional().default(0),
  isActive: z.boolean().optional().default(true),
});

export type AdminColorAttributeCreateInput = z.infer<typeof adminColorAttributeCreateSchema>;

export const adminSizeAttributeCreateSchema = z.object({
  code: z.string().trim().min(1).max(20),
  displayLabel: z.string().trim().min(1).max(60),
  categoryId: z.string().uuid().optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).optional().default(0),
  isActive: z.boolean().optional().default(true),
});

export type AdminSizeAttributeCreateInput = z.infer<typeof adminSizeAttributeCreateSchema>;

export const adminMediaMetadataUpdateSchema = z.object({
  altText: z.string().trim().min(3).max(255).optional(),
  color: z.string().trim().max(60).optional().nullable(),
  variantId: z.string().uuid().optional().nullable(),
  isPrimary: z.boolean().optional(),
  sortOrder: z.coerce.number().int().min(0).optional(),
  licenseNotes: z.string().trim().max(255).optional().nullable(),
});

export type AdminMediaMetadataUpdateInput = z.infer<typeof adminMediaMetadataUpdateSchema>;

export const adminMediaReorderSchema = z.object({
  mediaIds: z.array(z.string().uuid()).min(1).max(50),
});

export const adminSizeGuideSchema = z.object({
  categoryId: z.string().uuid().optional().nullable(),
  productId: z.string().uuid().optional().nullable(),
  name: z.string().trim().min(3).max(120),
  unit: z.enum(['INCHES', 'CM']).default('INCHES'),
  isBodyMeasurement: z.boolean().default(false),
  measurementsJson: z
    .array(z.record(z.string(), z.union([z.string(), z.coerce.number().positive()])))
    .min(1, 'At least one size row is required'),
});

export type AdminSizeGuideInput = z.infer<typeof adminSizeGuideSchema>;

export const adminCollectionCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9-]+$/, 'Collection slug must be lowercase alphanumeric with hyphens'),
  description: z.string().trim().max(1000).optional().nullable(),
  imageUrl: z.string().trim().max(500).optional().nullable(),
  isPublished: z.boolean().optional().default(false),
  isFeatured: z.boolean().optional().default(false),
  scheduledPublishAt: z.string().datetime().optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).optional().default(0),
});

export type AdminCollectionCreateInput = z.infer<typeof adminCollectionCreateSchema>;

export const adminCollectionUpdateSchema = adminCollectionCreateSchema.partial();

export const adminCollectionProductsSchema = z.object({
  products: z
    .array(
      z.object({
        productId: z.string().uuid(),
        sortOrder: z.coerce.number().int().min(0).default(0),
      })
    )
    .max(100),
});

export const adminMerchandisingUpdateSchema = z.object({
  heroEyebrow: z.string().trim().min(2).max(80).optional(),
  heroTitle: z.string().trim().min(5).max(160).optional(),
  heroSubtitle: z.string().trim().min(10).max(400).optional(),
  heroCtaLabel: z.string().trim().min(2).max(60).optional(),
  heroCtaHref: z.string().trim().min(1).max(120).optional(),
  campaignBannerTitle: z.string().trim().max(160).optional().nullable(),
  campaignBannerSubtitle: z.string().trim().max(300).optional().nullable(),
  campaignBannerActive: z.boolean().optional(),
  featuredProductIds: z.array(z.string().uuid()).max(20).optional(),
  featuredCollectionIds: z.array(z.string().uuid()).max(20).optional(),
  newArrivalProductIds: z.array(z.string().uuid()).max(24).optional(),
});

const adminCouponBaseSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[A-Z0-9_-]+$/, 'Coupon code must be uppercase alphanumeric'),
  description: z.string().trim().max(300).optional().nullable(),
  discountType: z.enum(['PERCENTAGE', 'FIXED_AMOUNT']),
  discountValue: z.coerce.number().int().positive('Discount value must be positive'),
  minOrderValuePaise: z.coerce.number().int().min(0).default(0),
  maxDiscountPaise: z.coerce.number().int().positive().optional().nullable(),
  usageLimit: z.coerce.number().int().positive().optional().nullable(),
  perCustomerLimit: z.coerce.number().int().min(1).max(100).default(1),
  applicableProductIds: z.array(z.string().uuid()).optional().nullable(),
  applicableCategoryIds: z.array(z.string().uuid()).optional().nullable(),
  startsAt: z.string().datetime().optional(),
  expiresAt: z.string().datetime().optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

export const adminCouponCreateSchema = adminCouponBaseSchema.refine(
  (data) => !(data.discountType === 'PERCENTAGE' && data.discountValue > 90),
  { message: 'Percentage discount cannot exceed 90%.', path: ['discountValue'] }
);

export const adminCouponUpdateSchema = adminCouponBaseSchema.partial().refine(
  (data) => !(data.discountType === 'PERCENTAGE' && data.discountValue !== undefined && data.discountValue > 90),
  { message: 'Percentage discount cannot exceed 90%.', path: ['discountValue'] }
);

export const adminBulkCatalogueSchema = z.object({
  productIds: z.array(z.string().uuid()).min(1).max(50),
  action: z.enum(['PUBLISH', 'UNPUBLISH', 'ARCHIVE', 'ASSIGN_COLLECTION', 'REMOVE_COLLECTION']),
  collectionId: z.string().uuid().optional(),
});

// =============================================================================
// PHASE 10: INVENTORY, WAREHOUSE, TRANSFERS, ADJUSTMENTS & COUNTS SCHEMAS
// =============================================================================

export const inventoryPoolEnum = z.enum(['ONLINE', 'WHOLESALE', 'SHARED']);

export const createWarehouseSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[A-Z0-9-]+$/, 'Warehouse code must be uppercase alphanumeric with hyphens'),
  name: z.string().trim().min(3).max(120),
  address: z.string().trim().min(5).max(300),
  city: z.string().trim().max(80).optional().nullable(),
  state: z.string().trim().max(80).optional().nullable(),
  pincode: z.string().trim().max(20).optional().nullable(),
  contactPhone: z.string().trim().max(30).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  warehouseType: z.enum(['CENTRAL', 'REGIONAL', 'QUARANTINE', 'TRANSIT']).default('REGIONAL'),
  isActive: z.boolean().optional().default(true),
});

export const updateWarehouseSchema = createWarehouseSchema.partial();

export const createStorageZoneSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(30)
    .regex(/^[A-Z0-9-]+$/, 'Zone code must be uppercase alphanumeric with hyphens'),
  name: z.string().trim().min(2).max(120),
  zoneType: z.enum(['FINISHED_GOODS', 'FABRIC_STORE', 'QUARANTINE', 'DAMAGED', 'PACKING', 'STANDARD']).default('FINISHED_GOODS'),
  rack: z.string().trim().max(30).optional().nullable(),
  shelf: z.string().trim().max(30).optional().nullable(),
  bin: z.string().trim().max(30).optional().nullable(),
  capacityUnits: z.coerce.number().int().min(0).optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

export const updateStorageZoneSchema = createStorageZoneSchema.partial();

export const poolTransferSchema = z
  .object({
    warehouseId: z.string().uuid(),
    variantId: z.string().uuid(),
    sourcePool: inventoryPoolEnum,
    destPool: inventoryPoolEnum,
    quantity: z.coerce.number().int().positive('Transfer quantity must be positive'),
    reason: z.string().trim().min(3).max(300),
    idempotencyKey: z.string().trim().min(8).max(120).optional(),
    requireApproval: z.boolean().optional().default(false),
  })
  .refine((d) => d.sourcePool !== d.destPool, {
    message: 'Source pool and destination pool must be different.',
    path: ['destPool'],
  });

export const createStockTransferSchema = z
  .object({
    sourceWarehouseId: z.string().uuid(),
    destWarehouseId: z.string().uuid(),
    reason: z.string().trim().min(3).max(300),
    notes: z.string().trim().max(500).optional().nullable(),
    submitImmediately: z.boolean().optional().default(false),
    items: z
      .array(
        z.object({
          variantId: z.string().uuid(),
          batchId: z.string().uuid().optional().nullable(),
          sourcePool: inventoryPoolEnum.default('SHARED'),
          destPool: inventoryPoolEnum.default('SHARED'),
          requestedQty: z.coerce.number().int().positive(),
        })
      )
      .min(1)
      .max(50),
  })
  .refine((d) => d.sourceWarehouseId !== d.destWarehouseId, {
    message: 'Source and destination warehouses must be distinct.',
    path: ['destWarehouseId'],
  });

export const receiveStockTransferSchema = z.object({
  notes: z.string().trim().max(500).optional().nullable(),
  items: z
    .array(
      z.object({
        transferItemId: z.string().uuid(),
        receivedQty: z.coerce.number().int().min(0),
        damagedQty: z.coerce.number().int().min(0).default(0),
        discrepancyReason: z.string().trim().max(300).optional().nullable(),
      })
    )
    .min(1),
});

export const createStockAdjustmentSchema = z.object({
  warehouseId: z.string().uuid(),
  storageZoneId: z.string().uuid().optional().nullable(),
  variantId: z.string().uuid(),
  batchId: z.string().uuid().optional().nullable(),
  pool: inventoryPoolEnum,
  adjustmentType: z.enum([
    'INCREASE',
    'DECREASE',
    'QUARANTINE_MOVE',
    'DAMAGE_WRITE_OFF',
    'REJECT_WRITE_OFF',
    'QC_RELEASE',
    'SCRAP',
  ]),
  quantityDelta: z.coerce.number().int().refine((n) => n !== 0, 'Quantity delta cannot be zero'),
  reason: z.string().trim().min(3).max(300),
  notes: z.string().trim().max(500).optional().nullable(),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});

export const rejectRequestSchema = z.object({
  rejectionReason: z.string().trim().min(3).max(300),
});

export const createStockCountSchema = z.object({
  warehouseId: z.string().uuid(),
  storageZoneId: z.string().uuid().optional().nullable(),
  countType: z.enum(['CYCLE', 'FULL_PHYSICAL', 'SPOT']).default('CYCLE'),
  notes: z.string().trim().max(500).optional().nullable(),
  variantIds: z.array(z.string().uuid()).min(1).max(100),
  pool: inventoryPoolEnum.optional(),
});

export const recordStockCountItemsSchema = z.object({
  items: z
    .array(
      z.object({
        countItemId: z.string().uuid(),
        countedQty: z.coerce.number().int().min(0),
        notes: z.string().trim().max(300).optional().nullable(),
      })
    )
    .min(1),
});

export const updateThresholdSchema = z.object({
  lowStockThreshold: z.coerce.number().int().min(0).max(100000),
  storageZoneId: z.string().uuid().optional().nullable(),
});

// =============================================================================
// PHASE 11: RETAIL FULFILMENT, WHOLESALE, LOGISTICS, COD & RETURNS SCHEMAS
// =============================================================================

export const fulfilmentPickPackSchema = z.object({
  warehouseId: z.string().uuid(),
  stage: z.enum(['PICKING', 'PACKED']),
  notes: z.string().trim().max(400).optional().nullable(),
});

export const dispatchOrderSchema = z.object({
  warehouseId: z.string().uuid(),
  carrierName: z.string().trim().min(2).max(80),
  shippingMethod: z.enum(['STANDARD', 'EXPRESS', 'FREIGHT']).default('STANDARD'),
  trackingNumber: z.string().trim().min(4).max(80).optional(),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});

export const shipmentDeliveredSchema = z.object({
  location: z.string().trim().min(2).max(120).default('Customer Delivery Address'),
  description: z.string().trim().min(3).max(300).default('Shipment delivered and signed'),
});

export const collectCodSchema = z.object({
  amountPaise: z.coerce.number().int().positive(),
  transactionReference: z.string().trim().min(4).max(80).optional(),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const workerCancelOrderSchema = z.object({
  reason: z.string().trim().min(3).max(300),
});

export const createWholesaleBuyerSchema = z.object({
  buyerCode: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[A-Z0-9-]+$/, 'Buyer code must be uppercase alphanumeric with hyphens'),
  businessName: z.string().trim().min(3).max(160),
  gstin: z.string().trim().max(20).optional().nullable(),
  contactName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().min(8).max(20),
  billingAddress: z.string().trim().min(5).max(300),
  shippingAddress: z.string().trim().min(5).max(300),
  buyerTier: z.enum(['TIER_1', 'TIER_2', 'TIER_3']).default('TIER_1'),
  paymentTermsDays: z.coerce.number().int().min(0).max(180).default(30),
  creditLimitPaise: z.coerce.number().int().min(0).default(50000000),
});

export const updateWholesaleBuyerSchema = createWholesaleBuyerSchema.partial();

export const createWholesaleOrderSchema = z.object({
  buyerId: z.string().uuid(),
  requestedDeliveryDate: z.string().datetime().optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  items: z
    .array(
      z.object({
        variantId: z.string().uuid(),
        quantity: z.coerce.number().int().positive(),
      })
    )
    .min(1)
    .max(50),
});

export const recordWholesalePaymentSchema = z.object({
  amountPaise: z.coerce.number().int().positive(),
  reference: z.string().trim().min(3).max(100),
});

export const receiveReturnPackageSchema = z.object({
  warehouseId: z.string().uuid(),
  receivedQuantity: z.coerce.number().int().positive(),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const inspectReturnSchema = z.object({
  returnItemId: z.string().uuid(),
  restockApprovedQuantity: z.coerce.number().int().min(0),
  damagedQuantity: z.coerce.number().int().min(0).default(0),
  scrapQuantity: z.coerce.number().int().min(0).default(0),
  disposition: z.enum(['RESTOCK_SHARED', 'RESTOCK_ONLINE', 'SCRAP', 'DISPOSE']),
});

export const executeRefundSchema = z.object({
  amountPaise: z.coerce.number().int().positive().optional(),
  refundMethod: z.enum(['ORIGINAL_PAYMENT', 'BANK_TRANSFER', 'STORE_CREDIT']).default('ORIGINAL_PAYMENT'),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
  notes: z.string().trim().max(300).optional().nullable(),
});







// =============================================================================
// PHASE 12 — PROCUREMENT, SUPPLIERS, RAW MATERIALS, QC & PAYABLES
// =============================================================================

export const materialCategoryEnum = z.enum([
  'FABRIC',
  'THREAD',
  'BUTTON',
  'ZIPPER',
  'LABEL',
  'INTERLINING',
  'PACKAGING',
  'ELASTIC',
  'ACCESSORY',
]);

export const materialUomEnum = z.enum([
  'METERS',
  'KGS',
  'UNITS',
  'CONES',
  'ROLLS',
  'BOXES',
]);

export const createSupplierSchema = z.object({
  supplierCode: z.string().trim().min(2).max(32),
  name: z.string().trim().min(2).max(160),
  contactName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().min(6).max(30),
  address: z.string().trim().min(4).max(300),
  billingAddress: z.string().trim().max(300).optional().nullable(),
  dispatchAddress: z.string().trim().max(300).optional().nullable(),
  taxIdentifier: z.string().trim().max(64).optional().nullable(),
  categoriesSupplied: z.string().trim().min(2).max(200),
  leadTimeDays: z.coerce.number().int().min(1).max(180).default(14),
  paymentTerms: z.string().trim().min(2).max(40).default('NET_30'),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const updateSupplierSchema = createSupplierSchema.partial().extend({
  status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']).optional(),
});

export const upsertSupplierMaterialSchema = z.object({
  materialId: z.string().uuid(),
  supplierSku: z.string().trim().max(64).optional().nullable(),
  quotedUnitPricePaise: z.coerce.number().int().positive(),
  purchaseUnit: materialUomEnum.optional().nullable(),
  conversionFactor: z.coerce.number().positive().default(1),
  minOrderQuantity: z.coerce.number().positive(),
  orderMultiple: z.coerce.number().positive().default(1),
  leadTimeDays: z.coerce.number().int().min(1).max(180).default(14),
  isPreferred: z.boolean().default(false),
  validUntil: z.string().datetime().optional().nullable(),
});

export const createRawMaterialSchema = z.object({
  materialCode: z.string().trim().min(2).max(32),
  name: z.string().trim().min(2).max(160),
  category: materialCategoryEnum,
  description: z.string().trim().max(500).optional().nullable(),
  uom: materialUomEnum,
  purchaseUom: materialUomEnum.optional().nullable(),
  conversionFactor: z.coerce.number().positive().default(1),
  reorderLevel: z.coerce.number().min(0).default(100),
  standardCostPaise: z.coerce.number().int().positive(),
  storageRequirements: z.string().trim().max(300).optional().nullable(),
  fabricComposition: z.string().trim().max(120).optional().nullable(),
  fabricColor: z.string().trim().max(80).optional().nullable(),
  gsm: z.coerce.number().int().positive().max(2000).optional().nullable(),
  widthInches: z.coerce.number().positive().max(200).optional().nullable(),
  weaveConstruction: z.string().trim().max(80).optional().nullable(),
  finishType: z.string().trim().max(80).optional().nullable(),
  shrinkagePercent: z.coerce.number().min(0).max(50).optional().nullable(),
  stretchType: z.string().trim().max(60).optional().nullable(),
  requiresDyeLot: z.boolean().default(false),
  requiresInspection: z.boolean().default(true),
});

export const updateRawMaterialSchema = createRawMaterialSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const createRequisitionSchema = z.object({
  materialId: z.string().uuid(),
  requiredQuantity: z.coerce.number().positive(),
  uom: materialUomEnum.optional(),
  requiredByDate: z.string().datetime(),
  department: z.string().trim().max(80).optional().nullable(),
  reason: z.string().trim().max(300).optional().nullable(),
  sourceType: z.enum(['MANUAL', 'LOW_STOCK', 'OPERATIONAL', 'PRODUCTION_PLAN']).default('MANUAL'),
});

export const rejectRequisitionSchema = z.object({
  reason: z.string().trim().min(3).max(300),
});

export const createRfqSchema = z.object({
  requisitionId: z.string().uuid().optional().nullable(),
  title: z.string().trim().min(3).max(160),
  responseDeadline: z.string().datetime(),
  items: z
    .array(
      z.object({
        materialId: z.string().uuid(),
        quantity: z.coerce.number().positive(),
        uom: materialUomEnum,
      })
    )
    .min(1),
  supplierIds: z.array(z.string().uuid()).min(1),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const createQuotationSchema = z.object({
  rfqId: z.string().uuid().optional().nullable(),
  supplierId: z.string().uuid(),
  materialId: z.string().uuid(),
  quotedQuantity: z.coerce.number().positive(),
  uom: materialUomEnum,
  unitPricePaise: z.coerce.number().int().positive(),
  discountPaise: z.coerce.number().int().min(0).default(0),
  taxPaise: z.coerce.number().int().min(0).default(0),
  deliveryChargePaise: z.coerce.number().int().min(0).default(0),
  minOrderQuantity: z.coerce.number().positive().default(1),
  leadTimeDays: z.coerce.number().int().min(1).max(180).default(14),
  estimatedDeliveryDate: z.string().datetime().optional().nullable(),
  paymentTerms: z.string().trim().min(2).max(40).default('NET_30'),
  validUntil: z.string().datetime(),
  specsCompliant: z.boolean().default(true),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const createPurchaseOrderSchema = z.object({
  supplierId: z.string().uuid(),
  requisitionId: z.string().uuid().optional().nullable(),
  quotationId: z.string().uuid().optional().nullable(),
  warehouseId: z.string().uuid().optional().nullable(),
  expectedDeliveryDate: z.string().datetime().optional().nullable(),
  paymentTerms: z.string().trim().max(40).optional().nullable(),
  deliveryChargePaise: z.coerce.number().int().min(0).default(0),
  taxAmountPaise: z.coerce.number().int().min(0).default(0),
  discountAmountPaise: z.coerce.number().int().min(0).default(0),
  notes: z.string().trim().max(500).optional().nullable(),
  items: z
    .array(
      z.object({
        materialId: z.string().uuid(),
        orderedQuantity: z.coerce.number().positive(),
        unitCostPaise: z.coerce.number().int().positive(),
        uom: materialUomEnum,
      })
    )
    .min(1),
});

export const amendPurchaseOrderSchema = z.object({
  expectedDeliveryDate: z.string().datetime().optional().nullable(),
  deliveryChargePaise: z.coerce.number().int().min(0).optional(),
  notes: z.string().trim().max(500).optional().nullable(),
  items: z
    .array(
      z.object({
        itemId: z.string().uuid(),
        orderedQuantity: z.coerce.number().positive().optional(),
        unitCostPaise: z.coerce.number().int().positive().optional(),
      })
    )
    .optional(),
});

export const createGoodsReceiptSchema = z.object({
  warehouseId: z.string().uuid(),
  storageZoneId: z.string().uuid().optional().nullable(),
  supplierDeliveryNote: z.string().trim().min(2).max(100),
  carrierRef: z.string().trim().max(100).optional().nullable(),
  idempotencyKey: z.string().trim().min(8).max(120),
  notes: z.string().trim().max(500).optional().nullable(),
  items: z
    .array(
      z.object({
        poItemId: z.string().uuid(),
        receivedQuantity: z.coerce.number().positive(),
        supplierLotNumber: z.string().trim().max(80).optional().nullable(),
        dyeLot: z.string().trim().max(60).optional().nullable(),
        rolls: z
          .array(
            z.object({
              rollCode: z.string().trim().min(2).max(60),
              supplierRollRef: z.string().trim().max(60).optional().nullable(),
              lengthMeters: z.coerce.number().positive(),
              widthInches: z.coerce.number().positive().default(58),
              gsm: z.coerce.number().int().positive().default(160),
              color: z.string().trim().max(60).default('Ecru'),
              weightKg: z.coerce.number().positive().optional().nullable(),
            })
          )
          .optional(),
      })
    )
    .min(1),
});

export const inspectMaterialBatchSchema = z.object({
  acceptedQuantity: z.coerce.number().min(0),
  rejectedQuantity: z.coerce.number().min(0).default(0),
  quarantinedQuantity: z.coerce.number().min(0).default(0),
  notes: z.string().trim().max(500).optional().nullable(),
  rollDecisions: z
    .array(
      z.object({
        rollId: z.string().uuid(),
        qualityStatus: z.enum(['AVAILABLE', 'QUARANTINE', 'REJECTED']),
      })
    )
    .optional(),
});

export const createMaterialReservationSchema = z.object({
  productionOrderId: z.string().uuid(),
  materialId: z.string().uuid(),
  warehouseId: z.string().uuid(),
  materialBatchId: z.string().uuid().optional().nullable(),
  fabricRollId: z.string().uuid().optional().nullable(),
  quantity: z.coerce.number().positive(),
});

export const createMaterialTransferSchema = z.object({
  sourceWarehouseId: z.string().uuid(),
  destWarehouseId: z.string().uuid(),
  sourceZoneId: z.string().uuid().optional().nullable(),
  destZoneId: z.string().uuid().optional().nullable(),
  materialId: z.string().uuid(),
  materialBatchId: z.string().uuid().optional().nullable(),
  fabricRollId: z.string().uuid().optional().nullable(),
  quantity: z.coerce.number().positive(),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const receiveMaterialTransferSchema = z.object({
  receivedQuantity: z.coerce.number().min(0),
  discrepancyQuantity: z.coerce.number().min(0).default(0),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});

export const createMaterialAdjustmentSchema = z.object({
  warehouseId: z.string().uuid(),
  materialId: z.string().uuid(),
  materialBatchId: z.string().uuid().optional().nullable(),
  fabricRollId: z.string().uuid().optional().nullable(),
  adjustmentType: z.enum(['COUNT_VARIANCE', 'DAMAGE', 'LOSS', 'FOUND', 'RECEIPT_CORRECTION']),
  quantityDelta: z.coerce.number().refine((v) => v !== 0, 'Adjustment delta cannot be zero'),
  reason: z.string().trim().min(3).max(200),
  notes: z.string().trim().max(400).optional().nullable(),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});

export const createMaterialCountSchema = z.object({
  warehouseId: z.string().uuid(),
  materialId: z.string().uuid(),
  countType: z.enum(['CYCLE', 'SPOT', 'FULL_PHYSICAL']).default('CYCLE'),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const submitMaterialCountSchema = z.object({
  countedQuantity: z.coerce.number().min(0),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const createSupplierReturnSchema = z.object({
  supplierId: z.string().uuid(),
  purchaseOrderId: z.string().uuid().optional().nullable(),
  goodsReceiptId: z.string().uuid().optional().nullable(),
  materialId: z.string().uuid(),
  materialBatchId: z.string().uuid().optional().nullable(),
  fabricRollId: z.string().uuid().optional().nullable(),
  quantity: z.coerce.number().positive(),
  reason: z.string().trim().min(3).max(300),
  creditAmountPaise: z.coerce.number().int().min(0).default(0),
  notes: z.string().trim().max(400).optional().nullable(),
});

export const createSupplierInvoiceSchema = z.object({
  supplierId: z.string().uuid(),
  purchaseOrderId: z.string().uuid().optional().nullable(),
  goodsReceiptId: z.string().uuid().optional().nullable(),
  invoiceNumber: z.string().trim().min(2).max(64),
  invoiceDate: z.string().datetime(),
  dueDate: z.string().datetime(),
  subtotalPaise: z.coerce.number().int().nonnegative(),
  taxAmountPaise: z.coerce.number().int().min(0).default(0),
  discountAmountPaise: z.coerce.number().int().min(0).default(0),
  deliveryChargePaise: z.coerce.number().int().min(0).default(0),
  totalAmountPaise: z.coerce.number().int().positive(),
  invoicedQuantity: z.coerce.number().positive().optional(),
});

export const createSupplierPaymentSchema = z.object({
  amountPaise: z.coerce.number().int().positive(),
  paymentMethod: z.enum(['BANK_TRANSFER', 'NEFT', 'RTGS', 'UPI', 'CHEQUE', 'CREDIT_ADJUSTMENT']).default('BANK_TRANSFER'),
  paymentType: z.enum(['INVOICE_PAYMENT', 'ADVANCE', 'CREDIT_ADJUSTMENT']).default('INVOICE_PAYMENT'),
  transactionReference: z.string().trim().min(4).max(100),
  idempotencyKey: z.string().trim().min(8).max(120),
  notes: z.string().trim().max(300).optional().nullable(),
});

// =============================================================================
// PHASE 13 — PRODUCT ENGINEERING, BOM, ROUTING, TECH PACKS & STANDARD COSTING
// =============================================================================

export const manufacturingStageEnum = z.enum([
  'CUTTING',
  'PREPARATION',
  'STITCHING',
  'FINISHING',
  'INSPECTION',
  'PACKAGING',
]);

export const createBomSchema = z.object({
  bomCode: z.string().trim().min(2).max(40),
  productId: z.string().uuid(),
  variantId: z.string().uuid().optional().nullable(),
  name: z.string().trim().min(2).max(160),
  bomType: z.enum(['PRODUCT', 'VARIANT', 'SUBASSEMBLY']).default('PRODUCT'),
  outputQuantity: z.coerce.number().positive().default(1),
  outputUom: z.string().trim().min(1).max(20).default('PIECES'),
  routeId: z.string().uuid().optional().nullable(),
  revisionReason: z.string().trim().max(300).optional().nullable(),
});

export const addBomComponentSchema = z.object({
  materialId: z.string().uuid(),
  childBomVersionId: z.string().uuid().optional().nullable(),
  componentRole: z.string().trim().max(40).default('PRIMARY'),
  sequenceOrder: z.coerce.number().int().min(1).default(1),
  componentDescription: z.string().trim().min(2).max(200),
  requiredQuantity: z.coerce.number().positive(),
  uom: materialUomEnum,
  wastageAllowancePercent: z.coerce.number().min(0).max(50).default(5),
  manufacturingStage: manufacturingStageEnum.default('CUTTING'),
  estimatedUnitCostPaise: z.coerce.number().int().min(0).optional(),
  notes: z.string().trim().max(300).optional().nullable(),
  lockVersion: z.coerce.number().int().positive().optional(),
});

export const updateBomComponentSchema = addBomComponentSchema.partial();

export const addVariantOverrideSchema = z.object({
  variantId: z.string().uuid().optional().nullable(),
  size: z.string().trim().max(20).optional().nullable(),
  color: z.string().trim().max(60).optional().nullable(),
  overrideQuantity: z.coerce.number().positive(),
  overrideUom: materialUomEnum.optional().nullable(),
});

export const approveBomVersionSchema = z.object({
  effectiveFrom: z.string().datetime().optional(),
  effectiveTo: z.string().datetime().optional().nullable(),
  reviewerNotes: z.string().trim().max(400).optional().nullable(),
  lockVersion: z.coerce.number().int().positive().optional(),
});

export const createBomRevisionSchema = z.object({
  revisionReason: z.string().trim().min(3).max(300),
});

export const createSubstitutionSchema = z.object({
  originalMaterialId: z.string().uuid(),
  substituteMaterialId: z.string().uuid(),
  bomComponentId: z.string().uuid().optional().nullable(),
  productId: z.string().uuid().optional().nullable(),
  conversionRatio: z.coerce.number().positive().default(1),
  colorCompatible: z.boolean().default(true),
  widthCompatible: z.boolean().default(true),
  effectiveFrom: z.string().datetime().optional(),
  effectiveTo: z.string().datetime().optional().nullable(),
  reason: z.string().trim().min(3).max(300),
});

export const createEcrSchema = z.object({
  productId: z.string().uuid(),
  bomId: z.string().uuid().optional().nullable(),
  currentVersionId: z.string().uuid().optional().nullable(),
  title: z.string().trim().min(3).max(160),
  reason: z.string().trim().min(3).max(400),
  proposedChangesJson: z.record(z.string(), z.unknown()).default({}),
  impactSummary: z.string().trim().max(500).optional().nullable(),
  targetEffectiveDate: z.string().datetime().optional().nullable(),
});

export const executeEcrSchema = z.object({
  idempotencyKey: z.string().trim().min(8).max(120),
});

export const createManufacturingRouteSchema = z.object({
  routeCode: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(160),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().max(400).optional().nullable(),
  stages: z
    .array(
      z.object({
        stageNumber: z.coerce.number().int().min(1),
        stageName: manufacturingStageEnum,
        standardHours: z.coerce.number().positive(),
        samMinutes: z.coerce.number().min(0).default(0),
        setupMinutes: z.coerce.number().min(0).default(0),
        workCentre: z.string().trim().max(80).optional().nullable(),
        requiresQc: z.boolean().default(false),
        dependsOnStage: z.coerce.number().int().min(1).optional().nullable(),
        skillRequired: z.string().trim().max(80).optional().nullable(),
      })
    )
    .min(1),
});

export const createTechnicalPackSchema = z.object({
  packCode: z.string().trim().min(2).max(40),
  productId: z.string().uuid(),
  bomVersionId: z.string().uuid().optional().nullable(),
  routeId: z.string().uuid().optional().nullable(),
  garmentDescription: z.string().trim().max(500).optional().nullable(),
  constructionDetails: z.string().trim().max(1000).optional().nullable(),
  stitchingInstructions: z.string().trim().max(1000).optional().nullable(),
  finishingInstructions: z.string().trim().max(1000).optional().nullable(),
  packagingInstructions: z.string().trim().max(1000).optional().nullable(),
  measurementsJson: z.record(z.string(), z.unknown()).optional().nullable(),
  attachmentsJson: z.array(z.record(z.string(), z.unknown())).optional().nullable(),
});

// =============================================================================
// PHASE 14 — INTELLIGENT PRODUCTION PLANNING, MRP, SCHEDULING & PO RELEASE
// =============================================================================

export const runPlanningSchema = z.object({
  horizonDays: z.coerce.number().int().min(7).max(90).default(30),
  lotMultiple: z.coerce.number().int().min(1).max(1000).default(50),
  isScenario: z.boolean().default(false),
  scenarioName: z.string().trim().max(120).optional().nullable(),
  scenarioOverrides: z
    .object({
      demandMultiplier: z.coerce.number().min(0.1).max(10).default(1),
      capacityMultiplier: z.coerce.number().min(0.1).max(5).default(1),
      includeDraftReplenishment: z.boolean().default(true),
    })
    .optional(),
});

export const overrideRecommendationSchema = z.object({
  proposedQuantity: z.coerce.number().int().positive(),
  allocationPool: z.enum(['ONLINE', 'WHOLESALE', 'SHARED']).optional(),
  decisionReason: z.string().trim().min(3).max(300),
});

export const createShiftCalendarSchema = z.object({
  calendarCode: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(120),
  shiftName: z.string().trim().min(2).max(60),
  workDaysJson: z.array(z.string()).min(1).default(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']),
  startTimeHhmm: z.string().regex(/^\d{2}:\d{2}$/),
  endTimeHhmm: z.string().regex(/^\d{2}:\d{2}$/),
  breakMinutes: z.coerce.number().int().min(0).max(240).default(60),
  efficiencyPercent: z.coerce.number().int().min(10).max(100).default(85),
});

export const releaseProductionOrderSchema = z.object({
  recommendationId: z.string().uuid(),
  warehouseId: z.string().uuid(),
  idempotencyKey: z.string().trim().min(8).max(120),
  scheduledStartDate: z.string().datetime().optional(),
  scheduledCompletionDate: z.string().datetime().optional(),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).default('NORMAL'),
  reserveMaterials: z.boolean().default(true),
});

export const cancelProductionOrderSchema = z.object({
  reason: z.string().trim().min(3).max(300),
  warehouseId: z.string().uuid().optional(),
});

// =============================================================================
// Phase 15 — MES Execution, Materials, Cutting, Bundles, Shopfloor, QC & FG Receipt
// =============================================================================

export const createProductionBatchSchema = z.object({
  productionOrderId: z.string().uuid(),
  plannedQuantity: z.coerce.number().int().positive(),
  supervisorWorkerId: z.string().uuid().optional().nullable(),
});

export const issueMaterialSchema = z.object({
  productionOrderId: z.string().uuid(),
  manufacturingBatchId: z.string().uuid().optional().nullable(),
  materialId: z.string().uuid(),
  warehouseId: z.string().uuid(),
  materialBatchId: z.string().uuid().optional().nullable(),
  fabricRollId: z.string().uuid().optional().nullable(),
  quantity: z.coerce.number().positive(),
  isAdditionalIssue: z.boolean().default(false),
  reason: z.string().trim().max(300).optional().nullable(),
  receivedByWorkerId: z.string().uuid().optional().nullable(),
  idempotencyKey: z.string().trim().min(8).max(120),
});

export const recordMaterialConsumptionSchema = z.object({
  workOrderId: z.string().uuid(),
  materialIssueId: z.string().uuid(),
  quantityConsumed: z.coerce.number().min(0),
  quantityWasted: z.coerce.number().min(0).default(0),
  wasteType: z.enum(['PLANNED_WASTE', 'EXCESS_WASTE', 'REUSABLE_REMNANT', 'UNUSABLE_SCRAP']).optional(),
  reason: z.string().trim().max(300).optional().nullable(),
});

export const returnUnusedMaterialSchema = z.object({
  materialIssueId: z.string().uuid(),
  quantity: z.coerce.number().positive(),
  condition: z.enum(['GOOD', 'DAMAGED']).default('GOOD'),
  reason: z.string().trim().min(3).max(300),
});

export const createCuttingRecordSchema = z.object({
  workOrderId: z.string().uuid(),
  fabricRollId: z.string().uuid().optional().nullable(),
  markerRef: z.string().trim().max(120).optional().nullable(),
  layersCount: z.coerce.number().int().positive().default(1),
  plannedCutQty: z.coerce.number().int().positive(),
  actualCutQty: z.coerce.number().int().min(0),
  fabricIssuedMeters: z.coerce.number().min(0).default(0),
  fabricConsumedMeters: z.coerce.number().min(0).default(0),
  cuttingLossMeters: z.coerce.number().min(0).default(0),
  reusableRemnantMeters: z.coerce.number().min(0).default(0),
  defectivePanels: z.coerce.number().int().min(0).default(0),
});

export const createBundleSchema = z.object({
  manufacturingBatchId: z.string().uuid(),
  workOrderId: z.string().uuid().optional().nullable(),
  quantity: z.coerce.number().int().positive(),
  locationCode: z.string().trim().max(80).optional().nullable(),
});

export const splitBundleSchema = z.object({
  splitQuantity: z.coerce.number().int().positive(),
  locationCode: z.string().trim().max(80).optional().nullable(),
});

export const mergeBundlesSchema = z.object({
  bundleIds: z.array(z.string().uuid()).min(2),
  locationCode: z.string().trim().max(80).optional().nullable(),
});

export const createRemnantSchema = z.object({
  parentRollId: z.string().uuid(),
  lengthMeters: z.coerce.number().positive(),
  returnToStock: z.boolean().default(false),
});

export const workOrderOutputSchema = z.object({
  completedDelta: z.coerce.number().int().min(0),
  defectiveDelta: z.coerce.number().int().min(0).default(0),
  idempotencyNote: z.string().trim().max(120).optional(),
});

export const wipTransferSchema = z.object({
  manufacturingBatchId: z.string().uuid(),
  fromWorkOrderId: z.string().uuid(),
  toWorkOrderId: z.string().uuid(),
  bundleId: z.string().uuid().optional().nullable(),
  quantity: z.coerce.number().int().positive(),
  fromLocation: z.string().trim().max(80).optional().nullable(),
  toLocation: z.string().trim().max(80).optional().nullable(),
  idempotencyKey: z.string().trim().min(8).max(120),
});

export const assignWorkforceSchema = z.object({
  workOrderId: z.string().uuid(),
  workerId: z.string().uuid(),
  assignedHours: z.coerce.number().positive().max(24).default(8),
  laborCostRatePaise: z.coerce.number().int().positive().default(15000),
});

export const assignMachineSchema = z.object({
  workOrderId: z.string().uuid(),
  machineId: z.string().uuid(),
});

export const recordDowntimeSchema = z.object({
  machineId: z.string().uuid(),
  workOrderId: z.string().uuid().optional().nullable(),
  category: z.enum(['PLANNED', 'UNPLANNED', 'BREAKDOWN', 'SETUP', 'MAINTENANCE']).default('UNPLANNED'),
  reason: z.string().trim().min(3).max(300),
  startTime: z.string().datetime(),
  endTime: z.string().datetime().optional().nullable(),
  productionImpactUnits: z.coerce.number().int().min(0).default(0),
});

export const createMaintenanceSchema = z.object({
  machineId: z.string().uuid(),
  reason: z.string().trim().min(3).max(300),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'CRITICAL']).default('NORMAL'),
  scheduledStart: z.string().datetime(),
  scheduledEnd: z.string().datetime(),
});

export const createProductionExceptionSchema = z.object({
  productionOrderId: z.string().uuid(),
  manufacturingBatchId: z.string().uuid().optional().nullable(),
  workOrderId: z.string().uuid().optional().nullable(),
  category: z.string().trim().min(2).max(80),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
  description: z.string().trim().min(3).max(400),
});

export const createMesInspectionSchema = z.object({
  manufacturingBatchId: z.string().uuid(),
  workOrderId: z.string().uuid().optional().nullable(),
  templateId: z.string().uuid().optional().nullable(),
  inspectionType: z.enum(['IN_PROCESS', 'FINAL_FINISHED_GOODS']),
  inspectedQuantity: z.coerce.number().int().positive(),
  approvedQuantity: z.coerce.number().int().min(0),
  reworkQuantity: z.coerce.number().int().min(0).default(0),
  rejectedQuantity: z.coerce.number().int().min(0).default(0),
  notes: z.string().trim().max(400).optional().nullable(),
  defects: z
    .array(
      z.object({
        defectCode: z.string().trim().min(2).max(40),
        defectCategory: z.enum(['STITCHING', 'MEASUREMENT', 'FABRIC', 'COLOR', 'FINISHING', 'PACKAGING']),
        severity: z.enum(['MINOR', 'MAJOR', 'CRITICAL']).default('MINOR'),
        affectedQuantity: z.coerce.number().int().positive(),
        description: z.string().trim().min(3).max(300),
      })
    )
    .default([]),
});

export const executeReworkSchema = z.object({
  defectId: z.string().uuid(),
  quantityForRework: z.coerce.number().int().positive(),
  assignedWorkerId: z.string().uuid().optional().nullable(),
  machineId: z.string().uuid().optional().nullable(),
  instructions: z.string().trim().min(3).max(300),
});

export const reinspectReworkSchema = z.object({
  passedQuantity: z.coerce.number().int().min(0),
  rejectedQuantity: z.coerce.number().int().min(0),
  notes: z.string().trim().max(300).optional().nullable(),
});

export const createPackagingSchema = z.object({
  manufacturingBatchId: z.string().uuid(),
  qualityInspectionId: z.string().uuid(),
  packedQuantity: z.coerce.number().int().positive(),
  cartonCount: z.coerce.number().int().positive().default(1),
  cartonCode: z.string().trim().max(80).optional().nullable(),
  idempotencyKey: z.string().trim().min(8).max(120),
});

export const createFgReceiptSchema = z.object({
  manufacturingBatchId: z.string().uuid(),
  qualityInspectionId: z.string().uuid(),
  warehouseId: z.string().uuid(),
  quantity: z.coerce.number().int().positive(),
  allocationPool: z.enum(['ONLINE', 'WHOLESALE', 'SHARED']).optional(),
  idempotencyKey: z.string().trim().min(8).max(120),
});

// =============================================================================
// Phase 16 — Finance, Double-Entry Accounting, Cost Layers, Budgets & BI
// =============================================================================

export const createAccountSchema = z.object({
  accountCode: z.string().trim().min(2).max(24),
  name: z.string().trim().min(2).max(120),
  category: z.enum(['ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE']),
  normalBalance: z.enum(['DEBIT', 'CREDIT']),
  parentAccountId: z.string().uuid().optional().nullable(),
  isSummaryOnly: z.boolean().default(false),
  description: z.string().trim().max(300).optional().nullable(),
});

export const createJournalEntrySchema = z.object({
  periodId: z.string().uuid(),
  transactionDate: z.string().datetime(),
  sourceType: z.string().trim().min(2).max(60),
  sourceId: z.string().trim().min(1).max(120),
  eventType: z.string().trim().min(2).max(80),
  sourceEventKey: z.string().trim().min(4).max(160).optional().nullable(),
  description: z.string().trim().min(3).max(300),
  autoPost: z.boolean().default(false),
  lines: z
    .array(
      z.object({
        accountId: z.string().uuid(),
        costCentreId: z.string().uuid().optional().nullable(),
        description: z.string().trim().max(200).optional().nullable(),
        debitPaise: z.coerce.number().int().min(0),
        creditPaise: z.coerce.number().int().min(0),
      })
    )
    .min(2),
});

export const reverseJournalSchema = z.object({
  reason: z.string().trim().min(3).max(300),
});

export const createFinancialPeriodSchema = z.object({
  periodCode: z.string().trim().min(2).max(40),
  fiscalYear: z.string().trim().min(4).max(20),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
});

export const createOperatingExpenseSchema = z.object({
  expenseDate: z.string().datetime(),
  category: z.string().trim().min(2).max(80),
  costCentreId: z.string().uuid().optional().nullable(),
  amountPaise: z.coerce.number().int().positive(),
  taxPaise: z.coerce.number().int().min(0).default(0),
  payee: z.string().trim().min(2).max(120),
  description: z.string().trim().min(3).max(300),
  idempotencyKey: z.string().trim().min(8).max(120),
});

export const createBudgetSchema = z.object({
  budgetCode: z.string().trim().min(2).max(40),
  periodId: z.string().uuid(),
  costCentreId: z.string().uuid().optional().nullable(),
  category: z.string().trim().min(2).max(80),
  metricType: z.enum(['REVENUE_TARGET', 'EXPENSE_LIMIT', 'MFG_COST_TARGET']).default('EXPENSE_LIMIT'),
  amountPaise: z.coerce.number().int().min(0),
});

export const createCostLayerSchema = z.object({
  inventoryType: z.enum(['RAW_MATERIAL', 'WIP', 'FINISHED_GOODS']),
  materialId: z.string().uuid().optional().nullable(),
  variantId: z.string().uuid().optional().nullable(),
  warehouseId: z.string().uuid(),
  sourceType: z.string().trim().min(2).max(60),
  sourceId: z.string().trim().min(1).max(120),
  quantity: z.coerce.number().positive(),
  unitCostPaise: z.coerce.number().int().min(0),
  valuationMethod: z.enum(['FIFO', 'WEIGHTED_AVG']).default('FIFO'),
  isEstimatedCost: z.boolean().default(false),
});

export const consumeCostLayerSchema = z.object({
  inventoryType: z.enum(['RAW_MATERIAL', 'WIP', 'FINISHED_GOODS']),
  materialId: z.string().uuid().optional().nullable(),
  variantId: z.string().uuid().optional().nullable(),
  warehouseId: z.string().uuid().optional().nullable(),
  quantity: z.coerce.number().positive(),
});
