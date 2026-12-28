'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck, Key, AlertCircle, CheckCircle2 } from 'lucide-react';
import { getCsrfToken } from '../../../lib/csrf';

export default function AccountSecurityPage() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorNotice(null);
    setSuccessNotice(null);

    if (newPassword !== confirmPassword) {
      setErrorNotice('New password and confirmation password do not match.');
      return;
    }

    if (newPassword.length < 8) {
      setErrorNotice('New password must be at least 8 characters in length.');
      return;
    }

    if (!/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setErrorNotice('New password must contain uppercase, lowercase, and numeric characters.');
      return;
    }

    setSubmitting(true);

    try {
      const csrfToken = await getCsrfToken();
      const res = await fetch('/api/proxy/api/v1/customer/auth/password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorNotice(data?.error?.message || 'Failed to update account password.');
        return;
      }

      setSuccessNotice('Your password has been securely updated. You will now be redirected to log in.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');

      setTimeout(() => {
        router.push('/login?message=Password%20updated%20successfully.%20Please%20log%20in.');
      }, 2500);
    } catch {
      setErrorNotice('Network communication failure. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5E0D8] pb-4">
        <span className="font-mono text-[10px] uppercase text-[#7A1C30] font-bold tracking-wider block mb-1">
          Identity & Access Control
        </span>
        <h1 className="font-serif text-2xl text-[#141414]">Security & Credentials</h1>
        <p className="text-xs text-[#6B6862] font-sans mt-0.5">
          Manage your account password, authentication credentials and session policies.
        </p>
      </div>

      {errorNotice && (
        <div className="p-4 bg-[#FFF5F5] border border-[#FED7D7] flex items-center gap-2.5 text-xs text-[#C53030]">
          <AlertCircle size={16} className="shrink-0" />
          <span>{errorNotice}</span>
        </div>
      )}

      {successNotice && (
        <div className="p-4 bg-[#F0FDF4] border border-[#BBF7D0] flex items-center gap-2.5 text-xs text-[#166534]">
          <CheckCircle2 size={16} className="shrink-0" />
          <span>{successNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 bg-white border border-[#E5E0D8] p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="font-serif text-lg text-[#141414] flex items-center gap-2">
              <Key size={18} className="text-[#7A1C30]" /> Update Account Password
            </h2>
            <p className="text-xs text-[#6B6862] font-sans mt-0.5">
              Choose an intricate passphrase. For security reasons, updating your password invalidates active sessions across all devices.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-mono uppercase tracking-wider text-[#6B6862]">
                Current Password *
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full border border-[#E5E0D8] bg-white px-3 py-2 text-xs font-mono text-[#141414] rounded-none focus:outline-none focus:border-[#141414]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-mono uppercase tracking-wider text-[#6B6862]">
                New Password *
              </label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters (A-Z, a-z, 0-9)"
                className="w-full border border-[#E5E0D8] bg-white px-3 py-2 text-xs font-mono text-[#141414] rounded-none focus:outline-none focus:border-[#141414]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-mono uppercase tracking-wider text-[#6B6862]">
                Confirm New Password *
              </label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full border border-[#E5E0D8] bg-white px-3 py-2 text-xs font-mono text-[#141414] rounded-none focus:outline-none focus:border-[#141414]"
              />
            </div>

            <div className="p-3 bg-[#FAF7F2] border border-[#E5E0D8] text-[11px] font-mono text-[#6B6862] space-y-1">
              <p className="font-bold text-[#141414]">Password Complexity Guidelines:</p>
              <ul className="list-disc pl-4 space-y-0.5">
                <li>Minimum 8 characters (up to 128 characters)</li>
                <li>At least one uppercase character (A–Z)</li>
                <li>At least one lowercase character (a–z)</li>
                <li>At least one decimal number (0–9)</li>
              </ul>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 bg-[#141414] text-white text-xs font-mono uppercase tracking-wider hover:bg-[#333] transition-colors disabled:opacity-50"
              >
                {submitting ? 'Updating Password...' : 'Save New Password'}
              </button>
            </div>
          </form>
        </div>

        <div className="space-y-4">
          <div className="bg-[#FAF7F2] border border-[#E5E0D8] p-6 space-y-4">
            <h3 className="font-serif text-base text-[#141414] flex items-center gap-2">
              <ShieldCheck size={16} className="text-[#7A1C30]" /> Patron Security Standard
            </h3>
            <div className="space-y-2 text-xs text-[#6B6862]">
              <p>
                All patron passwords are encrypted with high-memory Argon2id key derivation, preventing offline brute-force vulnerability.
              </p>
              <p>
                Session identifiers are held strictly inside HttpOnly, SameSite cookies with zero script access to prevent cross-site token exfiltration.
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#E5E0D8] p-6 space-y-3 text-xs">
            <p className="font-mono text-[10px] uppercase text-[#6B6862] font-bold">Session Security</p>
            <p className="text-[#6B6862]">
              Finished managing your personal dossier on a shared terminal?
            </p>
            <form action="/api/proxy/api/v1/customer/auth/logout" method="POST">
              <button
                type="submit"
                className="w-full text-center px-4 py-2 border border-[#E5E0D8] text-xs font-mono uppercase text-[#7A1C30] hover:bg-[#FFF5F5] transition-colors"
              >
                Sign Out of Workspace
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
