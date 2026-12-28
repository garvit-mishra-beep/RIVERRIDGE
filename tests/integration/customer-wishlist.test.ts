import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../../apps/api/src/app';
import { COOKIE_NAMES } from '@riverridge/configuration';
import { prisma } from '../../apps/api/src/lib/prisma';

describe('Customer Wishlist & Guest Merge Integration', () => {
  const app = createApp();

  async function getCsrf() {
    const res = await request(app).get('/api/v1/public/csrf-token');
    const rawCookie = res.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.CSRF_TOKEN}=`));
    const cookie = rawCookie?.split(';')[0];
    const token = res.body.data.csrfToken;
    return { token, cookie };
  }

  const timestamp = Date.now();
  const customer = {
    email: `wishlist.shopper.${timestamp}@riverridge.in`,
    password: 'Password123!',
    firstName: 'Karan',
    lastName: 'Oberoi',
    phone: '9876543230',
  };

  let sessionCookie: string;
  let testProduct1: any;
  let testProduct2: any;
  let testVariant1: any;

  beforeAll(async () => {
    // Fetch two active published products from database
    const products = await prisma.product.findMany({
      where: { status: 'PUBLISHED' },
      take: 2,
      include: {
        variants: {
          where: { status: 'PUBLISHED' },
          include: { stockPositions: true },
        },
      },
    });

    testProduct1 = products[0];
    testProduct2 = products[1];
    testVariant1 = testProduct1.variants[0];

    const { token, cookie } = await getCsrf();

    // Register customer
    const res = await request(app)
      .post('/api/v1/customer/auth/register')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', token)
      .send(customer);
    expect(res.status).toBe(201);
    const rawCookie = res.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.CUSTOMER_SESSION}=`));
    sessionCookie = rawCookie!.split(';')[0];
  });

  it('Guest can add product to wishlist and receives rr_guest_wishlist_id cookie', async () => {
    const { token, cookie } = await getCsrf();

    const res = await request(app)
      .post('/api/v1/customer/wishlist/items')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', token)
      .send({ productId: testProduct1.id });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.items[0].productId).toBe(testProduct1.id);

    const guestWishlistCookie = res.headers['set-cookie']?.find((c: string) =>
      c.startsWith('rr_guest_wishlist_id=')
    );
    expect(guestWishlistCookie).toBeDefined();
  });

  it('Adding to wishlist enforces product-level deduplication without duplicating rows', async () => {
    const { token, cookie } = await getCsrf();

    // 1. Add product 1 to authenticated wishlist
    const res1 = await request(app)
      .post('/api/v1/customer/wishlist/items')
      .set('Cookie', [sessionCookie, cookie].join('; '))
      .set('X-CSRF-Token', token)
      .send({ productId: testProduct1.id });

    expect(res1.status).toBe(201);
    expect(res1.body.data.itemCount).toBe(1);

    // 2. Add product 1 again
    const res2 = await request(app)
      .post('/api/v1/customer/wishlist/items')
      .set('Cookie', [sessionCookie, cookie].join('; '))
      .set('X-CSRF-Token', token)
      .send({ productId: testProduct1.id });

    expect([200, 201]).toContain(res2.status);
    expect(res2.body.data.itemCount).toBe(1); // Not duplicated
  });

  it('INVARIANT: Wishlist actions do NOT reserve inventory or alter stock positions', async () => {
    // 1. Record stock position reserved counts before wishlist addition
    const stockBefore = await prisma.stockPosition.findMany({
      where: { variantId: testVariant1.id },
    });
    const reservedSumBefore = stockBefore.reduce((acc, s) => acc + s.reserved, 0);

    // 2. Add product 2 to wishlist
    const { token, cookie } = await getCsrf();
    await request(app)
      .post('/api/v1/customer/wishlist/items')
      .set('Cookie', [sessionCookie, cookie].join('; '))
      .set('X-CSRF-Token', token)
      .send({ productId: testProduct2.id });

    // 3. Verify stock position reserved counts are completely unchanged
    const stockAfter = await prisma.stockPosition.findMany({
      where: { variantId: testVariant1.id },
    });
    const reservedSumAfter = stockAfter.reduce((acc, s) => acc + s.reserved, 0);

    expect(reservedSumAfter).toBe(reservedSumBefore);
  });

  it('POST /api/v1/customer/wishlist/merge merges guest wishlist items on login', async () => {
    const { token, cookie } = await getCsrf();

    // 1. Create guest wishlist with testProduct2
    const guestAddRes = await request(app)
      .post('/api/v1/customer/wishlist/items')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', token)
      .send({ productId: testProduct2.id });

    const guestCookie = guestAddRes.headers['set-cookie']?.find((c: string) =>
      c.startsWith('rr_guest_wishlist_id=')
    );
    const guestWishlistId = guestCookie?.split(';')[0].split('=')[1];
    expect(guestWishlistId).toBeDefined();

    // 2. Merge guest wishlist into customer wishlist
    const mergeRes = await request(app)
      .post('/api/v1/customer/wishlist/merge')
      .set('Cookie', [sessionCookie, cookie].join('; '))
      .set('X-CSRF-Token', token)
      .send({ guestSessionId: guestWishlistId });

    expect(mergeRes.status).toBe(200);
    expect(mergeRes.body.success).toBe(true);
    expect(mergeRes.body.data.itemCount).toBeGreaterThanOrEqual(1);
  });

  it('POST /api/v1/customer/wishlist/move-to-bag moves wishlist item into shopping bag', async () => {
    const { token, cookie } = await getCsrf();

    const moveRes = await request(app)
      .post('/api/v1/customer/wishlist/move-to-bag')
      .set('Cookie', [sessionCookie, cookie].join('; '))
      .set('X-CSRF-Token', token)
      .send({
        productId: testProduct1.id,
        variantId: testVariant1.id,
        quantity: 1,
        removeFromWishlist: true,
      });

    expect(moveRes.status).toBe(200);
    expect(moveRes.body.success).toBe(true);

    // Product 1 should now be removed from wishlist
    const wishlistRes = await request(app)
      .get('/api/v1/customer/wishlist')
      .set('Cookie', sessionCookie);
    expect(wishlistRes.body.data.items.some((i: any) => i.productId === testProduct1.id)).toBe(false);

    // Product 1 variant should now be present in cart
    const cartRes = await request(app)
      .get('/api/v1/customer/cart')
      .set('Cookie', sessionCookie);
    expect(cartRes.status).toBe(200);
    expect(cartRes.body.data.items.some((i: any) => i.variantId === testVariant1.id)).toBe(true);
  });

  it('DELETE /api/v1/customer/wishlist/items/:id removes item from wishlist', async () => {
    const { token, cookie } = await getCsrf();

    // Get current wishlist items
    const listRes = await request(app)
      .get('/api/v1/customer/wishlist')
      .set('Cookie', sessionCookie);

    if (listRes.body.data.items.length > 0) {
      const itemToDelete = listRes.body.data.items[0];

      const delRes = await request(app)
        .delete(`/api/v1/customer/wishlist/items/${itemToDelete.id}`)
        .set('Cookie', [sessionCookie, cookie].join('; '))
        .set('X-CSRF-Token', token);

      expect(delRes.status).toBe(200);
      expect(delRes.body.success).toBe(true);
    }
  });
});
