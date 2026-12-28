'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Menu,
  X,
  Search,
  LogOut,
  ChevronDown,
} from 'lucide-react';
import { NavIcon } from './NavIcon';
import { WorkerProvider, WorkerSession } from './WorkerContext';
import { GlobalSearchModal } from '../dashboard/GlobalSearchModal';
import { OperationalAlertsDropdown } from '../dashboard/OperationalAlertsDropdown';
import { getPermittedNav } from '../../lib/navigation';

interface WorkerShellProps {
  children: React.ReactNode;
  pageTitle?: string;
  pageSubtitle?: string;
}

export function WorkerShell({ children, pageTitle, pageSubtitle }: WorkerShellProps) {
  const router = useRouter();
  const pathname = usePathname();

  const [worker, setWorker] = useState<WorkerSession | null>(null);
  const [csrfToken, setCsrfToken] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const [searchModalOpen, setSearchModalOpen] = useState<boolean>(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState<boolean>(false);

  const profileDropdownRef = useRef<HTMLDivElement>(null);

  // Close profile dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(e.target as Node)) {
        setProfileDropdownOpen(false);
      }
    };
    if (profileDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [profileDropdownOpen]);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  // Close mobile drawer or profile dropdown on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (mobileNavOpen) setMobileNavOpen(false);
        if (profileDropdownOpen) setProfileDropdownOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen, profileDropdownOpen]);

  // 1. Fetch CSRF Token & Authenticated Worker Session
  useEffect(() => {
    let isMounted = true;

    async function initSession() {
      try {
        // Fetch CSRF token & authenticated worker session in parallel
        const [csrfRes, workerRes] = await Promise.all([
          fetch('/api/proxy/api/v1/public/csrf-token'),
          fetch('/api/proxy/api/v1/worker/auth/me'),
        ]);

        if (csrfRes.ok) {
          const csrfData = await csrfRes.json();
          if (isMounted && csrfData?.data?.csrfToken) {
            setCsrfToken(csrfData.data.csrfToken);
          }
        }

        if (workerRes.status === 401 || !workerRes.ok) {
          router.push('/login');
          return;
        }

        const workerData = await workerRes.json();
        if (isMounted && workerData?.success && workerData?.data) {
          setWorker(workerData.data);
        } else {
          router.push('/login');
        }
      } catch {
        router.push('/login');
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    initSession();
    return () => {
      isMounted = false;
    };
  }, [router]);

  const handleLogout = async () => {
    try {
      await fetch('/api/proxy/api/v1/worker/auth/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
      });
    } catch {
      // Ignore network errors
    } finally {
      router.push('/login');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F2ED] flex items-center justify-center text-[#141414]">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-[#7A1C30] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="font-mono text-xs text-[#6B6862] uppercase tracking-widest">
            Verifying Operational Session...
          </p>
        </div>
      </div>
    );
  }

  if (!worker) {
    return null;
  }

  const permittedNav = getPermittedNav(worker.roles, worker.permissions);

  // Group navigation items
  const primaryNav = permittedNav.filter((item) => item.section !== 'ADMINISTRATION');
  const adminNav = permittedNav.filter((item) => item.section === 'ADMINISTRATION');

  const firstName = worker.fullName.split(' ')[0] || worker.fullName;
  const hour = new Date().getHours();
  const timeOfDay = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';

  const defaultTitle = pathname === '/' ? `Good ${timeOfDay}, ${firstName}` : pageTitle || 'Operations Management';
  const defaultSubtitle = pathname === '/' ? "Here's what's happening at Riverridge today." : pageSubtitle;

  return (
    <WorkerProvider value={{ worker, csrfToken, logout: handleLogout }}>
      <div className="flex min-h-screen bg-[#F5F2ED] text-[#141414] font-sans antialiased selection:bg-[#7A1C30] selection:text-white m-0 p-0 relative">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-[#7A1C30] focus:text-white focus:px-4 focus:py-2 focus:text-xs focus:font-mono focus:uppercase"
        >
          Skip to main content
        </a>
        {/* 1. Desktop Persistent Full-Height Dark Sidebar (Hidden on mobile & tablet) */}
        <aside className="hidden lg:flex w-64 bg-[#141414] text-[#E5E5E5] flex-col justify-between shrink-0 border-r border-[#242424] select-none sticky top-0 h-screen">
          <div className="flex flex-col flex-1 overflow-y-auto">
            {/* Top Brand Block */}
            <div className="p-6 pb-4 shrink-0">
              <Link href="/" className="block">
                <span className="font-serif text-lg tracking-[0.16em] text-white font-normal uppercase block">
                  RIVERRIDGE
                </span>
                <span className="text-[9px] uppercase tracking-[0.25em] text-[#9E9E9E] font-mono block mt-0.5">
                  WORKSPACE
                </span>
              </Link>
            </div>

            {/* Primary Navigation Menu */}
            <nav className="px-3 space-y-1 flex-1">
              {primaryNav.map((item) => {
                const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    prefetch={['/', '/orders', '/inventory'].includes(item.href) ? undefined : false}
                    className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-[4px] transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#7A1C30] text-white font-semibold'
                        : 'text-[#B0B0B0] hover:bg-[#202020] hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={isActive ? 'text-white' : 'text-[#8A8A8A]'}>
                        <NavIcon name={item.iconName} size={15} />
                      </span>
                      <span>{item.label}</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {!item.isAvailable && (
                        <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-[#202020] text-[#71717A] border border-[#2E2E2E]">
                          P{item.implementedPhase.toString().padStart(2, '0')}
                        </span>
                      )}
                      {item.badge && (
                        <span className="bg-[#2A2A2A] text-[#E0E0E0] text-[10px] font-mono px-1.5 py-0.5 rounded-full font-semibold">
                          {item.badge}
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}

              {adminNav.length > 0 && (
                <>
                  <div className="pt-3 pb-2 px-1">
                    <div className="border-t border-[#242424]" />
                  </div>
                  <div className="px-3 py-1 text-[9px] font-mono uppercase tracking-wider text-[#6B7280]">
                    Governance
                  </div>
                  {adminNav.map((item) => {
                    const isActive = pathname === item.href || pathname.startsWith(item.href);
                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        prefetch={false}
                        className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-[4px] transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#7A1C30] text-white font-semibold'
                            : 'text-[#B0B0B0] hover:bg-[#202020] hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className={isActive ? 'text-white' : 'text-[#8A8A8A]'}>
                            <NavIcon name={item.iconName} size={15} />
                          </span>
                          <span>{item.label}</span>
                        </div>
                        {!item.isAvailable && (
                          <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-[#202020] text-[#71717A] border border-[#2E2E2E]">
                            P{item.implementedPhase.toString().padStart(2, '0')}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </>
              )}
            </nav>
          </div>

          {/* Bottom Sidebar Image: Clean measuring tape on fabric */}
          <div className="relative mt-4 overflow-hidden border-t border-[#242424] shrink-0">
            <div className="relative h-28 bg-[#1E1E1E]">
              <img
                src="/images/sidebar-craft-tape.jpg"
                alt="Crafted in-house with precision"
                className="w-full h-full object-cover object-center opacity-60"
              />
              <div className="absolute inset-0 bg-black/50 flex items-end p-3.5">
                <p className="font-serif italic text-xs text-white leading-snug drop-shadow-sm">
                  Crafted in-house,<br />managed with precision.
                </p>
              </div>
            </div>
          </div>
        </aside>

        {/* 2. Mobile / Tablet Navigation Drawer Overlay */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div
              className="fixed inset-0 bg-black/70 transition-opacity"
              onClick={() => setMobileNavOpen(false)}
              aria-hidden="true"
            />

            <aside
              role="dialog"
              aria-modal="true"
              aria-label="Worker Navigation"
              className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-[#141414] text-[#E5E5E5] flex flex-col justify-between shadow-2xl z-50 overflow-y-auto"
            >
              <div>
                {/* Drawer Header */}
                <div className="p-5 flex items-center justify-between border-b border-[#242424]">
                  <div>
                    <span className="font-serif text-lg tracking-[0.16em] text-white font-normal uppercase block">
                      RIVERRIDGE
                    </span>
                    <span className="text-[9px] uppercase tracking-[0.25em] text-[#9E9E9E] font-mono block mt-0.5">
                      WORKSPACE
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label="Close Navigation Menu"
                    onClick={() => setMobileNavOpen(false)}
                    className="p-1.5 text-[#B0B0B0] hover:text-white cursor-pointer"
                  >
                    <X size={20} />
                  </button>
                </div>

                {/* Drawer Menu Items */}
                <nav className="p-3 space-y-1">
                  {primaryNav.map((item) => {
                    const isActive = pathname === item.href;
                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        onClick={() => setMobileNavOpen(false)}
                        className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-medium rounded-[4px] transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#7A1C30] text-white font-semibold'
                            : 'text-[#B0B0B0] hover:bg-[#202020] hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className={isActive ? 'text-white' : 'text-[#8A8A8A]'}>
                            <NavIcon name={item.iconName} size={15} />
                          </span>
                          <span>{item.label}</span>
                        </div>
                        {!item.isAvailable && (
                          <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-[#202020] text-[#71717A]">
                            P{item.implementedPhase.toString().padStart(2, '0')}
                          </span>
                        )}
                      </Link>
                    );
                  })}

                  {adminNav.length > 0 && (
                    <>
                      <div className="pt-3 pb-2 px-1">
                        <div className="border-t border-[#242424]" />
                      </div>
                      <div className="px-3 py-1 text-[9px] font-mono uppercase tracking-wider text-[#6B7280]">
                        Governance
                      </div>
                      {adminNav.map((item) => {
                        const isActive = pathname === item.href;
                        return (
                          <Link
                            key={item.id}
                            href={item.href}
                            onClick={() => setMobileNavOpen(false)}
                            className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-[4px] transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-[#7A1C30] text-white font-semibold'
                                : 'text-[#B0B0B0] hover:bg-[#202020] hover:text-white'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <span className={isActive ? 'text-white' : 'text-[#8A8A8A]'}>
                                <NavIcon name={item.iconName} size={15} />
                              </span>
                              <span>{item.label}</span>
                            </div>
                            {!item.isAvailable && (
                              <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-[#202020] text-[#71717A]">
                                P{item.implementedPhase.toString().padStart(2, '0')}
                              </span>
                            )}
                          </Link>
                        );
                      })}
                    </>
                  )}
                </nav>
              </div>

              {/* Drawer Bottom Graphic */}
              <div className="relative border-t border-[#242424] h-24 bg-[#1E1E1E]">
                <img
                  src="/images/sidebar-craft-tape.jpg"
                  alt="Crafted in-house with precision"
                  className="w-full h-full object-cover object-center opacity-60"
                />
                <div className="absolute inset-0 bg-black/50 flex items-end p-3">
                  <p className="font-serif italic text-xs text-white leading-snug drop-shadow-sm">
                    Crafted in-house,<br />managed with precision.
                  </p>
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* 3. Main Operational Workspace Area */}
        <div className="flex-1 flex flex-col min-w-0 w-full overflow-y-auto">
          {/* Top Header */}
          <header className="h-16 sm:h-20 border-b border-[#E5E0D8] bg-[#F5F2ED] px-4 sm:px-8 flex items-center justify-between sticky top-0 z-20">
            <div className="flex items-center gap-3 min-w-0">
              {/* Mobile Hamburger Toggle */}
              <button
                type="button"
                aria-label="Open Navigation Menu"
                aria-expanded={mobileNavOpen}
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden p-2 -ml-2 text-[#141414] hover:text-[#7A1C30] transition-colors cursor-pointer"
              >
                <Menu size={22} />
              </button>

              <div className="min-w-0">
                <h1 className="font-serif text-xl sm:text-2xl text-[#141414] font-normal tracking-tight truncate">
                  {defaultTitle}
                </h1>
                {defaultSubtitle && (
                  <p className="hidden sm:block text-xs text-[#6B6862] font-sans mt-0.5 truncate">
                    {defaultSubtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center space-x-3 sm:space-x-4 shrink-0">
              {/* Live Database Demo Mode Indicator */}
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#EBE7DF] border border-[#D5CFBF] rounded text-[11px] font-mono text-[#57534E]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#7A1C30]" />
                <span className="hidden sm:inline">Database Live</span>
                <span className="text-[10px] text-[#7A1C30] font-semibold">LOCAL ERP</span>
              </div>

              {/* Global Search Button / Input Trigger */}
              <button
                type="button"
                onClick={() => setSearchModalOpen(true)}
                className="relative hidden md:flex items-center w-56 lg:w-64 bg-white border border-[#CBD5E1] rounded-[4px] pl-9 pr-12 py-1.5 text-xs text-[#8A8A8A] hover:border-[#7A1C30] cursor-pointer text-left transition-colors"
                aria-label="Global search trigger"
              >
                <Search size={15} className="absolute left-3 text-[#8A8A8A]" />
                <span className="truncate">Search orders, products...</span>
                <span className="absolute right-2 text-[10px] font-mono text-[#8A8A8A] border border-[#E2E8F0] px-1 py-0.5 rounded bg-[#F8FAFC]">
                  Ctrl K
                </span>
              </button>

              {/* Mobile Search Icon */}
              <button
                type="button"
                onClick={() => setSearchModalOpen(true)}
                aria-label="Open Search"
                className="md:hidden p-2 text-[#6B6862] hover:text-[#141414] transition-colors cursor-pointer"
              >
                <Search size={18} />
              </button>

              {/* Operational Notifications Bell */}
              <OperationalAlertsDropdown csrfToken={csrfToken} />

              {/* Worker Profile Avatar & Menu */}
              <div className="relative" ref={profileDropdownRef}>
                <button
                  type="button"
                  aria-label="Worker Profile Menu"
                  onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                  className="flex items-center gap-2 cursor-pointer focus:outline-none"
                >
                  <div className="w-8 h-8 rounded-full bg-[#7A1C30] text-white flex items-center justify-center font-serif text-sm font-semibold select-none shadow-xs">
                    {firstName.charAt(0).toUpperCase()}
                  </div>
                  <ChevronDown size={14} className="text-[#8A8A8A] hidden sm:block" />
                </button>

                {profileDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-white border border-[#CBD5E1] shadow-xl rounded-[4px] z-50 overflow-hidden divide-y divide-[#F1EFEA]">
                    {/* User Info Card */}
                    <div className="p-3.5 bg-[#FDFCFB]">
                      <p className="text-xs font-semibold text-[#141414] truncate">
                        {worker.fullName}
                      </p>
                      <p className="text-[11px] font-mono text-[#6B6862] truncate mt-0.5">
                        {worker.employeeCode} • {worker.department}
                      </p>
                      <div className="flex flex-wrap gap-1 mt-2">
                        {worker.roles.map((role) => (
                          <span
                            key={role.id}
                            className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#EBE7DF] text-[#7A1C30] font-semibold border border-[#D5CFBF]"
                          >
                            {role.name}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Quick Links */}
                    <div className="py-1 text-xs">
                      <Link
                        href="/"
                        onClick={() => setProfileDropdownOpen(false)}
                        className="block px-3.5 py-2 text-[#475569] hover:bg-[#F5F2ED] hover:text-[#141414] transition-colors"
                      >
                        Dashboard Overview
                      </Link>
                      {worker.roles.some((r) => r.name === 'OWNER') && (
                        <Link
                          href="/admin/workers"
                          onClick={() => setProfileDropdownOpen(false)}
                          className="block px-3.5 py-2 text-[#475569] hover:bg-[#F5F2ED] hover:text-[#141414] transition-colors"
                        >
                          Worker Directory
                        </Link>
                      )}
                    </div>

                    {/* Logout Action */}
                    <div className="p-1.5">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs text-rose-700 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                      >
                        <LogOut size={14} />
                        <span>Sign Out of Operations</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Main Content Area */}
          <main id="main-content" className="flex-1 w-full min-w-0">
            {children}
          </main>
        </div>

        {/* Global Search Dialog Modal */}
        <GlobalSearchModal
          isOpen={searchModalOpen}
          onClose={() => setSearchModalOpen(false)}
        />
      </div>
    </WorkerProvider>
  );
}
