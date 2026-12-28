import { describe, it, expect, vi } from 'vitest';
import { GET, POST, PATCH, DELETE } from '../../apps/storefront/app/api/proxy/[...path]/route';
import { NextRequest, NextResponse } from 'next/server';

describe('BFF Route Registry & Header Filtering (Unit)', () => {
  async function callProxy(method: string, pathSegments: string[], headers: Record<string, string> = {}, body?: any): Promise<NextResponse> {
    const url = `http://localhost:3000/api/proxy/${pathSegments.join('/')}`;
    const req = new NextRequest(url, {
      method,
      headers: {
        'content-type': 'application/json',
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    const context = { params: Promise.resolve({ path: pathSegments }) };
    if (method === 'POST') return POST(req, context);
    if (method === 'PATCH') return PATCH(req, context);
    if (method === 'DELETE') return DELETE(req, context);
    return GET(req, context);
  }

  describe('Route Pattern Matching', () => {
    it('accepts public catalog listing route (GET /api/v1/public/catalog/products)', async () => {
      // Expect either forward attempt or route recognition (not ERR_ROUTE_NOT_ALLOWLISTED)
      const res = await callProxy('GET', ['api', 'v1', 'public', 'catalog', 'products']);
      const json = await res.json().catch(() => ({}));
      expect(json.error?.code).not.toBe('ERR_ROUTE_NOT_ALLOWLISTED');
    });

    it('accepts public catalog product slug route (GET /api/v1/public/catalog/products/oxford-shirt-white)', async () => {
      const res = await callProxy('GET', ['api', 'v1', 'public', 'catalog', 'products', 'oxford-shirt-white']);
      const json = await res.json().catch(() => ({}));
      expect(json.error?.code).not.toBe('ERR_ROUTE_NOT_ALLOWLISTED');
    });

    it('accepts customer cart items route (POST /api/v1/customer/cart/items)', async () => {
      const res = await callProxy('POST', ['api', 'v1', 'customer', 'cart', 'items'], {}, { variantId: 'uuid-1', quantity: 1 });
      const json = await res.json().catch(() => ({}));
      expect(json.error?.code).not.toBe('ERR_ROUTE_NOT_ALLOWLISTED');
    });

    it('accepts customer addresses route (GET /api/v1/customer/addresses)', async () => {
      const res = await callProxy('GET', ['api', 'v1', 'customer', 'addresses']);
      const json = await res.json().catch(() => ({}));
      expect(json.error?.code).not.toBe('ERR_ROUTE_NOT_ALLOWLISTED');
    });

    it('accepts customer orders cancellation route (POST /api/v1/customer/orders/order-123/cancel)', async () => {
      const res = await callProxy('POST', ['api', 'v1', 'customer', 'orders', 'order-123', 'cancel']);
      const json = await res.json().catch(() => ({}));
      expect(json.error?.code).not.toBe('ERR_ROUTE_NOT_ALLOWLISTED');
    });

    it('strictly rejects non-allowlisted customer subpaths', async () => {
      const res = await callProxy('GET', ['api', 'v1', 'customer', 'internal-dump']);
      expect(res.status).toBe(403);
      const json = await res.json();
      expect(json.error.code).toBe('ERR_ROUTE_NOT_ALLOWLISTED');
    });
  });

  describe('Header and Cookie Filtering', () => {
    it('strips worker session cookie (rr_wrk_sid) when submitted by client', async () => {
      const originalFetch = global.fetch;
      let interceptedHeaders: Headers | null = null;

      // Mock global fetch to spy on forwarded headers
      global.fetch = vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
        interceptedHeaders = new Headers(init?.headers);
        return new Response(JSON.stringify({ success: true, data: 'mocked' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }) as any;

      try {
        const url = 'http://localhost:3000/api/proxy/api/v1/public/health';
        const req = new NextRequest(url, {
          method: 'GET',
          headers: {
            cookie: 'rr_cus_sid=valid-cust-123; rr_wrk_sid=stolen-worker-456',
          },
        });

        const res = await GET(req, { params: Promise.resolve({ path: ['api', 'v1', 'public', 'health'] }) });
        expect(res.status).toBe(200);

        // Verify that the proxy forwarded rr_cus_sid and stripped rr_wrk_sid
        const forwardedCookie = interceptedHeaders?.get('cookie') || '';
        expect(forwardedCookie).toContain('rr_cus_sid=valid-cust-123');
        expect(forwardedCookie).not.toContain('rr_wrk_sid');
      } finally {
        global.fetch = originalFetch;
      }
    });
  });
});
