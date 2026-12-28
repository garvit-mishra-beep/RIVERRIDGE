export async function workerInventoryFetch<T>(
  path: string,
  options: RequestInit & { csrfToken?: string | null } = {}
): Promise<T> {
  const { csrfToken, headers, ...rest } = options;
  const method = (rest.method || 'GET').toUpperCase();
  const isMutation = !['GET', 'HEAD', 'OPTIONS'].includes(method);

  const mergedHeaders: Record<string, string> = {
    ...(headers as Record<string, string>),
  };

  if (rest.body && !(rest.body instanceof FormData) && !mergedHeaders['Content-Type']) {
    mergedHeaders['Content-Type'] = 'application/json';
  }

  if (isMutation && csrfToken) {
    mergedHeaders['x-csrf-token'] = csrfToken;
  }

  const res = await fetch(`/api/proxy${path}`, {
    ...rest,
    headers: mergedHeaders,
    credentials: 'include',
  });

  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    const message = json?.error?.message || json?.message || `Request failed (${res.status})`;
    const code = json?.error?.code || 'ERR_REQUEST_FAILED';
    const err = new Error(message) as Error & { code?: string; status?: number };
    err.code = code;
    err.status = res.status;
    throw err;
  }

  return json.data as T;
}

export function hasPerm(
  permissions: string[],
  roles: Array<string | { id: string; name: string }>,
  perm: string
): boolean {
  if (roles.some((r) => (typeof r === 'string' ? r === 'OWNER' : r.name === 'OWNER'))) return true;
  return permissions.includes(perm);
}

export function getStatusBadgeClass(status: string): string {
  switch (status) {
    case 'COMPLETED':
    case 'APPROVED':
    case 'APPLIED':
    case 'ACTIVE':
      return 'bg-[#1D5E3A]/10 text-[#1D5E3A] border-[#1D5E3A]/30';
    case 'IN_TRANSIT':
    case 'DISPATCHED':
    case 'IN_PROGRESS':
    case 'SUBMITTED':
    case 'REQUESTED':
    case 'PENDING_APPROVAL':
    case 'PENDING':
      return 'bg-[#B45309]/10 text-[#B45309] border-[#B45309]/30';
    case 'DISCREPANCY':
    case 'REJECTED':
    case 'CANCELLED':
    case 'REVERSED':
      return 'bg-[#7A1C30]/10 text-[#7A1C30] border-[#7A1C30]/30';
    default:
      return 'bg-[#141414]/5 text-[#141414] border-[#E5E0D8]';
  }
}
