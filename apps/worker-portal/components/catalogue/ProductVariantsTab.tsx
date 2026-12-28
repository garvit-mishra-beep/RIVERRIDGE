'use client';

import React, { useState, useEffect } from 'react';
import { Layers, Plus, Save, Lock } from 'lucide-react';
import { Button } from '@riverridge/design-system';
import type {
  AdminColorAttributeDTO,
  AdminProductDetailDTO,
  AdminSizeAttributeDTO,
  AdminVariantDTO,
} from '@riverridge/shared-types';
import {
  workerCatalogueFetch,
  getProductStatusBadgeClass,
  hasPerm,
} from '../../lib/catalogue-api';
import { useWorker } from '../layout/WorkerContext';

interface ProductVariantsTabProps {
  product: AdminProductDetailDTO;
  onUpdated: () => Promise<void>;
  onBanner: (msg: { type: 'success' | 'error'; text: string } | null) => void;
}

export function ProductVariantsTab({ product, onUpdated, onBanner }: ProductVariantsTabProps) {
  const { worker, csrfToken } = useWorker();
  const canWrite = hasPerm(worker.permissions, worker.roles, 'CATALOG_WRITE');
  const canRetailWrite = hasPerm(worker.permissions, worker.roles, 'PRICING_RETAIL_WRITE');
  const canWholesaleRead = hasPerm(worker.permissions, worker.roles, 'PRICING_WHOLESALE_READ');
  const canWholesaleWrite = hasPerm(worker.permissions, worker.roles, 'PRICING_WHOLESALE_WRITE');

  const [colors, setColors] = useState<AdminColorAttributeDTO[]>([]);
  const [sizes, setSizes] = useState<AdminSizeAttributeDTO[]>([]);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);

  const [genMrpInr, setGenMrpInr] = useState('3499');
  const [genRetailInr, setGenRetailInr] = useState('2999');
  const [genWholesaleInr, setGenWholesaleInr] = useState('1450');
  const [genWeightGrams, setGenWeightGrams] = useState('260');
  const [generating, setGenerating] = useState(false);

  // Per-variant editable price/status buffers
  const [retailEdits, setRetailEdits] = useState<Record<string, { mrpInr: string; retailInr: string }>>({});
  const [wholesaleEdits, setWholesaleEdits] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    workerCatalogueFetch<{ colors: AdminColorAttributeDTO[]; sizes: AdminSizeAttributeDTO[] }>('/attributes')
      .then((res) => {
        setColors(res.data.colors.filter((c) => c.isActive));
        const categorySizes = res.data.sizes.filter(
          (s) => s.isActive && (!s.categoryId || s.categoryId === product.category.id)
        );
        setSizes(categorySizes.length > 0 ? categorySizes : res.data.sizes.filter((s) => s.isActive));
      })
      .catch(() => {});
  }, [product.category.id]);

  useEffect(() => {
    const rMap: Record<string, { mrpInr: string; retailInr: string }> = {};
    const wMap: Record<string, string> = {};
    for (const v of product.variants) {
      rMap[v.id] = {
        mrpInr: String(Math.round(v.mrpPaise / 100)),
        retailInr: String(Math.round(v.retailPricePaise / 100)),
      };
      wMap[v.id] = v.wholesalePricePaise !== null ? String(Math.round(v.wholesalePricePaise / 100)) : '';
    }
    setRetailEdits(rMap);
    setWholesaleEdits(wMap);
  }, [product.variants]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedColors.length === 0 || selectedSizes.length === 0) {
      onBanner({ type: 'error', text: 'Select at least one colour and one size to generate SKUs.' });
      return;
    }

    const mrpPaise = Math.round(Number(genMrpInr) * 100);
    const retailPricePaise = Math.round(Number(genRetailInr) * 100);
    const wholesalePricePaise = canWholesaleWrite ? Math.round(Number(genWholesaleInr || 0) * 100) : 0;
    const weightGrams = Number(genWeightGrams) > 0 ? Math.round(Number(genWeightGrams)) : null;

    if (!mrpPaise || !retailPricePaise || retailPricePaise > mrpPaise) {
      onBanner({ type: 'error', text: 'Ensure positive MRP and Retail Price (Retail Price <= MRP).' });
      return;
    }

    const combinations = [];
    for (const colorCode of selectedColors) {
      for (const sizeCode of selectedSizes) {
        combinations.push({
          colorCode,
          sizeCode,
          mrpPaise,
          retailPricePaise,
          wholesalePricePaise,
          weightGrams,
        });
      }
    }

    setGenerating(true);
    onBanner(null);
    try {
      await workerCatalogueFetch(`/products/${product.id}/variants/generate`, {
        method: 'POST',
        csrfToken,
        body: { combinations },
      });
      setSelectedColors([]);
      setSelectedSizes([]);
      onBanner({
        type: 'success',
        text: `Generated ${combinations.length} selective SKU variant(s) with 0 initial inventory positions.`,
      });
      await onUpdated();
    } catch (err: any) {
      onBanner({ type: 'error', text: err.message || 'Failed to generate SKU matrix.' });
    } finally {
      setGenerating(false);
    }
  };

  const handleStatusChange = async (variant: AdminVariantDTO, newStatus: string) => {
    setSavingId(variant.id);
    onBanner(null);
    try {
      await workerCatalogueFetch(`/variants/${variant.id}`, {
        method: 'PATCH',
        csrfToken,
        body: {
          expectedVersion: variant.version,
          status: newStatus,
        },
      });
      onBanner({ type: 'success', text: `Updated SKU ${variant.sku} status to ${newStatus}.` });
      await onUpdated();
    } catch (err: any) {
      onBanner({ type: 'error', text: err.message || 'Failed to update variant status.' });
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveRetailPrice = async (variant: AdminVariantDTO) => {
    const edit = retailEdits[variant.id];
    if (!edit) return;
    const mrpPaise = Math.round(Number(edit.mrpInr) * 100);
    const retailPricePaise = Math.round(Number(edit.retailInr) * 100);

    setSavingId(variant.id);
    onBanner(null);
    try {
      await workerCatalogueFetch(`/variants/${variant.id}/retail-price`, {
        method: 'PATCH',
        csrfToken,
        body: {
          expectedVersion: variant.version,
          mrpPaise,
          retailPricePaise,
        },
      });
      onBanner({ type: 'success', text: `Saved retail price for SKU ${variant.sku}.` });
      await onUpdated();
    } catch (err: any) {
      onBanner({ type: 'error', text: err.message || 'Failed to update retail price.' });
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveWholesalePrice = async (variant: AdminVariantDTO) => {
    const val = Number(wholesaleEdits[variant.id] || 0);
    const wholesalePricePaise = Math.round(val * 100);
    setSavingId(variant.id);
    onBanner(null);
    try {
      await workerCatalogueFetch(`/variants/${variant.id}/wholesale-price`, {
        method: 'PUT',
        csrfToken,
        body: { wholesalePricePaise },
      });
      onBanner({ type: 'success', text: `Saved private wholesale B2B pricing for SKU ${variant.sku}.` });
      await onUpdated();
    } catch (err: any) {
      onBanner({ type: 'error', text: err.message || 'Failed to save wholesale pricing.' });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6 text-xs">
      {/* Selective Variant Matrix Generator */}
      {canWrite && (
        <form onSubmit={handleGenerate} className="bg-white border border-[#E5E0D8] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E0D8]">
            <div>
              <h3 className="font-serif text-base font-semibold text-[#141414] flex items-center gap-2">
                <Layers size={15} className="text-[#7A1C30]" />
                Selective Variant &amp; SKU Matrix Generator
              </h3>
              <p className="text-[#64748B] mt-0.5">
                Choose canonical colour and size combinations. New SKUs initialize strictly with 0 stock (managed in Phase 10).
              </p>
            </div>
            <span className="font-mono text-[11px] bg-[#F5F2ED] border border-[#D6CFC4] px-2.5 py-1 text-[#141414]">
              Selected Combinations: <strong>{selectedColors.length * selectedSizes.length}</strong>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <p className="font-medium text-[#141414] mb-2">1. Select Colour Attributes</p>
              <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                {colors.map((c) => {
                  const checked = selectedColors.includes(c.code);
                  return (
                    <label
                      key={c.id}
                      className={`flex items-center gap-2 p-2 border cursor-pointer ${
                        checked ? 'border-[#7A1C30] bg-[#FEF2F2]/40' : 'border-[#E5E0D8] bg-[#FAF9F6]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedColors((prev) =>
                            checked ? prev.filter((x) => x !== c.code) : [...prev, c.code]
                          )
                        }
                      />
                      <span
                        className="w-3.5 h-3.5 border border-[#141414]/20 shrink-0"
                        style={{ backgroundColor: c.hexCode }}
                      />
                      <span className="truncate font-medium">{c.name}</span>
                      <span className="ml-auto font-mono text-[10px] text-[#64748B]">{c.code}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="font-medium text-[#141414] mb-2">2. Select Size Attributes</p>
              <div className="grid grid-cols-3 gap-2 max-h-44 overflow-y-auto pr-1">
                {sizes.map((s) => {
                  const checked = selectedSizes.includes(s.code);
                  return (
                    <label
                      key={s.id}
                      className={`flex items-center gap-2 p-2 border cursor-pointer ${
                        checked ? 'border-[#7A1C30] bg-[#FEF2F2]/40' : 'border-[#E5E0D8] bg-[#FAF9F6]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedSizes((prev) =>
                            checked ? prev.filter((x) => x !== s.code) : [...prev, s.code]
                          )
                        }
                      />
                      <span className="font-mono font-semibold">{s.code}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#E5E0D8]">
            <div>
              <label className="block font-medium text-[#141414] mb-1">Default MRP (₹)</label>
              <input
                type="number"
                min={1}
                value={genMrpInr}
                onChange={(e) => setGenMrpInr(e.target.value)}
                className="w-full h-8 px-2.5 border border-[#CBD5E1] font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-[#141414] mb-1">Default Selling Price (₹)</label>
              <input
                type="number"
                min={1}
                value={genRetailInr}
                onChange={(e) => setGenRetailInr(e.target.value)}
                className="w-full h-8 px-2.5 border border-[#CBD5E1] font-mono"
              />
            </div>
            {canWholesaleWrite && (
              <div>
                <label className="block font-medium text-[#141414] mb-1">Private Wholesale (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={genWholesaleInr}
                  onChange={(e) => setGenWholesaleInr(e.target.value)}
                  className="w-full h-8 px-2.5 border border-[#CBD5E1] font-mono"
                />
              </div>
            )}
            <div>
              <label className="block font-medium text-[#141414] mb-1">Garment Weight (g)</label>
              <input
                type="number"
                min={1}
                value={genWeightGrams}
                onChange={(e) => setGenWeightGrams(e.target.value)}
                className="w-full h-8 px-2.5 border border-[#CBD5E1] font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              context="worker"
              isLoading={generating}
              leadingIcon={<Plus size={13} />}
            >
              Generate Selected SKUs
            </Button>
          </div>
        </form>
      )}

      {/* Existing SKU Variants & Pricing Table */}
      <div className="bg-white border border-[#E5E0D8] overflow-x-auto">
        <div className="px-4 py-3 border-b border-[#E5E0D8] bg-[#FAF9F6] flex items-center justify-between">
          <h3 className="font-serif text-sm font-semibold text-[#141414]">
            Configured SKU Variants ({product.variants.length})
          </h3>
          {!canWholesaleRead && (
            <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B]">
              <Lock size={12} /> Wholesale cost fields restricted by RBAC
            </span>
          )}
        </div>

        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-[#F8FAFC] border-b border-[#CBD5E1] text-[#475569] uppercase tracking-wider font-semibold">
            <tr>
              <th className="px-3 py-2.5">SKU</th>
              <th className="px-3 py-2.5">Colour / Size</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5">Retail MRP &amp; Selling (₹)</th>
              {canWholesaleRead && <th className="px-3 py-2.5">Private Wholesale (₹)</th>}
              <th className="px-3 py-2.5 text-right">Stock (On / Sh / WS)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E0D8]">
            {product.variants.length === 0 ? (
              <tr>
                <td colSpan={canWholesaleRead ? 6 : 5} className="p-6 text-center text-[#64748B]">
                  No SKU variants generated yet. Use the Selective SKU Matrix Generator above.
                </td>
              </tr>
            ) : (
              product.variants.map((v) => {
                const rEdit = retailEdits[v.id] || {
                  mrpInr: String(Math.round(v.mrpPaise / 100)),
                  retailInr: String(Math.round(v.retailPricePaise / 100)),
                };
                return (
                  <tr key={v.id} className="hover:bg-[#FAF9F6]">
                    <td className="px-3 py-2.5 font-mono font-semibold text-[#141414]">
                      <div>{v.sku}</div>
                      {v.hasOperationalReferences && (
                        <span className="text-[10px] text-[#64748B] font-normal">Has order/PO refs</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 border border-[#141414]/20 shrink-0"
                          style={{ backgroundColor: v.colorHex }}
                        />
                        <span>{v.color}</span>
                        <span className="font-mono font-semibold px-1.5 py-0.5 bg-[#F5F2ED] border border-[#E5E0D8]">
                          {v.size}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      {canWrite ? (
                        <select
                          aria-label={`Status for ${v.sku}`}
                          disabled={savingId === v.id}
                          value={v.status}
                          onChange={(e) => handleStatusChange(v, e.target.value)}
                          className={`h-7 px-2 text-[11px] font-mono ${getProductStatusBadgeClass(v.status)}`}
                        >
                          <option value="DRAFT">DRAFT</option>
                          <option value="PUBLISHED">PUBLISHED</option>
                          <option value="UNPUBLISHED">UNPUBLISHED</option>
                          <option value="ARCHIVED">ARCHIVED</option>
                        </select>
                      ) : (
                        <span className={`px-1.5 py-0.5 text-[10px] font-mono ${getProductStatusBadgeClass(v.status)}`}>
                          {v.status}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      {canRetailWrite ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={1}
                            aria-label={`MRP for ${v.sku}`}
                            value={rEdit.mrpInr}
                            onChange={(e) =>
                              setRetailEdits((prev) => ({
                                ...prev,
                                [v.id]: { ...rEdit, mrpInr: e.target.value },
                              }))
                            }
                            className="w-20 h-7 px-2 border border-[#CBD5E1] font-mono"
                            title="MRP (₹)"
                          />
                          <input
                            type="number"
                            min={1}
                            aria-label={`Retail price for ${v.sku}`}
                            value={rEdit.retailInr}
                            onChange={(e) =>
                              setRetailEdits((prev) => ({
                                ...prev,
                                [v.id]: { ...rEdit, retailInr: e.target.value },
                              }))
                            }
                            className="w-20 h-7 px-2 border border-[#CBD5E1] font-mono"
                            title="Selling Price (₹)"
                          />
                          <button
                            type="button"
                            disabled={savingId === v.id}
                            onClick={() => handleSaveRetailPrice(v)}
                            className="h-7 px-2 border border-[#141414] bg-[#141414] text-white hover:bg-[#7A1C30] inline-flex items-center gap-1 cursor-pointer"
                            title="Save Retail Price"
                          >
                            <Save size={11} />
                          </button>
                        </div>
                      ) : (
                        <span className="font-mono tnum">
                          {v.retailPriceInr} <span className="text-[#94A3B8] line-through">{v.mrpInr}</span>
                        </span>
                      )}
                    </td>
                    {canWholesaleRead && (
                      <td className="px-3 py-2.5">
                        {canWholesaleWrite ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={1}
                              aria-label={`Wholesale price for ${v.sku}`}
                              value={wholesaleEdits[v.id] ?? ''}
                              onChange={(e) =>
                                setWholesaleEdits((prev) => ({ ...prev, [v.id]: e.target.value }))
                              }
                              className="w-20 h-7 px-2 border border-[#CBD5E1] font-mono"
                            />
                            <button
                              type="button"
                              disabled={savingId === v.id}
                              onClick={() => handleSaveWholesalePrice(v)}
                              className="h-7 px-2 border border-[#CBD5E1] bg-white text-[#141414] hover:border-[#141414] cursor-pointer"
                              title="Save Wholesale Price"
                            >
                              <Save size={11} />
                            </button>
                          </div>
                        ) : (
                          <span className="font-mono tnum text-[#334155]">
                            {v.wholesalePriceInr || '—'}
                          </span>
                        )}
                      </td>
                    )}
                    <td className="px-3 py-2.5 text-right font-mono tnum text-[#475569]">
                      {v.onlineAvailable} / {v.sharedAvailable} / {v.wholesaleAvailable}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
