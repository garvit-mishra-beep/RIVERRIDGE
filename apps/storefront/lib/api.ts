import type {
  ApiResponse,
  PublicCategory,
  PublicProductListItem,
  PublicProductDetail,
  PublicCollection,
  PublicFilterOptions,
  PublicAvailabilityResponse,
  SearchSuggestionItem,
  PublicSizeGuide,
} from '@riverridge/shared-types';

const isServer = typeof window === 'undefined';
const API_BASE_URL = process.env.API_URL || 'http://127.0.0.1:5000';

function isConnectionRefused(error: unknown): boolean {
  const err = error as { code?: string; cause?: { code?: string } };
  return err?.code === 'ECONNREFUSED' || err?.cause?.code === 'ECONNREFUSED';
}

async function fetchWithWarmupRetry(url: string, options: RequestInit = {}): Promise<Response> {
  const maxAttempts = isServer ? 4 : 1;
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fetch(url, {
        ...options,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'Riverridge-Storefront',
          ...(options.headers || {}),
        },
        cache: 'no-store',
      });
    } catch (error) {
      lastError = error;
      if (attempt < maxAttempts && isConnectionRefused(error)) {
        await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

async function fetchApi<T>(endpoint: string, options: RequestInit = {}): Promise<T | null> {
  const url = isServer
    ? `${API_BASE_URL}${endpoint}`
    : `/api/proxy${endpoint}`;

  try {
    const res = await fetchWithWarmupRetry(url, options);

    if (!res.ok) {
      console.warn(`[Storefront API] Request to ${url} failed with status ${res.status}`);
      return null;
    }

    const json = (await res.json()) as ApiResponse<T>;
    return json.success ? json.data : null;
  } catch (error) {
    console.warn(`[Storefront API] Network error accessing ${url}:`, error);
    return null;
  }
}

export async function getCategories(): Promise<PublicCategory[]> {
  const data = await fetchApi<PublicCategory[]>('/api/v1/public/categories');
  return data || [];
}

export async function getFeaturedProducts(limit: number = 4): Promise<PublicProductListItem[]> {
  const data = await fetchApi<PublicProductListItem[]>(`/api/v1/public/products/featured?limit=${limit}`);
  return data || [];
}

export async function getNewInProducts(limit: number = 8): Promise<PublicProductListItem[]> {
  const data = await fetchApi<PublicProductListItem[]>(`/api/v1/public/products/new-in?limit=${limit}`);
  return data || [];
}

export interface ProductListParams {
  category?: string;
  collection?: string;
  color?: string;
  size?: string;
  fit?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: string;
  page?: number;
  limit?: number;
}

export async function getProducts(params: ProductListParams = {}): Promise<{
  products: PublicProductListItem[];
  totalItems: number;
  totalPages: number;
  page: number;
}> {
  const searchParams = new URLSearchParams();
  if (params.category) searchParams.set('category', params.category);
  if (params.collection) searchParams.set('collection', params.collection);
  if (params.color) searchParams.set('color', params.color);
  if (params.size) searchParams.set('size', params.size);
  if (params.fit) searchParams.set('fit', params.fit);
  if (params.minPrice) searchParams.set('minPrice', params.minPrice.toString());
  if (params.maxPrice) searchParams.set('maxPrice', params.maxPrice.toString());
  if (params.sort) searchParams.set('sort', params.sort);
  if (params.page) searchParams.set('page', params.page.toString());
  if (params.limit) searchParams.set('limit', params.limit.toString());

  const queryStr = searchParams.toString();
  const endpoint = `/api/v1/public/products${queryStr ? `?${queryStr}` : ''}`;

  const url = isServer ? `${API_BASE_URL}${endpoint}` : `/api/proxy${endpoint}`;

  try {
    const res = await fetchWithWarmupRetry(url);

    if (!res.ok) {
      return { products: [], totalItems: 0, totalPages: 1, page: 1 };
    }

    const json = (await res.json()) as ApiResponse<PublicProductListItem[]>;
    if (json.success) {
      return {
        products: json.data,
        totalItems: json.meta?.pagination?.totalItems || json.data.length,
        totalPages: json.meta?.pagination?.totalPages || 1,
        page: json.meta?.pagination?.page || 1,
      };
    }
  } catch (err) {
    console.warn(`[Storefront API] Error fetching product list:`, err);
  }

  return { products: [], totalItems: 0, totalPages: 1, page: 1 };
}

export async function getProductBySlug(slug: string): Promise<PublicProductDetail | null> {
  return fetchApi<PublicProductDetail>(`/api/v1/public/products/${slug}`);
}

export async function getCollections(): Promise<PublicCollection[]> {
  const data = await fetchApi<PublicCollection[]>('/api/v1/public/collections');
  return data || [];
}

export async function getCollectionBySlug(
  slug: string
): Promise<{ collection: PublicCollection; products: PublicProductListItem[] } | null> {
  return fetchApi<{ collection: PublicCollection; products: PublicProductListItem[] }>(
    `/api/v1/public/collections/${slug}`
  );
}

export async function searchProducts(
  query: string,
  params: ProductListParams = {}
): Promise<{
  products: PublicProductListItem[];
  totalItems: number;
  totalPages: number;
  page: number;
}> {
  const searchParams = new URLSearchParams();
  searchParams.set('q', query);
  if (params.category) searchParams.set('category', params.category);
  if (params.color) searchParams.set('color', params.color);
  if (params.size) searchParams.set('size', params.size);
  if (params.sort) searchParams.set('sort', params.sort);
  if (params.page) searchParams.set('page', params.page.toString());
  if (params.limit) searchParams.set('limit', params.limit.toString());

  const endpoint = `/api/v1/public/search?${searchParams.toString()}`;
  const url = isServer ? `${API_BASE_URL}${endpoint}` : `/api/proxy${endpoint}`;

  try {
    const res = await fetchWithWarmupRetry(url);

    if (!res.ok) {
      return { products: [], totalItems: 0, totalPages: 1, page: 1 };
    }

    const json = (await res.json()) as ApiResponse<PublicProductListItem[]>;
    if (json.success) {
      return {
        products: json.data,
        totalItems: json.meta?.pagination?.totalItems || json.data.length,
        totalPages: json.meta?.pagination?.totalPages || 1,
        page: json.meta?.pagination?.page || 1,
      };
    }
  } catch (err) {
    console.warn(`[Storefront API] Error searching products:`, err);
  }

  return { products: [], totalItems: 0, totalPages: 1, page: 1 };
}

export async function getSearchSuggestions(query: string): Promise<SearchSuggestionItem[]> {
  const data = await fetchApi<SearchSuggestionItem[]>(
    `/api/v1/public/search/suggestions?q=${encodeURIComponent(query)}`
  );
  return data || [];
}

export async function getFilterOptions(categorySlug?: string): Promise<PublicFilterOptions | null> {
  const endpoint = categorySlug
    ? `/api/v1/public/filters?category=${encodeURIComponent(categorySlug)}`
    : '/api/v1/public/filters';
  return fetchApi<PublicFilterOptions>(endpoint);
}

export async function getSizeGuides(): Promise<PublicSizeGuide[]> {
  const data = await fetchApi<PublicSizeGuide[]>('/api/v1/public/size-guides');
  return data || [];
}

export async function getSkuAvailability(sku: string): Promise<PublicAvailabilityResponse | null> {
  return fetchApi<PublicAvailabilityResponse>(`/api/v1/public/availability/${encodeURIComponent(sku)}`);
}

export interface PublicMerchandisingConfig {
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCtaLabel: string;
  heroCtaHref: string;
  campaignBannerTitle: string | null;
  campaignBannerSubtitle: string | null;
  campaignBannerActive: boolean;
}

export async function getMerchandisingConfig(): Promise<PublicMerchandisingConfig> {
  const data = await fetchApi<PublicMerchandisingConfig>('/api/v1/public/merchandising');
  return (
    data || {
      heroEyebrow: 'Direct From Atelier',
      heroTitle: 'Refined Menswear for Everyday Distinction',
      heroSubtitle:
        'Timeless pieces, thoughtfully made. Engineered from raw natural fibres in our dedicated manufacturing workshop.',
      heroCtaLabel: 'Shop New In',
      heroCtaHref: '/new-in',
      campaignBannerTitle: null,
      campaignBannerSubtitle: null,
      campaignBannerActive: false,
    }
  );
}
