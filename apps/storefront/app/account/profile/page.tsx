'use client';

import React, { useState, useEffect } from 'react';
import { ShieldCheck, CheckCircle2, AlertCircle, Edit2, Save, X } from 'lucide-react';
import type { CustomerProfileDTO } from '@riverridge/shared-types';
import { getCsrfToken } from '../../../lib/csrf';

export default function ProfilePage() {
  const [profile, setProfile] = useState<CustomerProfileDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);

  // Form fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');

  // Status indicators
  const [saving, setSaving] = useState(false);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const fetchProfile = () => {
    fetch('/api/proxy/api/v1/customer/profile')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data?.data) {
          setProfile(data.data);
          setFirstName(data.data.firstName);
          setLastName(data.data.lastName);
          setPhone(data.data.phone || '');
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorNotice(null);
    setSuccessNotice(null);

    try {
      const csrfToken = await getCsrfToken();
      const res = await fetch('/api/proxy/api/v1/customer/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          phone: phone.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorNotice(data?.error?.message || 'Failed to update profile details.');
        return;
      }

      setProfile(data.data);
      setSuccessNotice('Your personal information has been updated successfully.');
      setIsEditing(false);
    } catch {
      setErrorNotice('Network communication failure. Please retry.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (profile) {
      setFirstName(profile.firstName);
      setLastName(profile.lastName);
      setPhone(profile.phone || '');
    }
    setErrorNotice(null);
    setIsEditing(false);
  };

  if (loading) {
    return (
      <div className="bg-white border border-[#E5E0D8] p-8 text-center space-y-3">
        <div className="w-6 h-6 border-2 border-[#141414] border-t-transparent animate-spin mx-auto" />
        <p className="font-mono text-xs uppercase text-[#6B6862]">Loading Profile Records...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E5E0D8] p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-4">
          <div>
            <h2 className="font-serif text-2xl text-[#141414]">Personal Information</h2>
            <p className="text-xs text-[#6B6862] font-sans mt-0.5">
              Manage your personal credentials, contact numbers, and atelier preferences.
            </p>
          </div>
          {!isEditing && (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="py-2 px-4 bg-[#FAF7F2] border border-[#CBD5E1] text-xs font-mono uppercase tracking-wider text-[#141414] hover:border-[#141414] transition-colors flex items-center gap-2 cursor-pointer"
            >
              <Edit2 size={13} />
              <span>Edit Profile</span>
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

        <form onSubmit={handleSave} className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label htmlFor="profileFirstName" className="block text-xs font-mono uppercase tracking-wider text-[#141414] mb-2">
                First Name
              </label>
              <input
                id="profileFirstName"
                type="text"
                disabled={!isEditing}
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                required
                className={`w-full p-3 text-xs border font-sans ${
                  isEditing
                    ? 'border-[#141414] bg-white text-[#141414] focus:outline-none focus:ring-1 focus:ring-[#141414]'
                    : 'border-[#E5E0D8] bg-[#FAF7F2] text-[#57534E] cursor-not-allowed'
                }`}
              />
            </div>

            <div>
              <label htmlFor="profileLastName" className="block text-xs font-mono uppercase tracking-wider text-[#141414] mb-2">
                Last Name
              </label>
              <input
                id="profileLastName"
                type="text"
                disabled={!isEditing}
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                required
                className={`w-full p-3 text-xs border font-sans ${
                  isEditing
                    ? 'border-[#141414] bg-white text-[#141414] focus:outline-none focus:ring-1 focus:ring-[#141414]'
                    : 'border-[#E5E0D8] bg-[#FAF7F2] text-[#57534E] cursor-not-allowed'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label htmlFor="profileEmail" className="block text-xs font-mono uppercase tracking-wider text-[#141414] mb-2 flex items-center justify-between">
                <span>Email Address</span>
                <span className="text-[10px] text-emerald-700 font-mono flex items-center gap-1 font-bold">
                  <ShieldCheck size={12} />
                  <span>Verified Identity</span>
                </span>
              </label>
              <input
                id="profileEmail"
                type="email"
                disabled
                value={profile?.email || ''}
                className="w-full p-3 text-xs border border-[#E5E0D8] bg-[#FAF7F2] text-[#8C887F] font-mono cursor-not-allowed"
              />
              <p className="text-[10px] text-[#8C887F] font-sans mt-1">
                Account email changes require sensitive identity re-verification. Contact customer concierge for transfer.
              </p>
            </div>

            <div>
              <label htmlFor="profilePhone" className="block text-xs font-mono uppercase tracking-wider text-[#141414] mb-2">
                Mobile Number (India)
              </label>
              <input
                id="profilePhone"
                type="tel"
                disabled={!isEditing}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile number"
                className={`w-full p-3 text-xs border font-mono ${
                  isEditing
                    ? 'border-[#141414] bg-white text-[#141414] focus:outline-none focus:ring-1 focus:ring-[#141414]'
                    : 'border-[#E5E0D8] bg-[#FAF7F2] text-[#57534E] cursor-not-allowed'
                }`}
              />
              <p className="text-[10px] text-[#8C887F] font-sans mt-1">
                Used for dispatch updates and simulated courier delivery coordination.
              </p>
            </div>
          </div>

          {isEditing && (
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E5E0D8]">
              <button
                type="button"
                onClick={handleCancel}
                disabled={saving}
                className="py-2.5 px-5 border border-[#CBD5E1] bg-white text-xs font-mono uppercase tracking-wider text-[#141414] hover:bg-[#FAF7F2] transition-colors cursor-pointer flex items-center gap-2"
              >
                <X size={13} />
                <span>Cancel</span>
              </button>
              <button
                type="submit"
                disabled={saving}
                className="py-2.5 px-6 bg-[#141414] text-white text-xs font-mono uppercase tracking-wider hover:bg-[#7A1C30] transition-colors cursor-pointer flex items-center gap-2"
              >
                <Save size={13} />
                <span>{saving ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </div>
          )}
        </form>
      </div>

      {/* Account Security Information Card */}
      <div className="bg-[#FAF7F2] border border-[#E5E0D8] p-6 space-y-2">
        <h3 className="font-serif text-lg text-[#141414]">Password & Credentials</h3>
        <p className="text-xs text-[#57534E] leading-relaxed">
          To update your master password, review active sessions, or rotate credentials, visit the{' '}
          <a href="/account/security" className="text-[#7A1C30] font-semibold underline">
            Security & Settings
          </a>{' '}
          section.
        </p>
      </div>
    </div>
  );
}
