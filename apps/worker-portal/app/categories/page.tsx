'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Edit2, AlertCircle, CheckCircle2, X } from 'lucide-react';
import { WorkerShell } from '../../components/layout/WorkerShell';
import { useWorker } from '../../components/layout/WorkerContext';
import { CatalogueSubNav } from '../../components/catalogue/CatalogueSubNav';
import { Button } from '@riverridge/design-system';
import type { AdminCategoryDTO } from '@riverridge/shared-types';
import { workerCatalogueFetch, hasPerm } from '../../lib/catalogue-api';

function CategoriesContent() {
  const { worker, csrfToken } = useWorker();
  const canWrite = hasPerm(worker.permissions, worker.roles, 'CATALOG_WRITE');

  const [categories, setCategories] = useState<AdminCategoryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [editing, setEditing] = useState<AdminCategoryDTO | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [parentId, setParentId] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await workerCatalogueFetch<AdminCategoryDTO[]>('/categories');
      setCategories(res.data);
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Failed to load categories.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setSlug('');
    setDescription('');
    setParentId('');
    setSortOrder('0');
    setIsActive(true);
    setShowModal(true);
  };

  const openEdit = (cat: AdminCategoryDTO) => {
    setEditing(cat);
    setName(cat.name);
    setSlug(cat.slug);
    setDescription(cat.description || '');
    setParentId(cat.parentId || '');
    setSortOrder(String(cat.sortOrder));
    setIsActive(cat.isActive);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      const payload = {
        name: name.trim(),
        slug: slug.trim().toLowerCase(),
        description: description.trim() || null,
        parentId: parentId || null,
        sortOrder: Number(sortOrder) || 0,
        isActive,
      };
      if (editing) {
        await workerCatalogueFetch(`/categories/${editing.id}`, {
          method: 'PATCH',
          csrfToken,
          body: payload,
        });
        setBanner({ type: 'success', text: `Category '${name}' updated.` });
      } else {
        await workerCatalogueFetch('/categories', {
          method: 'POST',
          csrfToken,
          body: payload,
        });
        setBanner({ type: 'success', text: `Category '${name}' created.` });
      }
      setShowModal(false);
      await loadCategories();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Failed to save category.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto text-xs">
      <CatalogueSubNav />

      {banner && (
        <div
          className={`mb-4 px-3.5 py-2.5 border flex items-center justify-between gap-2 ${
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

      <div className="bg-white border border-[#E5E0D8] p-4 mb-4 flex items-center justify-between">
        <div>
          <h2 className="font-serif text-base font-semibold text-[#141414]">Category Taxonomy Tree</h2>
          <p className="text-[#64748B]">Server validates circular parent cycles before saving hierarchy edits.</p>
        </div>
        {canWrite && (
          <Button size="sm" context="worker" leadingIcon={<Plus size={13} />} onClick={openCreate}>
            Add Category
          </Button>
        )}
      </div>

      <div className="bg-white border border-[#CBD5E1] overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-[#F8FAFC] border-b border-[#CBD5E1] text-[#475569] uppercase tracking-wider font-semibold">
            <tr>
              <th className="px-3 py-2.5">Name</th>
              <th className="px-3 py-2.5">Slug</th>
              <th className="px-3 py-2.5">Parent</th>
              <th className="px-3 py-2.5 text-center">Order</th>
              <th className="px-3 py-2.5 text-center">Products</th>
              <th className="px-3 py-2.5">Status</th>
              {canWrite && <th className="px-3 py-2.5 text-right">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E0D8]">
            {loading ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-[#64748B]">
                  Loading category tree...
                </td>
              </tr>
            ) : (
              categories.map((cat) => (
                <tr key={cat.id} className="hover:bg-[#FAF9F6]">
                  <td className="px-3 py-2.5 font-semibold text-[#141414]">
                    {cat.parentId ? <span className="text-[#94A3B8] mr-1.5">└─</span> : null}
                    {cat.name}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[#64748B]">/{cat.slug}</td>
                  <td className="px-3 py-2.5 text-[#475569]">{cat.parentName || 'Root'}</td>
                  <td className="px-3 py-2.5 text-center font-mono">{cat.sortOrder}</td>
                  <td className="px-3 py-2.5 text-center font-mono font-semibold">{cat.productCount}</td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`px-1.5 py-0.5 font-mono text-[10px] ${
                        cat.isActive
                          ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
                          : 'bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1]'
                      }`}
                    >
                      {cat.isActive ? 'ACTIVE' : 'INACTIVE'}
                    </span>
                  </td>
                  {canWrite && (
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => openEdit(cat)}
                        className="px-2 py-1 border border-[#CBD5E1] bg-white hover:border-[#141414] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit2 size={11} /> Edit
                      </button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-[#141414]/60 flex items-center justify-center p-4">
          <div className="bg-white border border-[#141414] w-full max-w-md p-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E0D8] mb-4">
              <h3 className="font-serif text-base font-semibold text-[#141414]">
                {editing ? `Edit Category: ${editing.name}` : 'Create Category'}
              </h3>
              <button type="button" onClick={() => setShowModal(false)} className="cursor-pointer">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block font-medium mb-1">Name *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (!editing) {
                      setSlug(
                        e.target.value
                          .toLowerCase()
                          .trim()
                          .replace(/[^a-z0-9]+/g, '-')
                          .replace(/^-+|-+$/g, '')
                      );
                    }
                  }}
                  className="w-full h-8 px-2.5 border border-[#CBD5E1]"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Slug *</label>
                <input
                  required
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase())}
                  className="w-full h-8 px-2.5 border border-[#CBD5E1] font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Parent Category</label>
                <select
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                  className="w-full h-8 px-2 border border-[#CBD5E1] bg-white"
                >
                  <option value="">None (Top-Level Root)</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Sort Order</label>
                  <input
                    type="number"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="w-full h-8 px-2.5 border border-[#CBD5E1] font-mono"
                  />
                </div>
                <div className="flex items-end pb-1.5">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                    />
                    <span>Active</span>
                  </label>
                </div>
              </div>
              <div>
                <label className="block font-medium mb-1">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-2 border border-[#CBD5E1]"
                />
              </div>
              <div className="pt-3 border-t border-[#E5E0D8] flex justify-end gap-2">
                <Button type="button" variant="outline" context="worker" onClick={() => setShowModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" context="worker" isLoading={saving}>
                  Save Category
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CategoriesPage() {
  return (
    <WorkerShell pageTitle="Category Taxonomy" pageSubtitle="Organize storefront hierarchy and parent-child category trees">
      <CategoriesContent />
    </WorkerShell>
  );
}
