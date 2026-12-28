import { AsyncLocalStorage } from 'node:async_hooks';
import pg from 'pg';

export interface DbTraceContext {
  queryCount: number;
  dbTimeMs: number;
}

const traceStorage = new AsyncLocalStorage<DbTraceContext>();
let installed = false;

export function installDbTracer(): void {
  if (installed) return;
  installed = true;

  const origClientQuery = pg.Client.prototype.query as (...args: any[]) => any;
  (pg.Client.prototype as any).query = function patchedClientQuery(...args: any[]) {
    const store = traceStorage.getStore();
    if (!store) {
      return origClientQuery.apply(this, args);
    }

    const t0 = performance.now();
    store.queryCount += 1;

    // Handle callback form if last arg is a function
    const lastIdx = args.length - 1;
    if (lastIdx >= 0 && typeof args[lastIdx] === 'function') {
      const origCb = args[lastIdx];
      args[lastIdx] = function wrappedCb(...cbArgs: any[]) {
        store.dbTimeMs += performance.now() - t0;
        return origCb.apply(this, cbArgs);
      };
      return origClientQuery.apply(this, args);
    }

    const res = origClientQuery.apply(this, args);
    if (res && typeof res.then === 'function') {
      return res.then(
        (val: any) => {
          store.dbTimeMs += performance.now() - t0;
          return val;
        },
        (err: any) => {
          store.dbTimeMs += performance.now() - t0;
          throw err;
        }
      );
    }
    store.dbTimeMs += performance.now() - t0;
    return res;
  };
}

export async function withDbTrace<T>(fn: () => Promise<T>): Promise<{ result: T; queryCount: number; dbTimeMs: number }> {
  installDbTracer();
  const ctx: DbTraceContext = { queryCount: 0, dbTimeMs: 0 };
  const result = await traceStorage.run(ctx, fn);
  return {
    result,
    queryCount: ctx.queryCount,
    dbTimeMs: Number(ctx.dbTimeMs.toFixed(2)),
  };
}
