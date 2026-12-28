'use client';

import React, { useState, useEffect } from 'react';
import { Save } from 'lucide-react';
import { Button } from '@riverridge/design-system';
import type {
  AdminCategoryDTO,
  AdminCollectionDTO,
  AdminProductDetailDTO,
  AdminSizeGuideDTO,
} from '@riverridge/shared-types';
import { workerCatalogueFetch, hasPerm } from '../../lib/catalogue-api';
import { useWorker } from '../layout/WorkerContext';

interface ProductEditTabProps {
  product: AdminProductDetailDTO;
  onUpdated: () => Promise<void>;
  onBanner: (msg: { type: 'success' | 'error'; text: string } | null) => void;
}

export function ProductEditTab({ product, onUpdated, onBanner }: ProductEditTabProps) {
  const { worker, csrfToken } = useWorker();
  const canWrite = hasPerm(worker.permissions, worker.roles, 'CATALOG_WRITE');

  const [categories, setCategories] = useState<AdminCategoryDTO[]>([]);
  const [sizeGuides, setSizeGuides] = useState<AdminSizeGuideDTO[]>([]);
  const [collections, setCollections] = useState<AdminCollectionDTO[]>([]);

  const [name, setName] = useState(product.name);
  const [slug, setSlug] = useState(product.slug);
  const [productCode, setProductCode] = useState(product.productCode || '');
  const [categoryId, setCategoryId] = useState(product.category.id);
  const [sizeGuideId, setSizeGuideId] = useState(product.sizeGuideId || '');
  const [shortDescription, setShortDescription] = useState(product.shortDescription || '');
  const [description, setDescription] = useState(product.description);
  const [fabricInfo, setFabricInfo] = useState(product.fabricInfo || '');
  const [fit, setFit] = useState(product.fit || '');
  const [careInstructions, setCareInstructions] = useState(product.careInstructions || '');
  const [seoTitle, setSeoTitle] = useState(product.seoTitle || '');
  const [seoDescription, setSeoDescription] = useState(product.seoDescription || '');
  const [searchKeywords, setSearchKeywords] = useState((product.searchKeywords || []).join(', '));
  const [selectedCollections, setSelectedCollections] = useState<string[]>(
    product.collections.map((c) => c.id)
  );
  const [isFeatured, setIsFeatured] = useState(product.isFeatured);
  const [isNewArrival, setIsNewArrival] = useState(product.isNewArrival);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(product.name);
    setSlug(product.slug);
    setProductCode(product.productCode || '');
    setCategoryId(product.category.id);
    setSizeGuideId(product.sizeGuideId || '');
    setShortDescription(product.shortDescription || '');
    setDescription(product.description);
    setFabricInfo(product.fabricInfo || '');
    setFit(product.fit || '');
    setCareInstructions(product.careInstructions || '');
    setSeoTitle(product.seoTitle || '');
    setSeoDescription(product.seoDescription || '');
    setSearchKeywords((product.searchKeywords || []).join(', '));
    setSelectedCollections(product.collections.map((c) => c.id));
    setIsFeatured(product.isFeatured);
    setIsNewArrival(product.isNewArrival);
  }, [product]);

  useEffect(() => {
    Promise.all([
      workerCatalogueFetch<AdminCategoryDTO[]>('/categories'),
      workerCatalogueFetch<AdminSizeGuideDTO[]>('/size-guides'),
      workerCatalogueFetch<AdminCollectionDTO[]>('/collections'),
    ])
      .then(([cats, guides, cols]) => {
        setCategories(cats.data);
        setSizeGuides(guides.data);
        setCollections(cols.data);
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    onBanner(null);
    try {
      await workerCatalogueFetch(`/products/${product.id}`, {
        method: 'PATCH',
        csrfToken,
        body: {
          expectedVersion: product.version,
          productCode: productCode.trim().toUpperCase(),
          name: name.trim(),
          slug: slug.trim().toLowerCase(),
          categoryId,
          sizeGuideId: sizeGuideId || null,
          shortDescription: shortDescription.trim() || null,
          description: description.trim(),
          fabricInfo: fabricInfo.trim() || null,
          fit: fit.trim() || null,
          careInstructions: careInstructions.trim() || null,
          seoTitle: seoTitle.trim() || null,
          seoDescription: seoDescription.trim() || null,
          searchKeywords: searchKeywords
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          collectionIds: selectedCollections,
          isFeatured,
          isNewArrival,
        },
      });
      onBanner({ type: 'success', text: `Product metadata saved cleanly (version incremented).` });
      await onUpdated();
    } catch (err: any) {
      if (err?.status === 409) {
        onBanner({
          type: 'error',
          text: `${err.message} Refreshing latest record state...`,
        });
        await onUpdated();
      } else {
        onBanner({ type: 'error', text: err.message || 'Failed to save product updates.' });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="bg-white border border-[#E5E0D8] p-6 space-y-5 text-xs">
      <div className="flex items-center justify-between pb-3 border-b border-[#E5E0D8]">
        <h3 className="font-serif text-base font-semibold text-[#141414]">
          Product Metadata &amp; Merchandising Flags
        </h3>
        <span className="font-mono text-[11px] text-[#64748B]">
          Optimistic Lock Version: <strong className="text-[#141414]">v{product.version}</strong>
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block font-medium text-[#141414] mb-1">Product Code *</label>
          <input
            disabled={!canWrite}
            required
            value={productCode}
            onChange={(e) => setProductCode(e.target.value.toUpperCase())}
            className="w-full h-9 px-3 border border-[#CBD5E1] font-mono disabled:bg-[#F8FAFC]"
          />
        </div>
        <div>
          <label className="block font-medium text-[#141414] mb-1">Product Name *</label>
          <input
            disabled={!canWrite}
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full h-9 px-3 border border-[#CBD5E1] disabled:bg-[#F8FAFC]"
          />
        </div>
        <div>
          <label className="block font-medium text-[#141414] mb-1">Canonical Slug *</label>
          <input
            disabled={!canWrite}
            required
            value={slug}
            onChange={(e) => setSlug(e.target.value.toLowerCase())}
            className="w-full h-9 px-3 border border-[#CBD5E1] font-mono disabled:bg-[#F8FAFC]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block font-medium text-[#141414] mb-1">Category</label>
          <select
            disabled={!canWrite}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="w-full h-9 px-3 border border-[#CBD5E1] bg-white disabled:bg-[#F8FAFC]"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block font-medium text-[#141414] mb-1">Size Guide</label>
          <select
            disabled={!canWrite}
            value={sizeGuideId}
            onChange={(e) => setSizeGuideId(e.target.value)}
            className="w-full h-9 px-3 border border-[#CBD5E1] bg-white disabled:bg-[#F8FAFC]"
          >
            <option value="">Category Default</option>
            {sizeGuides.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} ({g.unit})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block font-medium text-[#141414] mb-1">Fit</label>
          <input
            disabled={!canWrite}
            value={fit}
            onChange={(e) => setFit(e.target.value)}
            className="w-full h-9 px-3 border border-[#CBD5E1] disabled:bg-[#F8FAFC]"
          />
        </div>
      </div>

      <div>
        <label className="block font-medium text-[#141414] mb-1">Short Description</label>
        <input
          disabled={!canWrite}
          value={shortDescription}
          onChange={(e) => setShortDescription(e.target.value)}
          className="w-full h-9 px-3 border border-[#CBD5E1] disabled:bg-[#F8FAFC]"
        />
      </div>

      <div>
        <label className="block font-medium text-[#141414] mb-1">Detailed Description *</label>
        <textarea
          disabled={!canWrite}
          required
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full p-3 border border-[#CBD5E1] disabled:bg-[#F8FAFC]"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block font-medium text-[#141414] mb-1">Fabric Information</label>
          <input
            disabled={!canWrite}
            value={fabricInfo}
            onChange={(e) => setFabricInfo(e.target.value)}
            className="w-full h-9 px-3 border border-[#CBD5E1] disabled:bg-[#F8FAFC]"
          />
        </div>
        <div>
          <label className="block font-medium text-[#141414] mb-1">Care Instructions</label>
          <input
            disabled={!canWrite}
            value={careInstructions}
            onChange={(e) => setCareInstructions(e.target.value)}
            className="w-full h-9 px-3 border border-[#CBD5E1] disabled:bg-[#F8FAFC]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block font-medium text-[#141414] mb-1">SEO Title</label>
          <input
            disabled={!canWrite}
            value={seoTitle}
            onChange={(e) => setSeoTitle(e.target.value)}
            className="w-full h-9 px-3 border border-[#CBD5E1] disabled:bg-[#F8FAFC]"
          />
        </div>
        <div>
          <label className="block font-medium text-[#141414] mb-1">Search Keywords (comma-separated)</label>
          <input
            disabled={!canWrite}
            value={searchKeywords}
            onChange={(e) => setSearchKeywords(e.target.value)}
            className="w-full h-9 px-3 border border-[#CBD5E1] disabled:bg-[#F8FAFC]"
          />
        </div>
      </div>

      <div>
        <label className="block font-medium text-[#141414] mb-2">Collection Assignments</label>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {collections.map((c) => {
            const checked = selectedCollections.includes(c.id);
            return (
              <label
                key={c.id}
                className="flex items-center gap-2 p-2 border border-[#E5E0D8] bg-[#FAF9F6] cursor-pointer"
              >
                <input
                  disabled={!canWrite}
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    setSelectedCollections((prev) =>
                      checked ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                    )
                  }
                />
                <span className="truncate">{c.name}</span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap gap-6 pt-2 border-t border-[#E5E0D8]">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            disabled={!canWrite}
            type="checkbox"
            checked={isFeatured}
            onChange={(e) => setIsFeatured(e.target.checked)}
          />
          <span>Featured Merchandising Product</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            disabled={!canWrite}
            type="checkbox"
            checked={isNewArrival}
            onChange={(e) => setIsNewArrival(e.target.checked)}
          />
          <span>New Arrival</span>
        </label>
      </div>

      {canWrite && (
        <div className="pt-3 border-t border-[#E5E0D8] flex justify-end">
          <Button
            type="submit"
            data-testid="save-metadata-btn"
            context="worker"
            isLoading={saving}
            leadingIcon={<Save size={13} />}
          >
            Save Metadata Changes
          </Button>
        </div>
      )}
    </form>
  );
}
