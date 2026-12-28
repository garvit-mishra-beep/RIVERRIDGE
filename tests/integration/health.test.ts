import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../../apps/api/src/app';

describe('Central Express API Health Probe (Integration)', () => {
  const app = createApp();

  it('GET /api/v1/public/health returns 200 and healthy database status', async () => {
    const res = await request(app).get('/api/v1/public/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('healthy');
    expect(res.body.data.database.status).toBe('connected');
    expect(typeof res.body.data.database.latencyMs).toBe('number');
  });

  it('GET /api/v1/nonexistent returns 404 standard ApiErrorResponse', async () => {
    const res = await request(app).get('/api/v1/nonexistent');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('ERR_NOT_FOUND');
  });
});
