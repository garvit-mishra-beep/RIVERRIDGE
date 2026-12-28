import { describe, it, expect, vi } from 'vitest';
import { loopbackIngressGuard } from '../../apps/api/src/middleware/ingress';
import { Request, Response, NextFunction } from 'express';

describe('Ingress Loopback Guard (Security Barrier 3)', () => {
  function createMockContext(path: string, remoteIp: string) {
    const req = {
      path,
      socket: { remoteAddress: remoteIp },
      headers: { 'x-request-id': 'req-test-123' },
    } as unknown as Request;

    const res = {
      statusCode: 200,
      jsonPayload: null as any,
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      json(payload: any) {
        this.jsonPayload = payload;
        return this;
      },
    } as unknown as Response;

    const next = vi.fn() as NextFunction;

    return { req, res, next };
  }

  it('permits non-worker public routes from any IP', () => {
    const { req, res, next } = createMockContext('/api/v1/public/health', '192.168.1.105');
    loopbackIngressGuard(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  it('permits customer routes from any IP (forwarded by BFF)', () => {
    const { req, res, next } = createMockContext('/api/v1/customer/cart', '192.168.1.105');
    loopbackIngressGuard(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  it('permits worker routes originating from IPv4 loopback (127.0.0.1)', () => {
    const { req, res, next } = createMockContext('/api/v1/worker/dashboard/overview', '127.0.0.1');
    loopbackIngressGuard(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  it('permits worker routes originating from IPv6 loopback (::1)', () => {
    const { req, res, next } = createMockContext('/api/v1/worker/orders', '::1');
    loopbackIngressGuard(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  it('permits worker routes originating from IPv4-mapped IPv6 loopback (::ffff:127.0.0.1)', () => {
    const { req, res, next } = createMockContext('/api/v1/worker/inventory/allocations', '::ffff:127.0.0.1');
    loopbackIngressGuard(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  it('strictly rejects worker routes originating from external LAN IPs (192.168.1.50)', () => {
    const { req, res, next } = createMockContext('/api/v1/worker/dashboard/overview', '192.168.1.50');
    loopbackIngressGuard(req, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(403);
    expect((res as any).jsonPayload.error.code).toBe('ERR_FORBIDDEN_INGRESS');
  });

  it('strictly rejects admin routes originating from external LAN IPs', () => {
    const { req, res, next } = createMockContext('/api/v1/admin/demo-reset', '10.0.0.45');
    loopbackIngressGuard(req, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(403);
  });
});
