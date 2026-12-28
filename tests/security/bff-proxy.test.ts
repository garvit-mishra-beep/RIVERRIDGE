import { describe, it, expect } from 'vitest';
import { GET, POST, DELETE } from '../../apps/storefront/app/api/proxy/[...path]/route';
import { NextRequest, NextResponse } from 'next/server';

describe('Storefront BFF Proxy Security (Security Barrier 2 & REM-001)', () => {
  function createProxyRequest(pathSegments: string[], method = 'GET', body?: any) {
    const url = `http://localhost:3000/api/proxy/${pathSegments.join('/')}`;
    const req = new NextRequest(url, {
      method,
      headers: {
        'content-type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { req, params: { path: pathSegments } };
  }

  async function invokeHandler(method: string, req: NextRequest, params: { path: string[] }): Promise<NextResponse> {
    if (method === 'POST') return POST(req, { params });
    if (method === 'DELETE') return DELETE(req, { params });
    return GET(req, { params });
  }

  it('rejects path traversal attempts with 400 Bad Request', async () => {
    const { req, params } = createProxyRequest(['..', 'etc', 'passwd']);
    const res = await invokeHandler('GET', req, params);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error.code).toBe('ERR_INVALID_PATH');
  });

  it('unconditionally blocks worker routes with 403 Forbidden', async () => {
    const { req, params } = createProxyRequest(['api', 'v1', 'worker', 'dashboard', 'overview']);
    const res = await invokeHandler('GET', req, params);
    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.error.code).toBe('ERR_FORBIDDEN_INGRESS');
  });

  it('unconditionally blocks admin routes with 403 Forbidden', async () => {
    const { req, params } = createProxyRequest(['api', 'v1', 'admin', 'demo-reset'], 'POST');
    const res = await invokeHandler('POST', req, params);
    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.error.code).toBe('ERR_FORBIDDEN_INGRESS');
  });

  it('rejects un-allowlisted public/customer routes (deny-by-default)', async () => {
    const { req, params } = createProxyRequest(['api', 'v1', 'unknown', 'endpoint']);
    const res = await invokeHandler('GET', req, params);
    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.error.code).toBe('ERR_ROUTE_NOT_ALLOWLISTED');
  });

  it('rejects method mismatch on allowlisted routes', async () => {
    // Health is GET only
    const { req, params } = createProxyRequest(['api', 'v1', 'public', 'health'], 'DELETE');
    const res = await invokeHandler('DELETE', req, params);
    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.error.code).toBe('ERR_ROUTE_NOT_ALLOWLISTED');
  });
});

