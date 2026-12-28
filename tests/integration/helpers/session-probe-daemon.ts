import '../../setup';
import readline from 'node:readline';
import { prisma } from '../../../apps/api/src/lib/prisma';
import { closeDbPool } from '../../../apps/api/src/lib/db';
import { validateSession } from '../../../apps/api/src/lib/session';

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on('line', async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    const req = JSON.parse(trimmed) as {
      id: number;
      action: 'validate' | 'exit';
      cookie?: string;
      audience?: 'WORKER' | 'CUSTOMER';
    };

    if (req.action === 'exit') {
      await closeDbPool();
      await prisma.$disconnect();
      process.stdout.write(`${JSON.stringify({ id: req.id, ok: true })}\n`);
      process.exit(0);
    }

    const res = await validateSession(req.cookie, req.audience || 'WORKER');
    process.stdout.write(
      `${JSON.stringify({
        id: req.id,
        ok: true,
        valid: Boolean(res),
        workerId: res?.worker?.id ?? null,
        permissions: res?.worker?.permissions ?? [],
        roles: res?.worker?.roles?.map((r) => r.id) ?? [],
        customerId: res?.customer?.id ?? null,
      })}\n`
    );
  } catch (err) {
    process.stdout.write(
      `${JSON.stringify({ id: -1, ok: false, error: (err as Error).message })}\n`
    );
  }
});

process.stdout.write(`${JSON.stringify({ ready: true, pid: process.pid })}\n`);
