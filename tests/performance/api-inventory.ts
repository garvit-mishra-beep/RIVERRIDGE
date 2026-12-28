import { createApp } from '../../apps/api/src/app';

export interface DiscoveredEndpoint {
  method: string;
  path: string;
  module: string;
  audience: 'PUBLIC' | 'CUSTOMER' | 'WORKER';
  isMutation: boolean;
}

function normalizePath(p: string): string {
  return p.replace(/\/+/g, '/').replace(/\/$/, '') || '/';
}

function extractModule(fullPath: string): string {
  const parts = fullPath.split('/').filter(Boolean);
  // /api/v1/<audience>/<module>/...
  if (parts.length >= 4 && parts[0] === 'api' && parts[1] === 'v1') {
    return `${parts[2]}/${parts[3]}`;
  }
  return parts.join('/') || 'root';
}

function getAudience(fullPath: string): 'PUBLIC' | 'CUSTOMER' | 'WORKER' {
  if (fullPath.startsWith('/api/v1/worker')) return 'WORKER';
  if (fullPath.startsWith('/api/v1/customer')) return 'CUSTOMER';
  return 'PUBLIC';
}

function walkStack(stack: any[], prefix: string, out: DiscoveredEndpoint[]) {
  if (!Array.isArray(stack)) return;
  for (const layer of stack) {
    if (layer.route && layer.route.path) {
      const routePaths = Array.isArray(layer.route.path) ? layer.route.path : [layer.route.path];
      const methods = Object.keys(layer.route.methods || {}).filter((m) => layer.route.methods[m]);
      for (const rp of routePaths) {
        const fullPath = normalizePath(`${prefix}${rp === '/' ? '' : rp}`);
        for (const m of methods) {
          const method = m.toUpperCase();
          out.push({
            method,
            path: fullPath,
            module: extractModule(fullPath),
            audience: getAudience(fullPath),
            isMutation: method !== 'GET' && method !== 'HEAD',
          });
        }
      }
    } else if (layer.handle && Array.isArray(layer.handle.stack)) {
      const subPrefix = typeof layer.rawPath === 'string' ? layer.rawPath : typeof layer.path === 'string' ? layer.path : '';
      walkStack(layer.handle.stack, normalizePath(`${prefix}${subPrefix}`), out);
    }
  }
}

export function discoverAllEndpoints(): DiscoveredEndpoint[] {
  const app = createApp() as any;
  const router = app.router || app._router;
  const endpoints: DiscoveredEndpoint[] = [];
  if (router?.stack) {
    walkStack(router.stack, '', endpoints);
  }
  return endpoints;
}

if (require.main === module) {
  const all = discoverAllEndpoints();
  console.log(`Discovered ${all.length} registered Express endpoints:`);
  const byMod = new Map<string, number>();
  for (const ep of all) {
    byMod.set(ep.module, (byMod.get(ep.module) ?? 0) + 1);
  }
  for (const [mod, count] of [...byMod.entries()].sort()) {
    console.log(`  ${mod}: ${count}`);
  }
}
