import '../setup';
import request from 'supertest';
import { createApp } from '../../apps/api/src/app';
import { prisma } from '../../apps/api/src/lib/prisma';
import { closeDbPool } from '../../apps/api/src/lib/db';
import { COOKIE_NAMES } from '@riverridge/configuration';
import { getPersonaPlaintextPassword } from '../../apps/api/src/lib/credentials';

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Number(sorted[idx].toFixed(2));
}

async function main() {
  const app = createApp();
  const csrfRes = await request(app).get('/api/v1/public/csrf-token');
  const csrfToken = csrfRes.body.data.csrfToken as string;
  const csrfCookie = csrfRes.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.CSRF_TOKEN}=`))?.split(';')[0] || '';

  const ownerRes = await request(app)
    .post('/api/v1/worker/auth/login')
    .set('Cookie', csrfCookie)
    .set('X-CSRF-Token', csrfToken)
    .send({ identifier: 'EMP-001', password: getPersonaPlaintextPassword('OWNER') });
  const ownerCookie = ownerRes.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.WORKER_SESSION}=`))?.split(';')[0] || '';

  const scenarios = [
    { name: 'Public Products', url: '/api/v1/public/products', cookie: '' },
    { name: 'Worker Dashboard Summary', url: '/api/v1/worker/dashboard/summary', cookie: ownerCookie },
    { name: 'Worker Inventory Stock', url: '/api/v1/worker/inventory/stock', cookie: ownerCookie },
    { name: 'Worker Audit Logs', url: '/api/v1/worker/audit/logs', cookie: ownerCookie },
  ];

  for (const concurrency of [1, 5, 10, 25]) {
    const latencies: number[] = [];
    let errors = 0;
    const t0 = performance.now();

    await Promise.all(
      Array.from({ length: concurrency }, async (_, idx) => {
        for (let iter = 0; iter < 4; iter++) {
          const target = scenarios[(idx + iter) % scenarios.length];
          const s0 = performance.now();
          const req = request(app).get(target.url);
          if (target.cookie) req.set('Cookie', target.cookie);
          const res = await req;
          latencies.push(performance.now() - s0);
          if (res.status >= 400) errors++;
        }
      })
    );

    const totalMs = performance.now() - t0;
    latencies.sort((a, b) => a - b);
    const rps = Number(((latencies.length / totalMs) * 1000).toFixed(1));
    console.log(
      `CONCURRENCY=${concurrency} | requests=${latencies.length} | errors=${errors} | rps=${rps} | p50=${percentile(latencies, 50)}ms | p95=${percentile(latencies, 95)}ms | max=${percentile(latencies, 100)}ms`
    );
  }

  await prisma.$disconnect();
  await closeDbPool();
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  await closeDbPool();
  process.exit(1);
});
