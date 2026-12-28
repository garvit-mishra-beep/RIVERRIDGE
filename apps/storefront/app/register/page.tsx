'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { StorefrontLayout } from '../../components/StorefrontLayout';
import { Eye, EyeOff, Lock, Mail, User, Phone, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { getCsrfToken } from '../../lib/csrf';

export default function CustomerRegisterPage() {
  const router = useRouter();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [csrfToken, setCsrfToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    getCsrfToken().then((token) => {
      if (token) setCsrfToken(token);
    });
  }, []);

  const hasLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please re-enter your confirmation.');
      return;
    }

    if (!hasLength || !hasUpper || !hasLower || !hasNumber) {
      setErrorMessage('Password must contain at least 8 characters, including 1 uppercase, 1 lowercase, and 1 number.');
      return;
    }

    setLoading(true);

    try {
      const activeCsrfToken = csrfToken || (await getCsrfToken());
      const res = await fetch('/api/proxy/api/v1/customer/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': activeCsrfToken,
        },
        body: JSON.stringify({
          firstName,
          lastName,
          email,
          phone: phone ? phone.trim() : undefined,
          password,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setErrorMessage(data?.error?.message || 'Registration failed. An account with this email may already exist.');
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
      } catch {
        // Non-blocking
      }

      window.dispatchEvent(new CustomEvent('auth-updated'));
      // Successful registration -> navigate to account
      router.push('/account');
    } catch {
      setErrorMessage('Network error communicating with registration service.');
      setLoading(false);
    }
  };

  return (
    <StorefrontLayout>
      <div className="min-h-[75vh] flex items-center justify-center py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-lg w-full space-y-8 bg-[#FDFCFA] border border-[#E5E0D8] p-8 sm:p-10 shadow-sm">
          {/* Header */}
          <div className="text-center space-y-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-[#7A1C30] block">
              Member Enrolment
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl text-[#141414] font-normal tracking-tight">
              Create Your Account
            </h1>
            <p className="text-xs text-[#6B6862] leading-relaxed max-w-sm mx-auto">
              Join RIVERRIDGE to receive personalized tailoring recommendations, direct-from-workshop dispatches, and early access.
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

          {/* Register Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="register-firstname"
                  className="block text-xs font-mono uppercase tracking-[0.1em] text-[#141414] mb-1.5"
                >
                  First Name
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#8C887F]">
                    <User size={16} />
                  </div>
                  <input
                    id="register-firstname"
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="e.g. Vikram"
                    className="w-full pl-10 pr-3 py-2.5 text-xs bg-white border border-[#CBD5E1] text-[#141414] placeholder-[#9CA3AF] focus:outline-none focus:border-[#7A1C30] transition-colors"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="register-lastname"
                  className="block text-xs font-mono uppercase tracking-[0.1em] text-[#141414] mb-1.5"
                >
                  Last Name
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#8C887F]">
                    <User size={16} />
                  </div>
                  <input
                    id="register-lastname"
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="e.g. Sethi"
                    className="w-full pl-10 pr-3 py-2.5 text-xs bg-white border border-[#CBD5E1] text-[#141414] placeholder-[#9CA3AF] focus:outline-none focus:border-[#7A1C30] transition-colors"
                  />
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="register-email"
                className="block text-xs font-mono uppercase tracking-[0.1em] text-[#141414] mb-1.5"
              >
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#8C887F]">
                  <Mail size={16} />
                </div>
                <input
                  id="register-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. vikram.sethi@example.in"
                  className="w-full pl-10 pr-4 py-2.5 text-xs bg-white border border-[#CBD5E1] text-[#141414] placeholder-[#9CA3AF] focus:outline-none focus:border-[#7A1C30] transition-colors"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="register-phone"
                className="block text-xs font-mono uppercase tracking-[0.1em] text-[#141414] mb-1.5"
              >
                Mobile Number <span className="text-[#8C887F] font-normal lowercase">(optional)</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#8C887F]">
                  <Phone size={16} />
                </div>
                <input
                  id="register-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full pl-10 pr-4 py-2.5 text-xs bg-white border border-[#CBD5E1] text-[#141414] placeholder-[#9CA3AF] focus:outline-none focus:border-[#7A1C30] transition-colors"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="register-password"
                className="block text-xs font-mono uppercase tracking-[0.1em] text-[#141414] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#8C887F]">
                  <Lock size={16} />
                </div>
                <input
                  id="register-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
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

              {/* Password Criteria */}
              <div className="mt-2 grid grid-cols-2 gap-1 text-[11px] text-[#6B6862]">
                <div className={`flex items-center space-x-1.5 ${hasLength ? 'text-emerald-700' : 'text-[#8C887F]'}`}>
                  <CheckCircle2 size={12} className={hasLength ? 'text-emerald-600' : 'text-[#CBD5E1]'} />
                  <span>8+ characters</span>
                </div>
                <div className={`flex items-center space-x-1.5 ${hasUpper ? 'text-emerald-700' : 'text-[#8C887F]'}`}>
                  <CheckCircle2 size={12} className={hasUpper ? 'text-emerald-600' : 'text-[#CBD5E1]'} />
                  <span>1 uppercase letter</span>
                </div>
                <div className={`flex items-center space-x-1.5 ${hasLower ? 'text-emerald-700' : 'text-[#8C887F]'}`}>
                  <CheckCircle2 size={12} className={hasLower ? 'text-emerald-600' : 'text-[#CBD5E1]'} />
                  <span>1 lowercase letter</span>
                </div>
                <div className={`flex items-center space-x-1.5 ${hasNumber ? 'text-emerald-700' : 'text-[#8C887F]'}`}>
                  <CheckCircle2 size={12} className={hasNumber ? 'text-emerald-600' : 'text-[#CBD5E1]'} />
                  <span>1 numeric digit</span>
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="register-confirm-password"
                className="block text-xs font-mono uppercase tracking-[0.1em] text-[#141414] mb-1.5"
              >
                Confirm Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#8C887F]">
                  <Lock size={16} />
                </div>
                <input
                  id="register-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full pl-10 pr-4 py-2.5 text-xs bg-white border border-[#CBD5E1] text-[#141414] placeholder-[#9CA3AF] focus:outline-none focus:border-[#7A1C30] transition-colors"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#141414] hover:bg-[#7A1C30] text-white py-3 px-4 text-xs font-mono uppercase tracking-[0.15em] transition-colors flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer mt-6"
            >
              <span>{loading ? 'Creating Member Account...' : 'Complete Enrolment'}</span>
              <ArrowRight size={14} />
            </button>
          </form>

          {/* Login Affordance */}
          <div className="pt-4 border-t border-[#E5E0D8] text-center space-y-3">
            <p className="text-xs text-[#6B6862]">
              Already have an account?{' '}
              <Link
                href="/login"
                className="font-medium text-[#7A1C30] hover:text-[#900C19] underline underline-offset-2 transition-colors"
              >
                Sign in here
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
