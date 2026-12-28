import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../../apps/api/src/app';

describe('Public Catalogue & Discovery API (Integration)', () => {
  const app = createApp();

  it('GET /api/v1/public/categories returns 3 active categories with product counts', async () => {
    const res = await request(app).get('/api/v1/public/categories');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBe(3);

    const slugs = res.body.data.map((c: any) => c.slug);
    expect(slugs).toContain('shirts');
    expect(slugs).toContain('trousers');
    expect(slugs).toContain('t-shirts');

    for (const cat of res.body.data) {
      expect(cat.productCount).toBeGreaterThanOrEqual(20);
    }
  });

  it('GET /api/v1/public/products returns paginated published products with prices and swatches', async () => {
    const res = await request(app).get('/api/v1/public/products?page=1&limit=12');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBe(12);
    expect(res.body.meta.pagination.totalItems).toBe(60);
    expect(res.body.meta.pagination.totalPages).toBe(5);

    const product = res.body.data[0];
    expect(product).toHaveProperty('id');
    expect(product).toHaveProperty('name');
    expect(product).toHaveProperty('slug');
    expect(product).toHaveProperty('primaryImage');
    expect(product).toHaveProperty('priceInr');
    expect(product.priceInr).toMatch(/^₹[0-9,]+\.[0-9]{2}$/);
    expect(Array.isArray(product.colors)).toBe(true);
    expect(product.colors.length).toBeGreaterThan(0);
    expect(Array.isArray(product.sizes)).toBe(true);
  });

  it('GET /api/v1/public/products filters by category accurately', async () => {
    const res = await request(app).get('/api/v1/public/products?category=shirts&limit=10');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    for (const prod of res.body.data) {
      expect(prod.category.slug).toBe('shirts');
    }
  });

  it('GET /api/v1/public/products/featured returns featured products for homepage', async () => {
    const res = await request(app).get('/api/v1/public/products/featured?limit=4');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBe(4);
  });

  it('GET /api/v1/public/products/new-in returns new in arrivals', async () => {
    const res = await request(app).get('/api/v1/public/products/new-in?limit=8');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBe(8);
  });

  it('GET /api/v1/public/products/:slug returns full product detail with variants and size guide', async () => {
    // First get a product slug
    const listRes = await request(app).get('/api/v1/public/products?limit=1');
    const slug = listRes.body.data[0].slug;

    const res = await request(app).get(`/api/v1/public/products/${slug}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const detail = res.body.data;
    expect(detail.slug).toBe(slug);
    expect(detail).toHaveProperty('description');
    expect(Array.isArray(detail.variants)).toBe(true);
    expect(detail.variants.length).toBeGreaterThan(0);
    expect(Array.isArray(detail.images)).toBe(true);

    const variant = detail.variants[0];
    expect(variant).toHaveProperty('sku');
    expect(variant).toHaveProperty('color');
    expect(variant).toHaveProperty('size');
    expect(variant).toHaveProperty('availability');
    expect(['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK']).toContain(variant.availability);
  });

  it('GET /api/v1/public/products/non-existent-slug returns 404 standard envelope', async () => {
    const res = await request(app).get('/api/v1/public/products/non-existent-product-slug');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('ERR_PRODUCT_NOT_FOUND');
  });

  it('GET /api/v1/public/collections returns 10 collections with product counts', async () => {
    const res = await request(app).get('/api/v1/public/collections');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBe(10);
    for (const col of res.body.data) {
      expect(col).toHaveProperty('name');
      expect(col).toHaveProperty('slug');
      expect(col.productCount).toBeGreaterThan(0);
    }
  });

  it('GET /api/v1/public/collections/:slug returns collection details and its products', async () => {
    const res = await request(app).get('/api/v1/public/collections/sovereign');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.collection.slug).toBe('sovereign');
    expect(Array.isArray(res.body.data.products)).toBe(true);
    expect(res.body.data.products.length).toBeGreaterThan(0);
  });

  it('GET /api/v1/public/search finds matching products by search term', async () => {
    const res = await request(app).get('/api/v1/public/search?q=cotton');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it('GET /api/v1/public/search/suggestions returns autocomplete suggestions', async () => {
    const res = await request(app).get('/api/v1/public/search/suggestions?q=shirt');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it('GET /api/v1/public/filters returns available categories, sizes, colors and price range', async () => {
    const res = await request(app).get('/api/v1/public/filters');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const filters = res.body.data;
    expect(filters.categories.length).toBe(3);
    expect(filters.sizes.length).toBeGreaterThan(0);
    expect(filters.colors.length).toBeGreaterThan(0);
    expect(filters.priceRange.minPaise).toBeGreaterThan(0);
    expect(filters.priceRange.maxPaise).toBeGreaterThan(filters.priceRange.minPaise);
  });

  it('GET /api/v1/public/size-guides returns category size guides with measurements', async () => {
    const res = await request(app).get('/api/v1/public/size-guides');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBe(3);
  });

  it('GET /api/v1/public/availability/:sku returns public availability without leaking inventory quantities', async () => {
    // Get a valid SKU from products
    const listRes = await request(app).get('/api/v1/public/products?limit=1');
    const slug = listRes.body.data[0].slug;
    const detailRes = await request(app).get(`/api/v1/public/products/${slug}`);
    const testSku = detailRes.body.data.variants[0].sku;

    const res = await request(app).get(`/api/v1/public/availability/${testSku}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.sku).toBe(testSku);
    expect(['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK']).toContain(res.body.data.status);
    expect(typeof res.body.data.isAvailable).toBe('boolean');

    // SECURITY: Ensure raw numbers or warehouse keys are not exposed
    expect(res.body.data).not.toHaveProperty('saleableOnHand');
    expect(res.body.data).not.toHaveProperty('warehouseId');
    expect(res.body.data).not.toHaveProperty('reserved');
    expect(res.body.data).not.toHaveProperty('committed');
  });

  it('SECURITY INVARIANT: Public product responses NEVER leak wholesale prices, manufacturing costs, or supplier records', async () => {
    const listRes = await request(app).get('/api/v1/public/products?limit=1');
    const slug = listRes.body.data[0].slug;
    const detailRes = await request(app).get(`/api/v1/public/products/${slug}`);

    const rawJson = JSON.stringify(detailRes.body);

    // Strictly forbidden fields in public responses
    expect(rawJson).not.toContain('wholesalePricePaise');
    expect(rawJson).not.toContain('wholesale_price_paise');
    expect(rawJson).not.toContain('manufacturingCost');
    expect(rawJson).not.toContain('supplierId');
    expect(rawJson).not.toContain('standardCost');
    expect(rawJson).not.toContain('bomId');
    expect(rawJson).not.toContain('warehouseId');
  });
});
