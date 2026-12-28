'use client';

import React, { useState, useEffect } from 'react';
import { Shield, Lock, User, Eye, EyeOff, ArrowRight, AlertCircle } from 'lucide-react';

export default function WorkerLoginPage() {

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [csrfToken, setCsrfToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/proxy/api/v1/public/csrf-token')
      .then((res) => res.json())
      .then((data) => {
        if (data?.data?.csrfToken) setCsrfToken(data.data.csrfToken);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setLoading(true);

    try {
      let activeCsrfToken = csrfToken;
      if (!activeCsrfToken) {
        try {
          const csrfRes = await fetch('/api/proxy/api/v1/public/csrf-token');
          const csrfData = await csrfRes.json();
          if (csrfData?.data?.csrfToken) {
            activeCsrfToken = csrfData.data.csrfToken;
            setCsrfToken(activeCsrfToken);
          }
        } catch {
          // Fallback
        }
      }

      const res = await fetch('/api/proxy/api/v1/worker/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': activeCsrfToken,
        },
        body: JSON.stringify({ email, identifier: email, password }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setErrorMessage(data?.error?.message || 'Invalid worker credentials. Please verify your employee identity.');
        setLoading(false);
        return;
      }

      // Successful worker login -> redirect to workspace
      window.location.href = '/';
    } catch {
      setErrorMessage('Network error communicating with internal authorization service.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0F172A] flex flex-col justify-center py-12 sm:px-6 lg:px-8 text-slate-100">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-3">
        <div className="inline-flex items-center space-x-2 bg-slate-800 border border-slate-700 px-3 py-1 rounded-full text-xs font-mono text-emerald-400">
          <Shield size={14} />
          <span>LOOPBACK RESTRICTED &bull; 127.0.0.1:3001</span>
        </div>

        <h1 className="font-mono text-2xl font-bold tracking-wider text-white">
          RIVERRIDGE <span className="text-blue-400 font-light">OPERATIONS</span>
        </h1>
        <p className="text-xs text-slate-400">
          Internal Manufacturing ERP, 3-Pool Inventory & Supply Chain Governance
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <div className="bg-[#1E293B] border border-slate-700 py-8 px-6 shadow-2xl rounded-lg sm:px-10 space-y-6">
          <div className="border-b border-slate-700/80 pb-4">
            <h2 className="text-sm font-semibold text-slate-200 uppercase tracking-wider font-mono">
              Worker Authentication
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Sign in with your authorized internal employee email or identifier.
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="bg-red-950/60 border border-red-800 p-3.5 rounded text-red-200 text-xs flex items-start space-x-2.5"
            >
              <AlertCircle size={16} className="text-red-400 shrink-0 mt-0.5" />
              <span className="flex-1 leading-relaxed">{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="worker-identifier"
                className="block text-xs font-mono uppercase tracking-wider text-slate-300 mb-1.5"
              >
                Employee Email or Code
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <User size={16} />
                </div>
                <input
                  id="worker-identifier"
                  type="text"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. meera.patel@riverridge.internal"
                  className="w-full pl-10 pr-3 py-2 text-xs bg-slate-900 border border-slate-700 text-slate-100 placeholder-slate-500 rounded focus:outline-none focus:border-blue-500 transition-colors"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="worker-password"
                className="block text-xs font-mono uppercase tracking-wider text-slate-300 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <Lock size={16} />
                </div>
                <input
                  id="worker-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter authorized password"
                  className="w-full pl-10 pr-10 py-2 text-xs bg-slate-900 border border-slate-700 text-slate-100 placeholder-slate-500 rounded focus:outline-none focus:border-blue-500 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-slate-300"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-500 text-white py-2.5 px-4 text-xs font-mono uppercase tracking-wider font-semibold rounded shadow transition-colors flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
            >
              <span>{loading ? 'Authenticating...' : 'Sign In to Operations'}</span>
              <ArrowRight size={14} />
            </button>
          </form>

          <div className="pt-4 border-t border-slate-700 text-[11px] text-slate-500 space-y-2">
            <div className="flex items-center justify-between font-mono">
              <span>Security Tier: 4-Tier Ingress</span>
              <span>Audience: WORKER</span>
            </div>
            <p className="text-[10px] leading-relaxed">
              Public registration is prohibited. Operational accounts must be provisioned by an active OWNER administrator.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
