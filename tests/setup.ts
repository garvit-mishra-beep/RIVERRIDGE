import fs from 'node:fs';
import path from 'node:path';

// Parse root .env file natively without external dependencies
const envPath = path.resolve(__dirname, '../.env');
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, 'utf-8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx > 0) {
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

// Force test environment and enforce isolated test database (AUTH-009)
process.env.NODE_ENV = 'test';
if (process.env.DATABASE_URL) {
  process.env.DATABASE_URL = process.env.DATABASE_URL.replace('/riverridge_dev', '/riverridge_test');
} else if (process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
} else {
  throw new Error('DATABASE_URL (via .env) or TEST_DATABASE_URL is required for test execution.');
}

if (process.env.DATABASE_URL.includes('riverridge_dev')) {
  throw new Error('[SAFETY ABORT] Automated tests are strictly prohibited from targeting riverridge_dev.');
}
