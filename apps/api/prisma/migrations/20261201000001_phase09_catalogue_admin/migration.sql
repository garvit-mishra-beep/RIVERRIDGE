-- Phase 09 Incremental Migration 2: Product Catalogue Administration, Attributes, Media, Merchandising & Granular RBAC

-- 1. Alter Categories
ALTER TABLE "categories"
  ADD COLUMN IF NOT EXISTS "sort_order" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "image_url" TEXT;

-- 2. Alter Products
ALTER TABLE "products"
  ADD COLUMN IF NOT EXISTS "product_code" TEXT,
  ADD COLUMN IF NOT EXISTS "short_description" TEXT,
  ADD COLUMN IF NOT EXISTS "specifications_json" JSONB,
  ADD COLUMN IF NOT EXISTS "seo_title" TEXT,
  ADD COLUMN IF NOT EXISTS "seo_description" TEXT,
  ADD COLUMN IF NOT EXISTS "search_keywords" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "size_guide_id" TEXT,
  ADD COLUMN IF NOT EXISTS "is_featured" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "featured_order" INTEGER,
  ADD COLUMN IF NOT EXISTS "is_new_arrival" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "published_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "archived_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 1;

CREATE UNIQUE INDEX IF NOT EXISTS "products_product_code_key" ON "products"("product_code");
CREATE INDEX IF NOT EXISTS "products_is_featured_idx" ON "products"("is_featured");

-- Backfill existing products cleanly without data loss
WITH numbered AS (
  SELECT id, slug, status, created_at, ROW_NUMBER() OVER (ORDER BY created_at, id) AS rn
  FROM "products"
)
UPDATE "products" p
SET
  "product_code" = COALESCE(p."product_code", 'RR-PRD-' || LPAD(n.rn::TEXT, 3, '0')),
  "is_featured" = CASE WHEN n.slug LIKE '%-01-%' OR n.slug LIKE '%-03-%' THEN true ELSE p."is_featured" END,
  "is_new_arrival" = CASE WHEN n.slug LIKE '%-01-%' OR n.slug LIKE '%-02-%' THEN true ELSE p."is_new_arrival" END,
  "published_at" = CASE WHEN n.status = 'PUBLISHED' AND p."published_at" IS NULL THEN n.created_at ELSE p."published_at" END
FROM numbered n
WHERE p.id = n.id;

-- 3. Alter Product Variants
ALTER TABLE "product_variants"
  ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 1;

-- 4. Alter Product Media
ALTER TABLE "product_media"
  ADD COLUMN IF NOT EXISTS "color" TEXT,
  ADD COLUMN IF NOT EXISTS "storage_key" TEXT,
  ADD COLUMN IF NOT EXISTS "mime_type" TEXT,
  ADD COLUMN IF NOT EXISTS "width" INTEGER,
  ADD COLUMN IF NOT EXISTS "height" INTEGER,
  ADD COLUMN IF NOT EXISTS "size_bytes" INTEGER,
  ADD COLUMN IF NOT EXISTS "source_type" TEXT NOT NULL DEFAULT 'SEED_ASSET',
  ADD COLUMN IF NOT EXISTS "original_filename" TEXT,
  ADD COLUMN IF NOT EXISTS "license_notes" TEXT;

-- 5. Alter Collections
ALTER TABLE "collections"
  ADD COLUMN IF NOT EXISTS "image_url" TEXT,
  ADD COLUMN IF NOT EXISTS "is_featured" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "scheduled_publish_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "published_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "archived_at" TIMESTAMP(3);

UPDATE "collections"
SET "published_at" = COALESCE("published_at", "created_at")
WHERE "is_published" = true;

UPDATE "collections"
SET "is_featured" = true
WHERE "slug" IN ('sovereign', 'savile-formals', 'riviera-linen', 'st-james-classics');

-- 6. Alter Size Guides
ALTER TABLE "size_guides"
  ADD COLUMN IF NOT EXISTS "is_body_measurement" BOOLEAN NOT NULL DEFAULT false;

-- Foreign key from products.size_guide_id -> size_guides.id
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'products_size_guide_id_fkey'
  ) THEN
    ALTER TABLE "products"
      ADD CONSTRAINT "products_size_guide_id_fkey"
      FOREIGN KEY ("size_guide_id") REFERENCES "size_guides"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- 7. Alter Coupons
ALTER TABLE "coupons"
  ADD COLUMN IF NOT EXISTS "description" TEXT,
  ADD COLUMN IF NOT EXISTS "applicable_product_ids" JSONB,
  ADD COLUMN IF NOT EXISTS "applicable_category_ids" JSONB;

-- 8. Create Canonical Colour Attributes Table
CREATE TABLE IF NOT EXISTS "product_color_attributes" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::TEXT,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "hex_code" TEXT NOT NULL,
  "swatch_description" TEXT,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "product_color_attributes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_color_hex_format" CHECK ("hex_code" ~ '^#[0-9A-Fa-f]{6}$')
);
CREATE UNIQUE INDEX IF NOT EXISTS "product_color_attributes_code_key" ON "product_color_attributes"("code");
CREATE UNIQUE INDEX IF NOT EXISTS "product_color_attributes_name_key" ON "product_color_attributes"("name");

-- 9. Create Canonical Size Attributes Table
CREATE TABLE IF NOT EXISTS "product_size_attributes" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::TEXT,
  "code" TEXT NOT NULL,
  "display_label" TEXT NOT NULL,
  "category_id" TEXT,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "product_size_attributes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "product_size_attributes_category_id_fkey"
    FOREIGN KEY ("category_id") REFERENCES "categories"("id")
    ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "product_size_attributes_code_category_id_key" ON "product_size_attributes"("code", "category_id");

-- 10. Create Merchandising Configuration Table
CREATE TABLE IF NOT EXISTS "merchandising_configs" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::TEXT,
  "key" TEXT NOT NULL,
  "hero_eyebrow" TEXT NOT NULL DEFAULT 'Direct From Atelier',
  "hero_title" TEXT NOT NULL DEFAULT 'Refined Menswear for Everyday Distinction',
  "hero_subtitle" TEXT NOT NULL DEFAULT 'Timeless pieces, thoughtfully made. Engineered from raw natural fibres in our dedicated manufacturing workshop.',
  "hero_cta_label" TEXT NOT NULL DEFAULT 'Shop New In',
  "hero_cta_href" TEXT NOT NULL DEFAULT '/new-in',
  "campaign_banner_title" TEXT,
  "campaign_banner_subtitle" TEXT,
  "campaign_banner_active" BOOLEAN NOT NULL DEFAULT false,
  "updated_by_worker_id" TEXT,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "merchandising_configs_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "merchandising_configs_key_key" ON "merchandising_configs"("key");

-- 11. Seed Canonical Colour Attributes from Palette
INSERT INTO "product_color_attributes" ("id", "code", "name", "hex_code", "swatch_description", "sort_order", "is_active")
VALUES
  (gen_random_uuid()::TEXT, 'ECR', 'Ecru', '#F7F4EE', 'Natural unbleached ecru cotton finish', 1, true),
  (gen_random_uuid()::TEXT, 'CHR', 'Charcoal', '#1A1918', 'Architectural deep charcoal black', 2, true),
  (gen_random_uuid()::TEXT, 'SLK', 'Raw Silk', '#EFE9DF', 'Warm ivory raw silk tone', 3, true),
  (gen_random_uuid()::TEXT, 'OCH', 'Ochre', '#C28B38', 'Muted Tuscan ochre weave', 4, true),
  (gen_random_uuid()::TEXT, 'PPR', 'Paper Border', '#E4DEC8', 'Soft parchment stone beige', 5, true),
  (gen_random_uuid()::TEXT, 'NAV', 'Midnight Navy', '#1E293B', 'Deep midnight tailored navy', 6, true),
  (gen_random_uuid()::TEXT, 'SGE', 'Sage Green', '#5B6E59', 'Muted botanical sage leaf', 7, true),
  (gen_random_uuid()::TEXT, 'BUR', 'Deep Burgundy', '#4A1521', 'Riverridge signature burgundy', 8, true)
ON CONFLICT ("code") DO NOTHING;

-- 12. Seed Canonical Size Attributes mapped to Categories
INSERT INTO "product_size_attributes" ("id", "code", "display_label", "category_id", "sort_order", "is_active")
SELECT gen_random_uuid()::TEXT, s.code, s.label, c.id, s.ord, true
FROM (
  VALUES
    ('shirts', '38', '38 (S)', 1),
    ('shirts', '39', '39 (M)', 2),
    ('shirts', '40', '40 (M-L)', 3),
    ('shirts', '42', '42 (L)', 4),
    ('shirts', '44', '44 (XL)', 5),
    ('trousers', '30', '30 in', 1),
    ('trousers', '32', '32 in', 2),
    ('trousers', '34', '34 in', 3),
    ('trousers', '36', '36 in', 4),
    ('trousers', '38', '38 in', 5),
    ('t-shirts', 'S', 'Small (S)', 1),
    ('t-shirts', 'M', 'Medium (M)', 2),
    ('t-shirts', 'L', 'Large (L)', 3),
    ('t-shirts', 'XL', 'Extra Large (XL)', 4),
    ('t-shirts', 'XXL', '2XL', 5)
) AS s(cat_slug, code, label, ord)
JOIN "categories" c ON c."slug" = s.cat_slug
ON CONFLICT ("code", "category_id") DO NOTHING;

-- 13. Seed Default Merchandising Configuration
INSERT INTO "merchandising_configs" ("id", "key", "hero_eyebrow", "hero_title", "hero_subtitle", "hero_cta_label", "hero_cta_href", "campaign_banner_title", "campaign_banner_subtitle", "campaign_banner_active")
VALUES (
  gen_random_uuid()::TEXT,
  'HOMEPAGE_PRIMARY',
  'Direct From Atelier',
  'Refined Menswear for Everyday Distinction',
  'Timeless pieces, thoughtfully made. Engineered from raw natural fibres in our dedicated manufacturing workshop.',
  'Shop New In',
  '/new-in',
  'Autumn Tailoring & Egyptian Giza 87 Collection',
  'Engineered in-house across 6 precision garment stages.',
  false
)
ON CONFLICT ("key") DO NOTHING;

-- 14. Seed Phase 09 Granular Catalogue & Pricing Permissions & Assign to OWNER
INSERT INTO "permissions" ("id", "code", "name", "module", "description")
VALUES
  (gen_random_uuid()::TEXT, 'CATALOG_PUBLISH', 'Publish & Unpublish Products', 'CATALOG', 'Authorize product & collection publication transitions'),
  (gen_random_uuid()::TEXT, 'CATALOG_ARCHIVE', 'Archive & Remove Draft Products', 'CATALOG', 'Archive catalogue entries or remove unused drafts'),
  (gen_random_uuid()::TEXT, 'PRICING_RETAIL_WRITE', 'Manage Retail Pricing', 'PRICING', 'Modify product and variant retail MRP and selling prices'),
  (gen_random_uuid()::TEXT, 'PRICING_WHOLESALE_READ', 'View Wholesale Pricing', 'PRICING', 'Inspect private B2B wholesale pricing tiers'),
  (gen_random_uuid()::TEXT, 'PRICING_WHOLESALE_WRITE', 'Manage Wholesale Pricing', 'PRICING', 'Modify private B2B wholesale unit prices and quantity tiers'),
  (gen_random_uuid()::TEXT, 'COUPON_MANAGE', 'Manage Promotional Coupons', 'PRICING', 'Create, update, and activate/deactivate promotional discount coupons'),
  (gen_random_uuid()::TEXT, 'MERCHANDISING_WRITE', 'Manage Storefront Merchandising', 'CATALOG', 'Configure featured products, collections, and campaign content'),
  (gen_random_uuid()::TEXT, 'CATALOG_AUDIT_READ', 'View Catalogue Audit History', 'CATALOG', 'Inspect historical catalogue changes and audit logs')
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id")
SELECT gen_random_uuid()::TEXT, r."id", p."id"
FROM "roles" r
CROSS JOIN "permissions" p
WHERE r."name" = 'OWNER'
  AND p."code" IN (
    'CATALOG_PUBLISH',
    'CATALOG_ARCHIVE',
    'PRICING_RETAIL_WRITE',
    'PRICING_WHOLESALE_READ',
    'PRICING_WHOLESALE_WRITE',
    'COUPON_MANAGE',
    'MERCHANDISING_WRITE',
    'CATALOG_AUDIT_READ'
  )
ON CONFLICT ("role_id", "permission_id") DO NOTHING;
