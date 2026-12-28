'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import { WorkerShell } from '../../../components/layout/WorkerShell';
import { useWorker } from '../../../components/layout/WorkerContext';
import { CatalogueSubNav } from '../../../components/catalogue/CatalogueSubNav';
import { Button } from '@riverridge/design-system';
import type {
  AdminCategoryDTO,
  AdminCollectionDTO,
  AdminProductDetailDTO,
  AdminSizeGuideDTO,
} from '@riverridge/shared-types';
import { workerCatalogueFetch } from '../../../lib/catalogue-api';

function slugifyName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function CreateProductContent() {
  const router = useRouter();
  const { csrfToken } = useWorker();

  const [categories, setCategories] = useState<AdminCategoryDTO[]>([]);
  const [sizeGuides, setSizeGuides] = useState<AdminSizeGuideDTO[]>([]);
  const [collections, setCollections] = useState<AdminCollectionDTO[]>([]);

  const [productCode, setProductCode] = useState('');
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [categoryId, setCategoryId] = useState('');
  const [sizeGuideId, setSizeGuideId] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [fabricInfo, setFabricInfo] = useState('');
  const [fit, setFit] = useState('Tailored Fit');
  const [careInstructions, setCareInstructions] = useState('');
  const [specComposition, setSpecComposition] = useState('');
  const [specWeightGsm, setSpecWeightGsm] = useState('');
  const [specWeave, setSpecWeave] = useState('');
  const [searchKeywords, setSearchKeywords] = useState('');
  const [selectedCollections, setSelectedCollections] = useState<string[]>([]);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isNewArrival, setIsNewArrival] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      workerCatalogueFetch<AdminCategoryDTO[]>('/categories'),
      workerCatalogueFetch<AdminSizeGuideDTO[]>('/size-guides'),
      workerCatalogueFetch<AdminCollectionDTO[]>('/collections'),
    ])
      .then(([cats, guides, cols]) => {
        setCategories(cats.data);
        if (cats.data.length > 0) setCategoryId(cats.data[0].id);
        setSizeGuides(guides.data);
        setCollections(cols.data);
      })
      .catch((err: any) => setError(err.message || 'Failed to load reference taxonomies.'));
  }, []);

  const handleNameChange = (value: string) => {
    setName(value);
    if (!slugManuallyEdited) {
      setSlug(slugifyName(value));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const specificationsJson: Record<string, unknown> = {};
    if (specComposition.trim()) specificationsJson.composition = specComposition.trim();
    if (specWeightGsm.trim()) specificationsJson.weightGsm = specWeightGsm.trim();
    if (specWeave.trim()) specificationsJson.weave = specWeave.trim();

    try {
      const res = await workerCatalogueFetch<AdminProductDetailDTO>('/products', {
        method: 'POST',
        csrfToken,
        body: {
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
          specificationsJson: Object.keys(specificationsJson).length > 0 ? specificationsJson : null,
          searchKeywords: searchKeywords
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          collectionIds: selectedCollections,
          isFeatured,
          isNewArrival,
        },
      });
      router.push(`/products/${res.data.id}`);
    } catch (err: any) {
      setError(err.message || 'Failed to create draft product.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1100px] mx-auto">
      <CatalogueSubNav />

      <div className="mb-4 flex items-center justify-between">
        <Link
          href="/products"
          className="inline-flex items-center gap-1.5 text-xs text-[#64748B] hover:text-[#141414]"
        >
          <ArrowLeft size={13} />
          <span>Back to Product Master</span>
        </Link>
        <span className="text-[11px] font-mono uppercase bg-[#F5F2ED] border border-[#D6CFC4] px-2 py-0.5 text-[#141414]">
          Initial Status: DRAFT
        </span>
      </div>

      {error && (
        <div className="mb-4 px-3.5 py-2.5 border border-[#FECACA] bg-[#FEF2F2] text-[#7A1C30] text-xs flex items-center gap-2">
          <AlertCircle size={14} />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white border border-[#E5E0D8] p-6 space-y-5 text-xs">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block font-medium text-[#141414] mb-1">Product Code *</label>
            <input
              required
              name="productCode"
              placeholder="e.g. RR-SHIRT-OX99"
              value={productCode}
              onChange={(e) => setProductCode(e.target.value.toUpperCase())}
              className="w-full h-9 px-3 border border-[#CBD5E1] font-mono"
            />
          </div>
          <div>
            <label className="block font-medium text-[#141414] mb-1">Product Name *</label>
            <input
              required
              name="name"
              placeholder="e.g. Heritage Selvedge Oxford Shirt"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              className="w-full h-9 px-3 border border-[#CBD5E1]"
            />
          </div>
          <div>
            <label className="block font-medium text-[#141414] mb-1">Canonical URL Slug *</label>
            <input
              required
              name="slug"
              placeholder="heritage-selvedge-oxford-shirt"
              value={slug}
              onChange={(e) => {
                setSlugManuallyEdited(true);
                setSlug(e.target.value.toLowerCase());
              }}
              className="w-full h-9 px-3 border border-[#CBD5E1] font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block font-medium text-[#141414] mb-1">Category *</label>
            <select
              required
              name="categoryId"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full h-9 px-3 border border-[#CBD5E1] bg-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.slug})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium text-[#141414] mb-1">Assigned Size Guide</label>
            <select
              name="sizeGuideId"
              value={sizeGuideId}
              onChange={(e) => setSizeGuideId(e.target.value)}
              className="w-full h-9 px-3 border border-[#CBD5E1] bg-white"
            >
              <option value="">Use Category Default</option>
              {sizeGuides.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({g.unit})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium text-[#141414] mb-1">Fit Profile</label>
            <select
              name="fit"
              value={fit}
              onChange={(e) => setFit(e.target.value)}
              className="w-full h-9 px-3 border border-[#CBD5E1] bg-white"
            >
              <option value="Tailored Fit">Tailored Fit</option>
              <option value="Classic Fit">Classic Fit</option>
              <option value="Slim Fit">Slim Fit</option>
              <option value="Relaxed Fit">Relaxed Fit</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block font-medium text-[#141414] mb-1">Short Subtitle</label>
          <input
            name="shortDescription"
            placeholder="Concise atelier highlight shown above product title"
            value={shortDescription}
            onChange={(e) => setShortDescription(e.target.value)}
            className="w-full h-9 px-3 border border-[#CBD5E1]"
          />
        </div>

        <div>
          <label className="block font-medium text-[#141414] mb-1">Detailed Product Description *</label>
          <textarea
            required
            rows={4}
            name="description"
            placeholder="Describe garment craftsmanship, cloth provenance, construction details..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full p-3 border border-[#CBD5E1]"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block font-medium text-[#141414] mb-1">Fabric Information</label>
            <input
              name="fabricInfo"
              placeholder="100% Two-Ply Supima Cotton Oxford, 185 GSM"
              value={fabricInfo}
              onChange={(e) => setFabricInfo(e.target.value)}
              className="w-full h-9 px-3 border border-[#CBD5E1]"
            />
          </div>
          <div>
            <label className="block font-medium text-[#141414] mb-1">Care Instructions</label>
            <input
              name="careInstructions"
              placeholder="Machine wash cold gentle, hang dry, warm steam press"
              value={careInstructions}
              onChange={(e) => setCareInstructions(e.target.value)}
              className="w-full h-9 px-3 border border-[#CBD5E1]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-[#E5E0D8]">
          <div>
            <label className="block font-medium text-[#141414] mb-1">Specification: Composition</label>
            <input
              value={specComposition}
              onChange={(e) => setSpecComposition(e.target.value)}
              placeholder="100% Supima Cotton"
              className="w-full h-8 px-2.5 border border-[#CBD5E1]"
            />
          </div>
          <div>
            <label className="block font-medium text-[#141414] mb-1">Specification: GSM Weight</label>
            <input
              value={specWeightGsm}
              onChange={(e) => setSpecWeightGsm(e.target.value)}
              placeholder="185 GSM"
              className="w-full h-8 px-2.5 border border-[#CBD5E1]"
            />
          </div>
          <div>
            <label className="block font-medium text-[#141414] mb-1">Specification: Weave</label>
            <input
              value={specWeave}
              onChange={(e) => setSpecWeave(e.target.value)}
              placeholder="Basketweave Oxford"
              className="w-full h-8 px-2.5 border border-[#CBD5E1]"
            />
          </div>
        </div>

        <div>
          <label className="block font-medium text-[#141414] mb-1">Search Keywords (comma separated)</label>
          <input
            value={searchKeywords}
            onChange={(e) => setSearchKeywords(e.target.value)}
            placeholder="oxford, button-down, cotton shirt, tailored"
            className="w-full h-9 px-3 border border-[#CBD5E1]"
          />
        </div>

        <div className="pt-2 border-t border-[#E5E0D8]">
          <p className="font-medium text-[#141414] mb-2">Collection Assignments</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {collections.map((col) => {
              const checked = selectedCollections.includes(col.id);
              return (
                <label
                  key={col.id}
                  className="flex items-center gap-2 p-2 border border-[#E5E0D8] bg-[#FAF9F6] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setSelectedCollections((prev) =>
                        checked ? prev.filter((id) => id !== col.id) : [...prev, col.id]
                      )
                    }
                  />
                  <span className="truncate">{col.name}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-2 border-t border-[#E5E0D8]">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} />
            <span>Mark as Featured Merchandising Product</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isNewArrival}
              onChange={(e) => setIsNewArrival(e.target.checked)}
            />
            <span>Mark as New Arrival</span>
          </label>
        </div>

        <div className="pt-4 border-t border-[#E5E0D8] flex justify-end gap-3">
          <Link
            href="/products"
            className="px-4 py-2 border border-[#CBD5E1] text-[#141414] hover:border-[#141414]"
          >
            Cancel
          </Link>
          <Button type="submit" context="worker" isLoading={submitting}>
            Create Draft Product & Configure SKUs
          </Button>
        </div>
      </form>
    </div>
  );
}

export default function NewProductPage() {
  return (
    <WorkerShell
      pageTitle="Create Catalogue Product"
      pageSubtitle="Author new garment record in DRAFT state before configuring variants & pricing"
    >
      <CreateProductContent />
    </WorkerShell>
  );
}
