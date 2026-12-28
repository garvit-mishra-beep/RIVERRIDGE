'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { StorefrontLayout } from '../../components/StorefrontLayout';
import { Eye, EyeOff, Lock, Mail, ArrowRight, AlertCircle } from 'lucide-react';
import { getCsrfToken } from '../../lib/csrf';

export default function CustomerLoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get('redirect') || '/account';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [csrfToken, setCsrfToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Fetch CSRF token on mount
  useEffect(() => {
    getCsrfToken().then((token) => {
      if (token) setCsrfToken(token);
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setLoading(true);

    try {
      const activeCsrfToken = csrfToken || (await getCsrfToken());
      const res = await fetch('/api/proxy/api/v1/customer/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': activeCsrfToken,
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setErrorMessage(data?.error?.message || 'Invalid email or password. Please try again.');
        setLoading(false);
        return;
      }

      // Trigger cart & wishlist merge to transfer any guest items to customer account
      try {
        await Promise.all([
          fetch('/api/proxy/api/v1/customer/cart/merge', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-CSRF-Token': activeCsrfToken,
            },
            body: JSON.stringify({}),
          }),
          fetch('/api/proxy/api/v1/customer/wishlist/merge', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-CSRF-Token': activeCsrfToken,
            },
            body: JSON.stringify({}),
          }),
        ]);
        window.dispatchEvent(new CustomEvent('cart-updated'));
        window.dispatchEvent(new CustomEvent('wishlist-updated'));
        window.dispatchEvent(new CustomEvent('auth-updated'));
      } catch {
        // Non-blocking
      }

      window.dispatchEvent(new CustomEvent('auth-updated'));
      // Successful login -> navigate to target
      router.push(redirectUrl);
    } catch {
      setErrorMessage('Network error communicating with authentication service.');
      setLoading(false);
    }
  };

  return (
    <StorefrontLayout>
      <div className="min-h-[70vh] flex items-center justify-center py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full space-y-8 bg-[#FDFCFA] border border-[#E5E0D8] p-8 sm:p-10 shadow-sm">
          {/* Header */}
          <div className="text-center space-y-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-[#7A1C30] block">
              Member Concierge
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl text-[#141414] font-normal tracking-tight">
              Sign In to Your Account
            </h1>
            <p className="text-xs text-[#6B6862] leading-relaxed max-w-xs mx-auto">
              Access your personal garment sizing, order tracking, and seasonal member allocations.
            </p>
          </div>

          {/* Error Banner */}
          {errorMessage && (
            <div
              role="alert"
              className="bg-[#FFF5F5] border border-[#FEB2B2] p-4 text-[#9B1C1C] flex items-start space-x-3 text-xs"
            >
              <AlertCircle size={16} className="shrink-0 mt-0.5 text-[#E02424]" />
              <p className="flex-1 leading-relaxed">{errorMessage}</p>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="customer-email"
                  className="block text-xs font-mono uppercase tracking-[0.1em] text-[#141414] mb-1.5"
                >
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#8C887F]">
                    <Mail size={16} />
                  </div>
                  <input
                    id="customer-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. member@riverridge.in"
                    className="w-full pl-10 pr-4 py-2.5 text-xs bg-white border border-[#CBD5E1] text-[#141414] placeholder-[#9CA3AF] focus:outline-none focus:border-[#7A1C30] transition-colors"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="customer-password"
                    className="block text-xs font-mono uppercase tracking-[0.1em] text-[#141414]"
                  >
                    Password
                  </label>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#8C887F]">
                    <Lock size={16} />
                  </div>
                  <input
                    id="customer-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-10 py-2.5 text-xs bg-white border border-[#CBD5E1] text-[#141414] placeholder-[#9CA3AF] focus:outline-none focus:border-[#7A1C30] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#8C887F] hover:text-[#141414] transition-colors"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#141414] hover:bg-[#7A1C30] text-white py-3 px-4 text-xs font-mono uppercase tracking-[0.15em] transition-colors flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
            >
              <span>{loading ? 'Authenticating...' : 'Sign In'}</span>
              <ArrowRight size={14} />
            </button>
          </form>

          {/* Registration Affordance */}
          <div className="pt-4 border-t border-[#E5E0D8] text-center space-y-3">
            <p className="text-xs text-[#6B6862]">
              New to RIVERRIDGE?{' '}
              <Link
                href="/register"
                className="font-medium text-[#7A1C30] hover:text-[#900C19] underline underline-offset-2 transition-colors"
              >
                Create a member account
              </Link>
            </p>
            <div className="pt-2">
              <Link
                href="/products"
                className="text-[11px] font-mono uppercase tracking-wider text-[#8C887F] hover:text-[#141414] transition-colors inline-block"
              >
                ← Return to Catalogue Browsing
              </Link>
            </div>
          </div>
        </div>
      </div>
    </StorefrontLayout>
  );
}
