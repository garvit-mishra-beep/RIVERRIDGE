'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Plus, ExternalLink, AlertCircle, CheckCircle2, X } from 'lucide-react';
import { WorkerShell } from '../../components/layout/WorkerShell';
import { useWorker } from '../../components/layout/WorkerContext';
import { CatalogueSubNav } from '../../components/catalogue/CatalogueSubNav';
import { Button } from '@riverridge/design-system';
import type { AdminCollectionDTO } from '@riverridge/shared-types';
import { workerCatalogueFetch, hasPerm } from '../../lib/catalogue-api';

function CollectionsContent() {
  const { worker, csrfToken } = useWorker();
  const canWrite = hasPerm(worker.permissions, worker.roles, 'CATALOG_WRITE');

  const [collections, setCollections] = useState<AdminCollectionDTO[]>([]);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [isPublished, setIsPublished] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadCollections = useCallback(async () => {
    try {
      const res = await workerCatalogueFetch<AdminCollectionDTO[]>('/collections');
      setCollections(res.data);
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Failed to load collections.' });
    }
  }, []);

  useEffect(() => {
    loadCollections();
  }, [loadCollections]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      await workerCatalogueFetch('/collections', {
        method: 'POST',
        csrfToken,
        body: {
          name: name.trim(),
          slug: slug.trim().toLowerCase(),
          description: description.trim() || null,
          sortOrder: Number(sortOrder) || 0,
          isPublished,
        },
      });
      setShowCreate(false);
      setName('');
      setSlug('');
      setDescription('');
      setBanner({ type: 'success', text: `Collection '${name}' created.` });
      await loadCollections();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Failed to create collection.' });
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (c: AdminCollectionDTO) => {
    try {
      await workerCatalogueFetch(`/collections/${c.id}`, {
        method: 'PATCH',
        csrfToken,
        body: { isPublished: !c.isPublished },
      });
      await loadCollections();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Failed to update collection publication.' });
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
          <h2 className="font-serif text-base font-semibold text-[#141414]">Editorial Collections</h2>
          <p className="text-[#64748B]">Only PUBLISHED products appear on Storefront collection pages.</p>
        </div>
        {canWrite && (
          <Button size="sm" context="worker" leadingIcon={<Plus size={13} />} onClick={() => setShowCreate(true)}>
            New Collection
          </Button>
        )}
      </div>

      <div className="bg-white border border-[#CBD5E1] overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-[#F8FAFC] border-b border-[#CBD5E1] text-[#475569] uppercase tracking-wider font-semibold">
            <tr>
              <th className="px-3 py-2.5">Collection</th>
              <th className="px-3 py-2.5">Slug</th>
              <th className="px-3 py-2.5 text-center">Order</th>
              <th className="px-3 py-2.5 text-center">Published / Total Items</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E0D8]">
            {collections.map((c) => (
              <tr key={c.id} className="hover:bg-[#FAF9F6]">
                <td className="px-3 py-2.5 font-semibold text-[#141414]">
                  <Link href={`/collections/${c.id}`} className="hover:text-[#7A1C30]">
                    {c.name}
                  </Link>
                </td>
                <td className="px-3 py-2.5 font-mono text-[#64748B]">/{c.slug}</td>
                <td className="px-3 py-2.5 text-center font-mono">{c.sortOrder}</td>
                <td className="px-3 py-2.5 text-center font-mono">
                  {c.publishedProductCount} / {c.totalProductCount}
                </td>
                <td className="px-3 py-2.5">
                  {canWrite ? (
                    <button
                      type="button"
                      onClick={() => togglePublish(c)}
                      className={`px-2 py-0.5 font-mono text-[10px] cursor-pointer ${
                        c.isPublished
                          ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
                          : 'bg-[#F5F2ED] text-[#141414] border border-[#D6CFC4]'
                      }`}
                    >
                      {c.isPublished ? 'PUBLISHED' : 'DRAFT'}
                    </button>
                  ) : (
                    <span className="font-mono text-[10px]">{c.isPublished ? 'PUBLISHED' : 'DRAFT'}</span>
                  )}
                </td>
                <td className="px-3 py-2.5 text-right">
                  <Link
                    href={`/collections/${c.id}`}
                    className="px-2.5 py-1 border border-[#CBD5E1] bg-white hover:border-[#141414] inline-flex items-center gap-1"
                  >
                    <span>Curate Items</span>
                    <ExternalLink size={11} />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 bg-[#141414]/60 flex items-center justify-center p-4">
          <div className="bg-white border border-[#141414] w-full max-w-md p-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E0D8] mb-4">
              <h3 className="font-serif text-base font-semibold text-[#141414]">Create Collection</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="cursor-pointer">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="block font-medium mb-1">Collection Name *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setSlug(
                      e.target.value
                        .toLowerCase()
                        .trim()
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/^-+|-+$/g, '')
                    );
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
                <label className="block font-medium mb-1">Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-2 border border-[#CBD5E1]"
                />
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
                      checked={isPublished}
                      onChange={(e) => setIsPublished(e.target.checked)}
                    />
                    <span>Publish immediately</span>
                  </label>
                </div>
              </div>
              <div className="pt-3 border-t border-[#E5E0D8] flex justify-end gap-2">
                <Button type="button" variant="outline" context="worker" onClick={() => setShowCreate(false)}>
                  Cancel
                </Button>
                <Button type="submit" context="worker" isLoading={saving}>
                  Create Collection
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CollectionsPage() {
  return (
    <WorkerShell pageTitle="Curated Collections" pageSubtitle="Configure seasonal edits and storefront collection visibility">
      <CollectionsContent />
    </WorkerShell>
  );
}
