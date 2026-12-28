/**
 * @riverridge/shared-types
 * Canonical shared TypeScript definitions across RIVERRIDGE monorepo.
 */

// -----------------------------------------------------------------------------
// 1. Standard API Envelopes
// -----------------------------------------------------------------------------

export interface ApiResponse<T = unknown> {
  success: true;
  data: T;
  meta?: {
    requestId?: string;
    timestamp: string;
    pagination?: PaginationMeta;
  };
}

export interface ApiErrorDetail {
  field?: string;
  code: string;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
    requestId?: string;
    timestamp: string;
  };
}

export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

// -----------------------------------------------------------------------------
// 2. Identity & Session Types
// -----------------------------------------------------------------------------

export type SessionAudience = 'CUSTOMER' | 'WORKER';

export interface CustomerSessionPayload {
  audience: 'CUSTOMER';
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  createdAt: string;
}

export interface WorkerSessionPayload {
  audience: 'WORKER';
  workerId: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  permissions: string[];
  createdAt: string;
}

export type SessionPayload = CustomerSessionPayload | WorkerSessionPayload;

export interface AuthenticatedCustomerResponse {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  status: string;
  isVerified: boolean;
  createdAt: string;
}

export interface AuthenticatedWorkerResponse {
  id: string;
  employeeCode: string;
  email: string;
  fullName: string;
  department: string;
  status: string;
  roles: Array<{ id: string; name: string }>;
  permissions: string[];
}

export interface WorkerSummaryDTO {
  id: string;
  employeeCode: string;
  email: string;
  fullName: string;
  department: string;
  status: string;
  roles: string[];
  createdAt: string;
}

export interface WorkerDetailDTO {
  id: string;
  employeeCode: string;
  email: string;
  fullName: string;
  department: string;
  status: string;
  roles: Array<{ id: string; name: string; isSystemRole: boolean }>;
  permissions: string[];
  createdAt: string;
  updatedAt: string;
}

export interface RoleDTO {
  id: string;
  name: string;
  description?: string | null;
  isSystemRole: boolean;
  workerCount: number;
  permissions: Array<{ id: string; code: string; name: string; module: string }>;
}

export interface PermissionDTO {
  id: string;
  code: string;
  name: string;
  module: string;
  description?: string | null;
}

// -----------------------------------------------------------------------------
// 3. Inventory & Commercial Types
// -----------------------------------------------------------------------------

export type InventoryPool = 'ONLINE' | 'WHOLESALE' | 'SHARED';

export interface StockAllocationSummary {
  variantId: string;
  warehouseId: string;
  onlineOnHand: number;
  onlineReserved: number;
  onlineCommitted: number;
  onlineAvailable: number;
  wholesaleOnHand: number;
  wholesaleReserved: number;
  wholesaleCommitted: number;
  wholesaleAvailable: number;
  sharedOnHand: number;
  sharedReserved: number;
  sharedCommitted: number;
  sharedAvailable: number;
}

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'PACKED'
  | 'DISPATCHED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'RETURNED';

export type PaymentStatus =
  | 'PENDING'
  | 'PAYMENT_DUE'
  | 'AUTHORIZED'
  | 'PAID'
  | 'REFUNDED'
  | 'FAILED';

export type PaymentMethod = 'CARD' | 'UPI' | 'NET_BANKING' | 'COD';

// -----------------------------------------------------------------------------
// 4. System Health Status
// -----------------------------------------------------------------------------

export interface SystemHealthResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  version: string;
  environment: string;
  uptimeSeconds: number;
  timestamp: string;
  database: {
    status: 'connected' | 'disconnected';
    latencyMs?: number;
  };
  services: {
    api: boolean;
    database: boolean;
  };
}

// -----------------------------------------------------------------------------
// 5. Public Product Catalogue Types (Phase 04)
// -----------------------------------------------------------------------------

export interface PublicCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  productCount: number;
}

export interface PublicColorOption {
  name: string;
  hex: string;
}

export interface PublicProductListItem {
  id: string;
  name: string;
  slug: string;
  brand: string;
  category: {
    id: string;
    name: string;
    slug: string;
  };
  primaryImage: string;
  secondaryImage?: string;
  priceInr: string;
  pricePaise: number;
  mrpInr?: string;
  mrpPaise?: number;
  hasDiscount: boolean;
  discountPercent?: number;
  colors: PublicColorOption[];
  sizes: string[];
  fabricInfo?: string | null;
  fit?: string | null;
  isNewIn?: boolean;
  isFeatured?: boolean;
  isInStock: boolean;
}

export interface PublicProductImage {
  id: string;
  url: string;
  altText: string;
  isPrimary: boolean;
  variantId?: string | null;
}

export interface PublicProductVariant {
  id: string;
  sku: string;
  color: string;
  colorHex: string;
  size: string;
  priceInr: string;
  pricePaise: number;
  mrpInr?: string;
  mrpPaise?: number;
  availability: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
  isInStock: boolean;
  weightGrams?: number | null;
}

export interface PublicSizeGuide {
  id: string;
  name: string;
  unit: string;
  measurements: Array<Record<string, string | number>>;
}

export interface PublicProductDetail {
  id: string;
  name: string;
  slug: string;
  description: string;
  brand: string;
  category: {
    id: string;
    name: string;
    slug: string;
  };
  fabricInfo: string | null;
  fit: string | null;
  careInstructions: string | null;
  images: PublicProductImage[];
  variants: PublicProductVariant[];
  colors: PublicColorOption[];
  sizes: string[];
  sizeGuide?: PublicSizeGuide | null;
  collections: Array<{
    id: string;
    name: string;
    slug: string;
  }>;
  relatedProducts?: PublicProductListItem[];
}

export interface PublicCollection {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
  productCount: number;
  heroImage?: string;
}

export interface PublicFilterOptions {
  categories: Array<{ name: string; slug: string; count: number }>;
  sizes: string[];
  colors: PublicColorOption[];
  fits: string[];
  priceRange: {
    minPaise: number;
    maxPaise: number;
    minInr: string;
    maxInr: string;
  };
}

export interface PublicAvailabilityResponse {
  sku: string;
  status: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
  isAvailable: boolean;
}

export interface SearchSuggestionItem {
  name: string;
  slug: string;
  category: string;
  priceInr: string;
  primaryImage: string;
}

// -----------------------------------------------------------------------------
// 6. Commerce, Cart, Checkout & Payment Types (Phase 06)
// -----------------------------------------------------------------------------

export interface CartItemDTO {
  id: string;
  variantId: string;
  sku: string;
  productName: string;
  productSlug: string;
  color: string;
  size: string;
  unitPricePaise: number;
  unitPriceInr: string;
  quantity: number;
  itemSubtotalPaise: number;
  itemSubtotalInr: string;
  primaryImage: string;
  inStock: boolean;
  availableQuantity: number;
}

export interface AppliedCouponDTO {
  id: string;
  code: string;
  discountType: 'PERCENTAGE' | 'FIXED_AMOUNT';
  discountValue: number;
  discountAmountPaise: number;
  discountAmountInr: string;
  description?: string;
}

export interface PriceBreakdownDTO {
  subtotalPaise: number;
  subtotalInr: string;
  discountPaise: number;
  discountInr: string;
  taxPaise: number;
  taxInr: string;
  shippingChargePaise: number;
  shippingChargeInr: string;
  totalPayablePaise: number;
  totalPayableInr: string;
  appliedCoupon?: AppliedCouponDTO;
}

export interface CartSummaryDTO {
  id: string;
  customerId?: string | null;
  sessionId?: string | null;
  items: CartItemDTO[];
  itemCount: number;
  totalQuantity: number;
  pricing: PriceBreakdownDTO;
  updatedAt: string;
}

export interface CartMergeResultDTO {
  cart: CartSummaryDTO;
  mergedItemCount: number;
  adjustedItemCount: number;
  conflicts: Array<{
    sku: string;
    productName: string;
    requestedQuantity: number;
    resolvedQuantity: number;
    reason: string;
  }>;
}

export interface CheckoutAddressDTO {
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface StockReservationDTO {
  id: string;
  reservationNumber: string;
  variantId: string;
  sku: string;
  quantity: number;
  status: 'PENDING' | 'CONFIRMED' | 'RELEASED' | 'EXPIRED';
  expiresAt: string;
  pool: 'ONLINE' | 'SHARED';
}

export interface CheckoutSessionDTO {
  checkoutId: string;
  cartId: string;
  customerId: string;
  items: CartItemDTO[];
  shippingAddress: CheckoutAddressDTO;
  pricing: PriceBreakdownDTO;
  reservations: StockReservationDTO[];
  status: 'READY' | 'RESERVED' | 'COMPLETED' | 'EXPIRED';
  expiresAt: string;
  idempotencyKey?: string;
}

export interface PaymentAttemptDTO {
  id: string;
  orderId: string;
  paymentMethod: 'UPI' | 'CARD' | 'COD';
  attemptNumber: number;
  amountPaise: number;
  amountInr: string;
  status: 'PENDING' | 'SUCCESS' | 'FAILED';
  transactionReference: string;
  failureReason?: string | null;
  initiatedAt: string;
  completedAt?: string | null;
}

export interface RetailOrderDetailDTO {
  id: string;
  orderNumber: string;
  customerId: string;
  orderStatus: string;
  paymentStatus: string;
  paymentMethod: string;
  fulfilmentStatus: string;
  subtotalPaise: number;
  subtotalInr: string;
  discountPaise: number;
  discountInr: string;
  taxPaise: number;
  taxInr: string;
  shippingChargePaise: number;
  shippingChargeInr: string;
  totalAmountPaise: number;
  totalAmountInr: string;
  shippingAddress: CheckoutAddressDTO;
  billingAddress: CheckoutAddressDTO;
  items: Array<{
    id: string;
    variantId: string;
    sku: string;
    productName: string;
    color: string;
    size: string;
    unitPricePaise: number;
    unitPriceInr: string;
    quantity: number;
    totalAmountPaise: number;
    totalAmountInr: string;
  }>;
  payment?: PaymentAttemptDTO;
  confirmedAt?: string | null;
  createdAt: string;
}

// -----------------------------------------------------------------------------
// 7. Customer Account, Address Book & Profile Types (Phase 07)
// -----------------------------------------------------------------------------

export interface CustomerProfileDTO {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  status: string;
  isVerified: boolean;
  createdAt: string;
}

export interface CustomerAddressDTO {
  id: string;
  customerId: string;
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  addressType: string;
  isDefaultShipping: boolean;
  isDefaultBilling: boolean;
  createdAt: string;
  updatedAt: string;
}

// -----------------------------------------------------------------------------
// 8. Wishlist Types (Phase 07)
// -----------------------------------------------------------------------------

export interface WishlistItemDTO {
  id: string;
  wishlistId: string;
  productId: string;
  variantId?: string | null;
  productName: string;
  slug: string;
  categorySlug: string;
  primaryImageUrl: string;
  currentPricePaise: number;
  currentPriceInr: string;
  mrpPaise: number;
  mrpInr: string;
  isAvailable: boolean;
  availableSizes: string[];
  addedAt: string;
}

export interface WishlistSummaryDTO {
  id: string;
  itemCount: number;
  items: WishlistItemDTO[];
}

// -----------------------------------------------------------------------------
// 9. Order History, Tracking & After-Sales Types (Phase 07)
// -----------------------------------------------------------------------------

export interface RetailOrderSummaryDTO {
  id: string;
  orderNumber: string;
  customerId: string;
  orderStatus: string;
  paymentStatus: string;
  paymentMethod: string;
  totalAmountPaise: number;
  totalAmountInr: string;
  totalQuantity: number;
  itemCount: number;
  items: Array<{
    productName: string;
    color: string;
    size: string;
    quantity: number;
    unitPriceInr: string;
  }>;
  createdAt: string;
}

export interface TrackingTimelineEventDTO {
  stage: 'ORDER_PLACED' | 'CONFIRMED' | 'PROCESSING' | 'PACKED' | 'DISPATCHED' | 'DELIVERED';
  title: string;
  description: string;
  location?: string;
  timestamp?: string | null;
  status: 'COMPLETED' | 'CURRENT' | 'PENDING';
}

export interface OrderTrackingDTO {
  orderNumber: string;
  orderStatus: string;
  carrierName?: string;
  trackingNumber?: string;
  estimatedDeliveryDate?: string | null;
  actualDeliveryDate?: string | null;
  timeline: TrackingTimelineEventDTO[];
}

export interface BuyAgainItemResult {
  productId: string;
  variantId: string;
  productName: string;
  sku: string;
  requestedQuantity: number;
  addedQuantity: number;
  currentPricePaise: number;
  currentPriceInr: string;
  status: 'ADDED' | 'UNAVAILABLE' | 'OUT_OF_STOCK';
  message: string;
}

export interface BuyAgainResponseDTO {
  orderNumber: string;
  items: BuyAgainItemResult[];
  totalAddedCount: number;
  cartId: string;
}

export interface ReturnEligibilityItemDTO {
  orderItemId: string;
  productName: string;
  sku: string;
  size: string;
  color: string;
  unitPriceInr: string;
  purchasedQuantity: number;
  cancelledQuantity: number;
  returnedQuantity: number;
  pendingReturnQuantity: number;
  eligibleQuantity: number;
  isEligible: boolean;
  ineligibilityReason?: string;
  productId?: string;
  productSlug?: string;
  availableSizes?: Array<{
    variantId: string;
    sku: string;
    size: string;
    isAvailable: boolean;
  }>;
}

export interface ReturnEligibilityDTO {
  orderNumber: string;
  orderStatus: string;
  actualDeliveryDate?: string | null;
  returnWindowDays: number;
  isWithinReturnWindow: boolean;
  isEligibleForReturn: boolean;
  items: ReturnEligibilityItemDTO[];
}

export interface ReturnItemDTO {
  id: string;
  orderItemId: string;
  productName: string;
  sku: string;
  quantity: number;
  reason: string;
  conditionReported?: string | null;
  exchange?: {
    replacementVariantId: string;
    replacementSku: string;
    replacementSize: string;
    status: string;
  } | null;
}

export interface RefundRecordDTO {
  id: string;
  refundNumber: string;
  retailOrderId: string;
  orderNumber: string;
  returnRequestId?: string | null;
  returnNumber?: string | null;
  amountPaise: number;
  amountInr: string;
  refundMethod: string;
  status: string;
  transactionReference: string;
  initiatedAt: string;
  completedAt?: string | null;
}

export interface ReturnRequestDTO {
  id: string;
  returnNumber: string;
  retailOrderId: string;
  orderNumber: string;
  customerId: string;
  status: string;
  returnType: 'RETURN_FOR_REFUND' | 'EXCHANGE';
  reason: string;
  comments?: string | null;
  requestedAt: string;
  approvedAt?: string | null;
  items: ReturnItemDTO[];
  refund?: RefundRecordDTO | null;
}

export interface CustomerDashboardDTO {
  customer: AuthenticatedCustomerResponse;
  recentOrders: RetailOrderSummaryDTO[];
  totalOrdersCount: number;
  savedAddressesCount: number;
  wishlistItemCount: number;
  activeReturnsCount: number;
}

// =============================================================================
// PHASE 08: WORKER ENTERPRISE DASHBOARD & WORKSPACE DTOS
// =============================================================================

export interface DashboardSalesSummaryDTO {
  retailSalesPaise: number;
  retailSalesInr: string;
  wholesaleSalesPaise: number;
  wholesaleSalesInr: string;
  totalSalesPaise: number;
  totalSalesInr: string;
  retailOrdersCount: number;
  wholesaleOrdersCount: number;
  totalOrdersCount: number;
  previousPeriodSalesPaise: number;
  salesChangePercent: number | null;
  previousPeriodOrdersCount: number;
  ordersChangePercent: number | null;
}

export interface DashboardInventorySummaryDTO {
  totalPhysicalStock: number;
  totalAvailableStock: number;
  totalReservedStock: number;
  totalCommittedStock: number;
  lowStockSkuCount: number;
  outOfStockSkuCount: number;
}

export interface DashboardProductionSummaryDTO {
  activeBatchesCount: number;
  totalPlannedQuantity: number;
  totalCompletedQuantity: number;
  totalWipQuantity: number;
  delayedBatchesCount: number;
}

export interface DashboardProcurementSummaryDTO {
  openPurchaseOrdersCount: number;
  overdueDeliveriesCount: number;
  awaitingApprovalCount: number;
}

export interface DashboardQualitySummaryDTO {
  pendingInspectionsCount: number;
  passedInspectionsCount: number;
  failedInspectionsCount: number;
  passRatePercent: number | null;
}

export interface DashboardAfterSalesSummaryDTO {
  pendingReturnsCount: number;
  pendingExchangesCount: number;
  pendingCancellationsCount: number;
}

export interface DashboardSummaryDTO {
  period: string;
  startDate: string;
  endDate: string;
  sales: DashboardSalesSummaryDTO | null;
  inventory: DashboardInventorySummaryDTO | null;
  production: DashboardProductionSummaryDTO | null;
  procurement: DashboardProcurementSummaryDTO | null;
  quality: DashboardQualitySummaryDTO | null;
  afterSales: DashboardAfterSalesSummaryDTO | null;
}

export interface SalesPerformancePointDTO {
  date: string;
  retailSalesPaise: number;
  retailSalesInr: string;
  wholesaleSalesPaise: number;
  wholesaleSalesInr: string;
  totalSalesPaise: number;
  totalSalesInr: string;
  retailOrders: number;
  wholesaleOrders: number;
}

export interface PoolStockDTO {
  onHand: number;
  reserved: number;
  committed: number;
  available: number;
}

export interface InventoryAllocationDTO {
  online: PoolStockDTO;
  wholesale: PoolStockDTO;
  shared: PoolStockDTO;
  totalPhysicalStock: number;
  totalAvailableStock: number;
  totalReservedStock: number;
  totalCommittedStock: number;
  warehouses: Array<{
    code: string;
    name: string;
    available: number;
    onHand: number;
  }>;
  exceptions: {
    lowStock: Array<{ sku: string; name: string; available: number }>;
    outOfStock: Array<{ sku: string; name: string }>;
  };
}

export interface ProductionBatchSummaryDTO {
  id: string;
  batchNumber: string;
  productName: string;
  sku: string;
  plannedQuantity: number;
  completedQuantity: number;
  wipQuantity: number;
  currentStage: string;
  routeName?: string;
  routeStages?: Array<{
    stageNumber: number;
    stageName: string;
    isCompleted: boolean;
    isCurrent: boolean;
  }>;
  targetDate: string;
  status: 'ON_TRACK' | 'DELAYED';
  qualityStatus?: string;
}

export interface ProductionOverviewDTO {
  activeBatches: ProductionBatchSummaryDTO[];
  totalPlanned: number;
  totalCompleted: number;
  totalWip: number;
}

export interface DashboardOrderRowDTO {
  id: string;
  orderNumber: string;
  orderType: 'RETAIL' | 'WHOLESALE';
  date: string;
  customerOrBuyer: string;
  amountPaise: number;
  amountInr: string;
  status: string;
  paymentStatus: string;
}

export interface OperationalAlertDTO {
  id: string;
  domain: 'INVENTORY' | 'PRODUCTION' | 'PROCUREMENT' | 'QUALITY' | 'AFTER_SALES';
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  title: string;
  description: string;
  timestamp: string;
  actionUrl: string;
  acknowledged?: boolean;
}

export interface GlobalSearchResultDTO {
  domain: string;
  id: string;
  title: string;
  subtitle: string;
  status: string;
  url: string;
}

// =============================================================================
// PHASE 09: WORKER CATALOGUE ADMINISTRATION, SKU, PRICING, MEDIA & MERCHANDISING DTOS
// =============================================================================

export type AdminProductStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'PUBLISHED'
  | 'UNPUBLISHED'
  | 'ARCHIVED';

export interface CatalogueOverviewMetricsDTO {
  totalProducts: number;
  publishedProducts: number;
  draftProducts: number;
  pendingApprovalProducts: number;
  unpublishedProducts: number;
  archivedProducts: number;
  activeSkus: number;
  inactiveSkus: number;
  productsMissingMedia: number;
  productsMissingPricing: number;
  productsAwaitingApproval: number;
  productsNoOnlineStock: number;
}

export interface AdminCategoryDTO {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  parentId?: string | null;
  parentName?: string | null;
  sortOrder: number;
  imageUrl?: string | null;
  isActive: boolean;
  productCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminColorAttributeDTO {
  id: string;
  code: string;
  name: string;
  hexCode: string;
  swatchDescription?: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface AdminSizeAttributeDTO {
  id: string;
  code: string;
  displayLabel: string;
  categoryId?: string | null;
  categoryName?: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface AdminMediaDTO {
  id: string;
  productId: string;
  variantId?: string | null;
  color?: string | null;
  url: string;
  altText: string;
  mediaType: string;
  mimeType?: string | null;
  width?: number | null;
  height?: number | null;
  sizeBytes?: number | null;
  sourceType: string;
  originalFilename?: string | null;
  licenseNotes?: string | null;
  sortOrder: number;
  isPrimary: boolean;
  createdAt: string;
}

export interface AdminWholesaleTierDTO {
  id: string;
  variantId: string;
  buyerTier: 'TIER_1' | 'TIER_2' | 'TIER_3';
  minQuantity: number;
  unitPricePaise: number;
  unitPriceInr: string;
  effectiveFrom: string;
  effectiveTo?: string | null;
  isActive: boolean;
}

export interface AdminVariantDTO {
  id: string;
  productId: string;
  sku: string;
  color: string;
  colorHex: string;
  size: string;
  mrpPaise: number;
  mrpInr: string;
  retailPricePaise: number;
  retailPriceInr: string;
  wholesalePricePaise: number | null; // null unless PRICING_WHOLESALE_READ
  wholesalePriceInr?: string | null;
  barcode?: string | null;
  weightGrams?: number | null;
  status: AdminProductStatus;
  version: number;
  onlineAvailable: number;
  wholesaleAvailable: number;
  sharedAvailable: number;
  hasOperationalReferences: boolean;
  wholesaleTiers?: AdminWholesaleTierDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminProductListItemDTO {
  id: string;
  productCode?: string | null;
  name: string;
  slug: string;
  category: { id: string; name: string; slug: string };
  primaryImage: string | null;
  variantCount: number;
  activeVariantCount: number;
  retailPriceMinPaise: number;
  retailPriceMaxPaise: number;
  retailPriceRangeInr: string;
  wholesalePriceMinPaise?: number | null; // omitted/null unless authorized
  wholesalePriceRangeInr?: string | null;
  status: AdminProductStatus;
  isFeatured: boolean;
  isNewArrival: boolean;
  totalOnlineAvailable: number;
  hasMedia: boolean;
  collections: Array<{ id: string; name: string; slug: string }>;
  version: number;
  updatedAt: string;
}

export interface PublicationReadinessCheckItem {
  key: string;
  label: string;
  passed: boolean;
  message: string;
}

export interface PublicationReadinessDTO {
  productId: string;
  isReady: boolean;
  checks: PublicationReadinessCheckItem[];
}

export interface AdminProductDetailDTO {
  id: string;
  productCode?: string | null;
  name: string;
  slug: string;
  shortDescription?: string | null;
  description: string;
  category: { id: string; name: string; slug: string };
  status: AdminProductStatus;
  brand: string;
  fabricInfo?: string | null;
  fit?: string | null;
  careInstructions?: string | null;
  specificationsJson?: Record<string, unknown> | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  searchKeywords: string[];
  sizeGuideId?: string | null;
  isFeatured: boolean;
  featuredOrder?: number | null;
  isNewArrival: boolean;
  publishedAt?: string | null;
  archivedAt?: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  variants: AdminVariantDTO[];
  media: AdminMediaDTO[];
  collections: Array<{ id: string; name: string; slug: string; sortOrder: number }>;
  readiness: PublicationReadinessDTO;
}

export interface AdminSizeGuideDTO {
  id: string;
  categoryId?: string | null;
  categoryName?: string | null;
  productId?: string | null;
  productName?: string | null;
  name: string;
  unit: string;
  isBodyMeasurement: boolean;
  measurementsJson: Array<Record<string, string | number>>;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCollectionDTO {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  imageUrl?: string | null;
  isPublished: boolean;
  isFeatured: boolean;
  scheduledPublishAt?: string | null;
  publishedAt?: string | null;
  archivedAt?: string | null;
  sortOrder: number;
  totalProductCount: number;
  publishedProductCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCollectionDetailDTO extends AdminCollectionDTO {
  products: Array<{
    productId: string;
    name: string;
    slug: string;
    productCode?: string | null;
    status: AdminProductStatus;
    primaryImage: string | null;
    sortOrder: number;
  }>;
}

export interface MerchandisingConfigDTO {
  id: string;
  key: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCtaLabel: string;
  heroCtaHref: string;
  campaignBannerTitle?: string | null;
  campaignBannerSubtitle?: string | null;
  campaignBannerActive: boolean;
  updatedAt: string;
  featuredProducts: Array<{
    id: string;
    name: string;
    slug: string;
    status: AdminProductStatus;
    featuredOrder?: number | null;
    primaryImage: string | null;
  }>;
  featuredCollections: Array<{
    id: string;
    name: string;
    slug: string;
    isPublished: boolean;
    sortOrder: number;
  }>;
  newArrivals: Array<{
    id: string;
    name: string;
    slug: string;
    status: AdminProductStatus;
    publishedAt?: string | null;
  }>;
}

export interface AdminCouponDTO {
  id: string;
  code: string;
  description?: string | null;
  discountType: 'PERCENTAGE' | 'FIXED_AMOUNT';
  discountValue: number;
  minOrderValuePaise: number;
  minOrderValueInr: string;
  maxDiscountPaise?: number | null;
  maxDiscountInr?: string | null;
  usageLimit?: number | null;
  usageCount: number;
  perCustomerLimit: number;
  applicableProductIds?: string[] | null;
  applicableCategoryIds?: string[] | null;
  startsAt: string;
  expiresAt?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CatalogueAuditEntryDTO {
  id: string;
  actorType: string;
  actorId?: string | null;
  actorName?: string | null;
  action: string;
  resourceType: string;
  resourceId: string;
  correlationId?: string | null;
  detailsJson?: Record<string, unknown> | null;
  timestamp: string;
}

export interface BulkCatalogueResultDTO {
  totalRequested: number;
  succeededCount: number;
  failedCount: number;
  skippedCount: number;
  results: Array<{
    productId: string;
    status: 'SUCCEEDED' | 'FAILED' | 'SKIPPED';
    reason?: string;
  }>;
}

// =============================================================================
// PHASE 10: HYBRID INVENTORY, WAREHOUSE, TRANSFERS, COUNTS & TRACEABILITY
// =============================================================================

export type InventoryPoolType = 'ONLINE' | 'WHOLESALE' | 'SHARED';

export interface InventoryOverviewDTO {
  totalPhysicalOnHand: number;
  totalSaleableOnHand: number;
  totalAvailable: number;
  totalReserved: number;
  totalCommitted: number;
  totalQuarantined: number;
  totalDamaged: number;
  totalRejected: number;
  totalInTransit: number;
  storefrontSellableTotal: number;
  wholesaleSellableTotal: number;
  lowStockSkuCount: number;
  outOfStockSkuCount: number;
  pendingTransferCount: number;
  pendingAdjustmentCount: number;
  activeCountSessions: number;
  pools: Array<{
    pool: InventoryPoolType;
    saleableOnHand: number;
    reserved: number;
    committed: number;
    available: number;
    quarantined: number;
    damaged: number;
    rejected: number;
    inTransit: number;
  }>;
  warehouses: Array<{
    warehouseId: string;
    code: string;
    name: string;
    warehouseType: string;
    saleableOnHand: number;
    available: number;
    reserved: number;
    committed: number;
    nonSaleable: number;
    inTransit: number;
  }>;
}

export interface StockPositionRowDTO {
  stockId: string;
  warehouseId: string;
  warehouseCode: string;
  warehouseName: string;
  storageZoneId?: string | null;
  storageZoneCode?: string | null;
  variantId: string;
  productId: string;
  productCode: string;
  productName: string;
  sku: string;
  color: string;
  colorHex: string;
  size: string;
  barcode?: string | null;
  pool: InventoryPoolType;
  physicalOnHand: number;
  saleableOnHand: number;
  reserved: number;
  committed: number;
  available: number;
  quarantined: number;
  damaged: number;
  rejected: number;
  inTransit: number;
  lowStockThreshold: number;
  isLowStock: boolean;
  isOutOfStock: boolean;
  updatedAt: string;
}

export interface SkuInventoryDetailDTO {
  variantId: string;
  productId: string;
  productCode: string;
  productName: string;
  sku: string;
  color: string;
  colorHex: string;
  size: string;
  barcode?: string | null;
  retailPriceInr: string;
  wholesalePriceInr: string;
  totals: {
    physicalOnHand: number;
    saleableOnHand: number;
    reserved: number;
    committed: number;
    available: number;
    quarantined: number;
    damaged: number;
    rejected: number;
    inTransit: number;
    storefrontVisibleAvailable: number;
    wholesaleVisibleAvailable: number;
  };
  positions: StockPositionRowDTO[];
  batchBalances: Array<{
    id: string;
    warehouseId: string;
    warehouseCode: string;
    storageZoneId?: string | null;
    storageZoneCode?: string | null;
    batchId?: string | null;
    batchCode?: string | null;
    pool: InventoryPoolType;
    qualityStatus: string;
    quantity: number;
  }>;
  activeReservations: Array<{
    id: string;
    reservationNumber: string;
    warehouseCode: string;
    pool: InventoryPoolType;
    quantity: number;
    status: string;
    expiresAt: string;
    checkoutSessionId?: string | null;
  }>;
  recentMovements: StockMovementDTO[];
}

export interface StorageZoneDTO {
  id: string;
  warehouseId: string;
  code: string;
  name: string;
  zoneType: string;
  rack?: string | null;
  shelf?: string | null;
  bin?: string | null;
  isActive: boolean;
  capacityUnits?: number | null;
}

export interface WarehouseDTO {
  id: string;
  code: string;
  name: string;
  address: string;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  contactPhone?: string | null;
  notes?: string | null;
  warehouseType: string;
  isActive: boolean;
  storageZones: StorageZoneDTO[];
  totals?: {
    saleableOnHand: number;
    available: number;
    nonSaleable: number;
  };
}

export interface StockMovementDTO {
  id: string;
  movementNumber: string;
  movementType: string;
  sourceWarehouseId?: string | null;
  sourceWarehouseCode?: string | null;
  destWarehouseId?: string | null;
  destWarehouseCode?: string | null;
  variantId: string;
  sku: string;
  productName: string;
  batchId?: string | null;
  batchCode?: string | null;
  sourcePool?: InventoryPoolType | null;
  destPool?: InventoryPoolType | null;
  quantity: number;
  referenceType?: string | null;
  referenceId?: string | null;
  correlationId?: string | null;
  reversedMovementId?: string | null;
  qualityStatusBefore?: string | null;
  qualityStatusAfter?: string | null;
  actorWorkerId?: string | null;
  reason?: string | null;
  createdAt: string;
}

export interface StockTransferDTO {
  id: string;
  transferNumber: string;
  sourceWarehouseId: string;
  sourceWarehouseCode: string;
  sourceWarehouseName: string;
  destWarehouseId: string;
  destWarehouseCode: string;
  destWarehouseName: string;
  status: string;
  reason: string;
  notes?: string | null;
  requestedByName: string;
  approvedByName?: string | null;
  dispatchedByName?: string | null;
  receivedByName?: string | null;
  requestedAt?: string | null;
  approvedAt?: string | null;
  dispatchedAt?: string | null;
  receivedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
  items: Array<{
    id: string;
    variantId: string;
    sku: string;
    productName: string;
    sourcePool: InventoryPoolType;
    destPool: InventoryPoolType;
    requestedQty: number;
    dispatchedQty: number;
    receivedQty: number;
    damagedQty: number;
    discrepancyQty: number;
    discrepancyReason?: string | null;
  }>;
}

export interface StockAdjustmentDTO {
  id: string;
  adjustmentNumber: string;
  warehouseId: string;
  warehouseCode: string;
  variantId: string;
  sku: string;
  productName: string;
  pool: InventoryPoolType;
  adjustmentType: string;
  quantityDelta: number;
  reason: string;
  notes?: string | null;
  status: string;
  requestedByName: string;
  approvedByName?: string | null;
  rejectedByName?: string | null;
  rejectionReason?: string | null;
  stockMovementId?: string | null;
  createdAt: string;
  approvedAt?: string | null;
}

export interface StockCountDTO {
  id: string;
  countNumber: string;
  warehouseId: string;
  warehouseCode: string;
  warehouseName: string;
  storageZoneId?: string | null;
  storageZoneCode?: string | null;
  countType: string;
  status: string;
  cutoffAt: string;
  notes?: string | null;
  createdByName: string;
  submittedByName?: string | null;
  approvedByName?: string | null;
  createdAt: string;
  submittedAt?: string | null;
  approvedAt?: string | null;
  items: Array<{
    id: string;
    variantId: string;
    sku: string;
    productName: string;
    pool: InventoryPoolType;
    expectedQtyAtCutoff: number;
    countedQty?: number | null;
    interveningNetMovementQty: number;
    varianceQty: number;
    notes?: string | null;
  }>;
}

export interface PoolReallocationRequestDTO {
  id: string;
  requestNumber: string;
  warehouseId: string;
  warehouseCode: string;
  variantId: string;
  sku: string;
  productName: string;
  sourcePool: InventoryPoolType;
  destPool: InventoryPoolType;
  quantity: number;
  reason: string;
  status: string;
  requestedByName: string;
  approvedByName?: string | null;
  rejectionReason?: string | null;
  createdAt: string;
  approvedAt?: string | null;
}

// =============================================================================
// PHASE 11: RETAIL FULFILMENT, WHOLESALE OPERATIONS, LOGISTICS, COD & RETURNS
// =============================================================================

export interface WorkerRetailOrderSummaryDTO {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  orderStatus: string;
  paymentStatus: string;
  fulfilmentStatus: string;
  paymentMethod: string;
  totalAmountPaise: number;
  totalAmountInr: string;
  itemCount: number;
  createdAt: string;
  confirmedAt?: string | null;
  trackingNumber?: string | null;
  carrierName?: string | null;
}

export interface WorkerRetailOrderDetailDTO extends WorkerRetailOrderSummaryDTO {
  subtotalInr: string;
  discountInr: string;
  taxInr: string;
  shippingChargeInr: string;
  shippingAddressJson: Record<string, unknown>;
  billingAddressJson: Record<string, unknown>;
  codCollectedAt?: string | null;
  cancelledAt?: string | null;
  cancellationReason?: string | null;
  items: Array<{
    id: string;
    variantId: string;
    sku: string;
    productName: string;
    color: string;
    size: string;
    quantity: number;
    cancelledQuantity: number;
    fulfilledQuantity: number;
    returnedQuantity: number;
    unitPriceInr: string;
    totalAmountInr: string;
  }>;
  fulfilments: Array<{
    id: string;
    fulfilmentNumber: string;
    warehouseCode: string;
    status: string;
    dispatchedAt?: string | null;
    shipments: Array<{
      id: string;
      trackingNumber: string;
      carrierName: string;
      shippingMethod: string;
      status: string;
      dispatchDate: string;
      actualDeliveryDate?: string | null;
      events: Array<{
        id: string;
        status: string;
        location: string;
        description: string;
        eventTimestamp: string;
      }>;
    }>;
  }>;
}

export interface WholesaleBuyerDTO {
  id: string;
  buyerCode: string;
  businessName: string;
  gstin?: string | null;
  contactName: string;
  email: string;
  phone: string;
  billingAddress: string;
  shippingAddress: string;
  buyerTier: 'TIER_1' | 'TIER_2' | 'TIER_3';
  paymentTermsDays: number;
  creditLimitPaise: number;
  creditLimitInr: string;
  status: string;
  orderCount?: number;
}

export interface WholesaleOrderDTO {
  id: string;
  orderNumber: string;
  buyerId: string;
  buyerCode: string;
  businessName: string;
  buyerTier: string;
  orderStatus: string;
  paymentStatus: string;
  fulfilmentStatus: string;
  subtotalPaise: number;
  subtotalInr: string;
  discountPaise: number;
  taxPaise: number;
  totalAmountPaise: number;
  totalAmountInr: string;
  requestedDeliveryDate?: string | null;
  confirmedAt?: string | null;
  createdAt: string;
  items: Array<{
    id: string;
    variantId: string;
    sku: string;
    productName: string;
    quantityOrdered: number;
    quantityCommitted: number;
    quantityFulfilled: number;
    quantityCancelled: number;
    unitPricePaise: number;
    unitPriceInr: string;
    totalInr: string;
  }>;
  trackingNumber?: string | null;
}

export interface WorkerReturnRequestDTO {
  id: string;
  returnNumber: string;
  retailOrderId: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  status: string;
  returnType: string;
  reason: string;
  requestedAt: string;
  approvedAt?: string | null;
  rejectedAt?: string | null;
  rejectionReason?: string | null;
  items: Array<{
    id: string;
    orderItemId: string;
    sku: string;
    productName: string;
    quantity: number;
    reason: string;
    conditionReported?: string | null;
  }>;
  receipt?: {
    id: string;
    receiptNumber: string;
    warehouseCode: string;
    receivedQuantity: number;
    quarantineStatus: string;
    receivedDate: string;
  } | null;
  refunds: Array<{
    id: string;
    refundNumber: string;
    amountPaise: number;
    amountInr: string;
    status: string;
    transactionReference: string;
  }>;
}






