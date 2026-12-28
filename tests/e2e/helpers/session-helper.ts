import fs from 'node:fs';
import path from 'node:path';

// Ensure root .env variables (DB URL + HMAC secrets) are loaded for Playwright worker processes
const rootEnvPath = path.resolve(__dirname, '../../../.env');
if (fs.existsSync(rootEnvPath)) {
  const raw = fs.readFileSync(rootEnvPath, 'utf8');
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) {
      const k = trimmed.slice(0, eq).trim();
      let v = trimmed.slice(eq + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

import type { BrowserContext } from '@playwright/test';
import { COOKIE_NAMES } from '@riverridge/configuration';
import { prisma } from '../../../apps/api/src/lib/prisma';
import { createCustomerSession, createWorkerSession } from '../../../apps/api/src/lib/session';

/**
 * Injects a genuine HMAC-signed, PostgreSQL-backed worker session cookie into a Playwright BrowserContext.
 * Used by functional/performance specs to bypass repetitive UI login forms without bypassing or
 * weakening authRateLimiter (dedicated auth specs still exercise POST /auth/login directly).
 */
export async function injectWorkerSession(
  context: BrowserContext,
  employeeCode = 'EMP-001'
): Promise<{ workerId: string; sessionToken: string }> {
  const worker = await prisma.worker.findUniqueOrThrow({ where: { employeeCode } });
  const sess = await createWorkerSession(worker.id, '127.0.0.1', 'PlaywrightSessionHelper/1.0');
  await context.addCookies([
    {
      name: COOKIE_NAMES.WORKER_SESSION,
      value: sess.signedCookie,
      domain: '127.0.0.1',
      path: '/',
      httpOnly: true,
      sameSite: 'Lax',
    },
    {
      name: COOKIE_NAMES.WORKER_SESSION,
      value: sess.signedCookie,
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      sameSite: 'Lax',
    },
  ]);
  return { workerId: worker.id, sessionToken: sess.token };
}

/**
 * Injects a genuine HMAC-signed, PostgreSQL-backed customer session cookie into a Playwright BrowserContext.
 */
export async function injectCustomerSession(
  context: BrowserContext,
  email = 'arjun.sharma@example.com'
): Promise<{ customerId: string; sessionToken: string }> {
  const customer = await prisma.customer.findUniqueOrThrow({ where: { email } });
  const sess = await createCustomerSession(customer.id, '127.0.0.1', 'PlaywrightSessionHelper/1.0');
  await context.addCookies([
    {
      name: COOKIE_NAMES.CUSTOMER_SESSION,
      value: sess.signedCookie,
      domain: '127.0.0.1',
      path: '/',
      httpOnly: true,
      sameSite: 'Lax',
    },
    {
      name: COOKIE_NAMES.CUSTOMER_SESSION,
      value: sess.signedCookie,
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      sameSite: 'Lax',
    },
  ]);
  return { customerId: customer.id, sessionToken: sess.token };
}
