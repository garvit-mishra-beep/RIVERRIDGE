'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ArrowUp, ArrowDown, Plus, Trash2, Save, AlertCircle, CheckCircle2, X } from 'lucide-react';
import { WorkerShell } from '../../../components/layout/WorkerShell';
import { useWorker } from '../../../components/layout/WorkerContext';
import { CatalogueSubNav } from '../../../components/catalogue/CatalogueSubNav';
import { Button } from '@riverridge/design-system';
import type { AdminCollectionDetailDTO, AdminProductListItemDTO } from '@riverridge/shared-types';
import { workerCatalogueFetch, getProductStatusBadgeClass, hasPerm } from '../../../lib/catalogue-api';

function CollectionDetailContent() {
  const params = useParams();
  const collectionId = String(params?.collectionId || '');
  const { worker, csrfToken } = useWorker();
  const canWrite = hasPerm(worker.permissions, worker.roles, 'CATALOG_WRITE');

  const [collection, setCollection] = useState<AdminCollectionDetailDTO | null>(null);
  const [allProducts, setAllProducts] = useState<AdminProductListItemDTO[]>([]);
  const [items, setItems] = useState<AdminCollectionDetailDTO['products']>([]);
  const [addProductId, setAddProductId] = useState('');
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadData = useCallback(async () => {
    if (!collectionId) return;
    try {
      const [colRes, prodRes] = await Promise.all([
        workerCatalogueFetch<AdminCollectionDetailDTO>(`/collections/${collectionId}`),
        workerCatalogueFetch<AdminProductListItemDTO[]>('/products?limit=50'),
      ]);
      setCollection(colRes.data);
      setItems(colRes.data.products);
      setAllProducts(prodRes.data);
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Failed to load collection detail.' });
    }
  }, [collectionId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddProduct = () => {
    if (!addProductId) return;
    if (items.some((i) => i.productId === addProductId)) return;
    const found = allProducts.find((p) => p.id === addProductId);
    if (!found) return;
    setItems((prev) => [
      ...prev,
      {
        productId: found.id,
        name: found.name,
        slug: found.slug,
        productCode: found.productCode,
        status: found.status,
        primaryImage: found.primaryImage,
        sortOrder: prev.length,
      },
    ]);
    setAddProductId('');
  };

  const moveItem = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setItems(copy.map((item, idx) => ({ ...item, sortOrder: idx })));
  };

  const removeItem = (productId: string) => {
    setItems((prev) => prev.filter((i) => i.productId !== productId));
  };

  const handleSaveOrder = async () => {
    setSaving(true);
    setBanner(null);
    try {
      const res = await workerCatalogueFetch<AdminCollectionDetailDTO>(`/collections/${collectionId}/products`, {
        method: 'PUT',
        csrfToken,
        body: {
          products: items.map((i, idx) => ({ productId: i.productId, sortOrder: idx })),
        },
      });
      setCollection(res.data);
      setItems(res.data.products);
      setBanner({ type: 'success', text: 'Collection product lineup and merchandising order saved.' });
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Failed to update collection items.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto text-xs space-y-5">
      <CatalogueSubNav />

      <div className="flex items-center justify-between">
        <Link href="/collections" className="inline-flex items-center gap-1.5 text-[#64748B] hover:text-[#141414]">
          <ArrowLeft size={13} /> Back to Collections
        </Link>
        {collection && (
          <div className="flex items-center gap-2">
            <span className="font-serif text-base font-semibold text-[#141414]">{collection.name}</span>
            <span className="font-mono text-[#64748B]">/{collection.slug}</span>
          </div>
        )}
      </div>

      {banner && (
        <div
          className={`px-3.5 py-2.5 border flex items-center justify-between gap-2 ${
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

      {canWrite && (
        <div className="bg-white border border-[#E5E0D8] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1 min-w-[260px]">
            <select
              value={addProductId}
              onChange={(e) => setAddProductId(e.target.value)}
              className="h-8 px-2.5 border border-[#CBD5E1] bg-white flex-1 max-w-md"
            >
              <option value="">Select catalogue product to add...</option>
              {allProducts
                .filter((p) => !items.some((i) => i.productId === p.id))
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} [{p.status}] ({p.productCode || p.slug})
                  </option>
                ))}
            </select>
            <Button type="button" size="sm" variant="outline" context="worker" onClick={handleAddProduct}>
              <Plus size={12} /> Add Item
            </Button>
          </div>
          <Button
            type="button"
            size="sm"
            context="worker"
            isLoading={saving}
            leadingIcon={<Save size={12} />}
            onClick={handleSaveOrder}
          >
            Save Collection Lineup
          </Button>
        </div>
      )}

      <div className="bg-white border border-[#CBD5E1] overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-[#F8FAFC] border-b border-[#CBD5E1] text-[#475569] uppercase tracking-wider font-semibold">
            <tr>
              <th className="px-3 py-2.5 w-16">#</th>
              <th className="px-3 py-2.5">Product</th>
              <th className="px-3 py-2.5">Code</th>
              <th className="px-3 py-2.5">Status</th>
              {canWrite && <th className="px-3 py-2.5 text-right">Order &amp; Remove</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E0D8]">
            {items.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-[#64748B]">
                  No products assigned to this collection yet.
                </td>
              </tr>
            ) : (
              items.map((item, idx) => (
                <tr key={item.productId} className="hover:bg-[#FAF9F6]">
                  <td className="px-3 py-2.5 font-mono text-[#64748B]">{idx + 1}</td>
                  <td className="px-3 py-2.5 font-semibold text-[#141414]">
                    <Link href={`/products/${item.productId}`} className="hover:text-[#7A1C30]">
                      {item.name}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[#64748B]">{item.productCode || item.slug}</td>
                  <td className="px-3 py-2.5">
                    <span className={`px-1.5 py-0.5 text-[10px] font-mono ${getProductStatusBadgeClass(item.status)}`}>
                      {item.status}
                    </span>
                  </td>
                  {canWrite && (
                    <td className="px-3 py-2.5 text-right space-x-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveItem(idx, -1)}
                        className="p-1 border border-[#CBD5E1] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp size={11} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === items.length - 1}
                        onClick={() => moveItem(idx, 1)}
                        className="p-1 border border-[#CBD5E1] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown size={11} />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItem(item.productId)}
                        className="p-1 border border-[#FECACA] text-[#7A1C30] cursor-pointer"
                      >
                        <Trash2 size={11} />
                      </button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function CollectionDetailPage() {
  return (
    <WorkerShell pageTitle="Collection Curation" pageSubtitle="Assign products and govern storefront display sequence">
      <CollectionDetailContent />
    </WorkerShell>
  );
}
