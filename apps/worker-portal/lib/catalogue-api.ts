export async function workerCatalogueFetch<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    formData?: FormData;
    csrfToken?: string;
  } = {}
): Promise<{ data: T; pagination?: any }> {
  const method = (options.method || 'GET').toUpperCase();
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  let csrf = options.csrfToken;
  if (method !== 'GET' && !csrf) {
    const csrfRes = await fetch('/api/proxy/api/v1/public/csrf-token', { cache: 'no-store' });
    const csrfJson = await csrfRes.json().catch(() => null);
    csrf = csrfJson?.data?.csrfToken || '';
  }
  if (csrf && method !== 'GET') {
    headers['X-CSRF-Token'] = csrf;
  }

  let fetchBody: BodyInit | undefined;
  if (options.formData) {
    fetchBody = options.formData;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    fetchBody = JSON.stringify(options.body);
  }

  const res = await fetch(`/api/proxy/api/v1/worker/catalogue${path}`, {
    method,
    headers,
    body: fetchBody,
    cache: 'no-store',
  });

  const json = await res.json().catch(() => ({
    success: false,
    error: { code: 'ERR_PARSE', message: `Unexpected response (${res.status})` },
  }));

  if (!res.ok || !json.success) {
    const err = new Error(json?.error?.message || `Request failed (${res.status})`);
    (err as any).status = res.status;
    (err as any).code = json?.error?.code || 'ERR_API';
    (err as any).details = json?.error?.details;
    throw err;
  }

  return {
    data: json.data as T,
    pagination: json.meta?.pagination,
  };
}

export function getProductStatusBadgeClass(status: string): string {
  switch (status) {
    case 'PUBLISHED':
      return 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]';
    case 'PENDING_APPROVAL':
      return 'bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]';
    case 'UNPUBLISHED':
      return 'bg-[#FEF2F2] text-[#7A1C30] border border-[#FECACA]';
    case 'ARCHIVED':
      return 'bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1]';
    case 'DRAFT':
    default:
      return 'bg-[#F5F2ED] text-[#141414] border border-[#D6CFC4]';
  }
}

export function hasPerm(permissions: string[], roles: Array<{ name: string }>, code: string): boolean {
  if (roles.some((r) => r.name === 'OWNER')) return true;
  return permissions.includes(code);
}
