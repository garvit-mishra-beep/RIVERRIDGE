-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "PrincipalType" AS ENUM ('CUSTOMER', 'WORKER');

-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "InventoryPool" AS ENUM ('ONLINE', 'WHOLESALE', 'SHARED');

-- CreateEnum
CREATE TYPE "StockMovementType" AS ENUM ('OPENING_BALANCE', 'MANUFACTURING_RECEIPT', 'RESERVATION', 'RESERVATION_RELEASE', 'COMMITMENT', 'COMMITMENT_RELEASE', 'DISPATCH', 'INTER_POOL_TRANSFER', 'WAREHOUSE_TRANSFER', 'STOCK_ADJUSTMENT', 'RETURN_RECEIPT', 'QUARANTINE', 'RESTOCKING', 'DAMAGE', 'SCRAP', 'CORRECTION');

-- CreateEnum
CREATE TYPE "ReservationStatus" AS ENUM ('PENDING', 'COMMITTED', 'RELEASED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PAID', 'FAILED', 'REFUNDED', 'COD_PENDING');

-- CreateEnum
CREATE TYPE "FulfilmentStatus" AS ENUM ('UNFULFILLED', 'PARTIALLY_FULFILLED', 'FULFILLED', 'RETURNED');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CARD', 'UPI', 'COD');

-- CreateEnum
CREATE TYPE "PaymentSimulationStatus" AS ENUM ('PENDING', 'SUCCESS', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "BuyerTier" AS ENUM ('TIER_1', 'TIER_2', 'TIER_3');

-- CreateEnum
CREATE TYPE "WholesaleOrderStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'CONFIRMED', 'ALLOCATED', 'PROCESSING', 'DISPATCHED', 'DELIVERED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "WholesalePaymentStatus" AS ENUM ('PENDING', 'PARTIALLY_PAID', 'PAID', 'OVERDUE');

-- CreateEnum
CREATE TYPE "MaterialCategory" AS ENUM ('FABRIC', 'THREAD', 'BUTTON', 'ZIPPER', 'LABEL', 'INTERLINING', 'PACKAGING', 'ELASTIC', 'ACCESSORY');

-- CreateEnum
CREATE TYPE "MaterialUom" AS ENUM ('METERS', 'KGS', 'UNITS', 'CONES', 'ROLLS', 'BOXES');

-- CreateEnum
CREATE TYPE "InspectionStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'QUARANTINE');

-- CreateEnum
CREATE TYPE "PurchaseOrderStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'ISSUED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "BOMStatus" AS ENUM ('DRAFT', 'ACTIVE', 'SUPERSEDED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "BOMVersionStatus" AS ENUM ('DRAFT', 'APPROVED', 'SUPERSEDED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ProductionPriority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "ProductionOrderStatus" AS ENUM ('PLANNED', 'APPROVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ManufacturingBatchStatus" AS ENUM ('PLANNED', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ManufacturingStage" AS ENUM ('CUTTING', 'PREPARATION', 'STITCHING', 'FINISHING', 'INSPECTION', 'PACKAGING');

-- CreateEnum
CREATE TYPE "WorkOrderStatus" AS ENUM ('SCHEDULED', 'ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "MachineType" AS ENUM ('SEWING', 'CUTTING', 'OVERLOCK', 'BUTTONING', 'IRONING', 'PACKING');

-- CreateEnum
CREATE TYPE "MachineStatus" AS ENUM ('OPERATIONAL', 'IDLE', 'MAINTENANCE', 'BREAKDOWN', 'DECOMMISSIONED');

-- CreateEnum
CREATE TYPE "InspectionType" AS ENUM ('INCOMING_MATERIAL', 'IN_PROCESS', 'FINAL_FINISHED_GOODS', 'RETURN_INSPECTION');

-- CreateEnum
CREATE TYPE "InspectionResult" AS ENUM ('PASS', 'FAIL', 'CONDITIONAL_PASS');

-- CreateEnum
CREATE TYPE "DefectSeverity" AS ENUM ('MINOR', 'MAJOR', 'CRITICAL');

-- CreateEnum
CREATE TYPE "DefectCategory" AS ENUM ('STITCHING', 'MEASUREMENT', 'FABRIC', 'COLOR', 'FINISHING', 'PACKAGING');

-- CreateEnum
CREATE TYPE "DefectResolution" AS ENUM ('OPEN', 'REWORK_ASSIGNED', 'SCRAPPED', 'RESOLVED');

-- CreateEnum
CREATE TYPE "ReworkStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'REINSPECTED');

-- CreateEnum
CREATE TYPE "ShipmentStatus" AS ENUM ('LABEL_CREATED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED_ATTEMPT', 'RTO');

-- CreateEnum
CREATE TYPE "ReturnStatus" AS ENUM ('REQUESTED', 'APPROVED', 'REJECTED', 'RECEIVED', 'INSPECTED', 'REFUNDED', 'CLOSED');

-- CreateEnum
CREATE TYPE "ReturnType" AS ENUM ('RETURN_FOR_REFUND', 'EXCHANGE');

-- CreateEnum
CREATE TYPE "RefundStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "FinancialTransactionType" AS ENUM ('RETAIL_SALE', 'WHOLESALE_SALE', 'CUSTOMER_PAYMENT', 'CUSTOMER_REFUND', 'PURCHASE_EXPENSE', 'SUPPLIER_PAYMENT', 'LABOR_EXPENSE', 'OVERHEAD_EXPENSE', 'INVENTORY_WRITE_OFF');

-- CreateEnum
CREATE TYPE "TransactionDirection" AS ENUM ('DEBIT', 'CREDIT');

-- CreateEnum
CREATE TYPE "AlertSeverity" AS ENUM ('INFO', 'WARNING', 'CRITICAL');

-- CreateEnum
CREATE TYPE "ActorType" AS ENUM ('CUSTOMER', 'WORKER', 'SYSTEM');

-- CreateTable
CREATE TABLE "customers" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "phone" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "last_login_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_addresses" (
    "id" TEXT NOT NULL,
    "customer_id" TEXT NOT NULL,
    "recipient_name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "address_line1" TEXT NOT NULL,
    "address_line2" TEXT,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "postal_code" TEXT NOT NULL,
    "country" TEXT NOT NULL DEFAULT 'IN',
    "address_type" TEXT NOT NULL DEFAULT 'HOME',
    "is_default_shipping" BOOLEAN NOT NULL DEFAULT false,
    "is_default_billing" BOOLEAN NOT NULL DEFAULT false,
    "is_archived" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customer_addresses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workers" (
    "id" TEXT NOT NULL,
    "employee_code" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "workers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_system_role" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "worker_roles" (
    "id" TEXT NOT NULL,
    "worker_id" TEXT NOT NULL,
    "role_id" TEXT NOT NULL,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "worker_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "id" TEXT NOT NULL,
    "role_id" TEXT NOT NULL,
    "permission_id" TEXT NOT NULL,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "session_token" TEXT NOT NULL,
    "principal_type" "PrincipalType" NOT NULL,
    "customer_id" TEXT,
    "worker_id" TEXT,
    "audience" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "is_revoked" BOOLEAN NOT NULL DEFAULT false,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "parent_id" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category_id" TEXT NOT NULL,
    "status" "ProductStatus" NOT NULL DEFAULT 'DRAFT',
    "brand" TEXT NOT NULL DEFAULT 'RIVERRIDGE',
    "fabric_info" TEXT,
    "fit" TEXT,
    "care_instructions" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_variants" (
    "id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "color_hex" TEXT NOT NULL,
    "size" TEXT NOT NULL,
    "mrp_paise" INTEGER NOT NULL,
    "retail_price_paise" INTEGER NOT NULL,
    "wholesale_price_paise" INTEGER NOT NULL,
    "barcode" TEXT,
    "weight_grams" INTEGER,
    "status" "ProductStatus" NOT NULL DEFAULT 'PUBLISHED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_variants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_media" (
    "id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "variant_id" TEXT,
    "url" TEXT NOT NULL,
    "alt_text" TEXT NOT NULL,
    "media_type" TEXT NOT NULL DEFAULT 'IMAGE',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "collections" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "is_published" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "collections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "collection_products" (
    "id" TEXT NOT NULL,
    "collection_id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "added_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "collection_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "size_guides" (
    "id" TEXT NOT NULL,
    "category_id" TEXT,
    "product_id" TEXT,
    "name" TEXT NOT NULL,
    "measurements_json" JSONB NOT NULL,
    "unit" TEXT NOT NULL DEFAULT 'INCHES',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "size_guides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_reviews" (
    "id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "customer_id" TEXT NOT NULL,
    "order_item_id" TEXT,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "is_verified_purchase" BOOLEAN NOT NULL DEFAULT false,
    "moderation_status" TEXT NOT NULL DEFAULT 'APPROVED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warehouses" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "warehouse_type" TEXT NOT NULL DEFAULT 'CENTRAL',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "warehouses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "storage_zones" (
    "id" TEXT NOT NULL,
    "warehouse_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "zone_type" TEXT NOT NULL DEFAULT 'STANDARD',
    "rack" TEXT,
    "shelf" TEXT,
    "bin" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "storage_zones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "finished_goods_batches" (
    "id" TEXT NOT NULL,
    "batch_code" TEXT NOT NULL,
    "variant_id" TEXT NOT NULL,
    "production_order_id" TEXT NOT NULL,
    "manufacturing_batch_id" TEXT NOT NULL,
    "received_quantity" INTEGER NOT NULL,
    "warehouse_id" TEXT NOT NULL,
    "quality_inspection_id" TEXT NOT NULL,
    "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "finished_goods_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_positions" (
    "id" TEXT NOT NULL,
    "warehouse_id" TEXT NOT NULL,
    "variant_id" TEXT NOT NULL,
    "batch_id" TEXT,
    "pool" "InventoryPool" NOT NULL,
    "saleable_on_hand" INTEGER NOT NULL DEFAULT 0,
    "reserved" INTEGER NOT NULL DEFAULT 0,
    "committed" INTEGER NOT NULL DEFAULT 0,
    "available" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stock_positions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_reservations" (
    "id" TEXT NOT NULL,
    "reservation_number" TEXT NOT NULL,
    "order_id" TEXT,
    "checkout_session_id" TEXT,
    "variant_id" TEXT NOT NULL,
    "warehouse_id" TEXT NOT NULL,
    "pool" "InventoryPool" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "status" "ReservationStatus" NOT NULL DEFAULT 'PENDING',
    "expires_at" TIMESTAMP(3) NOT NULL,
    "idempotency_key" TEXT,
    "released_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stock_reservations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_movements" (
    "id" TEXT NOT NULL,
    "movement_number" TEXT NOT NULL,
    "movement_type" "StockMovementType" NOT NULL,
    "source_warehouse_id" TEXT,
    "dest_warehouse_id" TEXT,
    "variant_id" TEXT NOT NULL,
    "batch_id" TEXT,
    "source_pool" "InventoryPool",
    "dest_pool" "InventoryPool",
    "quantity" INTEGER NOT NULL,
    "reference_type" TEXT,
    "reference_id" TEXT,
    "actor_worker_id" TEXT,
    "reason" TEXT,
    "idempotency_key" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_reconciliations" (
    "id" TEXT NOT NULL,
    "reconciliation_number" TEXT NOT NULL,
    "warehouse_id" TEXT NOT NULL,
    "variant_id" TEXT NOT NULL,
    "pool" "InventoryPool" NOT NULL,
    "recorded_quantity" INTEGER NOT NULL,
    "counted_quantity" INTEGER NOT NULL,
    "discrepancy_quantity" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'APPROVED',
    "approved_by_worker_id" TEXT,
    "reconciled_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_reconciliations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "carts" (
    "id" TEXT NOT NULL,
    "customer_id" TEXT,
    "session_id" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "carts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cart_items" (
    "id" TEXT NOT NULL,
    "cart_id" TEXT NOT NULL,
    "variant_id" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "added_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cart_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wishlists" (
    "id" TEXT NOT NULL,
    "customer_id" TEXT,
    "session_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wishlists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wishlist_items" (
    "id" TEXT NOT NULL,
    "wishlist_id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "variant_id" TEXT,
    "added_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wishlist_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coupons" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "discount_type" TEXT NOT NULL,
    "discount_value" INTEGER NOT NULL,
    "min_order_value_paise" INTEGER NOT NULL DEFAULT 0,
    "max_discount_paise" INTEGER,
    "usage_limit" INTEGER,
    "usage_count" INTEGER NOT NULL DEFAULT 0,
    "per_customer_limit" INTEGER NOT NULL DEFAULT 1,
    "starts_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "coupons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coupon_redemptions" (
    "id" TEXT NOT NULL,
    "coupon_id" TEXT NOT NULL,
    "customer_id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "discount_amount_paise" INTEGER NOT NULL,
    "redeemed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coupon_redemptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retail_orders" (
    "id" TEXT NOT NULL,
    "order_number" TEXT NOT NULL,
    "customer_id" TEXT NOT NULL,
    "order_status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
    "payment_status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "fulfilment_status" "FulfilmentStatus" NOT NULL DEFAULT 'UNFULFILLED',
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "subtotal_paise" INTEGER NOT NULL,
    "discount_paise" INTEGER NOT NULL DEFAULT 0,
    "tax_paise" INTEGER NOT NULL DEFAULT 0,
    "shipping_charge_paise" INTEGER NOT NULL DEFAULT 0,
    "total_amount_paise" INTEGER NOT NULL,
    "payment_method" "PaymentMethod" NOT NULL,
    "shipping_address_json" JSONB NOT NULL,
    "billing_address_json" JSONB NOT NULL,
    "notes" TEXT,
    "confirmed_at" TIMESTAMP(3),
    "cancelled_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "retail_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "variant_id" TEXT NOT NULL,
    "product_name" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "size" TEXT NOT NULL,
    "unit_price_paise" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "discount_allocated_paise" INTEGER NOT NULL DEFAULT 0,
    "tax_allocated_paise" INTEGER NOT NULL DEFAULT 0,
    "total_amount_paise" INTEGER NOT NULL,
    "cancelled_quantity" INTEGER NOT NULL DEFAULT 0,
    "fulfilled_quantity" INTEGER NOT NULL DEFAULT 0,
    "returned_quantity" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_simulations" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "payment_method" "PaymentMethod" NOT NULL,
    "attempt_number" INTEGER NOT NULL DEFAULT 1,
    "amount_paise" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "status" "PaymentSimulationStatus" NOT NULL DEFAULT 'PENDING',
    "transaction_reference" TEXT NOT NULL,
    "idempotency_key" TEXT,
    "failure_reason" TEXT,
    "initiated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "payment_simulations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wholesale_buyers" (
    "id" TEXT NOT NULL,
    "buyer_code" TEXT NOT NULL,
    "business_name" TEXT NOT NULL,
    "gstin" TEXT,
    "contact_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "billing_address" TEXT NOT NULL,
    "shipping_address" TEXT NOT NULL,
    "buyer_tier" "BuyerTier" NOT NULL DEFAULT 'TIER_1',
    "payment_terms_days" INTEGER NOT NULL DEFAULT 30,
    "credit_limit_paise" BIGINT NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wholesale_buyers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wholesale_pricing" (
    "id" TEXT NOT NULL,
    "variant_id" TEXT NOT NULL,
    "buyer_tier" "BuyerTier" NOT NULL,
    "min_quantity" INTEGER NOT NULL DEFAULT 10,
    "unit_price_paise" INTEGER NOT NULL,
    "effective_from" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effective_to" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wholesale_pricing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wholesale_orders" (
    "id" TEXT NOT NULL,
    "order_number" TEXT NOT NULL,
    "buyer_id" TEXT NOT NULL,
    "order_status" "WholesaleOrderStatus" NOT NULL DEFAULT 'DRAFT',
    "payment_status" "WholesalePaymentStatus" NOT NULL DEFAULT 'PENDING',
    "fulfilment_status" "FulfilmentStatus" NOT NULL DEFAULT 'UNFULFILLED',
    "subtotal_paise" BIGINT NOT NULL,
    "discount_paise" BIGINT NOT NULL DEFAULT 0,
    "tax_paise" BIGINT NOT NULL DEFAULT 0,
    "total_amount_paise" BIGINT NOT NULL,
    "requested_delivery_date" TIMESTAMP(3),
    "confirmed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wholesale_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wholesale_order_items" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "variant_id" TEXT NOT NULL,
    "quantity_ordered" INTEGER NOT NULL,
    "quantity_committed" INTEGER NOT NULL DEFAULT 0,
    "quantity_fulfilled" INTEGER NOT NULL DEFAULT 0,
    "quantity_cancelled" INTEGER NOT NULL DEFAULT 0,
    "unit_price_paise" INTEGER NOT NULL,
    "total_paise" BIGINT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wholesale_order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suppliers" (
    "id" TEXT NOT NULL,
    "supplier_code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contact_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "categories_supplied" TEXT NOT NULL,
    "rating" INTEGER NOT NULL DEFAULT 5,
    "lead_time_days" INTEGER NOT NULL DEFAULT 14,
    "payment_terms" TEXT NOT NULL DEFAULT 'NET_30',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_materials" (
    "id" TEXT NOT NULL,
    "supplier_id" TEXT NOT NULL,
    "material_id" TEXT NOT NULL,
    "supplier_sku" TEXT,
    "quoted_unit_price_paise" INTEGER NOT NULL,
    "min_order_quantity" DECIMAL(10,2) NOT NULL,
    "lead_time_days" INTEGER NOT NULL DEFAULT 14,
    "is_preferred" BOOLEAN NOT NULL DEFAULT false,
    "effective_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "supplier_materials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_requirements" (
    "id" TEXT NOT NULL,
    "material_id" TEXT NOT NULL,
    "required_quantity" DECIMAL(10,2) NOT NULL,
    "required_by_date" TIMESTAMP(3) NOT NULL,
    "production_order_id" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PLANNED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "purchase_requirements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_orders" (
    "id" TEXT NOT NULL,
    "po_number" TEXT NOT NULL,
    "supplier_id" TEXT NOT NULL,
    "created_by_worker_id" TEXT NOT NULL,
    "approved_by_worker_id" TEXT,
    "status" "PurchaseOrderStatus" NOT NULL DEFAULT 'DRAFT',
    "order_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expected_delivery_date" TIMESTAMP(3),
    "total_amount_paise" BIGINT NOT NULL DEFAULT 0,
    "approved_at" TIMESTAMP(3),
    "cancelled_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "purchase_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_order_items" (
    "id" TEXT NOT NULL,
    "purchase_order_id" TEXT NOT NULL,
    "material_id" TEXT NOT NULL,
    "ordered_quantity" DECIMAL(10,2) NOT NULL,
    "received_quantity" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "accepted_quantity" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "rejected_quantity" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "unit_cost_paise" INTEGER NOT NULL,
    "uom" "MaterialUom" NOT NULL,
    "line_total_paise" BIGINT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "purchase_order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "goods_receipts" (
    "id" TEXT NOT NULL,
    "receipt_number" TEXT NOT NULL,
    "purchase_order_id" TEXT NOT NULL,
    "supplier_delivery_note" TEXT,
    "received_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "received_by_worker_id" TEXT NOT NULL,
    "inspection_status" TEXT NOT NULL DEFAULT 'PENDING',
    "warehouse_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "goods_receipts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_invoices" (
    "id" TEXT NOT NULL,
    "invoice_number" TEXT NOT NULL,
    "supplier_id" TEXT NOT NULL,
    "purchase_order_id" TEXT,
    "invoice_date" TIMESTAMP(3) NOT NULL,
    "due_date" TIMESTAMP(3) NOT NULL,
    "total_amount_paise" BIGINT NOT NULL,
    "paid_amount_paise" BIGINT NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "supplier_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_payments" (
    "id" TEXT NOT NULL,
    "payment_number" TEXT NOT NULL,
    "invoice_id" TEXT NOT NULL,
    "amount_paise" BIGINT NOT NULL,
    "payment_method" TEXT NOT NULL DEFAULT 'BANK_TRANSFER',
    "transaction_reference" TEXT NOT NULL,
    "payment_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recorded_by_worker_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "supplier_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "raw_materials" (
    "id" TEXT NOT NULL,
    "material_code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "MaterialCategory" NOT NULL,
    "description" TEXT,
    "uom" "MaterialUom" NOT NULL,
    "reorder_level" DECIMAL(10,2) NOT NULL DEFAULT 100,
    "standard_cost_paise" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "raw_materials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "material_batches" (
    "id" TEXT NOT NULL,
    "batch_code" TEXT NOT NULL,
    "material_id" TEXT NOT NULL,
    "supplier_id" TEXT NOT NULL,
    "purchase_order_id" TEXT,
    "supplier_lot_number" TEXT,
    "received_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "initial_quantity" DECIMAL(10,2) NOT NULL,
    "remaining_quantity" DECIMAL(10,2) NOT NULL,
    "uom" "MaterialUom" NOT NULL,
    "unit_cost_paise" INTEGER NOT NULL,
    "inspection_status" "InspectionStatus" NOT NULL DEFAULT 'PENDING',
    "warehouse_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "material_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fabric_rolls" (
    "id" TEXT NOT NULL,
    "roll_code" TEXT NOT NULL,
    "material_batch_id" TEXT NOT NULL,
    "fabric_type" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "dye_lot" TEXT NOT NULL,
    "width_inches" DECIMAL(6,2) NOT NULL,
    "gsm" INTEGER NOT NULL,
    "initial_length_meters" DECIMAL(10,2) NOT NULL,
    "remaining_length_meters" DECIMAL(10,2) NOT NULL,
    "storage_location" TEXT,
    "quality_status" TEXT NOT NULL DEFAULT 'AVAILABLE',
    "warehouse_id" TEXT NOT NULL,
    "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fabric_rolls_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dye_lots" (
    "id" TEXT NOT NULL,
    "lot_code" TEXT NOT NULL,
    "material_id" TEXT NOT NULL,
    "material_batch_id" TEXT,
    "supplier_id" TEXT NOT NULL,
    "shade_code" TEXT NOT NULL,
    "lab_dip_reference" TEXT,
    "approval_status" TEXT NOT NULL DEFAULT 'APPROVED',
    "approved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dye_lots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "material_stock_positions" (
    "id" TEXT NOT NULL,
    "material_id" TEXT NOT NULL,
    "warehouse_id" TEXT NOT NULL,
    "physical_quantity" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "reserved_quantity" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "available_quantity" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "quarantined_quantity" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "uom" "MaterialUom" NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "material_stock_positions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "material_reservations" (
    "id" TEXT NOT NULL,
    "production_order_id" TEXT NOT NULL,
    "material_id" TEXT NOT NULL,
    "material_batch_id" TEXT,
    "fabric_roll_id" TEXT,
    "reserved_quantity" DECIMAL(10,2) NOT NULL,
    "consumed_quantity" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "released_quantity" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "uom" "MaterialUom" NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'RESERVED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "material_reservations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "material_movements" (
    "id" TEXT NOT NULL,
    "movement_number" TEXT NOT NULL,
    "movement_type" TEXT NOT NULL,
    "material_id" TEXT NOT NULL,
    "material_batch_id" TEXT,
    "fabric_roll_id" TEXT,
    "source_warehouse_id" TEXT,
    "dest_warehouse_id" TEXT,
    "quantity" DECIMAL(10,2) NOT NULL,
    "uom" "MaterialUom" NOT NULL,
    "reference_type" TEXT,
    "reference_id" TEXT,
    "actor_worker_id" TEXT,
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "material_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "waste_records" (
    "id" TEXT NOT NULL,
    "production_order_id" TEXT NOT NULL,
    "manufacturing_batch_id" TEXT,
    "material_id" TEXT NOT NULL,
    "waste_type" TEXT NOT NULL,
    "quantity" DECIMAL(10,2) NOT NULL,
    "uom" "MaterialUom" NOT NULL,
    "reason" TEXT,
    "recorded_by_worker_id" TEXT NOT NULL,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "waste_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "boms" (
    "id" TEXT NOT NULL,
    "bom_code" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "variant_id" TEXT,
    "name" TEXT NOT NULL,
    "status" "BOMStatus" NOT NULL DEFAULT 'ACTIVE',
    "current_version_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "boms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bom_versions" (
    "id" TEXT NOT NULL,
    "bom_id" TEXT NOT NULL,
    "version_number" INTEGER NOT NULL,
    "effective_from" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effective_to" TIMESTAMP(3),
    "status" "BOMVersionStatus" NOT NULL DEFAULT 'APPROVED',
    "approved_by_worker_id" TEXT,
    "approved_at" TIMESTAMP(3),
    "revision_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bom_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bom_components" (
    "id" TEXT NOT NULL,
    "bom_version_id" TEXT NOT NULL,
    "material_id" TEXT NOT NULL,
    "component_description" TEXT NOT NULL,
    "required_quantity" DECIMAL(10,4) NOT NULL,
    "uom" "MaterialUom" NOT NULL,
    "wastage_allowance_percent" DECIMAL(5,2) NOT NULL DEFAULT 5.0,
    "manufacturing_stage" "ManufacturingStage" NOT NULL DEFAULT 'CUTTING',
    "estimated_unit_cost_paise" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bom_components_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bom_variant_overrides" (
    "id" TEXT NOT NULL,
    "bom_component_id" TEXT NOT NULL,
    "variant_id" TEXT,
    "size" TEXT,
    "color" TEXT,
    "override_quantity" DECIMAL(10,4) NOT NULL,
    "override_uom" "MaterialUom",
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bom_variant_overrides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "material_substitutions" (
    "id" TEXT NOT NULL,
    "original_material_id" TEXT NOT NULL,
    "substitute_material_id" TEXT NOT NULL,
    "conversion_ratio" DECIMAL(6,4) NOT NULL DEFAULT 1.0,
    "approval_status" TEXT NOT NULL DEFAULT 'APPROVED',
    "approved_by_worker_id" TEXT,
    "effective_from" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effective_to" TIMESTAMP(3),
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "material_substitutions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cost_estimates" (
    "id" TEXT NOT NULL,
    "bom_version_id" TEXT NOT NULL,
    "estimated_material_cost_paise" INTEGER NOT NULL,
    "estimated_labor_cost_paise" INTEGER NOT NULL,
    "estimated_overhead_cost_paise" INTEGER NOT NULL,
    "estimated_wastage_cost_paise" INTEGER NOT NULL,
    "total_estimated_cost_paise" INTEGER NOT NULL,
    "calculated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cost_estimates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "production_recommendations" (
    "id" TEXT NOT NULL,
    "recommendation_code" TEXT NOT NULL,
    "variant_id" TEXT NOT NULL,
    "recommendation_type" TEXT NOT NULL DEFAULT 'REPLENISHMENT',
    "demand_period" TEXT NOT NULL,
    "current_stock" INTEGER NOT NULL,
    "pending_wholesale_demand" INTEGER NOT NULL DEFAULT 0,
    "proposed_quantity" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PROPOSED',
    "decision_by_worker_id" TEXT,
    "decision_reason" TEXT,
    "decision_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "production_recommendations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "production_orders" (
    "id" TEXT NOT NULL,
    "order_number" TEXT NOT NULL,
    "variant_id" TEXT NOT NULL,
    "bom_version_id" TEXT NOT NULL,
    "requested_quantity" INTEGER NOT NULL,
    "planned_quantity" INTEGER NOT NULL,
    "completed_quantity" INTEGER NOT NULL DEFAULT 0,
    "rejected_quantity" INTEGER NOT NULL DEFAULT 0,
    "priority" "ProductionPriority" NOT NULL DEFAULT 'NORMAL',
    "scheduled_start_date" TIMESTAMP(3) NOT NULL,
    "scheduled_completion_date" TIMESTAMP(3) NOT NULL,
    "actual_start_date" TIMESTAMP(3),
    "actual_completion_date" TIMESTAMP(3),
    "status" "ProductionOrderStatus" NOT NULL DEFAULT 'PLANNED',
    "source_demand_type" TEXT,
    "source_demand_id" TEXT,
    "approved_by_worker_id" TEXT,
    "approved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "production_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "material_requirements" (
    "id" TEXT NOT NULL,
    "production_order_id" TEXT NOT NULL,
    "material_id" TEXT NOT NULL,
    "required_quantity" DECIMAL(10,2) NOT NULL,
    "reserved_quantity" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "issued_quantity" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "consumed_quantity" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "returned_quantity" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "uom" "MaterialUom" NOT NULL,
    "is_satisfied" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "material_requirements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "capacity_plans" (
    "id" TEXT NOT NULL,
    "production_order_id" TEXT NOT NULL,
    "manufacturing_stage" "ManufacturingStage" NOT NULL,
    "scheduled_date" TIMESTAMP(3) NOT NULL,
    "shift" TEXT NOT NULL DEFAULT 'GENERAL',
    "planned_workload_hours" DECIMAL(6,2) NOT NULL,
    "worker_count_required" INTEGER NOT NULL DEFAULT 1,
    "machine_id" TEXT,
    "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "capacity_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "manufacturing_routes" (
    "id" TEXT NOT NULL,
    "route_code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "manufacturing_routes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "route_stages" (
    "id" TEXT NOT NULL,
    "route_id" TEXT NOT NULL,
    "stage_number" INTEGER NOT NULL,
    "stage_name" "ManufacturingStage" NOT NULL,
    "standard_hours" DECIMAL(6,2) NOT NULL,
    "machine_type_id" TEXT,
    "skill_required" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "route_stages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "manufacturing_batches" (
    "id" TEXT NOT NULL,
    "batch_number" TEXT NOT NULL,
    "production_order_id" TEXT NOT NULL,
    "variant_id" TEXT NOT NULL,
    "bom_version_id" TEXT NOT NULL,
    "route_id" TEXT NOT NULL,
    "planned_quantity" INTEGER NOT NULL,
    "input_quantity" INTEGER NOT NULL,
    "completed_quantity" INTEGER NOT NULL DEFAULT 0,
    "rework_quantity" INTEGER NOT NULL DEFAULT 0,
    "rejected_quantity" INTEGER NOT NULL DEFAULT 0,
    "scrap_quantity" INTEGER NOT NULL DEFAULT 0,
    "current_stage" "ManufacturingStage" NOT NULL DEFAULT 'CUTTING',
    "status" "ManufacturingBatchStatus" NOT NULL DEFAULT 'PLANNED',
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "manufacturing_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "work_orders" (
    "id" TEXT NOT NULL,
    "work_order_number" TEXT NOT NULL,
    "manufacturing_batch_id" TEXT NOT NULL,
    "stage_name" "ManufacturingStage" NOT NULL,
    "stage_sequence" INTEGER NOT NULL,
    "machine_id" TEXT,
    "planned_quantity" INTEGER NOT NULL,
    "input_quantity" INTEGER NOT NULL,
    "output_quantity" INTEGER NOT NULL DEFAULT 0,
    "wip_quantity" INTEGER NOT NULL DEFAULT 0,
    "rework_quantity" INTEGER NOT NULL DEFAULT 0,
    "rejected_quantity" INTEGER NOT NULL DEFAULT 0,
    "status" "WorkOrderStatus" NOT NULL DEFAULT 'SCHEDULED',
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "work_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workforce_assignments" (
    "id" TEXT NOT NULL,
    "work_order_id" TEXT NOT NULL,
    "worker_id" TEXT NOT NULL,
    "assigned_hours" DECIMAL(5,2) NOT NULL DEFAULT 8.0,
    "completed_units" INTEGER NOT NULL DEFAULT 0,
    "labor_cost_rate_paise" INTEGER NOT NULL DEFAULT 15000,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "workforce_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "machines" (
    "id" TEXT NOT NULL,
    "machine_code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "machine_type" "MachineType" NOT NULL,
    "department" TEXT NOT NULL,
    "status" "MachineStatus" NOT NULL DEFAULT 'OPERATIONAL',
    "capacity_units_per_hour" INTEGER NOT NULL DEFAULT 20,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "machines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "machine_downtime" (
    "id" TEXT NOT NULL,
    "machine_id" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "start_time" TIMESTAMP(3) NOT NULL,
    "end_time" TIMESTAMP(3),
    "duration_minutes" INTEGER,
    "production_impact_units" INTEGER NOT NULL DEFAULT 0,
    "recorded_by_worker_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "machine_downtime_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "material_consumptions" (
    "id" TEXT NOT NULL,
    "work_order_id" TEXT NOT NULL,
    "manufacturing_batch_id" TEXT NOT NULL,
    "material_id" TEXT NOT NULL,
    "material_batch_id" TEXT,
    "fabric_roll_id" TEXT,
    "quantity_consumed" DECIMAL(10,2) NOT NULL,
    "quantity_wasted" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "uom" "MaterialUom" NOT NULL,
    "actual_cost_paise" INTEGER NOT NULL,
    "recorded_by_worker_id" TEXT NOT NULL,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "material_consumptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "manufacturing_costs" (
    "id" TEXT NOT NULL,
    "manufacturing_batch_id" TEXT NOT NULL,
    "material_cost_paise" BIGINT NOT NULL,
    "labor_cost_paise" BIGINT NOT NULL,
    "machine_cost_paise" BIGINT NOT NULL,
    "overhead_cost_paise" BIGINT NOT NULL,
    "wastage_cost_paise" BIGINT NOT NULL,
    "rework_cost_paise" BIGINT NOT NULL,
    "total_manufacturing_cost_paise" BIGINT NOT NULL,
    "approved_units" INTEGER NOT NULL,
    "cost_per_unit_paise" INTEGER NOT NULL,
    "calculated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "manufacturing_costs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inspection_templates" (
    "id" TEXT NOT NULL,
    "template_code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "inspection_type" "InspectionType" NOT NULL,
    "version_number" INTEGER NOT NULL DEFAULT 1,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inspection_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inspection_criteria" (
    "id" TEXT NOT NULL,
    "template_id" TEXT NOT NULL,
    "criterion_name" TEXT NOT NULL,
    "description" TEXT,
    "expected_standard" TEXT NOT NULL,
    "tolerance" TEXT,
    "is_critical" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "inspection_criteria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quality_inspections" (
    "id" TEXT NOT NULL,
    "inspection_number" TEXT NOT NULL,
    "template_id" TEXT NOT NULL,
    "inspection_type" "InspectionType" NOT NULL,
    "material_batch_id" TEXT,
    "fabric_roll_id" TEXT,
    "manufacturing_batch_id" TEXT,
    "work_order_id" TEXT,
    "return_item_id" TEXT,
    "inspector_worker_id" TEXT NOT NULL,
    "inspected_quantity" INTEGER NOT NULL,
    "approved_quantity" INTEGER NOT NULL DEFAULT 0,
    "rejected_quantity" INTEGER NOT NULL DEFAULT 0,
    "rework_quantity" INTEGER NOT NULL DEFAULT 0,
    "result" "InspectionResult" NOT NULL DEFAULT 'PASS',
    "notes" TEXT,
    "inspected_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quality_inspections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "defect_records" (
    "id" TEXT NOT NULL,
    "inspection_id" TEXT NOT NULL,
    "defect_code" TEXT NOT NULL,
    "defect_category" "DefectCategory" NOT NULL,
    "severity" "DefectSeverity" NOT NULL DEFAULT 'MINOR',
    "affected_quantity" INTEGER NOT NULL DEFAULT 1,
    "responsible_stage" "ManufacturingStage",
    "description" TEXT NOT NULL,
    "resolution_status" "DefectResolution" NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "defect_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rework_orders" (
    "id" TEXT NOT NULL,
    "rework_number" TEXT NOT NULL,
    "defect_id" TEXT NOT NULL,
    "manufacturing_batch_id" TEXT NOT NULL,
    "quantity_for_rework" INTEGER NOT NULL,
    "assigned_worker_id" TEXT,
    "instructions" TEXT NOT NULL,
    "status" "ReworkStatus" NOT NULL DEFAULT 'PENDING',
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rework_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "finished_goods_receipts" (
    "id" TEXT NOT NULL,
    "receipt_number" TEXT NOT NULL,
    "manufacturing_batch_id" TEXT NOT NULL,
    "quality_inspection_id" TEXT NOT NULL,
    "approved_quantity" INTEGER NOT NULL,
    "warehouse_id" TEXT NOT NULL,
    "received_by_worker_id" TEXT NOT NULL,
    "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "finished_goods_receipts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fulfilment_orders" (
    "id" TEXT NOT NULL,
    "fulfilment_number" TEXT NOT NULL,
    "order_type" TEXT NOT NULL,
    "retail_order_id" TEXT,
    "wholesale_order_id" TEXT,
    "warehouse_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PACKED',
    "packed_by_worker_id" TEXT,
    "dispatched_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fulfilment_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipments" (
    "id" TEXT NOT NULL,
    "tracking_number" TEXT NOT NULL,
    "fulfilment_order_id" TEXT NOT NULL,
    "carrier_name" TEXT NOT NULL,
    "shipping_method" TEXT NOT NULL DEFAULT 'STANDARD',
    "dispatch_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "estimated_delivery_date" TIMESTAMP(3),
    "actual_delivery_date" TIMESTAMP(3),
    "shipping_address_snapshot" JSONB NOT NULL,
    "status" "ShipmentStatus" NOT NULL DEFAULT 'IN_TRANSIT',
    "failure_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shipments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipment_items" (
    "id" TEXT NOT NULL,
    "shipment_id" TEXT NOT NULL,
    "order_item_id" TEXT,
    "wholesale_order_item_id" TEXT,
    "quantity" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shipment_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tracking_events" (
    "id" TEXT NOT NULL,
    "shipment_id" TEXT NOT NULL,
    "status" "ShipmentStatus" NOT NULL,
    "location" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "event_timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tracking_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "return_requests" (
    "id" TEXT NOT NULL,
    "return_number" TEXT NOT NULL,
    "retail_order_id" TEXT NOT NULL,
    "customer_id" TEXT NOT NULL,
    "status" "ReturnStatus" NOT NULL DEFAULT 'REQUESTED',
    "return_type" "ReturnType" NOT NULL DEFAULT 'RETURN_FOR_REFUND',
    "reason" TEXT NOT NULL,
    "requested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approved_at" TIMESTAMP(3),
    "approved_by_worker_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "return_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "return_items" (
    "id" TEXT NOT NULL,
    "return_request_id" TEXT NOT NULL,
    "order_item_id" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "condition_reported" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "return_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "return_receipts" (
    "id" TEXT NOT NULL,
    "receipt_number" TEXT NOT NULL,
    "return_request_id" TEXT NOT NULL,
    "warehouse_id" TEXT NOT NULL,
    "received_quantity" INTEGER NOT NULL,
    "received_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "received_by_worker_id" TEXT NOT NULL,
    "quarantine_status" TEXT NOT NULL DEFAULT 'QUARANTINED',

    CONSTRAINT "return_receipts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "return_inspections" (
    "id" TEXT NOT NULL,
    "return_receipt_id" TEXT NOT NULL,
    "return_item_id" TEXT NOT NULL,
    "inspector_worker_id" TEXT NOT NULL,
    "restock_approved_quantity" INTEGER NOT NULL DEFAULT 0,
    "damaged_quantity" INTEGER NOT NULL DEFAULT 0,
    "scrap_quantity" INTEGER NOT NULL DEFAULT 0,
    "disposition" TEXT NOT NULL DEFAULT 'RESTOCK_SHARED',
    "inspected_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "return_inspections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exchange_requests" (
    "id" TEXT NOT NULL,
    "return_item_id" TEXT NOT NULL,
    "replacement_variant_id" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "price_difference_paise" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "replacement_order_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exchange_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refund_records" (
    "id" TEXT NOT NULL,
    "refund_number" TEXT NOT NULL,
    "retail_order_id" TEXT NOT NULL,
    "return_request_id" TEXT,
    "payment_simulation_id" TEXT,
    "amount_paise" INTEGER NOT NULL,
    "refund_method" TEXT NOT NULL DEFAULT 'ORIGINAL_PAYMENT',
    "status" "RefundStatus" NOT NULL DEFAULT 'COMPLETED',
    "transaction_reference" TEXT NOT NULL,
    "idempotency_key" TEXT,
    "failure_reason" TEXT,
    "initiated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "refund_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "financial_transactions" (
    "id" TEXT NOT NULL,
    "transaction_number" TEXT NOT NULL,
    "transaction_type" "FinancialTransactionType" NOT NULL,
    "amount_paise" BIGINT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "direction" "TransactionDirection" NOT NULL,
    "reference_type" TEXT NOT NULL,
    "reference_id" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "is_reversal" BOOLEAN NOT NULL DEFAULT false,
    "reversal_of_transaction_id" TEXT,
    "transaction_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recorded_by_worker_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "financial_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "operational_alerts" (
    "id" TEXT NOT NULL,
    "alert_type" TEXT NOT NULL,
    "severity" "AlertSeverity" NOT NULL DEFAULT 'INFO',
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "target_role" TEXT,
    "target_worker_id" TEXT,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "read_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "operational_alerts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "actor_type" "ActorType" NOT NULL,
    "actor_id" TEXT,
    "action" TEXT NOT NULL,
    "resource_type" TEXT NOT NULL,
    "resource_id" TEXT NOT NULL,
    "correlation_id" TEXT,
    "details_json" JSONB,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "customers_email_key" ON "customers"("email");

-- CreateIndex
CREATE INDEX "customer_addresses_customer_id_idx" ON "customer_addresses"("customer_id");

-- CreateIndex
CREATE UNIQUE INDEX "workers_employee_code_key" ON "workers"("employee_code");

-- CreateIndex
CREATE UNIQUE INDEX "workers_email_key" ON "workers"("email");

-- CreateIndex
CREATE UNIQUE INDEX "roles_name_key" ON "roles"("name");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_code_key" ON "permissions"("code");

-- CreateIndex
CREATE UNIQUE INDEX "worker_roles_worker_id_role_id_key" ON "worker_roles"("worker_id", "role_id");

-- CreateIndex
CREATE UNIQUE INDEX "role_permissions_role_id_permission_id_key" ON "role_permissions"("role_id", "permission_id");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_session_token_key" ON "sessions"("session_token");

-- CreateIndex
CREATE INDEX "sessions_customer_id_idx" ON "sessions"("customer_id");

-- CreateIndex
CREATE INDEX "sessions_worker_id_idx" ON "sessions"("worker_id");

-- CreateIndex
CREATE UNIQUE INDEX "categories_slug_key" ON "categories"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "products_slug_key" ON "products"("slug");

-- CreateIndex
CREATE INDEX "products_category_id_idx" ON "products"("category_id");

-- CreateIndex
CREATE INDEX "products_status_idx" ON "products"("status");

-- CreateIndex
CREATE UNIQUE INDEX "product_variants_sku_key" ON "product_variants"("sku");

-- CreateIndex
CREATE INDEX "product_variants_product_id_idx" ON "product_variants"("product_id");

-- CreateIndex
CREATE INDEX "product_variants_sku_idx" ON "product_variants"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "product_variants_product_id_color_size_key" ON "product_variants"("product_id", "color", "size");

-- CreateIndex
CREATE INDEX "product_media_product_id_idx" ON "product_media"("product_id");

-- CreateIndex
CREATE UNIQUE INDEX "collections_slug_key" ON "collections"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "collection_products_collection_id_product_id_key" ON "collection_products"("collection_id", "product_id");

-- CreateIndex
CREATE UNIQUE INDEX "product_reviews_order_item_id_key" ON "product_reviews"("order_item_id");

-- CreateIndex
CREATE INDEX "product_reviews_product_id_idx" ON "product_reviews"("product_id");

-- CreateIndex
CREATE INDEX "product_reviews_customer_id_idx" ON "product_reviews"("customer_id");

-- CreateIndex
CREATE UNIQUE INDEX "warehouses_code_key" ON "warehouses"("code");

-- CreateIndex
CREATE UNIQUE INDEX "storage_zones_warehouse_id_code_key" ON "storage_zones"("warehouse_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "finished_goods_batches_batch_code_key" ON "finished_goods_batches"("batch_code");

-- CreateIndex
CREATE INDEX "stock_positions_variant_id_pool_idx" ON "stock_positions"("variant_id", "pool");

-- CreateIndex
CREATE UNIQUE INDEX "stock_positions_warehouse_id_variant_id_pool_key" ON "stock_positions"("warehouse_id", "variant_id", "pool");

-- CreateIndex
CREATE UNIQUE INDEX "stock_reservations_reservation_number_key" ON "stock_reservations"("reservation_number");

-- CreateIndex
CREATE UNIQUE INDEX "stock_reservations_idempotency_key_key" ON "stock_reservations"("idempotency_key");

-- CreateIndex
CREATE INDEX "stock_reservations_variant_id_status_idx" ON "stock_reservations"("variant_id", "status");

-- CreateIndex
CREATE INDEX "stock_reservations_expires_at_idx" ON "stock_reservations"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "stock_movements_movement_number_key" ON "stock_movements"("movement_number");

-- CreateIndex
CREATE UNIQUE INDEX "stock_movements_idempotency_key_key" ON "stock_movements"("idempotency_key");

-- CreateIndex
CREATE INDEX "stock_movements_variant_id_created_at_idx" ON "stock_movements"("variant_id", "created_at");

-- CreateIndex
CREATE INDEX "stock_movements_reference_type_reference_id_idx" ON "stock_movements"("reference_type", "reference_id");

-- CreateIndex
CREATE UNIQUE INDEX "stock_reconciliations_reconciliation_number_key" ON "stock_reconciliations"("reconciliation_number");

-- CreateIndex
CREATE INDEX "carts_customer_id_idx" ON "carts"("customer_id");

-- CreateIndex
CREATE INDEX "carts_session_id_idx" ON "carts"("session_id");

-- CreateIndex
CREATE UNIQUE INDEX "cart_items_cart_id_variant_id_key" ON "cart_items"("cart_id", "variant_id");

-- CreateIndex
CREATE INDEX "wishlists_customer_id_idx" ON "wishlists"("customer_id");

-- CreateIndex
CREATE INDEX "wishlists_session_id_idx" ON "wishlists"("session_id");

-- CreateIndex
CREATE UNIQUE INDEX "wishlist_items_wishlist_id_product_id_variant_id_key" ON "wishlist_items"("wishlist_id", "product_id", "variant_id");

-- CreateIndex
CREATE UNIQUE INDEX "coupons_code_key" ON "coupons"("code");

-- CreateIndex
CREATE UNIQUE INDEX "retail_orders_order_number_key" ON "retail_orders"("order_number");

-- CreateIndex
CREATE INDEX "retail_orders_customer_id_idx" ON "retail_orders"("customer_id");

-- CreateIndex
CREATE INDEX "retail_orders_order_status_idx" ON "retail_orders"("order_status");

-- CreateIndex
CREATE INDEX "retail_orders_created_at_idx" ON "retail_orders"("created_at");

-- CreateIndex
CREATE INDEX "order_items_order_id_idx" ON "order_items"("order_id");

-- CreateIndex
CREATE INDEX "order_items_variant_id_idx" ON "order_items"("variant_id");

-- CreateIndex
CREATE UNIQUE INDEX "payment_simulations_transaction_reference_key" ON "payment_simulations"("transaction_reference");

-- CreateIndex
CREATE UNIQUE INDEX "payment_simulations_idempotency_key_key" ON "payment_simulations"("idempotency_key");

-- CreateIndex
CREATE INDEX "payment_simulations_order_id_idx" ON "payment_simulations"("order_id");

-- CreateIndex
CREATE UNIQUE INDEX "wholesale_buyers_buyer_code_key" ON "wholesale_buyers"("buyer_code");

-- CreateIndex
CREATE UNIQUE INDEX "wholesale_buyers_email_key" ON "wholesale_buyers"("email");

-- CreateIndex
CREATE UNIQUE INDEX "wholesale_pricing_variant_id_buyer_tier_min_quantity_key" ON "wholesale_pricing"("variant_id", "buyer_tier", "min_quantity");

-- CreateIndex
CREATE UNIQUE INDEX "wholesale_orders_order_number_key" ON "wholesale_orders"("order_number");

-- CreateIndex
CREATE INDEX "wholesale_orders_buyer_id_idx" ON "wholesale_orders"("buyer_id");

-- CreateIndex
CREATE INDEX "wholesale_orders_order_status_idx" ON "wholesale_orders"("order_status");

-- CreateIndex
CREATE INDEX "wholesale_order_items_order_id_idx" ON "wholesale_order_items"("order_id");

-- CreateIndex
CREATE UNIQUE INDEX "suppliers_supplier_code_key" ON "suppliers"("supplier_code");

-- CreateIndex
CREATE UNIQUE INDEX "suppliers_email_key" ON "suppliers"("email");

-- CreateIndex
CREATE UNIQUE INDEX "supplier_materials_supplier_id_material_id_key" ON "supplier_materials"("supplier_id", "material_id");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_orders_po_number_key" ON "purchase_orders"("po_number");

-- CreateIndex
CREATE INDEX "purchase_orders_supplier_id_idx" ON "purchase_orders"("supplier_id");

-- CreateIndex
CREATE INDEX "purchase_orders_status_idx" ON "purchase_orders"("status");

-- CreateIndex
CREATE INDEX "purchase_order_items_purchase_order_id_idx" ON "purchase_order_items"("purchase_order_id");

-- CreateIndex
CREATE UNIQUE INDEX "goods_receipts_receipt_number_key" ON "goods_receipts"("receipt_number");

-- CreateIndex
CREATE UNIQUE INDEX "supplier_invoices_invoice_number_key" ON "supplier_invoices"("invoice_number");

-- CreateIndex
CREATE UNIQUE INDEX "supplier_payments_payment_number_key" ON "supplier_payments"("payment_number");

-- CreateIndex
CREATE UNIQUE INDEX "supplier_payments_transaction_reference_key" ON "supplier_payments"("transaction_reference");

-- CreateIndex
CREATE UNIQUE INDEX "raw_materials_material_code_key" ON "raw_materials"("material_code");

-- CreateIndex
CREATE UNIQUE INDEX "material_batches_batch_code_key" ON "material_batches"("batch_code");

-- CreateIndex
CREATE INDEX "material_batches_material_id_idx" ON "material_batches"("material_id");

-- CreateIndex
CREATE INDEX "material_batches_supplier_id_idx" ON "material_batches"("supplier_id");

-- CreateIndex
CREATE UNIQUE INDEX "fabric_rolls_roll_code_key" ON "fabric_rolls"("roll_code");

-- CreateIndex
CREATE INDEX "fabric_rolls_material_batch_id_idx" ON "fabric_rolls"("material_batch_id");

-- CreateIndex
CREATE INDEX "fabric_rolls_quality_status_idx" ON "fabric_rolls"("quality_status");

-- CreateIndex
CREATE UNIQUE INDEX "dye_lots_lot_code_key" ON "dye_lots"("lot_code");

-- CreateIndex
CREATE UNIQUE INDEX "material_stock_positions_material_id_warehouse_id_key" ON "material_stock_positions"("material_id", "warehouse_id");

-- CreateIndex
CREATE UNIQUE INDEX "material_movements_movement_number_key" ON "material_movements"("movement_number");

-- CreateIndex
CREATE INDEX "material_movements_material_id_created_at_idx" ON "material_movements"("material_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "boms_bom_code_key" ON "boms"("bom_code");

-- CreateIndex
CREATE UNIQUE INDEX "bom_versions_bom_id_version_number_key" ON "bom_versions"("bom_id", "version_number");

-- CreateIndex
CREATE UNIQUE INDEX "production_recommendations_recommendation_code_key" ON "production_recommendations"("recommendation_code");

-- CreateIndex
CREATE UNIQUE INDEX "production_orders_order_number_key" ON "production_orders"("order_number");

-- CreateIndex
CREATE INDEX "production_orders_variant_id_idx" ON "production_orders"("variant_id");

-- CreateIndex
CREATE INDEX "production_orders_status_idx" ON "production_orders"("status");

-- CreateIndex
CREATE UNIQUE INDEX "material_requirements_production_order_id_material_id_key" ON "material_requirements"("production_order_id", "material_id");

-- CreateIndex
CREATE UNIQUE INDEX "manufacturing_routes_route_code_key" ON "manufacturing_routes"("route_code");

-- CreateIndex
CREATE UNIQUE INDEX "route_stages_route_id_stage_number_key" ON "route_stages"("route_id", "stage_number");

-- CreateIndex
CREATE UNIQUE INDEX "manufacturing_batches_batch_number_key" ON "manufacturing_batches"("batch_number");

-- CreateIndex
CREATE INDEX "manufacturing_batches_production_order_id_idx" ON "manufacturing_batches"("production_order_id");

-- CreateIndex
CREATE INDEX "manufacturing_batches_status_idx" ON "manufacturing_batches"("status");

-- CreateIndex
CREATE UNIQUE INDEX "work_orders_work_order_number_key" ON "work_orders"("work_order_number");

-- CreateIndex
CREATE INDEX "work_orders_manufacturing_batch_id_idx" ON "work_orders"("manufacturing_batch_id");

-- CreateIndex
CREATE UNIQUE INDEX "machines_machine_code_key" ON "machines"("machine_code");

-- CreateIndex
CREATE UNIQUE INDEX "inspection_templates_template_code_key" ON "inspection_templates"("template_code");

-- CreateIndex
CREATE UNIQUE INDEX "quality_inspections_inspection_number_key" ON "quality_inspections"("inspection_number");

-- CreateIndex
CREATE UNIQUE INDEX "rework_orders_rework_number_key" ON "rework_orders"("rework_number");

-- CreateIndex
CREATE UNIQUE INDEX "finished_goods_receipts_receipt_number_key" ON "finished_goods_receipts"("receipt_number");

-- CreateIndex
CREATE UNIQUE INDEX "fulfilment_orders_fulfilment_number_key" ON "fulfilment_orders"("fulfilment_number");

-- CreateIndex
CREATE UNIQUE INDEX "shipments_tracking_number_key" ON "shipments"("tracking_number");

-- CreateIndex
CREATE INDEX "tracking_events_shipment_id_event_timestamp_idx" ON "tracking_events"("shipment_id", "event_timestamp");

-- CreateIndex
CREATE UNIQUE INDEX "return_requests_return_number_key" ON "return_requests"("return_number");

-- CreateIndex
CREATE UNIQUE INDEX "return_receipts_receipt_number_key" ON "return_receipts"("receipt_number");

-- CreateIndex
CREATE UNIQUE INDEX "refund_records_refund_number_key" ON "refund_records"("refund_number");

-- CreateIndex
CREATE UNIQUE INDEX "refund_records_transaction_reference_key" ON "refund_records"("transaction_reference");

-- CreateIndex
CREATE UNIQUE INDEX "refund_records_idempotency_key_key" ON "refund_records"("idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "financial_transactions_transaction_number_key" ON "financial_transactions"("transaction_number");

-- CreateIndex
CREATE INDEX "financial_transactions_transaction_type_transaction_date_idx" ON "financial_transactions"("transaction_type", "transaction_date");

-- CreateIndex
CREATE INDEX "financial_transactions_reference_type_reference_id_idx" ON "financial_transactions"("reference_type", "reference_id");

-- CreateIndex
CREATE INDEX "operational_alerts_is_read_created_at_idx" ON "operational_alerts"("is_read", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_resource_type_resource_id_idx" ON "audit_logs"("resource_type", "resource_id");

-- CreateIndex
CREATE INDEX "audit_logs_actor_type_actor_id_idx" ON "audit_logs"("actor_type", "actor_id");

-- CreateIndex
CREATE INDEX "audit_logs_timestamp_idx" ON "audit_logs"("timestamp");

-- AddForeignKey
ALTER TABLE "customer_addresses" ADD CONSTRAINT "customer_addresses_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "worker_roles" ADD CONSTRAINT "worker_roles_worker_id_fkey" FOREIGN KEY ("worker_id") REFERENCES "workers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "worker_roles" ADD CONSTRAINT "worker_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_worker_id_fkey" FOREIGN KEY ("worker_id") REFERENCES "workers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_media" ADD CONSTRAINT "product_media_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_media" ADD CONSTRAINT "product_media_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_products" ADD CONSTRAINT "collection_products_collection_id_fkey" FOREIGN KEY ("collection_id") REFERENCES "collections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_products" ADD CONSTRAINT "collection_products_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "size_guides" ADD CONSTRAINT "size_guides_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "size_guides" ADD CONSTRAINT "size_guides_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_reviews" ADD CONSTRAINT "product_reviews_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_reviews" ADD CONSTRAINT "product_reviews_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_reviews" ADD CONSTRAINT "product_reviews_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "order_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "storage_zones" ADD CONSTRAINT "storage_zones_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finished_goods_batches" ADD CONSTRAINT "finished_goods_batches_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finished_goods_batches" ADD CONSTRAINT "finished_goods_batches_production_order_id_fkey" FOREIGN KEY ("production_order_id") REFERENCES "production_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finished_goods_batches" ADD CONSTRAINT "finished_goods_batches_manufacturing_batch_id_fkey" FOREIGN KEY ("manufacturing_batch_id") REFERENCES "manufacturing_batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finished_goods_batches" ADD CONSTRAINT "finished_goods_batches_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finished_goods_batches" ADD CONSTRAINT "finished_goods_batches_quality_inspection_id_fkey" FOREIGN KEY ("quality_inspection_id") REFERENCES "quality_inspections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_positions" ADD CONSTRAINT "stock_positions_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_positions" ADD CONSTRAINT "stock_positions_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_positions" ADD CONSTRAINT "stock_positions_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "finished_goods_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_reservations" ADD CONSTRAINT "stock_reservations_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "retail_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_reservations" ADD CONSTRAINT "stock_reservations_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_reservations" ADD CONSTRAINT "stock_reservations_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_source_warehouse_id_fkey" FOREIGN KEY ("source_warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_dest_warehouse_id_fkey" FOREIGN KEY ("dest_warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "finished_goods_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_reconciliations" ADD CONSTRAINT "stock_reconciliations_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_reconciliations" ADD CONSTRAINT "stock_reconciliations_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_reconciliations" ADD CONSTRAINT "stock_reconciliations_approved_by_worker_id_fkey" FOREIGN KEY ("approved_by_worker_id") REFERENCES "workers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "carts" ADD CONSTRAINT "carts_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cart_items" ADD CONSTRAINT "cart_items_cart_id_fkey" FOREIGN KEY ("cart_id") REFERENCES "carts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cart_items" ADD CONSTRAINT "cart_items_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wishlists" ADD CONSTRAINT "wishlists_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wishlist_items" ADD CONSTRAINT "wishlist_items_wishlist_id_fkey" FOREIGN KEY ("wishlist_id") REFERENCES "wishlists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wishlist_items" ADD CONSTRAINT "wishlist_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wishlist_items" ADD CONSTRAINT "wishlist_items_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_redemptions" ADD CONSTRAINT "coupon_redemptions_coupon_id_fkey" FOREIGN KEY ("coupon_id") REFERENCES "coupons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_redemptions" ADD CONSTRAINT "coupon_redemptions_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_redemptions" ADD CONSTRAINT "coupon_redemptions_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "retail_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retail_orders" ADD CONSTRAINT "retail_orders_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "retail_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_simulations" ADD CONSTRAINT "payment_simulations_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "retail_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wholesale_pricing" ADD CONSTRAINT "wholesale_pricing_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wholesale_orders" ADD CONSTRAINT "wholesale_orders_buyer_id_fkey" FOREIGN KEY ("buyer_id") REFERENCES "wholesale_buyers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wholesale_order_items" ADD CONSTRAINT "wholesale_order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "wholesale_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wholesale_order_items" ADD CONSTRAINT "wholesale_order_items_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_materials" ADD CONSTRAINT "supplier_materials_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_materials" ADD CONSTRAINT "supplier_materials_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "raw_materials"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_requirements" ADD CONSTRAINT "purchase_requirements_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "raw_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_requirements" ADD CONSTRAINT "purchase_requirements_production_order_id_fkey" FOREIGN KEY ("production_order_id") REFERENCES "production_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_created_by_worker_id_fkey" FOREIGN KEY ("created_by_worker_id") REFERENCES "workers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_approved_by_worker_id_fkey" FOREIGN KEY ("approved_by_worker_id") REFERENCES "workers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_order_items" ADD CONSTRAINT "purchase_order_items_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_order_items" ADD CONSTRAINT "purchase_order_items_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "raw_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_received_by_worker_id_fkey" FOREIGN KEY ("received_by_worker_id") REFERENCES "workers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_invoices" ADD CONSTRAINT "supplier_invoices_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_invoices" ADD CONSTRAINT "supplier_invoices_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "supplier_invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_recorded_by_worker_id_fkey" FOREIGN KEY ("recorded_by_worker_id") REFERENCES "workers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_batches" ADD CONSTRAINT "material_batches_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "raw_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_batches" ADD CONSTRAINT "material_batches_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_batches" ADD CONSTRAINT "material_batches_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_batches" ADD CONSTRAINT "material_batches_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fabric_rolls" ADD CONSTRAINT "fabric_rolls_material_batch_id_fkey" FOREIGN KEY ("material_batch_id") REFERENCES "material_batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fabric_rolls" ADD CONSTRAINT "fabric_rolls_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dye_lots" ADD CONSTRAINT "dye_lots_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "raw_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dye_lots" ADD CONSTRAINT "dye_lots_material_batch_id_fkey" FOREIGN KEY ("material_batch_id") REFERENCES "material_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dye_lots" ADD CONSTRAINT "dye_lots_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_stock_positions" ADD CONSTRAINT "material_stock_positions_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "raw_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_stock_positions" ADD CONSTRAINT "material_stock_positions_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_reservations" ADD CONSTRAINT "material_reservations_production_order_id_fkey" FOREIGN KEY ("production_order_id") REFERENCES "production_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_reservations" ADD CONSTRAINT "material_reservations_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "raw_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_reservations" ADD CONSTRAINT "material_reservations_material_batch_id_fkey" FOREIGN KEY ("material_batch_id") REFERENCES "material_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_reservations" ADD CONSTRAINT "material_reservations_fabric_roll_id_fkey" FOREIGN KEY ("fabric_roll_id") REFERENCES "fabric_rolls"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_movements" ADD CONSTRAINT "material_movements_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "raw_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_movements" ADD CONSTRAINT "material_movements_material_batch_id_fkey" FOREIGN KEY ("material_batch_id") REFERENCES "material_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_movements" ADD CONSTRAINT "material_movements_fabric_roll_id_fkey" FOREIGN KEY ("fabric_roll_id") REFERENCES "fabric_rolls"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_movements" ADD CONSTRAINT "material_movements_source_warehouse_id_fkey" FOREIGN KEY ("source_warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_movements" ADD CONSTRAINT "material_movements_dest_warehouse_id_fkey" FOREIGN KEY ("dest_warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waste_records" ADD CONSTRAINT "waste_records_production_order_id_fkey" FOREIGN KEY ("production_order_id") REFERENCES "production_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waste_records" ADD CONSTRAINT "waste_records_manufacturing_batch_id_fkey" FOREIGN KEY ("manufacturing_batch_id") REFERENCES "manufacturing_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waste_records" ADD CONSTRAINT "waste_records_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "raw_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waste_records" ADD CONSTRAINT "waste_records_recorded_by_worker_id_fkey" FOREIGN KEY ("recorded_by_worker_id") REFERENCES "workers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "boms" ADD CONSTRAINT "boms_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bom_versions" ADD CONSTRAINT "bom_versions_bom_id_fkey" FOREIGN KEY ("bom_id") REFERENCES "boms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bom_versions" ADD CONSTRAINT "bom_versions_approved_by_worker_id_fkey" FOREIGN KEY ("approved_by_worker_id") REFERENCES "workers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bom_components" ADD CONSTRAINT "bom_components_bom_version_id_fkey" FOREIGN KEY ("bom_version_id") REFERENCES "bom_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bom_components" ADD CONSTRAINT "bom_components_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "raw_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bom_variant_overrides" ADD CONSTRAINT "bom_variant_overrides_bom_component_id_fkey" FOREIGN KEY ("bom_component_id") REFERENCES "bom_components"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bom_variant_overrides" ADD CONSTRAINT "bom_variant_overrides_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_substitutions" ADD CONSTRAINT "material_substitutions_original_material_id_fkey" FOREIGN KEY ("original_material_id") REFERENCES "raw_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_substitutions" ADD CONSTRAINT "material_substitutions_substitute_material_id_fkey" FOREIGN KEY ("substitute_material_id") REFERENCES "raw_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cost_estimates" ADD CONSTRAINT "cost_estimates_bom_version_id_fkey" FOREIGN KEY ("bom_version_id") REFERENCES "bom_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_recommendations" ADD CONSTRAINT "production_recommendations_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_recommendations" ADD CONSTRAINT "production_recommendations_decision_by_worker_id_fkey" FOREIGN KEY ("decision_by_worker_id") REFERENCES "workers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_orders" ADD CONSTRAINT "production_orders_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_orders" ADD CONSTRAINT "production_orders_bom_version_id_fkey" FOREIGN KEY ("bom_version_id") REFERENCES "bom_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_orders" ADD CONSTRAINT "production_orders_approved_by_worker_id_fkey" FOREIGN KEY ("approved_by_worker_id") REFERENCES "workers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_requirements" ADD CONSTRAINT "material_requirements_production_order_id_fkey" FOREIGN KEY ("production_order_id") REFERENCES "production_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_requirements" ADD CONSTRAINT "material_requirements_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "raw_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "capacity_plans" ADD CONSTRAINT "capacity_plans_production_order_id_fkey" FOREIGN KEY ("production_order_id") REFERENCES "production_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "capacity_plans" ADD CONSTRAINT "capacity_plans_machine_id_fkey" FOREIGN KEY ("machine_id") REFERENCES "machines"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "route_stages" ADD CONSTRAINT "route_stages_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "manufacturing_routes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manufacturing_batches" ADD CONSTRAINT "manufacturing_batches_production_order_id_fkey" FOREIGN KEY ("production_order_id") REFERENCES "production_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manufacturing_batches" ADD CONSTRAINT "manufacturing_batches_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manufacturing_batches" ADD CONSTRAINT "manufacturing_batches_bom_version_id_fkey" FOREIGN KEY ("bom_version_id") REFERENCES "bom_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manufacturing_batches" ADD CONSTRAINT "manufacturing_batches_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "manufacturing_routes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_orders" ADD CONSTRAINT "work_orders_manufacturing_batch_id_fkey" FOREIGN KEY ("manufacturing_batch_id") REFERENCES "manufacturing_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_orders" ADD CONSTRAINT "work_orders_machine_id_fkey" FOREIGN KEY ("machine_id") REFERENCES "machines"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workforce_assignments" ADD CONSTRAINT "workforce_assignments_work_order_id_fkey" FOREIGN KEY ("work_order_id") REFERENCES "work_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workforce_assignments" ADD CONSTRAINT "workforce_assignments_worker_id_fkey" FOREIGN KEY ("worker_id") REFERENCES "workers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "machine_downtime" ADD CONSTRAINT "machine_downtime_machine_id_fkey" FOREIGN KEY ("machine_id") REFERENCES "machines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "machine_downtime" ADD CONSTRAINT "machine_downtime_recorded_by_worker_id_fkey" FOREIGN KEY ("recorded_by_worker_id") REFERENCES "workers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_consumptions" ADD CONSTRAINT "material_consumptions_work_order_id_fkey" FOREIGN KEY ("work_order_id") REFERENCES "work_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_consumptions" ADD CONSTRAINT "material_consumptions_manufacturing_batch_id_fkey" FOREIGN KEY ("manufacturing_batch_id") REFERENCES "manufacturing_batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_consumptions" ADD CONSTRAINT "material_consumptions_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "raw_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_consumptions" ADD CONSTRAINT "material_consumptions_material_batch_id_fkey" FOREIGN KEY ("material_batch_id") REFERENCES "material_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_consumptions" ADD CONSTRAINT "material_consumptions_fabric_roll_id_fkey" FOREIGN KEY ("fabric_roll_id") REFERENCES "fabric_rolls"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_consumptions" ADD CONSTRAINT "material_consumptions_recorded_by_worker_id_fkey" FOREIGN KEY ("recorded_by_worker_id") REFERENCES "workers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manufacturing_costs" ADD CONSTRAINT "manufacturing_costs_manufacturing_batch_id_fkey" FOREIGN KEY ("manufacturing_batch_id") REFERENCES "manufacturing_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inspection_criteria" ADD CONSTRAINT "inspection_criteria_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "inspection_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quality_inspections" ADD CONSTRAINT "quality_inspections_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "inspection_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quality_inspections" ADD CONSTRAINT "quality_inspections_material_batch_id_fkey" FOREIGN KEY ("material_batch_id") REFERENCES "material_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quality_inspections" ADD CONSTRAINT "quality_inspections_fabric_roll_id_fkey" FOREIGN KEY ("fabric_roll_id") REFERENCES "fabric_rolls"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quality_inspections" ADD CONSTRAINT "quality_inspections_manufacturing_batch_id_fkey" FOREIGN KEY ("manufacturing_batch_id") REFERENCES "manufacturing_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quality_inspections" ADD CONSTRAINT "quality_inspections_work_order_id_fkey" FOREIGN KEY ("work_order_id") REFERENCES "work_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quality_inspections" ADD CONSTRAINT "quality_inspections_inspector_worker_id_fkey" FOREIGN KEY ("inspector_worker_id") REFERENCES "workers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "defect_records" ADD CONSTRAINT "defect_records_inspection_id_fkey" FOREIGN KEY ("inspection_id") REFERENCES "quality_inspections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rework_orders" ADD CONSTRAINT "rework_orders_defect_id_fkey" FOREIGN KEY ("defect_id") REFERENCES "defect_records"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rework_orders" ADD CONSTRAINT "rework_orders_manufacturing_batch_id_fkey" FOREIGN KEY ("manufacturing_batch_id") REFERENCES "manufacturing_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rework_orders" ADD CONSTRAINT "rework_orders_assigned_worker_id_fkey" FOREIGN KEY ("assigned_worker_id") REFERENCES "workers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finished_goods_receipts" ADD CONSTRAINT "finished_goods_receipts_manufacturing_batch_id_fkey" FOREIGN KEY ("manufacturing_batch_id") REFERENCES "manufacturing_batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finished_goods_receipts" ADD CONSTRAINT "finished_goods_receipts_quality_inspection_id_fkey" FOREIGN KEY ("quality_inspection_id") REFERENCES "quality_inspections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finished_goods_receipts" ADD CONSTRAINT "finished_goods_receipts_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finished_goods_receipts" ADD CONSTRAINT "finished_goods_receipts_received_by_worker_id_fkey" FOREIGN KEY ("received_by_worker_id") REFERENCES "workers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fulfilment_orders" ADD CONSTRAINT "fulfilment_orders_retail_order_id_fkey" FOREIGN KEY ("retail_order_id") REFERENCES "retail_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fulfilment_orders" ADD CONSTRAINT "fulfilment_orders_wholesale_order_id_fkey" FOREIGN KEY ("wholesale_order_id") REFERENCES "wholesale_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fulfilment_orders" ADD CONSTRAINT "fulfilment_orders_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fulfilment_orders" ADD CONSTRAINT "fulfilment_orders_packed_by_worker_id_fkey" FOREIGN KEY ("packed_by_worker_id") REFERENCES "workers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_fulfilment_order_id_fkey" FOREIGN KEY ("fulfilment_order_id") REFERENCES "fulfilment_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_items" ADD CONSTRAINT "shipment_items_shipment_id_fkey" FOREIGN KEY ("shipment_id") REFERENCES "shipments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_items" ADD CONSTRAINT "shipment_items_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "order_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_items" ADD CONSTRAINT "shipment_items_wholesale_order_item_id_fkey" FOREIGN KEY ("wholesale_order_item_id") REFERENCES "wholesale_order_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tracking_events" ADD CONSTRAINT "tracking_events_shipment_id_fkey" FOREIGN KEY ("shipment_id") REFERENCES "shipments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_requests" ADD CONSTRAINT "return_requests_retail_order_id_fkey" FOREIGN KEY ("retail_order_id") REFERENCES "retail_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_requests" ADD CONSTRAINT "return_requests_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_requests" ADD CONSTRAINT "return_requests_approved_by_worker_id_fkey" FOREIGN KEY ("approved_by_worker_id") REFERENCES "workers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_items" ADD CONSTRAINT "return_items_return_request_id_fkey" FOREIGN KEY ("return_request_id") REFERENCES "return_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_items" ADD CONSTRAINT "return_items_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "order_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_receipts" ADD CONSTRAINT "return_receipts_return_request_id_fkey" FOREIGN KEY ("return_request_id") REFERENCES "return_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_receipts" ADD CONSTRAINT "return_receipts_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_receipts" ADD CONSTRAINT "return_receipts_received_by_worker_id_fkey" FOREIGN KEY ("received_by_worker_id") REFERENCES "workers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_inspections" ADD CONSTRAINT "return_inspections_return_receipt_id_fkey" FOREIGN KEY ("return_receipt_id") REFERENCES "return_receipts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_inspections" ADD CONSTRAINT "return_inspections_return_item_id_fkey" FOREIGN KEY ("return_item_id") REFERENCES "return_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_inspections" ADD CONSTRAINT "return_inspections_inspector_worker_id_fkey" FOREIGN KEY ("inspector_worker_id") REFERENCES "workers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exchange_requests" ADD CONSTRAINT "exchange_requests_return_item_id_fkey" FOREIGN KEY ("return_item_id") REFERENCES "return_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exchange_requests" ADD CONSTRAINT "exchange_requests_replacement_variant_id_fkey" FOREIGN KEY ("replacement_variant_id") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund_records" ADD CONSTRAINT "refund_records_retail_order_id_fkey" FOREIGN KEY ("retail_order_id") REFERENCES "retail_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund_records" ADD CONSTRAINT "refund_records_return_request_id_fkey" FOREIGN KEY ("return_request_id") REFERENCES "return_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refund_records" ADD CONSTRAINT "refund_records_payment_simulation_id_fkey" FOREIGN KEY ("payment_simulation_id") REFERENCES "payment_simulations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_recorded_by_worker_id_fkey" FOREIGN KEY ("recorded_by_worker_id") REFERENCES "workers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operational_alerts" ADD CONSTRAINT "operational_alerts_target_worker_id_fkey" FOREIGN KEY ("target_worker_id") REFERENCES "workers"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- =============================================================================
-- SECTION: BUSINESS INTEGRITY & NUMERIC CHECK CONSTRAINTS
-- =============================================================================

-- 1. Finished Goods Stock Positions Invariants
ALTER TABLE "stock_positions" ADD CONSTRAINT "chk_stock_positions_saleable" CHECK ("saleable_on_hand" >= 0);
ALTER TABLE "stock_positions" ADD CONSTRAINT "chk_stock_positions_reserved" CHECK ("reserved" >= 0);
ALTER TABLE "stock_positions" ADD CONSTRAINT "chk_stock_positions_committed" CHECK ("committed" >= 0);
ALTER TABLE "stock_positions" ADD CONSTRAINT "chk_stock_positions_available" CHECK ("available" >= 0);
ALTER TABLE "stock_positions" ADD CONSTRAINT "chk_stock_positions_formula" CHECK ("available" = "saleable_on_hand" - "reserved" - "committed");

-- 2. Product Variants Pricing & Dimensions
ALTER TABLE "product_variants" ADD CONSTRAINT "chk_variants_mrp" CHECK ("mrp_paise" > 0);
ALTER TABLE "product_variants" ADD CONSTRAINT "chk_variants_retail_price" CHECK ("retail_price_paise" > 0);
ALTER TABLE "product_variants" ADD CONSTRAINT "chk_variants_wholesale_price" CHECK ("wholesale_price_paise" > 0);
ALTER TABLE "product_variants" ADD CONSTRAINT "chk_variants_price_ceiling" CHECK ("retail_price_paise" <= "mrp_paise");
ALTER TABLE "product_variants" ADD CONSTRAINT "chk_variants_wholesale_ceiling" CHECK ("wholesale_price_paise" <= "retail_price_paise");

-- 3. Product Reviews Rating
ALTER TABLE "product_reviews" ADD CONSTRAINT "chk_reviews_rating" CHECK ("rating" >= 1 AND "rating" <= 5);

-- 4. Retail Order & Order Items Integrity
ALTER TABLE "retail_orders" ADD CONSTRAINT "chk_orders_subtotal" CHECK ("subtotal_paise" >= 0);
ALTER TABLE "retail_orders" ADD CONSTRAINT "chk_orders_total" CHECK ("total_amount_paise" >= 0);
ALTER TABLE "order_items" ADD CONSTRAINT "chk_order_items_quantity" CHECK ("quantity" > 0);
ALTER TABLE "order_items" ADD CONSTRAINT "chk_order_items_unit_price" CHECK ("unit_price_paise" > 0);
ALTER TABLE "order_items" ADD CONSTRAINT "chk_order_items_total" CHECK ("total_amount_paise" >= 0);
ALTER TABLE "order_items" ADD CONSTRAINT "chk_order_items_cancelled" CHECK ("cancelled_quantity" >= 0 AND "cancelled_quantity" <= "quantity");
ALTER TABLE "order_items" ADD CONSTRAINT "chk_order_items_fulfilled" CHECK ("fulfilled_quantity" >= 0 AND "fulfilled_quantity" <= "quantity");
ALTER TABLE "order_items" ADD CONSTRAINT "chk_order_items_returned" CHECK ("returned_quantity" >= 0 AND "returned_quantity" <= "quantity");

-- 5. Payment Simulations
ALTER TABLE "payment_simulations" ADD CONSTRAINT "chk_payments_amount" CHECK ("amount_paise" > 0);

-- 6. Wholesale Orders & Items
ALTER TABLE "wholesale_orders" ADD CONSTRAINT "chk_wholesale_orders_total" CHECK ("total_amount_paise" >= 0);
ALTER TABLE "wholesale_order_items" ADD CONSTRAINT "chk_wholesale_items_quantity" CHECK ("quantity_ordered" > 0);
ALTER TABLE "wholesale_order_items" ADD CONSTRAINT "chk_wholesale_items_unit_price" CHECK ("unit_price_paise" > 0);

-- 7. Raw Materials & Inventory Batches
ALTER TABLE "raw_materials" ADD CONSTRAINT "chk_materials_reorder" CHECK ("reorder_level" >= 0);
ALTER TABLE "raw_materials" ADD CONSTRAINT "chk_materials_standard_cost" CHECK ("standard_cost_paise" >= 0);
ALTER TABLE "material_batches" ADD CONSTRAINT "chk_batches_initial_qty" CHECK ("initial_quantity" > 0);
ALTER TABLE "material_batches" ADD CONSTRAINT "chk_batches_remaining_qty" CHECK ("remaining_quantity" >= 0 AND "remaining_quantity" <= "initial_quantity");
ALTER TABLE "material_batches" ADD CONSTRAINT "chk_batches_unit_cost" CHECK ("unit_cost_paise" >= 0);
ALTER TABLE "fabric_rolls" ADD CONSTRAINT "chk_rolls_initial_length" CHECK ("initial_length_meters" > 0);
ALTER TABLE "fabric_rolls" ADD CONSTRAINT "chk_rolls_remaining_length" CHECK ("remaining_length_meters" >= 0 AND "remaining_length_meters" <= "initial_length_meters");
ALTER TABLE "fabric_rolls" ADD CONSTRAINT "chk_rolls_width" CHECK ("width_inches" > 0);
ALTER TABLE "fabric_rolls" ADD CONSTRAINT "chk_rolls_gsm" CHECK ("gsm" > 0);
ALTER TABLE "material_stock_positions" ADD CONSTRAINT "chk_mat_positions_physical" CHECK ("physical_quantity" >= 0);
ALTER TABLE "material_stock_positions" ADD CONSTRAINT "chk_mat_positions_reserved" CHECK ("reserved_quantity" >= 0);
ALTER TABLE "material_stock_positions" ADD CONSTRAINT "chk_mat_positions_available" CHECK ("available_quantity" >= 0);

-- 8. BOM Components & Allocations
ALTER TABLE "bom_components" ADD CONSTRAINT "chk_bom_component_qty" CHECK ("required_quantity" > 0);
ALTER TABLE "bom_components" ADD CONSTRAINT "chk_bom_wastage" CHECK ("wastage_allowance_percent" >= 0 AND "wastage_allowance_percent" <= 100);
ALTER TABLE "bom_components" ADD CONSTRAINT "chk_bom_cost" CHECK ("estimated_unit_cost_paise" >= 0);

-- 9. Production Orders & Manufacturing Batches
ALTER TABLE "production_orders" ADD CONSTRAINT "chk_prod_order_requested" CHECK ("requested_quantity" > 0);
ALTER TABLE "production_orders" ADD CONSTRAINT "chk_prod_order_planned" CHECK ("planned_quantity" > 0);
ALTER TABLE "production_orders" ADD CONSTRAINT "chk_prod_order_completed" CHECK ("completed_quantity" >= 0);
ALTER TABLE "production_orders" ADD CONSTRAINT "chk_prod_order_rejected" CHECK ("rejected_quantity" >= 0);
ALTER TABLE "manufacturing_batches" ADD CONSTRAINT "chk_mfg_batch_planned" CHECK ("planned_quantity" > 0);
ALTER TABLE "manufacturing_batches" ADD CONSTRAINT "chk_mfg_batch_input" CHECK ("input_quantity" >= 0);
ALTER TABLE "manufacturing_batches" ADD CONSTRAINT "chk_mfg_batch_completed" CHECK ("completed_quantity" >= 0);
ALTER TABLE "manufacturing_batches" ADD CONSTRAINT "chk_mfg_batch_rework" CHECK ("rework_quantity" >= 0);
ALTER TABLE "manufacturing_batches" ADD CONSTRAINT "chk_mfg_batch_rejected" CHECK ("rejected_quantity" >= 0);
ALTER TABLE "manufacturing_batches" ADD CONSTRAINT "chk_mfg_batch_scrap" CHECK ("scrap_quantity" >= 0);
ALTER TABLE "work_orders" ADD CONSTRAINT "chk_work_orders_planned" CHECK ("planned_quantity" > 0);
ALTER TABLE "work_orders" ADD CONSTRAINT "chk_work_orders_input" CHECK ("input_quantity" >= 0);
ALTER TABLE "work_orders" ADD CONSTRAINT "chk_work_orders_output" CHECK ("output_quantity" >= 0);

-- 10. Quality Inspections & Conservation
ALTER TABLE "quality_inspections" ADD CONSTRAINT "chk_inspections_inspected" CHECK ("inspected_quantity" >= 0);
ALTER TABLE "quality_inspections" ADD CONSTRAINT "chk_inspections_approved" CHECK ("approved_quantity" >= 0);
ALTER TABLE "quality_inspections" ADD CONSTRAINT "chk_inspections_rejected" CHECK ("rejected_quantity" >= 0);
ALTER TABLE "quality_inspections" ADD CONSTRAINT "chk_inspections_rework" CHECK ("rework_quantity" >= 0);
ALTER TABLE "quality_inspections" ADD CONSTRAINT "chk_inspections_conservation" CHECK ("approved_quantity" + "rejected_quantity" + "rework_quantity" <= "inspected_quantity");

-- 11. Returns & Refunds
ALTER TABLE "return_items" ADD CONSTRAINT "chk_return_items_quantity" CHECK ("quantity" > 0);
ALTER TABLE "refund_records" ADD CONSTRAINT "chk_refunds_amount" CHECK ("amount_paise" > 0);
