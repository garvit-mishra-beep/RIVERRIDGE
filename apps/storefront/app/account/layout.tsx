'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { StorefrontLayout } from '../../components/StorefrontLayout';
import {
  LayoutDashboard,
  ShoppingBag,
  MapPin,
  Heart,
  RotateCcw,
  Receipt,
  User,
  Shield,
  LogOut,
  ChevronRight,
} from 'lucide-react';

interface AccountLayoutProps {
  children: React.ReactNode;
}

export default function AccountLayout({ children }: AccountLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [customer, setCustomer] = useState<{ firstName: string; lastName: string; email: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/proxy/api/v1/customer/auth/me')
      .then((res) => {
        if (res.status === 401) {
          window.dispatchEvent(new CustomEvent('auth-updated'));
          router.push(`/login?redirect=${encodeURIComponent(pathname)}`);
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (data?.success && data?.data) {
          setCustomer(data.data);
        } else {
          window.dispatchEvent(new CustomEvent('auth-updated'));
          router.push(`/login?redirect=${encodeURIComponent(pathname)}`);
        }
      })
      .catch(() => {
        window.dispatchEvent(new CustomEvent('auth-updated'));
        router.push(`/login?redirect=${encodeURIComponent(pathname)}`);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [pathname, router]);

  const handleLogout = async () => {
    try {
      await fetch('/api/proxy/api/v1/customer/auth/logout', { method: 'POST' });
    } catch {
      // ignore network errors
    } finally {
      window.dispatchEvent(new CustomEvent('auth-updated'));
      router.push('/login');
    }
  };

  const navItems = [
    { label: 'Overview', href: '/account', icon: LayoutDashboard },
    { label: 'Orders', href: '/account/orders', icon: ShoppingBag },
    { label: 'Saved Addresses', href: '/account/addresses', icon: MapPin },
    { label: 'Wishlist', href: '/account/wishlist', icon: Heart },
    { label: 'Returns & Exchanges', href: '/account/returns', icon: RotateCcw },
    { label: 'Refunds', href: '/account/refunds', icon: Receipt },
    { label: 'Profile', href: '/account/profile', icon: User },
    { label: 'Security & Settings', href: '/account/security', icon: Shield },
  ];

  if (loading) {
    return (
      <StorefrontLayout>
        <div className="min-h-[60vh] flex items-center justify-center bg-[#FAF7F2]">
          <div className="text-center space-y-3">
            <div className="w-8 h-8 border-2 border-[#141414] border-t-transparent animate-spin mx-auto" />
            <p className="font-mono text-xs uppercase tracking-widest text-[#6B6862]">
              Accessing Atelier Account...
            </p>
          </div>
        </div>
      </StorefrontLayout>
    );
  }

  return (
    <StorefrontLayout>
      <div className="min-h-screen bg-[#FAF7F2] text-[#141414] py-8 sm:py-12">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
          {/* 1. Account Editorial Header */}
          <div className="border-b border-[#E5E0D8] pb-6 mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#7A1C30] font-semibold">
                Customer Atelier Portal
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl text-[#141414] tracking-tight mt-1">
                {customer?.firstName} {customer?.lastName}
              </h1>
              <p className="text-xs font-mono text-[#6B6862] mt-1">{customer?.email}</p>
            </div>
            <div className="flex items-center gap-3">
              <Link
                href="/products"
                className="py-2.5 px-4 bg-white border border-[#CBD5E1] text-xs font-mono uppercase tracking-wider text-[#141414] hover:border-[#141414] transition-colors"
              >
                Explore Collection
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="py-2.5 px-4 bg-[#141414] text-white text-xs font-mono uppercase tracking-wider hover:bg-[#7A1C30] transition-colors flex items-center gap-2 cursor-pointer"
              >
                <LogOut size={13} />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          {/* 2. Responsive Workspace Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            {/* Sidebar Navigation */}
            <aside className="lg:col-span-1">
              <nav className="bg-white border border-[#E5E0D8] p-2 space-y-1 sticky top-28">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    item.href === '/account'
                      ? pathname === '/account'
                      : pathname.startsWith(item.href);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center justify-between p-3 text-xs font-mono uppercase tracking-wider transition-all ${
                        isActive
                          ? 'bg-[#141414] text-white font-bold'
                          : 'text-[#141414] hover:bg-[#FAF7F2] hover:text-[#7A1C30]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Icon size={16} strokeWidth={1.5} />
                        <span>{item.label}</span>
                      </div>
                      <ChevronRight size={14} className={isActive ? 'opacity-100' : 'opacity-30'} />
                    </Link>
                  );
                })}
              </nav>
            </aside>

            {/* Main Content Area */}
            <main className="lg:col-span-3">{children}</main>
          </div>
        </div>
      </div>
    </StorefrontLayout>
  );
}
