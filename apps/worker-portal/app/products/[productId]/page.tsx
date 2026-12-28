'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, AlertCircle, CheckCircle2, X } from 'lucide-react';
import { WorkerShell } from '../../../components/layout/WorkerShell';
import { CatalogueSubNav } from '../../../components/catalogue/CatalogueSubNav';
import { ProductEditTab } from '../../../components/catalogue/ProductEditTab';
import { ProductVariantsTab } from '../../../components/catalogue/ProductVariantsTab';
import { ProductMediaTab } from '../../../components/catalogue/ProductMediaTab';
import { ProductLifecycleTab } from '../../../components/catalogue/ProductLifecycleTab';
import type { AdminProductDetailDTO } from '@riverridge/shared-types';
import { workerCatalogueFetch, getProductStatusBadgeClass } from '../../../lib/catalogue-api';

type DetailTab = 'overview' | 'variants' | 'media' | 'lifecycle';

function ProductDetailContent() {
  const params = useParams();
  const productId = String(params?.productId || '');

  const [product, setProduct] = useState<AdminProductDetailDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadProduct = useCallback(async () => {
    if (!productId) return;
    try {
      const res = await workerCatalogueFetch<AdminProductDetailDTO>(`/products/${productId}`);
      setProduct(res.data);
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Failed to load product detail.' });
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  return (
    <div className="max-w-[1360px] mx-auto">
      <CatalogueSubNav />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/products"
          className="inline-flex items-center gap-1.5 text-xs text-[#64748B] hover:text-[#141414]"
        >
          <ArrowLeft size={13} /> Back to Catalogue Master
        </Link>

        {product && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-mono text-[#64748B]">{product.productCode}</span>
            <span className="text-[#CBD5E1]">|</span>
            <span className="font-serif text-base font-semibold text-[#141414]">{product.name}</span>
            <span
              className={`px-2 py-0.5 text-[11px] font-mono font-semibold uppercase ${getProductStatusBadgeClass(
                product.status
              )}`}
            >
              {product.status}
            </span>
          </div>
        )}
      </div>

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

      {loading ? (
        <div className="bg-white border border-[#E5E0D8] p-12 text-center text-xs text-[#64748B]">
          Loading product record...
        </div>
      ) : !product ? (
        <div className="bg-white border border-[#E5E0D8] p-12 text-center text-xs text-[#7A1C30]">
          Product not found or unavailable.
        </div>
      ) : (
        <>
          <div className="mb-5 border-b border-[#E5E0D8] flex flex-wrap gap-1">
            {[
              { id: 'overview', label: 'Metadata & SEO' },
              { id: 'variants', label: `Variants & Pricing (${product.variants.length})` },
              { id: 'media', label: `Media Gallery (${product.media.length})` },
              { id: 'lifecycle', label: 'Publication Readiness & Audit' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                data-testid={`tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id as DetailTab)}
                className={`px-4 py-2.5 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'border-[#141414] bg-white text-[#141414]'
                    : 'border-transparent text-[#64748B] hover:text-[#141414]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'overview' && (
            <ProductEditTab product={product} onUpdated={loadProduct} onBanner={setBanner} />
          )}
          {activeTab === 'variants' && (
            <ProductVariantsTab product={product} onUpdated={loadProduct} onBanner={setBanner} />
          )}
          {activeTab === 'media' && (
            <ProductMediaTab product={product} onUpdated={loadProduct} onBanner={setBanner} />
          )}
          {activeTab === 'lifecycle' && (
            <ProductLifecycleTab product={product} onUpdated={loadProduct} onBanner={setBanner} />
          )}
        </>
      )}
    </div>
  );
}

export default function ProductDetailPage() {
  return (
    <WorkerShell
      pageTitle="Product Workspace"
      pageSubtitle="Inspect metadata, configure selective SKUs, manage retail/wholesale prices & publish"
    >
      <ProductDetailContent />
    </WorkerShell>
  );
}
