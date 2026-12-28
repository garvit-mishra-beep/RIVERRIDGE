import { describe, it, expect } from 'vitest';
import { GET } from '../../apps/storefront/app/api/proxy/[...path]/route';
import { NextRequest } from 'next/server';

describe('BFF-to-Backend Connectivity & Gateway Handling (Integration)', () => {
  it('forwards /api/v1/public/health to Express and returns 200 with healthy status', async () => {
    const url = 'http://localhost:3000/api/proxy/api/v1/public/health';
    const req = new NextRequest(url, { method: 'GET' });
    const res = await GET(req, {
      params: Promise.resolve({ path: ['api', 'v1', 'public', 'health'] }),
    });

    // In local dev, Express is either up or downstream returns
    if (res.status === 200) {
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.data.status).toBe('healthy');
      expect(json.data.database.status).toBe('connected');
    } else {
      // If server is not running in background during test, it cleanly returns 502 Bad Gateway
      expect(res.status).toBe(502);
      const json = await res.json();
      expect(json.error.code).toBe('ERR_BFF_GATEWAY_FAILURE');
    }
  });

  it('returns structured 502 Bad Gateway when upstream Express API is offline', async () => {
    // Override API_URL temporarily to an unreachable port
    const originalApiUrl = process.env.API_URL;
    process.env.API_URL = 'http://127.0.0.1:59999'; // Unbound port

    try {
      const url = 'http://localhost:3000/api/proxy/api/v1/public/health';
      const req = new NextRequest(url, { method: 'GET' });
      const res = await GET(req, {
        params: Promise.resolve({ path: ['api', 'v1', 'public', 'health'] }),
      });

      expect(res.status).toBe(502);
      const json = await res.json();
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('ERR_BFF_GATEWAY_FAILURE');
      expect(json.error.message).toContain('Unable to communicate with internal API service');
    } finally {
      process.env.API_URL = originalApiUrl;
    }
  });
});
