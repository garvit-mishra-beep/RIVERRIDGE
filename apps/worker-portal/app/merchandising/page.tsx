'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Save, AlertCircle, CheckCircle2, X } from 'lucide-react';
import { WorkerShell } from '../../components/layout/WorkerShell';
import { useWorker } from '../../components/layout/WorkerContext';
import { CatalogueSubNav } from '../../components/catalogue/CatalogueSubNav';
import { Button } from '@riverridge/design-system';
import type {
  AdminCollectionDTO,
  AdminProductListItemDTO,
  MerchandisingConfigDTO,
} from '@riverridge/shared-types';
import { workerCatalogueFetch, hasPerm } from '../../lib/catalogue-api';

function MerchandisingContent() {
  const { worker, csrfToken } = useWorker();
  const canMerch = hasPerm(worker.permissions, worker.roles, 'MERCHANDISING_WRITE');

  const [config, setConfig] = useState<MerchandisingConfigDTO | null>(null);
  const [products, setProducts] = useState<AdminProductListItemDTO[]>([]);
  const [collections, setCollections] = useState<AdminCollectionDTO[]>([]);

  const [heroEyebrow, setHeroEyebrow] = useState('');
  const [heroTitle, setHeroTitle] = useState('');
  const [heroSubtitle, setHeroSubtitle] = useState('');
  const [heroCtaLabel, setHeroCtaLabel] = useState('');
  const [heroCtaHref, setHeroCtaHref] = useState('');
  const [campaignBannerTitle, setCampaignBannerTitle] = useState('');
  const [campaignBannerSubtitle, setCampaignBannerSubtitle] = useState('');
  const [campaignBannerActive, setCampaignBannerActive] = useState(false);
  const [featuredProductIds, setFeaturedProductIds] = useState<string[]>([]);
  const [featuredCollectionIds, setFeaturedCollectionIds] = useState<string[]>([]);
  const [newArrivalProductIds, setNewArrivalProductIds] = useState<string[]>([]);

  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [mRes, pRes, cRes] = await Promise.all([
        workerCatalogueFetch<MerchandisingConfigDTO>('/merchandising'),
        workerCatalogueFetch<AdminProductListItemDTO[]>('/products?limit=50'),
        workerCatalogueFetch<AdminCollectionDTO[]>('/collections'),
      ]);
      const cfg = mRes.data;
      setConfig(cfg);
      setHeroEyebrow(cfg.heroEyebrow);
      setHeroTitle(cfg.heroTitle);
      setHeroSubtitle(cfg.heroSubtitle);
      setHeroCtaLabel(cfg.heroCtaLabel);
      setHeroCtaHref(cfg.heroCtaHref);
      setCampaignBannerTitle(cfg.campaignBannerTitle || '');
      setCampaignBannerSubtitle(cfg.campaignBannerSubtitle || '');
      setCampaignBannerActive(cfg.campaignBannerActive);
      setFeaturedProductIds(cfg.featuredProducts.map((p) => p.id));
      setFeaturedCollectionIds(cfg.featuredCollections.map((c) => c.id));
      setNewArrivalProductIds(cfg.newArrivals.map((p) => p.id));
      setProducts(pRes.data);
      setCollections(cRes.data);
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Failed to load merchandising settings.' });
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const toggleId = (list: string[], setter: (v: string[]) => void, id: string) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      const res = await workerCatalogueFetch<MerchandisingConfigDTO>('/merchandising', {
        method: 'PUT',
        csrfToken,
        body: {
          heroEyebrow: heroEyebrow.trim(),
          heroTitle: heroTitle.trim(),
          heroSubtitle: heroSubtitle.trim(),
          heroCtaLabel: heroCtaLabel.trim(),
          heroCtaHref: heroCtaHref.trim(),
          campaignBannerTitle: campaignBannerTitle.trim() || null,
          campaignBannerSubtitle: campaignBannerSubtitle.trim() || null,
          campaignBannerActive,
          featuredProductIds,
          featuredCollectionIds,
          newArrivalProductIds,
        },
      });
      setConfig(res.data);
      setBanner({
        type: 'success',
        text: 'Storefront homepage hero, campaign banner & merchandising selections synchronized live.',
      });
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Failed to update merchandising settings.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-[1260px] mx-auto text-xs space-y-5">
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

      <form onSubmit={handleSave} className="space-y-6">
        <div className="bg-white border border-[#E5E0D8] p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E5E0D8]">
            <div>
              <h2 className="font-serif text-base font-semibold text-[#141414]">
                Storefront Editorial Hero &amp; Campaign Banner
              </h2>
              <p className="text-[#64748B]">
                Live database configuration powering the customer storefront homepage.
              </p>
            </div>
            {config && (
              <span className="font-mono text-[11px] text-[#64748B]">
                Key: {config.key}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium mb-1">Hero Eyebrow *</label>
              <input
                disabled={!canMerch}
                required
                value={heroEyebrow}
                onChange={(e) => setHeroEyebrow(e.target.value)}
                className="w-full h-9 px-3 border border-[#CBD5E1] disabled:bg-[#F8FAFC]"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Hero Headline *</label>
              <input
                disabled={!canMerch}
                required
                value={heroTitle}
                onChange={(e) => setHeroTitle(e.target.value)}
                className="w-full h-9 px-3 border border-[#CBD5E1] disabled:bg-[#F8FAFC]"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium mb-1">Hero Subtitle *</label>
            <textarea
              disabled={!canMerch}
              required
              rows={2}
              value={heroSubtitle}
              onChange={(e) => setHeroSubtitle(e.target.value)}
              className="w-full p-2.5 border border-[#CBD5E1] disabled:bg-[#F8FAFC]"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium mb-1">Primary CTA Label *</label>
              <input
                disabled={!canMerch}
                required
                value={heroCtaLabel}
                onChange={(e) => setHeroCtaLabel(e.target.value)}
                className="w-full h-9 px-3 border border-[#CBD5E1] disabled:bg-[#F8FAFC]"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Primary CTA Route *</label>
              <input
                disabled={!canMerch}
                required
                value={heroCtaHref}
                onChange={(e) => setHeroCtaHref(e.target.value)}
                className="w-full h-9 px-3 border border-[#CBD5E1] font-mono disabled:bg-[#F8FAFC]"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#E5E0D8] grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block font-medium mb-1">Campaign Banner Headline</label>
              <input
                disabled={!canMerch}
                placeholder="Autumn / Winter Atelier Drop"
                value={campaignBannerTitle}
                onChange={(e) => setCampaignBannerTitle(e.target.value)}
                className="w-full h-9 px-3 border border-[#CBD5E1] disabled:bg-[#F8FAFC]"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Campaign Banner Note</label>
              <input
                disabled={!canMerch}
                placeholder="Complimentary Express Dispatch Over ₹2,000"
                value={campaignBannerSubtitle}
                onChange={(e) => setCampaignBannerSubtitle(e.target.value)}
                className="w-full h-9 px-3 border border-[#CBD5E1] disabled:bg-[#F8FAFC]"
              />
            </div>
            <label className="flex items-center gap-2 h-9 px-3 border border-[#E5E0D8] bg-[#FAF9F6] cursor-pointer">
              <input
                disabled={!canMerch}
                type="checkbox"
                checked={campaignBannerActive}
                onChange={(e) => setCampaignBannerActive(e.target.checked)}
              />
              <span className="font-medium">Show Storefront Campaign Banner</span>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-white border border-[#E5E0D8] p-4">
            <h3 className="font-serif text-sm font-semibold text-[#141414] mb-2">
              Featured Products ({featuredProductIds.length})
            </h3>
            <div className="max-h-60 overflow-y-auto space-y-1.5">
              {products.map((p) => (
                <label key={p.id} className="flex items-center gap-2 p-1.5 border border-[#F1F5F9] cursor-pointer">
                  <input
                    disabled={!canMerch}
                    type="checkbox"
                    checked={featuredProductIds.includes(p.id)}
                    onChange={() => toggleId(featuredProductIds, setFeaturedProductIds, p.id)}
                  />
                  <span className="truncate">{p.name}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#E5E0D8] p-4">
            <h3 className="font-serif text-sm font-semibold text-[#141414] mb-2">
              New Arrivals ({newArrivalProductIds.length})
            </h3>
            <div className="max-h-60 overflow-y-auto space-y-1.5">
              {products.map((p) => (
                <label key={p.id} className="flex items-center gap-2 p-1.5 border border-[#F1F5F9] cursor-pointer">
                  <input
                    disabled={!canMerch}
                    type="checkbox"
                    checked={newArrivalProductIds.includes(p.id)}
                    onChange={() => toggleId(newArrivalProductIds, setNewArrivalProductIds, p.id)}
                  />
                  <span className="truncate">{p.name}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#E5E0D8] p-4">
            <h3 className="font-serif text-sm font-semibold text-[#141414] mb-2">
              Featured Collections ({featuredCollectionIds.length})
            </h3>
            <div className="max-h-60 overflow-y-auto space-y-1.5">
              {collections.map((c) => (
                <label key={c.id} className="flex items-center gap-2 p-1.5 border border-[#F1F5F9] cursor-pointer">
                  <input
                    disabled={!canMerch}
                    type="checkbox"
                    checked={featuredCollectionIds.includes(c.id)}
                    onChange={() => toggleId(featuredCollectionIds, setFeaturedCollectionIds, c.id)}
                  />
                  <span className="truncate">{c.name}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {canMerch && (
          <div className="flex justify-end">
            <Button type="submit" context="worker" isLoading={saving} leadingIcon={<Save size={13} />}>
              Publish Merchandising Updates
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}

export default function MerchandisingPage() {
  return (
    <WorkerShell
      pageTitle="Storefront Merchandising"
      pageSubtitle="Control homepage editorial hero copy, campaign banners, featured garments & new arrivals"
    >
      <MerchandisingContent />
    </WorkerShell>
  );
}
