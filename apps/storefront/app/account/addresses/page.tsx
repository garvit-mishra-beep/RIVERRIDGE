'use client';

import React, { useState, useEffect } from 'react';
import { MapPin, Plus, Trash2, Edit2, AlertCircle, CheckCircle2, X } from 'lucide-react';
import type { CustomerAddressDTO } from '@riverridge/shared-types';
import { getCsrfToken } from '../../../lib/csrf';

export default function AddressBookPage() {
  const [addresses, setAddresses] = useState<CustomerAddressDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);

  // Form State
  const [recipientName, setRecipientName] = useState('');
  const [phone, setPhone] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [addressType, setAddressType] = useState<'HOME' | 'WORK' | 'OTHER'>('HOME');
  const [isDefaultShipping, setIsDefaultShipping] = useState(false);
  const [isDefaultBilling, setIsDefaultBilling] = useState(false);

  // Status indicators
  const [saving, setSaving] = useState(false);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const fetchAddresses = () => {
    fetch('/api/proxy/api/v1/customer/addresses')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data?.data) {
          setAddresses(data.data);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchAddresses();
  }, []);

  const resetForm = () => {
    setRecipientName('');
    setPhone('');
    setAddressLine1('');
    setAddressLine2('');
    setCity('');
    setState('');
    setPostalCode('');
    setAddressType('HOME');
    setIsDefaultShipping(false);
    setIsDefaultBilling(false);
    setEditingAddressId(null);
    setIsFormOpen(false);
    setErrorNotice(null);
  };

  const handleOpenEdit = (addr: CustomerAddressDTO) => {
    setEditingAddressId(addr.id);
    setRecipientName(addr.recipientName);
    setPhone(addr.phone);
    setAddressLine1(addr.addressLine1);
    setAddressLine2(addr.addressLine2 || '');
    setCity(addr.city);
    setState(addr.state);
    setPostalCode(addr.postalCode);
    setAddressType(addr.addressType as any);
    setIsDefaultShipping(addr.isDefaultShipping);
    setIsDefaultBilling(addr.isDefaultBilling);
    setIsFormOpen(true);
    setErrorNotice(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorNotice(null);
    setSuccessNotice(null);

    const payload = {
      recipientName: recipientName.trim(),
      phone: phone.trim(),
      addressLine1: addressLine1.trim(),
      addressLine2: addressLine2.trim() || undefined,
      city: city.trim(),
      state: state.trim(),
      postalCode: postalCode.trim(),
      country: 'IN',
      addressType,
      isDefaultShipping,
      isDefaultBilling,
    };

    try {
      const csrfToken = await getCsrfToken();
      const url = editingAddressId
        ? `/api/proxy/api/v1/customer/addresses/${editingAddressId}`
        : '/api/proxy/api/v1/customer/addresses';
      const method = editingAddressId ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorNotice(data?.error?.message || 'Failed to save address.');
        return;
      }

      setSuccessNotice(
        editingAddressId
          ? 'Address updated successfully.'
          : 'New address added to your address book.'
      );
      resetForm();
      fetchAddresses();
    } catch {
      setErrorNotice('Network communication failure. Please retry.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (addressId: string) => {
    if (!window.confirm('Are you sure you wish to remove this saved address?')) return;
    setErrorNotice(null);

    try {
      const csrfToken = await getCsrfToken();
      const res = await fetch(`/api/proxy/api/v1/customer/addresses/${addressId}`, {
        method: 'DELETE',
        headers: {
          'X-CSRF-Token': csrfToken,
        },
      });

      if (!res.ok) {
        const data = await res.json();
        setErrorNotice(data?.error?.message || 'Failed to remove address.');
        return;
      }

      setSuccessNotice('Address removed from your address book.');
      fetchAddresses();
    } catch {
      setErrorNotice('Network communication failure. Please retry.');
    }
  };

  const handleSetDefault = async (addressId: string, purpose: 'SHIPPING' | 'BILLING' | 'BOTH') => {
    setErrorNotice(null);
    try {
      const csrfToken = await getCsrfToken();
      const res = await fetch(`/api/proxy/api/v1/customer/addresses/${addressId}/default`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({ purpose }),
      });

      if (!res.ok) {
        const data = await res.json();
        setErrorNotice(data?.error?.message || 'Failed to update default address.');
        return;
      }

      setSuccessNotice(`Address updated as default ${purpose.toLowerCase()}.`);
      fetchAddresses();
    } catch {
      setErrorNotice('Network communication failure. Please retry.');
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-[#E5E0D8] p-8 text-center space-y-3">
        <div className="w-6 h-6 border-2 border-[#141414] border-t-transparent animate-spin mx-auto" />
        <p className="font-mono text-xs uppercase text-[#6B6862]">Loading Address Records...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E5E0D8] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#E5E0D8] pb-4 gap-3">
          <div>
            <h2 className="font-serif text-2xl text-[#141414]">Saved Addresses</h2>
            <p className="text-xs text-[#6B6862] font-sans mt-0.5">
              Manage your residential and corporate delivery destinations across India ({addresses.length}/5 used).
            </p>
          </div>
          {!isFormOpen && (
            <button
              type="button"
              disabled={addresses.length >= 5}
              onClick={() => {
                resetForm();
                setIsFormOpen(true);
              }}
              className={`py-2 px-4 text-xs font-mono uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-colors ${
                addresses.length >= 5
                  ? 'bg-[#E5E0D8] text-[#8C887F] cursor-not-allowed'
                  : 'bg-[#141414] text-white hover:bg-[#7A1C30]'
              }`}
            >
              <Plus size={14} />
              <span>Add New Address</span>
            </button>
          )}
        </div>

        {successNotice && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-3">
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            <span>{successNotice}</span>
          </div>
        )}

        {errorNotice && (
          <div className="p-4 bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-3">
            <AlertCircle size={16} className="text-red-600 shrink-0" />
            <span>{errorNotice}</span>
          </div>
        )}

        {/* Form Drawer / Modal */}
        {isFormOpen && (
          <div className="border border-[#141414] bg-[#FAF7F2] p-5 sm:p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-3">
              <span className="font-serif text-lg text-[#141414]">
                {editingAddressId ? 'Edit Address' : 'New Delivery Destination'}
              </span>
              <button
                type="button"
                onClick={resetForm}
                className="p-1 text-[#6B6862] hover:text-[#141414] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="addressRecipient" className="block text-xs font-mono uppercase tracking-wider text-[#141414] mb-1.5">
                    Recipient Full Name *
                  </label>
                  <input
                    id="addressRecipient"
                    type="text"
                    required
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="e.g. Arjun Sharma"
                    className="w-full p-2.5 text-xs border border-[#CBD5E1] bg-white text-[#141414] focus:outline-none focus:border-[#141414]"
                  />
                </div>

                <div>
                  <label htmlFor="addressPhone" className="block text-xs font-mono uppercase tracking-wider text-[#141414] mb-1.5">
                    Recipient Contact Number *
                  </label>
                  <input
                    id="addressPhone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full p-2.5 text-xs border border-[#CBD5E1] bg-white text-[#141414] font-mono focus:outline-none focus:border-[#141414]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="addressLine1" className="block text-xs font-mono uppercase tracking-wider text-[#141414] mb-1.5">
                  Address Line 1 (Flat, House, Building, Street) *
                </label>
                <input
                  id="addressLine1"
                  type="text"
                  required
                  value={addressLine1}
                  onChange={(e) => setAddressLine1(e.target.value)}
                  placeholder="e.g. 42 Richmond Road, Penthouse B"
                  className="w-full p-2.5 text-xs border border-[#CBD5E1] bg-white text-[#141414] focus:outline-none focus:border-[#141414]"
                />
              </div>

              <div>
                <label htmlFor="addressLine2" className="block text-xs font-mono uppercase tracking-wider text-[#141414] mb-1.5">
                  Address Line 2 (Apartment, Suite, Locality, Landmark)
                </label>
                <input
                  id="addressLine2"
                  type="text"
                  value={addressLine2}
                  onChange={(e) => setAddressLine2(e.target.value)}
                  placeholder="e.g. Near Richmond Circle"
                  className="w-full p-2.5 text-xs border border-[#CBD5E1] bg-white text-[#141414] focus:outline-none focus:border-[#141414]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="addressCity" className="block text-xs font-mono uppercase tracking-wider text-[#141414] mb-1.5">
                    City *
                  </label>
                  <input
                    id="addressCity"
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Bengaluru"
                    className="w-full p-2.5 text-xs border border-[#CBD5E1] bg-white text-[#141414] focus:outline-none focus:border-[#141414]"
                  />
                </div>

                <div>
                  <label htmlFor="addressState" className="block text-xs font-mono uppercase tracking-wider text-[#141414] mb-1.5">
                    State *
                  </label>
                  <input
                    id="addressState"
                    type="text"
                    required
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder="e.g. Karnataka"
                    className="w-full p-2.5 text-xs border border-[#CBD5E1] bg-white text-[#141414] focus:outline-none focus:border-[#141414]"
                  />
                </div>

                <div>
                  <label htmlFor="addressPostalCode" className="block text-xs font-mono uppercase tracking-wider text-[#141414] mb-1.5">
                    PIN Code (6 Digits) *
                  </label>
                  <input
                    id="addressPostalCode"
                    type="text"
                    required
                    maxLength={6}
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="560025"
                    className="w-full p-2.5 text-xs border border-[#CBD5E1] bg-white text-[#141414] font-mono focus:outline-none focus:border-[#141414]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div>
                  <label htmlFor="addressType" className="block text-xs font-mono uppercase tracking-wider text-[#141414] mb-1.5">
                    Address Label
                  </label>
                  <select
                    id="addressType"
                    value={addressType}
                    onChange={(e) => setAddressType(e.target.value as any)}
                    className="w-full p-2.5 text-xs border border-[#CBD5E1] bg-white text-[#141414] focus:outline-none focus:border-[#141414]"
                  >
                    <option value="HOME">HOME</option>
                    <option value="WORK">WORK</option>
                    <option value="OTHER">OTHER</option>
                  </select>
                </div>

                <div className="sm:col-span-2 flex flex-col justify-center space-y-2 pt-2">
                  <label className="flex items-center gap-2 text-xs text-[#141414] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isDefaultShipping}
                      onChange={(e) => setIsDefaultShipping(e.target.checked)}
                      className="rounded-none border-[#CBD5E1] text-[#7A1C30] focus:ring-[#7A1C30]"
                    />
                    <span>Set as primary default delivery destination</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[#141414] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isDefaultBilling}
                      onChange={(e) => setIsDefaultBilling(e.target.checked)}
                      className="rounded-none border-[#CBD5E1] text-[#7A1C30] focus:ring-[#7A1C30]"
                    />
                    <span>Set as primary default billing address</span>
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E5E0D8]">
                <button
                  type="button"
                  onClick={resetForm}
                  className="py-2.5 px-4 bg-white border border-[#CBD5E1] text-xs font-mono uppercase tracking-wider text-[#141414] hover:bg-[#FAF7F2] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="py-2.5 px-6 bg-[#141414] text-white text-xs font-mono uppercase tracking-wider hover:bg-[#7A1C30] transition-colors cursor-pointer"
                >
                  {saving ? 'Saving...' : editingAddressId ? 'Update Address' : 'Save Address'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Address Cards Grid */}
        {addresses.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {addresses.map((addr) => (
              <div
                key={addr.id}
                className="border border-[#E5E0D8] p-5 space-y-4 hover:border-[#141414] transition-colors relative bg-white flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 border-b border-[#E5E0D8] pb-2.5 mb-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] uppercase font-bold px-2 py-0.5 bg-[#FAF7F2] border border-[#CBD5E1] text-[#141414]">
                        {addr.addressType}
                      </span>
                      {addr.isDefaultShipping && (
                        <span className="font-mono text-[10px] uppercase font-bold px-2 py-0.5 bg-[#7A1C30] text-white">
                          Default Shipping
                        </span>
                      )}
                      {addr.isDefaultBilling && (
                        <span className="font-mono text-[10px] uppercase font-bold px-2 py-0.5 bg-[#141414] text-white">
                          Default Billing
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Edit ${addr.recipientName}`}
                        onClick={() => handleOpenEdit(addr)}
                        className="p-1.5 text-[#6B6862] hover:text-[#141414] transition-colors cursor-pointer"
                      >
                        <Edit2 size={13} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${addr.recipientName}`}
                        onClick={() => handleDelete(addr.id)}
                        className="p-1.5 text-[#6B6862] hover:text-red-700 transition-colors cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1 text-xs text-[#57534E]">
                    <div className="font-bold text-[#141414] text-sm">{addr.recipientName}</div>
                    <div>{addr.addressLine1}</div>
                    {addr.addressLine2 && <div>{addr.addressLine2}</div>}
                    <div>
                      {addr.city}, {addr.state} — {addr.postalCode}
                    </div>
                    <div>India</div>
                    <div className="font-mono text-[11px] text-[#8C887F] pt-1">Tel: {addr.phone}</div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E5E0D8] flex flex-wrap items-center gap-2">
                  {!addr.isDefaultShipping && (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(addr.id, 'SHIPPING')}
                      className="text-[10px] font-mono uppercase text-[#7A1C30] hover:underline cursor-pointer"
                    >
                      Make Default Shipping
                    </button>
                  )}
                  {!addr.isDefaultShipping && !addr.isDefaultBilling && (
                    <span className="text-[#CBD5E1]">·</span>
                  )}
                  {!addr.isDefaultBilling && (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(addr.id, 'BILLING')}
                      className="text-[10px] font-mono uppercase text-[#141414] hover:underline cursor-pointer"
                    >
                      Make Default Billing
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12 px-4 space-y-4 bg-[#FAF7F2] border border-dashed border-[#CBD5E1]">
            <MapPin size={36} className="text-[#8C887F] mx-auto stroke-1" />
            <div className="space-y-1">
              <h3 className="font-serif text-lg text-[#141414]">No Addresses Saved Yet</h3>
              <p className="text-xs text-[#6B6862] max-w-sm mx-auto leading-relaxed">
                Save your home or corporate delivery destinations for seamless one-click checkout and automated
                PIN serviceability verification.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setIsFormOpen(true);
              }}
              className="py-2.5 px-6 bg-[#141414] text-white text-xs font-mono uppercase tracking-widest hover:bg-[#7A1C30] transition-colors cursor-pointer"
            >
              Add Your First Address
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
