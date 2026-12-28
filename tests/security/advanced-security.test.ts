import { describe, it, expect } from 'vitest';
import { GET, POST } from '../../apps/storefront/app/api/proxy/[...path]/route';
import { NextRequest } from 'next/server';

describe('Advanced Security & Boundary Enforcement (Security Tests)', () => {
  function createReq(method: string, pathSegments: string[], headers: Record<string, string> = {}, body?: any) {
    const url = `http://localhost:3000/api/proxy/${pathSegments.join('/')}`;
    return new NextRequest(url, {
      method,
      headers: {
        'content-type': 'application/json',
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  describe('Encoded & Double-Encoded Path Traversal', () => {
    it('rejects double-encoded dot-dot traversal (%252e%252e)', async () => {
      const req = createReq('GET', ['%252e%252e', 'api', 'v1', 'worker', 'overview']);
      const res = await GET(req, { params: Promise.resolve({ path: ['%252e%252e', 'api', 'v1', 'worker', 'overview'] }) });
      // The proxy checks for .. or encoded traversal and blocks with 400 or 403
      expect([400, 403]).toContain(res.status);
    });

    it('rejects backslash path traversal (\\..\\)', async () => {
      const req = createReq('GET', ['..\\api\\v1\\worker']);
      const res = await GET(req, { params: Promise.resolve({ path: ['..\\api\\v1\\worker'] }) });
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error.code).toBe('ERR_INVALID_PATH');
    });

    it('rejects null byte injection (%00)', async () => {
      const req = createReq('GET', ['api', 'v1', 'public\0', 'health']);
      const res = await GET(req, { params: Promise.resolve({ path: ['api', 'v1', 'public\0', 'health'] }) });
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error.code).toBe('ERR_INVALID_PATH');
    });
  });

  describe('Payload Size Enforcement', () => {
    it('rejects oversized JSON payloads (> 1MB) with 413 Payload Too Large', async () => {
      const req = createReq(
        'POST',
        ['api', 'v1', 'customer', 'checkout', 'submit'],
        { 'content-length': (2 * 1024 * 1024).toString() }, // 2MB declared
        { data: 'x'.repeat(100) }
      );
      const res = await POST(req, {
        params: Promise.resolve({ path: ['api', 'v1', 'customer', 'checkout', 'submit'] }),
      });
      expect(res.status).toBe(413);
      const json = await res.json();
      expect(json.error.code).toBe('ERR_PAYLOAD_TOO_LARGE');
    });

    it('allows 2MB payloads on photo return endpoint (< 5MB limit)', async () => {
      // 2MB is allowed on returns (max 5MB)
      const req = createReq(
        'POST',
        ['api', 'v1', 'customer', 'orders', 'order-123', 'returns'],
        { 'content-length': (2 * 1024 * 1024).toString() },
        { defectEvidence: 'data' }
      );
      const res = await POST(req, {
        params: Promise.resolve({ path: ['api', 'v1', 'customer', 'orders', 'order-123', 'returns'] }),
      });
      // Should not be rejected with 413 (may be 502 upstream in test mock)
      expect(res.status).not.toBe(413);
    });
  });

  describe('Secret & Internal Data Exposure Checks', () => {
    it('error responses never expose database credentials or secrets', async () => {
      const req = createReq('GET', ['api', 'v1', 'nonexistent']);
      const res = await GET(req, { params: Promise.resolve({ path: ['api', 'v1', 'nonexistent'] }) });
      const text = await res.text();
      expect(text).not.toContain('CUSTOMER_SESSION_SECRET');
      expect(text).not.toContain('WORKER_SESSION_SECRET');
      expect(text).not.toContain('DATABASE_URL');
      expect(text).not.toContain('postgres:');
    });
  });
});
