import { test, expect } from '@playwright/test';

test.describe('Security Boundary & BFF Proxy Ingress (E2E)', () => {
  test('public health endpoint succeeds via Storefront BFF Proxy', async ({ request }) => {
    const response = await request.get('http://localhost:3000/api/proxy/api/v1/public/health');
    expect(response.status()).toBe(200);

    const json = await response.json();
    expect(json.success).toBe(true);
    expect(json.data.status).toBe('healthy');
    expect(json.data.database.status).toBe('connected');
  });

  test('worker dashboard route is strictly BLOCKED through Storefront BFF Proxy (403)', async ({ request }) => {
    const response = await request.get('http://localhost:3000/api/proxy/api/v1/worker/dashboard/overview');
    expect(response.status()).toBe(403);

    const json = await response.json();
    expect(json.success).toBe(false);
    expect(json.error.code).toBe('ERR_FORBIDDEN_INGRESS');
  });

  test('admin reset route is strictly BLOCKED through Storefront BFF Proxy (403)', async ({ request }) => {
    const response = await request.post('http://localhost:3000/api/proxy/api/v1/admin/demo-reset');
    expect(response.status()).toBe(403);

    const json = await response.json();
    expect(json.success).toBe(false);
    expect(json.error.code).toBe('ERR_FORBIDDEN_INGRESS');
  });

  test('path traversal attempts are safely rejected with 400 Bad Request or 403 Forbidden', async ({ request }) => {
    // 1. Encoded path traversal (%2e%2e)
    const encodedResponse = await request.get('http://localhost:3000/api/proxy/api/v1/customer/%2e%2e/orders');
    expect([400, 403]).toContain(encodedResponse.status());
    const encodedJson = await encodedResponse.json();
    expect(encodedJson.success).toBe(false);

    // 2. Traversal attempting to reach forbidden worker domain
    const workerTraverseResponse = await request.get('http://localhost:3000/api/proxy/api/v1/customer/../../worker');
    expect([400, 403]).toContain(workerTraverseResponse.status());
    const workerJson = await workerTraverseResponse.json();
    expect(workerJson.success).toBe(false);
  });
});
