'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Plus,
  Copy,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { WorkerShell } from '../../components/layout/WorkerShell';
import { useWorker } from '../../components/layout/WorkerContext';
import { CatalogueSubNav } from '../../components/catalogue/CatalogueSubNav';
import { DataTable, ColumnDef, TableToolbar, Button } from '@riverridge/design-system';
import type {
  AdminCategoryDTO,
  AdminCollectionDTO,
  AdminProductListItemDTO,
  CatalogueOverviewMetricsDTO,
  BulkCatalogueResultDTO,
} from '@riverridge/shared-types';
import {
  workerCatalogueFetch,
  getProductStatusBadgeClass,
  hasPerm,
} from '../../lib/catalogue-api';

function resolveWorkerMediaSrc(url: string | null | undefined): string | null {
  if (!url) return null;
  // Convert public protected path to worker preview path so DRAFT assets render reliably in portal
  const match = url.match(/\/public\/media\/([a-zA-Z0-9_-]+)$/);
  if (match) {
    return `/api/proxy/api/v1/worker/catalogue/media/${match[1]}/file`;
  }
  return url;
}

function CatalogueProductsContent() {
  const { worker, csrfToken } = useWorker();
  const canWrite = hasPerm(worker.permissions, worker.roles, 'CATALOG_WRITE');
  const canPublish = hasPerm(worker.permissions, worker.roles, 'CATALOG_PUBLISH');
  const canArchive = hasPerm(worker.permissions, worker.roles, 'CATALOG_ARCHIVE');
  const canWholesale = hasPerm(worker.permissions, worker.roles, 'PRICING_WHOLESALE_READ');

  const [overview, setOverview] = useState<CatalogueOverviewMetricsDTO | null>(null);
  const [products, setProducts] = useState<AdminProductListItemDTO[]>([]);
  const [categories, setCategories] = useState<AdminCategoryDTO[]>([]);
  const [collections, setCollections] = useState<AdminCollectionDTO[]>([]);

  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [collectionFilter, setCollectionFilter] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('');
  const [sortBy, setSortBy] = useState<'updatedAt' | 'name' | 'createdAt' | 'status'>('updatedAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkCollectionId, setBulkCollectionId] = useState('');
  const [bulkLoading, setBulkLoading] = useState(false);

  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Quick Duplicate Modal
  const [dupProduct, setDupProduct] = useState<AdminProductListItemDTO | null>(null);
  const [dupCode, setDupCode] = useState('');
  const [dupName, setDupName] = useState('');
  const [dupSlug, setDupSlug] = useState('');
  const [dupCopyVariants, setDupCopyVariants] = useState(true);
  const [dupCopyMedia, setDupCopyMedia] = useState(true);
  const [dupLoading, setDupLoading] = useState(false);

  const loadReferenceData = useCallback(async () => {
    try {
      const [ovRes, catRes, colRes] = await Promise.all([
        workerCatalogueFetch<CatalogueOverviewMetricsDTO>('/overview'),
        workerCatalogueFetch<AdminCategoryDTO[]>('/categories'),
        workerCatalogueFetch<AdminCollectionDTO[]>('/collections'),
      ]);
      setOverview(ovRes.data);
      setCategories(catRes.data);
      setCollections(colRes.data);
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Failed to load catalogue overview.' });
    }
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '15');
      params.set('sortBy', sortBy);
      params.set('sortDir', sortDir);
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      if (categoryFilter) params.set('categoryId', categoryFilter);
      if (collectionFilter) params.set('collectionId', collectionFilter);
      if (availabilityFilter) params.set('availability', availabilityFilter);

      const res = await workerCatalogueFetch<AdminProductListItemDTO[]>(`/products?${params.toString()}`);
      setProducts(res.data);
      setTotalPages(res.pagination?.totalPages || 1);
      setTotalItems(res.pagination?.totalItems || res.data.length);
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Failed to load products.' });
    } finally {
      setLoading(false);
    }
  }, [page, sortBy, sortDir, search, statusFilter, categoryFilter, collectionFilter, availabilityFilter]);

  useEffect(() => {
    loadReferenceData();
  }, [loadReferenceData]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleBulkAction = async (
    action: 'PUBLISH' | 'UNPUBLISH' | 'ARCHIVE' | 'ASSIGN_COLLECTION'
  ) => {
    if (selectedIds.length === 0) return;
    if (action === 'ASSIGN_COLLECTION' && !bulkCollectionId) {
      setBanner({ type: 'error', text: 'Select a target collection first.' });
      return;
    }

    setBulkLoading(true);
    setBanner(null);
    try {
      const res = await workerCatalogueFetch<BulkCatalogueResultDTO>('/products/bulk', {
        method: 'POST',
        csrfToken,
        body: {
          productIds: selectedIds,
          action,
          ...(action === 'ASSIGN_COLLECTION' ? { collectionId: bulkCollectionId } : {}),
        },
      });
      setBanner({
        type: res.data.failedCount > 0 ? 'error' : 'success',
        text: `Bulk ${action}: ${res.data.succeededCount} succeeded, ${res.data.skippedCount} skipped, ${res.data.failedCount} failed.`,
      });
      setSelectedIds([]);
      await Promise.all([loadOverviewAndList()]);
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Bulk operation failed.' });
    } finally {
      setBulkLoading(false);
    }
  };

  const loadOverviewAndList = async () => {
    await Promise.all([loadReferenceData(), loadProducts()]);
  };

  const openDuplicateModal = (prod: AdminProductListItemDTO) => {
    const suffix = Date.now().toString().slice(-4);
    setDupProduct(prod);
    setDupCode(`${prod.productCode || 'RR-COPY'}-${suffix}`);
    setDupName(`${prod.name} Edition`);
    setDupSlug(`${prod.slug}-copy-${suffix}`);
    setDupCopyVariants(true);
    setDupCopyMedia(true);
  };

  const submitDuplicate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dupProduct) return;
    setDupLoading(true);
    setBanner(null);
    try {
      const res = await workerCatalogueFetch<{ id: string; name: string }>(`/products/${dupProduct.id}/duplicate`, {
        method: 'POST',
        csrfToken,
        body: {
          newProductCode: dupCode.trim().toUpperCase(),
          newName: dupName.trim(),
          newSlug: dupSlug.trim().toLowerCase(),
          copyVariants: dupCopyVariants,
          copyMedia: dupCopyMedia,
        },
      });
      setDupProduct(null);
      setBanner({
        type: 'success',
        text: `Duplicated '${res.data.name}' as DRAFT with zero initial stock positions.`,
      });
      await loadOverviewAndList();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Failed to duplicate product.' });
    } finally {
      setDupLoading(false);
    }
  };

  const columns: ColumnDef<AdminProductListItemDTO>[] = [
    {
      key: 'name',
      header: 'Product / Code',
      sortable: true,
      render: (row) => {
        const imgSrc = resolveWorkerMediaSrc(row.primaryImage);
        return (
          <div className="flex items-center gap-2.5 min-w-[220px]">
            <div className="w-10 h-12 bg-[#F5F2ED] border border-[#E5E0D8] shrink-0 overflow-hidden flex items-center justify-center text-[10px] text-[#94A3B8]">
              {imgSrc ? (
                <img src={imgSrc} alt={row.name} className="w-full h-full object-cover" />
              ) : (
                'NO IMG'
              )}
            </div>
            <div className="min-w-0">
              <Link
                href={`/products/${row.id}`}
                className="font-semibold text-[#141414] hover:text-[#7A1C30] transition-colors block truncate"
              >
                {row.name}
              </Link>
              <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#64748B]">
                <span>{row.productCode || 'NO-CODE'}</span>
                <span>·</span>
                <span className="truncate max-w-[140px]">/{row.slug}</span>
              </div>
            </div>
          </div>
        );
      },
    },
    {
      key: 'category',
      header: 'Category',
      render: (row) => <span className="text-[#334155] font-medium">{row.category.name}</span>,
    },
    {
      key: 'status',
      header: 'Lifecycle',
      sortable: true,
      render: (row) => (
        <div className="flex flex-col gap-1 items-start">
          <span
            className={`px-1.5 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-wide ${getProductStatusBadgeClass(
              row.status
            )}`}
          >
            {row.status}
          </span>
          <div className="flex gap-1">
            {row.isFeatured && (
              <span className="text-[9px] font-mono uppercase text-[#7A1C30] border border-[#7A1C30]/30 px-1">
                Featured
              </span>
            )}
            {row.isNewArrival && (
              <span className="text-[9px] font-mono uppercase text-[#141414] border border-[#141414]/30 px-1">
                New
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'variants',
      header: 'SKUs',
      align: 'center',
      render: (row) => (
        <span className="font-mono text-[#141414] tnum">
          {row.activeVariantCount}/{row.variantCount}
        </span>
      ),
    },
    {
      key: 'retailPrice',
      header: 'Retail Price',
      align: 'right',
      render: (row) => (
        <div className="text-right font-mono tnum text-[#141414]">
          <div>{row.retailPriceRangeInr}</div>
          {canWholesale && row.wholesalePriceRangeInr && (
            <div className="text-[10px] text-[#64748B]">W/S: {row.wholesalePriceRangeInr}</div>
          )}
        </div>
      ),
    },
    {
      key: 'stock',
      header: 'Online Avail.',
      align: 'right',
      render: (row) => (
        <span
          className={`font-mono tnum font-semibold ${
            row.totalOnlineAvailable === 0 ? 'text-[#7A1C30]' : 'text-[#065F46]'
          }`}
        >
          {row.totalOnlineAvailable}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center justify-end gap-1.5">
          <Link
            href={`/products/${row.id}`}
            className="px-2 py-1 text-[11px] font-medium border border-[#CBD5E1] bg-white text-[#141414] hover:border-[#141414] transition-colors inline-flex items-center gap-1"
          >
            <span>Manage</span>
            <ExternalLink size={11} />
          </Link>
          {canWrite && (
            <button
              type="button"
              onClick={() => openDuplicateModal(row)}
              title="Duplicate Product (Zero Stock)"
              className="p-1 border border-[#CBD5E1] bg-white text-[#475569] hover:text-[#141414] hover:border-[#141414] cursor-pointer"
            >
              <Copy size={12} />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="max-w-[1440px] mx-auto">
      <CatalogueSubNav />

      {banner && (
        <div
          className={`mb-4 px-3.5 py-2.5 border text-xs flex items-center justify-between gap-2 ${
            banner.type === 'success'
              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#7A1C30]'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === 'success' ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
            <span>{banner.text}</span>
          </div>
          <button type="button" onClick={() => setBanner(null)} className="cursor-pointer">
            <X size={13} />
          </button>
        </div>
      )}

      {/* Overview KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-5">
        <div className="bg-white border border-[#E5E0D8] p-3">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#64748B]">Total Products</p>
          <p className="text-xl font-serif font-semibold text-[#141414] tnum mt-1">
            {overview?.totalProducts ?? '—'}
          </p>
        </div>
        <div className="bg-white border border-[#E5E0D8] p-3">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#065F46]">Published</p>
          <p className="text-xl font-serif font-semibold text-[#065F46] tnum mt-1">
            {overview?.publishedProducts ?? '—'}
          </p>
        </div>
        <div className="bg-white border border-[#E5E0D8] p-3">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#64748B]">Draft / Pending</p>
          <p className="text-xl font-serif font-semibold text-[#141414] tnum mt-1">
            {overview ? `${overview.draftProducts} / ${overview.pendingApprovalProducts}` : '—'}
          </p>
        </div>
        <div className="bg-white border border-[#E5E0D8] p-3">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#64748B]">Active SKUs</p>
          <p className="text-xl font-serif font-semibold text-[#141414] tnum mt-1">
            {overview?.activeSkus ?? '—'}
          </p>
        </div>
        <div className="bg-white border border-[#E5E0D8] p-3">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#7A1C30]">Missing Media</p>
          <p className="text-xl font-serif font-semibold text-[#7A1C30] tnum mt-1">
            {overview?.productsMissingMedia ?? '—'}
          </p>
        </div>
        <div className="bg-white border border-[#E5E0D8] p-3">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#7A1C30]">0 Online Stock</p>
          <p className="text-xl font-serif font-semibold text-[#7A1C30] tnum mt-1">
            {overview?.productsNoOnlineStock ?? '—'}
          </p>
        </div>
      </div>

      {/* Filters & Primary Create Action */}
      <div className="bg-white border border-[#E5E0D8] p-4 mb-4">
        <TableToolbar
          searchValue={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          searchPlaceholder="Search product name, product code, SKU..."
          filterOptions={[
            { label: 'All Lifecycle States', value: '' },
            { label: 'Draft', value: 'DRAFT' },
            { label: 'Pending Approval', value: 'PENDING_APPROVAL' },
            { label: 'Published', value: 'PUBLISHED' },
            { label: 'Unpublished', value: 'UNPUBLISHED' },
            { label: 'Archived', value: 'ARCHIVED' },
          ]}
          selectedFilter={statusFilter}
          onFilterChange={(val) => {
            setStatusFilter(val);
            setPage(1);
          }}
          onRefresh={loadOverviewAndList}
          isLoading={loading}
        >
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="h-8 px-2.5 text-xs bg-white border border-[#CBD5E1] rounded-[2px] text-[#0F172A]"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.productCount})
              </option>
            ))}
          </select>

          <select
            value={collectionFilter}
            onChange={(e) => {
              setCollectionFilter(e.target.value);
              setPage(1);
            }}
            className="h-8 px-2.5 text-xs bg-white border border-[#CBD5E1] rounded-[2px] text-[#0F172A]"
          >
            <option value="">All Collections</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={availabilityFilter}
            onChange={(e) => {
              setAvailabilityFilter(e.target.value);
              setPage(1);
            }}
            className="h-8 px-2.5 text-xs bg-white border border-[#CBD5E1] rounded-[2px] text-[#0F172A]"
          >
            <option value="">All Stock States</option>
            <option value="IN_STOCK">Online Stock &gt; 0</option>
            <option value="OUT_OF_STOCK">Zero Online Stock</option>
          </select>

          {canWrite && (
            <Link
              href="/products/new"
              data-testid="create-product-link"
              className="h-8 px-3 inline-flex items-center gap-1.5 bg-[#141414] text-white text-xs font-medium hover:bg-[#7A1C30] transition-colors whitespace-nowrap"
            >
              <Plus size={13} />
              <span>Create Product</span>
            </Link>
          )}
        </TableToolbar>

        {/* Bulk Actions Bar */}
        {selectedIds.length > 0 && (
          <div className="mt-3 pt-3 border-t border-[#E5E0D8] flex flex-wrap items-center justify-between gap-3 bg-[#F5F2ED] px-3 py-2">
            <span className="text-xs font-medium text-[#141414]">
              <span className="font-mono font-semibold">{selectedIds.length}</span> product(s) selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {canPublish && (
                <>
                  <Button
                    size="sm"
                    context="worker"
                    isLoading={bulkLoading}
                    onClick={() => handleBulkAction('PUBLISH')}
                  >
                    Publish
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    context="worker"
                    isLoading={bulkLoading}
                    onClick={() => handleBulkAction('UNPUBLISH')}
                  >
                    Unpublish
                  </Button>
                </>
              )}
              {canArchive && (
                <Button
                  size="sm"
                  variant="outline"
                  context="worker"
                  isLoading={bulkLoading}
                  onClick={() => handleBulkAction('ARCHIVE')}
                >
                  Archive
                </Button>
              )}
              {canWrite && (
                <div className="inline-flex items-center gap-1.5">
                  <select
                    value={bulkCollectionId}
                    onChange={(e) => setBulkCollectionId(e.target.value)}
                    className="h-7 px-2 text-xs bg-white border border-[#CBD5E1]"
                  >
                    <option value="">Select Collection...</option>
                    {collections.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <Button
                    size="sm"
                    variant="outline"
                    context="worker"
                    isLoading={bulkLoading}
                    onClick={() => handleBulkAction('ASSIGN_COLLECTION')}
                  >
                    Assign Collection
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Product Master Table */}
      <DataTable
        columns={columns}
        data={products}
        keyExtractor={(row) => row.id}
        sortKey={sortBy}
        sortDirection={sortDir}
        onSort={(key) => {
          if (key === 'name' || key === 'status') {
            if (sortBy === key) {
              setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
            } else {
              setSortBy(key);
              setSortDir('asc');
            }
          }
        }}
        selectedIds={selectedIds}
        onSelectRow={(id) =>
          setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
        }
        onSelectAll={(selectAll) => setSelectedIds(selectAll ? products.map((p) => p.id) : [])}
        isLoading={loading}
        emptyMessage="No catalogue products match the active filters."
      />

      {/* Server Pagination Controls */}
      <div className="mt-4 flex items-center justify-between text-xs text-[#64748B]">
        <span>
          Showing page <strong className="text-[#141414] tnum">{page}</strong> of{' '}
          <strong className="text-[#141414] tnum">{totalPages}</strong> ({totalItems} total products)
        </span>
        <div className="inline-flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-2.5 py-1 border border-[#CBD5E1] bg-white text-[#141414] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft size={13} /> Prev
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="px-2.5 py-1 border border-[#CBD5E1] bg-white text-[#141414] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
          >
            Next <ChevronRight size={13} />
          </button>
        </div>
      </div>

      {/* Duplicate Product Modal */}
      {dupProduct && (
        <div className="fixed inset-0 z-50 bg-[#141414]/60 flex items-center justify-center p-4">
          <div className="bg-white border border-[#141414] w-full max-w-md p-5 shadow-lg">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E0D8] mb-4">
              <h3 className="font-serif text-base font-semibold text-[#141414]">
                Duplicate Product (Zero Initial Stock)
              </h3>
              <button type="button" onClick={() => setDupProduct(null)} className="cursor-pointer">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={submitDuplicate} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-[#141414] mb-1">New Product Code *</label>
                <input
                  required
                  value={dupCode}
                  onChange={(e) => setDupCode(e.target.value.toUpperCase())}
                  className="w-full h-8 px-2.5 border border-[#CBD5E1] font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-[#141414] mb-1">New Product Name *</label>
                <input
                  required
                  value={dupName}
                  onChange={(e) => setDupName(e.target.value)}
                  className="w-full h-8 px-2.5 border border-[#CBD5E1]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#141414] mb-1">New URL Slug *</label>
                <input
                  required
                  value={dupSlug}
                  onChange={(e) => setDupSlug(e.target.value.toLowerCase())}
                  className="w-full h-8 px-2.5 border border-[#CBD5E1] font-mono"
                />
              </div>
              <div className="space-y-1.5 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dupCopyVariants}
                    onChange={(e) => setDupCopyVariants(e.target.checked)}
                  />
                  <span>Copy SKU pricing template with 0 stock positions</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dupCopyMedia}
                    onChange={(e) => setDupCopyMedia(e.target.checked)}
                  />
                  <span>Reference existing media gallery assets</span>
                </label>
              </div>
              <div className="pt-3 border-t border-[#E5E0D8] flex justify-end gap-2">
                <Button type="button" variant="outline" context="worker" onClick={() => setDupProduct(null)}>
                  Cancel
                </Button>
                <Button type="submit" context="worker" isLoading={dupLoading}>
                  Create Draft Copy
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProductsModulePage() {
  return (
    <WorkerShell
      pageTitle="Catalogue Administration"
      pageSubtitle="Master product registry, SKU governance, retail/wholesale price books & merchandising"
    >
      <CatalogueProductsContent />
    </WorkerShell>
  );
}
