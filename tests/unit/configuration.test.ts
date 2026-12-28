import { describe, it, expect } from 'vitest';
import { getEnvironmentConfig, PORTS, HOSTS, COOKIE_NAMES } from '@riverridge/configuration';

describe('Configuration Constants & Env Validator (@riverridge/configuration)', () => {
  it('exposes correct canonical port constants', () => {
    expect(PORTS.STOREFRONT).toBe(3000);
    expect(PORTS.WORKER_PORTAL).toBe(3001);
    expect(PORTS.API).toBe(5000);
    expect(PORTS.DATABASE).toBe(5433);
  });

  it('exposes correct interface binding constants', () => {
    expect(HOSTS.LOOPBACK).toBe('127.0.0.1');
    expect(HOSTS.ALL_INTERFACES).toBe('0.0.0.0');
  });

  it('exposes independent cookie identifiers', () => {
    expect(COOKIE_NAMES.CUSTOMER_SESSION).toBe('rr_cus_sid');
    expect(COOKIE_NAMES.WORKER_SESSION).toBe('rr_wrk_sid');
    expect(COOKIE_NAMES.CSRF_TOKEN).toBe('rr_csrf_token');
  });

  it('validates a correct environment configuration object', () => {
    const validEnv = {
      DATABASE_URL: 'postgresql://postgres:test_local_password@127.0.0.1:5433/riverridge_dev?schema=public',
      CUSTOMER_SESSION_SECRET: '12345678901234567890123456789012',
      WORKER_SESSION_SECRET: 'abcdefghijklmnopqrstuvwxyz123456',
      CSRF_SECRET: 'secret_csrf_token_value_32_chars_long',
      INTERNAL_API_SECRET: 'secret_internal_token_32_chars_min',
    };

    const config = getEnvironmentConfig(validEnv);
    expect(config.PORT).toBe(5000);
    expect(config.STOREFRONT_PORT).toBe(3000);
    expect(config.WORKER_PORT).toBe(3001);
    expect(config.API_HOST).toBe('127.0.0.1');
  });

  it('throws an error if secrets are missing or too short', () => {
    const invalidEnv = {
      DATABASE_URL: 'postgresql://localhost:5432/db',
      CUSTOMER_SESSION_SECRET: 'too_short', // < 32 chars
    };

    expect(() => getEnvironmentConfig(invalidEnv as any)).toThrow();
  });
});
