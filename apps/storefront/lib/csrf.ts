/**
 * Client-side CSRF token retrieval helper.
 * Reads rr_csrf_token cookie if available, or fetches from public endpoint.
 */
export async function getCsrfToken(): Promise<string> {
  if (typeof document !== 'undefined') {
    const match = document.cookie.match(/(?:^|;\s*)rr_csrf_token=([^;]+)/);
    if (match && match[1]) {
      return decodeURIComponent(match[1]);
    }
  }

  try {
    const res = await fetch('/api/proxy/api/v1/public/csrf-token');
    const data = await res.json();
    const token = data?.data?.csrfToken || '';
    if (token && typeof document !== 'undefined') {
      document.cookie = `rr_csrf_token=${encodeURIComponent(token)}; path=/; SameSite=Lax`;
    }
    return token;
  } catch {
    return '';
  }
}
