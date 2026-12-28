'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Plus, AlertCircle, CheckCircle2, X } from 'lucide-react';
import { WorkerShell } from '../../components/layout/WorkerShell';
import { useWorker } from '../../components/layout/WorkerContext';
import { CatalogueSubNav } from '../../components/catalogue/CatalogueSubNav';
import { Button } from '@riverridge/design-system';
import type { AdminCategoryDTO, AdminColorAttributeDTO, AdminSizeAttributeDTO } from '@riverridge/shared-types';
import { workerCatalogueFetch, hasPerm } from '../../lib/catalogue-api';

function AttributesContent() {
  const { worker, csrfToken } = useWorker();
  const canWrite = hasPerm(worker.permissions, worker.roles, 'CATALOG_WRITE');

  const [colors, setColors] = useState<AdminColorAttributeDTO[]>([]);
  const [sizes, setSizes] = useState<AdminSizeAttributeDTO[]>([]);
  const [categories, setCategories] = useState<AdminCategoryDTO[]>([]);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [colorCode, setColorCode] = useState('');
  const [colorName, setColorName] = useState('');
  const [colorHex, setColorHex] = useState('#7A1C30');

  const [sizeCode, setSizeCode] = useState('');
  const [sizeLabel, setSizeLabel] = useState('');
  const [sizeCatId, setSizeCatId] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [attrRes, catRes] = await Promise.all([
        workerCatalogueFetch<{ colors: AdminColorAttributeDTO[]; sizes: AdminSizeAttributeDTO[] }>('/attributes'),
        workerCatalogueFetch<AdminCategoryDTO[]>('/categories'),
      ]);
      setColors(attrRes.data.colors);
      setSizes(attrRes.data.sizes);
      setCategories(catRes.data);
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Failed to load attribute registries.' });
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddColor = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    try {
      await workerCatalogueFetch('/attributes/colors', {
        method: 'POST',
        csrfToken,
        body: {
          code: colorCode.trim().toUpperCase(),
          name: colorName.trim(),
          hexCode: colorHex.trim().toUpperCase(),
        },
      });
      setColorCode('');
      setColorName('');
      setBanner({ type: 'success', text: 'Canonical colour attribute added.' });
      await loadData();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Failed to add colour.' });
    }
  };

  const handleAddSize = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    try {
      await workerCatalogueFetch('/attributes/sizes', {
        method: 'POST',
        csrfToken,
        body: {
          code: sizeCode.trim().toUpperCase(),
          displayLabel: sizeLabel.trim(),
          categoryId: sizeCatId || null,
        },
      });
      setSizeCode('');
      setSizeLabel('');
      setBanner({ type: 'success', text: 'Canonical size attribute added.' });
      await loadData();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Failed to add size.' });
    }
  };

  const toggleColor = async (c: AdminColorAttributeDTO) => {
    try {
      await workerCatalogueFetch(`/attributes/colors/${c.id}/status`, {
        method: 'PATCH',
        csrfToken,
        body: { isActive: !c.isActive },
      });
      await loadData();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Failed to toggle colour.' });
    }
  };

  const toggleSize = async (s: AdminSizeAttributeDTO) => {
    try {
      await workerCatalogueFetch(`/attributes/sizes/${s.id}/status`, {
        method: 'PATCH',
        csrfToken,
        body: { isActive: !s.isActive },
      });
      await loadData();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Failed to toggle size.' });
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto text-xs space-y-6">
      <CatalogueSubNav />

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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Canonical Colours */}
        <div className="bg-white border border-[#E5E0D8] p-5 space-y-4">
          <h2 className="font-serif text-base font-semibold text-[#141414]">
            Canonical Colour Swatches ({colors.length})
          </h2>

          {canWrite && (
            <form onSubmit={handleAddColor} className="grid grid-cols-4 gap-2 pb-3 border-b border-[#E5E0D8]">
              <input
                required
                placeholder="CODE (e.g. BRG)"
                value={colorCode}
                onChange={(e) => setColorCode(e.target.value.toUpperCase())}
                className="h-8 px-2 border border-[#CBD5E1] font-mono"
              />
              <input
                required
                placeholder="Colour Name"
                value={colorName}
                onChange={(e) => setColorName(e.target.value)}
                className="h-8 px-2 border border-[#CBD5E1]"
              />
              <input
                required
                placeholder="#7A1C30"
                value={colorHex}
                onChange={(e) => setColorHex(e.target.value)}
                className="h-8 px-2 border border-[#CBD5E1] font-mono"
              />
              <Button type="submit" size="sm" context="worker" leadingIcon={<Plus size={12} />}>
                Add
              </Button>
            </form>
          )}

          <div className="divide-y divide-[#E5E0D8]">
            {colors.map((c) => (
              <div key={c.id} className="py-2 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-4 h-4 border border-[#141414]/20 shrink-0"
                    style={{ backgroundColor: c.hexCode }}
                  />
                  <span className="font-semibold text-[#141414]">{c.name}</span>
                  <span className="font-mono text-[#64748B]">{c.code}</span>
                  <span className="font-mono text-[11px] text-[#94A3B8]">{c.hexCode}</span>
                </div>
                {canWrite && (
                  <button
                    type="button"
                    onClick={() => toggleColor(c)}
                    className={`px-2 py-0.5 text-[10px] font-mono cursor-pointer ${
                      c.isActive
                        ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
                        : 'bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1]'
                    }`}
                  >
                    {c.isActive ? 'ACTIVE' : 'DISABLED'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Canonical Sizes */}
        <div className="bg-white border border-[#E5E0D8] p-5 space-y-4">
          <h2 className="font-serif text-base font-semibold text-[#141414]">
            Canonical Size Scales ({sizes.length})
          </h2>

          {canWrite && (
            <form onSubmit={handleAddSize} className="grid grid-cols-4 gap-2 pb-3 border-b border-[#E5E0D8]">
              <input
                required
                placeholder="Code (e.g. XXL)"
                value={sizeCode}
                onChange={(e) => setSizeCode(e.target.value.toUpperCase())}
                className="h-8 px-2 border border-[#CBD5E1] font-mono"
              />
              <input
                required
                placeholder="Display Label"
                value={sizeLabel}
                onChange={(e) => setSizeLabel(e.target.value)}
                className="h-8 px-2 border border-[#CBD5E1]"
              />
              <select
                value={sizeCatId}
                onChange={(e) => setSizeCatId(e.target.value)}
                className="h-8 px-2 border border-[#CBD5E1] bg-white"
              >
                <option value="">Universal</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <Button type="submit" size="sm" context="worker" leadingIcon={<Plus size={12} />}>
                Add
              </Button>
            </form>
          )}

          <div className="divide-y divide-[#E5E0D8]">
            {sizes.map((s) => (
              <div key={s.id} className="py-2 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono font-semibold px-1.5 py-0.5 bg-[#F5F2ED] border border-[#E5E0D8]">
                    {s.code}
                  </span>
                  <span className="text-[#141414]">{s.displayLabel}</span>
                  <span className="text-[11px] text-[#64748B]">({s.categoryName || 'Universal'})</span>
                </div>
                {canWrite && (
                  <button
                    type="button"
                    onClick={() => toggleSize(s)}
                    className={`px-2 py-0.5 text-[10px] font-mono cursor-pointer ${
                      s.isActive
                        ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
                        : 'bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1]'
                    }`}
                  >
                    {s.isActive ? 'ACTIVE' : 'DISABLED'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AttributesPage() {
  return (
    <WorkerShell pageTitle="Variant Attributes" pageSubtitle="Govern canonical colour codes, swatches & size scales">
      <AttributesContent />
    </WorkerShell>
  );
}
