'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Edit2, AlertCircle, CheckCircle2, X } from 'lucide-react';
import { WorkerShell } from '../../components/layout/WorkerShell';
import { useWorker } from '../../components/layout/WorkerContext';
import { CatalogueSubNav } from '../../components/catalogue/CatalogueSubNav';
import { Button } from '@riverridge/design-system';
import type { AdminCategoryDTO, AdminCouponDTO } from '@riverridge/shared-types';
import { workerCatalogueFetch, hasPerm } from '../../lib/catalogue-api';

function CouponsContent() {
  const { worker, csrfToken } = useWorker();
  const canManageCoupons = hasPerm(worker.permissions, worker.roles, 'COUPON_MANAGE');

  const [coupons, setCoupons] = useState<AdminCouponDTO[]>([]);
  const [categories, setCategories] = useState<AdminCategoryDTO[]>([]);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<AdminCouponDTO | null>(null);

  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'PERCENTAGE' | 'FIXED_AMOUNT'>('PERCENTAGE');
  const [discountValue, setDiscountValue] = useState('10');
  const [minOrderInr, setMinOrderInr] = useState('1500');
  const [maxDiscountInr, setMaxDiscountInr] = useState('1000');
  const [usageLimit, setUsageLimit] = useState('100');
  const [perCustomerLimit, setPerCustomerLimit] = useState('1');
  const [selectedCatId, setSelectedCatId] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [cRes, catRes] = await Promise.all([
        workerCatalogueFetch<AdminCouponDTO[]>('/coupons'),
        workerCatalogueFetch<AdminCategoryDTO[]>('/categories'),
      ]);
      setCoupons(cRes.data);
      setCategories(catRes.data);
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Failed to load coupons.' });
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setCode('');
    setDescription('');
    setDiscountType('PERCENTAGE');
    setDiscountValue('15');
    setMinOrderInr('1500');
    setMaxDiscountInr('1500');
    setUsageLimit('200');
    setPerCustomerLimit('1');
    setSelectedCatId('');
    setIsActive(true);
    setShowModal(true);
  };

  const openEdit = (c: AdminCouponDTO) => {
    setEditing(c);
    setCode(c.code);
    setDescription(c.description || '');
    setDiscountType(c.discountType);
    setDiscountValue(
      c.discountType === 'FIXED_AMOUNT' ? String(Math.round(c.discountValue / 100)) : String(c.discountValue)
    );
    setMinOrderInr(String(Math.round(c.minOrderValuePaise / 100)));
    setMaxDiscountInr(c.maxDiscountPaise ? String(Math.round(c.maxDiscountPaise / 100)) : '');
    setUsageLimit(c.usageLimit ? String(c.usageLimit) : '');
    setPerCustomerLimit(String(c.perCustomerLimit));
    setSelectedCatId(c.applicableCategoryIds?.[0] || '');
    setIsActive(c.isActive);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      const rawValue = Number(discountValue);
      const parsedDiscountValue =
        discountType === 'FIXED_AMOUNT' ? Math.round(rawValue * 100) : Math.round(rawValue);

      const payload: any = {
        description: description.trim() || null,
        discountType,
        discountValue: parsedDiscountValue,
        minOrderValuePaise: Math.round(Number(minOrderInr || 0) * 100),
        maxDiscountPaise: maxDiscountInr ? Math.round(Number(maxDiscountInr) * 100) : null,
        usageLimit: usageLimit ? Math.round(Number(usageLimit)) : null,
        perCustomerLimit: Math.max(1, Math.round(Number(perCustomerLimit || 1))),
        applicableCategoryIds: selectedCatId ? [selectedCatId] : null,
        isActive,
      };

      if (editing) {
        await workerCatalogueFetch(`/coupons/${editing.id}`, {
          method: 'PATCH',
          csrfToken,
          body: payload,
        });
        setBanner({
          type: 'success',
          text: `Updated coupon '${editing.code}' while preserving usageCount (${editing.usageCount}).`,
        });
      } else {
        payload.code = code.trim().toUpperCase();
        await workerCatalogueFetch('/coupons', {
          method: 'POST',
          csrfToken,
          body: payload,
        });
        setBanner({ type: 'success', text: `Created promotional coupon '${payload.code}'.` });
      }
      setShowModal(false);
      await loadData();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Failed to save coupon.' });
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
          <h2 className="font-serif text-base font-semibold text-[#141414]">Promotional Coupon Registry</h2>
          <p className="text-[#64748B]">
            Coupon redemption counters (`usageCount`) remain strictly immutable across edits.
          </p>
        </div>
        {canManageCoupons && (
          <Button size="sm" context="worker" leadingIcon={<Plus size={13} />} onClick={openCreate}>
            Create Coupon
          </Button>
        )}
      </div>

      <div className="bg-white border border-[#CBD5E1] overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-[#F8FAFC] border-b border-[#CBD5E1] text-[#475569] uppercase tracking-wider font-semibold">
            <tr>
              <th className="px-3 py-2.5">Code</th>
              <th className="px-3 py-2.5">Discount</th>
              <th className="px-3 py-2.5 text-right">Min Order</th>
              <th className="px-3 py-2.5 text-center">Redemptions</th>
              <th className="px-3 py-2.5">Status</th>
              {canManageCoupons && <th className="px-3 py-2.5 text-right">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E0D8]">
            {coupons.map((c) => (
              <tr key={c.id} className="hover:bg-[#FAF9F6]">
                <td className="px-3 py-2.5">
                  <span className="font-mono font-semibold text-[#141414]">{c.code}</span>
                  {c.description && <p className="text-[11px] text-[#64748B]">{c.description}</p>}
                </td>
                <td className="px-3 py-2.5 font-mono">
                  {c.discountType === 'PERCENTAGE'
                    ? `${c.discountValue}% OFF`
                    : `₹${Math.round(c.discountValue / 100)} FLAT`}
                  {c.maxDiscountInr && (
                    <span className="text-[#64748B] ml-1">(Cap {c.maxDiscountInr})</span>
                  )}
                </td>
                <td className="px-3 py-2.5 text-right font-mono">{c.minOrderValueInr}</td>
                <td className="px-3 py-2.5 text-center font-mono font-semibold">
                  {c.usageCount} / {c.usageLimit ?? '∞'}
                </td>
                <td className="px-3 py-2.5">
                  <span
                    className={`px-1.5 py-0.5 font-mono text-[10px] ${
                      c.isActive
                        ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
                        : 'bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1]'
                    }`}
                  >
                    {c.isActive ? 'ACTIVE' : 'DISABLED'}
                  </span>
                </td>
                {canManageCoupons && (
                  <td className="px-3 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => openEdit(c)}
                      className="px-2 py-1 border border-[#CBD5E1] bg-white hover:border-[#141414] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit2 size={11} /> Edit
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-[#141414]/60 flex items-center justify-center p-4">
          <div className="bg-white border border-[#141414] w-full max-w-md p-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E0D8] mb-4">
              <h3 className="font-serif text-base font-semibold text-[#141414]">
                {editing ? `Edit Coupon: ${editing.code}` : 'Create Promotional Coupon'}
              </h3>
              <button type="button" onClick={() => setShowModal(false)} className="cursor-pointer">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label className="block font-medium mb-1">Coupon Code *</label>
                <input
                  required
                  disabled={Boolean(editing)}
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="ATELIER15"
                  className="w-full h-8 px-2.5 border border-[#CBD5E1] font-mono disabled:bg-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Description</label>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full h-8 px-2.5 border border-[#CBD5E1]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Discount Type</label>
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as 'PERCENTAGE' | 'FIXED_AMOUNT')}
                    className="w-full h-8 px-2 border border-[#CBD5E1] bg-white"
                  >
                    <option value="PERCENTAGE">PERCENTAGE (%)</option>
                    <option value="FIXED_AMOUNT">FIXED AMOUNT (₹)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">
                    {discountType === 'PERCENTAGE' ? 'Percent (1–90)' : 'Amount (₹)'} *
                  </label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    className="w-full h-8 px-2.5 border border-[#CBD5E1] font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Min Order Value (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={minOrderInr}
                    onChange={(e) => setMinOrderInr(e.target.value)}
                    className="w-full h-8 px-2.5 border border-[#CBD5E1] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Max Discount Cap (₹)</label>
                  <input
                    type="number"
                    min={1}
                    value={maxDiscountInr}
                    onChange={(e) => setMaxDiscountInr(e.target.value)}
                    className="w-full h-8 px-2.5 border border-[#CBD5E1] font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Total Usage Limit</label>
                  <input
                    type="number"
                    min={1}
                    value={usageLimit}
                    onChange={(e) => setUsageLimit(e.target.value)}
                    className="w-full h-8 px-2.5 border border-[#CBD5E1] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Category Scope</label>
                  <select
                    value={selectedCatId}
                    onChange={(e) => setSelectedCatId(e.target.value)}
                    className="w-full h-8 px-2 border border-[#CBD5E1] bg-white"
                  >
                    <option value="">All Categories</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <span>Coupon is Active for Storefront Checkout</span>
              </label>
              <div className="pt-3 border-t border-[#E5E0D8] flex justify-end gap-2">
                <Button type="button" variant="outline" context="worker" onClick={() => setShowModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" context="worker" isLoading={saving}>
                  Save Coupon
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CouponsPage() {
  return (
    <WorkerShell
      pageTitle="Promotional Coupons"
      pageSubtitle="Manage storefront discount campaigns without overwriting redemption history"
    >
      <CouponsContent />
    </WorkerShell>
  );
}
