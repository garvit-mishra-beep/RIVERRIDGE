'use client';

import React, { useState } from 'react';
import { Upload, ArrowLeft, ArrowRight, Trash2, Star } from 'lucide-react';
import { Button } from '@riverridge/design-system';
import type { AdminMediaDTO, AdminProductDetailDTO } from '@riverridge/shared-types';
import { workerCatalogueFetch, hasPerm } from '../../lib/catalogue-api';
import { useWorker } from '../layout/WorkerContext';

interface ProductMediaTabProps {
  product: AdminProductDetailDTO;
  onUpdated: () => Promise<void>;
  onBanner: (msg: { type: 'success' | 'error'; text: string } | null) => void;
}

function getPreviewUrl(url: string): string {
  const match = url.match(/\/public\/media\/([a-zA-Z0-9_-]+)$/);
  if (match) {
    return `/api/proxy/api/v1/worker/catalogue/media/${match[1]}/file`;
  }
  return url;
}

export function ProductMediaTab({ product, onUpdated, onBanner }: ProductMediaTabProps) {
  const { worker, csrfToken } = useWorker();
  const canWrite = hasPerm(worker.permissions, worker.roles, 'CATALOG_WRITE');

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [altText, setAltText] = useState(`${product.name} editorial view`);
  const [color, setColor] = useState('');
  const [variantId, setVariantId] = useState('');
  const [isPrimary, setIsPrimary] = useState(product.media.length === 0);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const distinctColors = Array.from(new Set(product.variants.map((v) => v.color)));

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      onBanner({ type: 'error', text: 'Select a JPEG, PNG, or WebP file first.' });
      return;
    }

    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('altText', altText.trim() || product.name);
    if (color) formData.append('color', color);
    if (variantId) formData.append('variantId', variantId);
    formData.append('isPrimary', isPrimary ? 'true' : 'false');

    setUploading(true);
    onBanner(null);
    try {
      await workerCatalogueFetch<AdminMediaDTO>(`/products/${product.id}/media`, {
        method: 'POST',
        csrfToken,
        formData,
      });
      setSelectedFile(null);
      onBanner({
        type: 'success',
        text: 'Image validated via magic bytes, re-encoded safely to WebP, and linked.',
      });
      await onUpdated();
    } catch (err: any) {
      onBanner({ type: 'error', text: err.message || 'Image upload rejected.' });
    } finally {
      setUploading(false);
    }
  };

  const handleSetPrimary = async (mediaId: string) => {
    setBusyId(mediaId);
    onBanner(null);
    try {
      await workerCatalogueFetch(`/products/${product.id}/media/${mediaId}`, {
        method: 'PATCH',
        csrfToken,
        body: { isPrimary: true },
      });
      onBanner({ type: 'success', text: 'Primary hero media updated.' });
      await onUpdated();
    } catch (err: any) {
      onBanner({ type: 'error', text: err.message || 'Failed to set primary media.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= product.media.length) return;
    const ids = product.media.map((m) => m.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(target, 0, moved);

    setBusyId(moved);
    onBanner(null);
    try {
      await workerCatalogueFetch(`/products/${product.id}/media/reorder`, {
        method: 'PATCH',
        csrfToken,
        body: { mediaIds: ids },
      });
      await onUpdated();
    } catch (err: any) {
      onBanner({ type: 'error', text: err.message || 'Failed to reorder gallery.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (mediaId: string) => {
    setBusyId(mediaId);
    onBanner(null);
    try {
      await workerCatalogueFetch(`/products/${product.id}/media/${mediaId}`, {
        method: 'DELETE',
        csrfToken,
      });
      onBanner({ type: 'success', text: 'Media asset removed.' });
      await onUpdated();
    } catch (err: any) {
      onBanner({ type: 'error', text: err.message || 'Failed to delete media.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 text-xs">
      {canWrite && (
        <form onSubmit={handleUpload} className="bg-white border border-[#E5E0D8] p-5 space-y-4">
          <div className="pb-3 border-b border-[#E5E0D8]">
            <h3 className="font-serif text-base font-semibold text-[#141414]">
              Secure Local Image Upload (JPEG / PNG / WebP)
            </h3>
            <p className="text-[#64748B] mt-0.5">
              Files are inspected by binary magic bytes, stripped of EXIF metadata, normalized to WebP, and protected behind draft-isolation checks until publication.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block font-medium text-[#141414] mb-1">Image File (Max 5MB) *</label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="w-full text-[11px] file:mr-2 file:py-1.5 file:px-3 file:border file:border-[#141414] file:bg-[#F5F2ED] file:text-[#141414] file:cursor-pointer"
              />
            </div>
            <div>
              <label className="block font-medium text-[#141414] mb-1">Alt Text *</label>
              <input
                required
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                className="w-full h-8 px-2.5 border border-[#CBD5E1]"
              />
            </div>
            <div>
              <label className="block font-medium text-[#141414] mb-1">Colour Swatch Tag</label>
              <select
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-full h-8 px-2 border border-[#CBD5E1] bg-white"
              >
                <option value="">All Colours / General</option>
                {distinctColors.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-[#141414] mb-1">Linked Variant SKU</label>
              <select
                value={variantId}
                onChange={(e) => setVariantId(e.target.value)}
                className="w-full h-8 px-2 border border-[#CBD5E1] bg-white"
              >
                <option value="">Product-Wide Gallery</option>
                {product.variants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.sku} ({v.color} / {v.size})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isPrimary}
                onChange={(e) => setIsPrimary(e.target.checked)}
              />
              <span>Set as primary hero image</span>
            </label>
            <Button
              type="submit"
              context="worker"
              isLoading={uploading}
              leadingIcon={<Upload size={13} />}
            >
              Upload &amp; Process Asset
            </Button>
          </div>
        </form>
      )}

      {/* Gallery Grid */}
      <div className="bg-white border border-[#E5E0D8] p-5">
        <h3 className="font-serif text-sm font-semibold text-[#141414] mb-4">
          Product Media Gallery ({product.media.length})
        </h3>
        {product.media.length === 0 ? (
          <p className="py-8 text-center text-[#64748B] border border-dashed border-[#CBD5E1]">
            No media assets uploaded yet. At least 1 image is required before publishing.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {product.media.map((m, idx) => (
              <div key={m.id} className="border border-[#E5E0D8] bg-[#FAF9F6] flex flex-col">
                <div className="relative aspect-[3/4] bg-[#E5E0D8] overflow-hidden">
                  <img
                    src={getPreviewUrl(m.url)}
                    alt={m.altText}
                    className="w-full h-full object-cover"
                  />
                  {m.isPrimary && (
                    <span className="absolute top-2 left-2 bg-[#141414] text-white text-[10px] font-mono uppercase px-2 py-0.5">
                      Primary
                    </span>
                  )}
                  <span className="absolute bottom-2 right-2 bg-white/95 border border-[#CBD5E1] text-[#141414] text-[10px] font-mono px-1.5 py-0.5">
                    #{idx + 1}
                  </span>
                </div>
                <div className="p-3 space-y-1.5 flex-1">
                  <p className="font-medium text-[#141414] line-clamp-1">{m.altText}</p>
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-mono text-[#64748B]">
                    <span>{m.width && m.height ? `${m.width}×${m.height}` : m.sourceType}</span>
                    {m.sizeBytes && <span>· {Math.round(m.sizeBytes / 1024)}KB</span>}
                    {m.color && <span>· {m.color}</span>}
                  </div>
                </div>
                {canWrite && (
                  <div className="px-3 py-2 border-t border-[#E5E0D8] bg-white flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0 || busyId === m.id}
                        onClick={() => handleMove(idx, -1)}
                        className="p-1 border border-[#CBD5E1] disabled:opacity-30 cursor-pointer"
                        title="Move Left"
                      >
                        <ArrowLeft size={11} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === product.media.length - 1 || busyId === m.id}
                        onClick={() => handleMove(idx, 1)}
                        className="p-1 border border-[#CBD5E1] disabled:opacity-30 cursor-pointer"
                        title="Move Right"
                      >
                        <ArrowRight size={11} />
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      {!m.isPrimary && (
                        <button
                          type="button"
                          disabled={busyId === m.id}
                          onClick={() => handleSetPrimary(m.id)}
                          className="px-2 py-1 border border-[#CBD5E1] text-[10px] font-medium hover:border-[#141414] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Star size={10} /> Primary
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === m.id}
                        onClick={() => handleDelete(m.id)}
                        className="p-1 border border-[#FECACA] text-[#7A1C30] hover:bg-[#FEF2F2] cursor-pointer"
                        title="Delete Asset"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
