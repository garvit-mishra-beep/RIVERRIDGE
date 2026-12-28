'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Edit2, AlertCircle, CheckCircle2, X } from 'lucide-react';
import { WorkerShell } from '../../components/layout/WorkerShell';
import { useWorker } from '../../components/layout/WorkerContext';
import { CatalogueSubNav } from '../../components/catalogue/CatalogueSubNav';
import { Button } from '@riverridge/design-system';
import type { AdminCategoryDTO, AdminSizeGuideDTO } from '@riverridge/shared-types';
import { workerCatalogueFetch, hasPerm } from '../../lib/catalogue-api';

function SizeGuidesContent() {
  const { worker, csrfToken } = useWorker();
  const canWrite = hasPerm(worker.permissions, worker.roles, 'CATALOG_WRITE');

  const [guides, setGuides] = useState<AdminSizeGuideDTO[]>([]);
  const [categories, setCategories] = useState<AdminCategoryDTO[]>([]);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<AdminSizeGuideDTO | null>(null);
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [unit, setUnit] = useState<'INCHES' | 'CM'>('INCHES');
  const [rowsText, setRowsText] = useState(
    JSON.stringify(
      [
        { size: 'S', chest: '38', shoulder: '17', length: '28.5' },
        { size: 'M', chest: '40', shoulder: '17.5', length: '29.5' },
        { size: 'L', chest: '42', shoulder: '18.5', length: '30.5' },
      ],
      null,
      2
    )
  );
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [gRes, cRes] = await Promise.all([
        workerCatalogueFetch<AdminSizeGuideDTO[]>('/size-guides'),
        workerCatalogueFetch<AdminCategoryDTO[]>('/categories'),
      ]);
      setGuides(gRes.data);
      setCategories(cRes.data);
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Failed to load size guides.' });
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCategoryId(categories[0]?.id || '');
    setUnit('INCHES');
    setRowsText(
      JSON.stringify(
        [
          { size: 'S', chest: '38', length: '28' },
          { size: 'M', chest: '40', length: '29' },
        ],
        null,
        2
      )
    );
    setShowModal(true);
  };

  const openEdit = (g: AdminSizeGuideDTO) => {
    setEditing(g);
    setName(g.name);
    setCategoryId(g.categoryId || '');
    setUnit((g.unit as 'INCHES' | 'CM') || 'INCHES');
    setRowsText(JSON.stringify(g.measurementsJson || [], null, 2));
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      const measurementsJson = JSON.parse(rowsText);
      const body = {
        name: name.trim(),
        categoryId: categoryId || null,
        unit,
        isBodyMeasurement: false,
        measurementsJson,
      };
      if (editing) {
        await workerCatalogueFetch(`/size-guides/${editing.id}`, {
          method: 'PATCH',
          csrfToken,
          body,
        });
        setBanner({ type: 'success', text: `Updated size guide '${name}'.` });
      } else {
        await workerCatalogueFetch('/size-guides', {
          method: 'POST',
          csrfToken,
          body,
        });
        setBanner({ type: 'success', text: `Created size guide '${name}'.` });
      }
      setShowModal(false);
      await loadData();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Invalid JSON or failed to save size guide.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto text-xs space-y-5">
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

      <div className="bg-white border border-[#E5E0D8] p-4 flex items-center justify-between">
        <div>
          <h2 className="font-serif text-base font-semibold text-[#141414]">Garment Size Guides</h2>
          <p className="text-[#64748B]">Structured measurement charts synchronized to Storefront PDP size guide drawers.</p>
        </div>
        {canWrite && (
          <Button size="sm" context="worker" leadingIcon={<Plus size={13} />} onClick={openCreate}>
            New Size Guide
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {guides.map((g) => (
          <div key={g.id} className="bg-white border border-[#E5E0D8] p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-2">
              <div>
                <h3 className="font-serif text-sm font-semibold text-[#141414]">{g.name}</h3>
                <p className="text-[11px] font-mono text-[#64748B]">
                  {g.categoryName || 'Standalone'} · {g.unit} · {g.measurementsJson?.length || 0} size rows
                </p>
              </div>
              {canWrite && (
                <button
                  type="button"
                  onClick={() => openEdit(g)}
                  className="px-2 py-1 border border-[#CBD5E1] hover:border-[#141414] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Edit2 size={11} /> Edit
                </button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-mono text-[11px]">
                <thead>
                  <tr className="border-b border-[#E5E0D8] text-[#64748B]">
                    {g.measurementsJson?.[0] &&
                      Object.keys(g.measurementsJson[0]).map((col) => (
                        <th key={col} className="py-1.5 pr-3 uppercase">
                          {col}
                        </th>
                      ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {(g.measurementsJson || []).map((row, i) => (
                    <tr key={i}>
                      {Object.keys(g.measurementsJson[0] || {}).map((col) => (
                        <td key={col} className="py-1.5 pr-3">
                          {String(row[col] ?? '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-[#141414]/60 flex items-center justify-center p-4">
          <div className="bg-white border border-[#141414] w-full max-w-lg p-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E0D8] mb-4">
              <h3 className="font-serif text-base font-semibold text-[#141414]">
                {editing ? `Edit Size Guide` : 'Create Size Guide'}
              </h3>
              <button type="button" onClick={() => setShowModal(false)} className="cursor-pointer">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label className="block font-medium mb-1">Guide Name *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-8 px-2.5 border border-[#CBD5E1]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Category</label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full h-8 px-2 border border-[#CBD5E1] bg-white"
                  >
                    <option value="">General / Unscoped</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Unit</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as 'INCHES' | 'CM')}
                    className="w-full h-8 px-2 border border-[#CBD5E1] bg-white font-mono"
                  >
                    <option value="INCHES">INCHES</option>
                    <option value="CM">CM</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-medium mb-1">Measurements Matrix (JSON array) *</label>
                <textarea
                  required
                  rows={8}
                  value={rowsText}
                  onChange={(e) => setRowsText(e.target.value)}
                  className="w-full p-2.5 border border-[#CBD5E1] font-mono text-[11px]"
                />
              </div>
              <div className="pt-3 border-t border-[#E5E0D8] flex justify-end gap-2">
                <Button type="button" variant="outline" context="worker" onClick={() => setShowModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" context="worker" isLoading={saving}>
                  Save Size Guide
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SizeGuidesPage() {
  return (
    <WorkerShell pageTitle="Size Guides" pageSubtitle="Configure structured garment measurement tables">
      <SizeGuidesContent />
    </WorkerShell>
  );
}
