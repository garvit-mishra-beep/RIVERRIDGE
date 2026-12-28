'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  LayoutGrid,
  ShoppingBag,
  Shirt,
  Package,
  Factory,
  ShoppingCart,
  Layers,
  ShieldCheck,
  Building2,
  Users,
  BarChart3,
  Settings2,
  Sliders,
  Search,
  Bell,
  Coins,
  Box,
  Activity,
  Calendar,
  ChevronDown,
  ArrowRight,
  MoreHorizontal,
  Menu,
  X,
} from 'lucide-react';

export default function WorkerPreviewPage() {
  const [activeNav, setActiveNav] = useState('overview');
  const [hoveredBar, setHoveredBar] = useState<number | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const navItems = [
    { id: 'overview', label: 'Overview', icon: <LayoutGrid size={16} /> },
    { id: 'orders', label: 'Orders', icon: <ShoppingBag size={16} />, badge: '12' },
    { id: 'products', label: 'Products', icon: <Shirt size={16} /> },
    { id: 'inventory', label: 'Inventory', icon: <Package size={16} /> },
    { id: 'manufacturing', label: 'Manufacturing', icon: <Factory size={16} />, hasSub: true },
    { id: 'procurement', label: 'Procurement', icon: <ShoppingCart size={16} /> },
    { id: 'raw-materials', label: 'Raw Materials', icon: <Layers size={16} /> },
    { id: 'quality', label: 'Quality Control', icon: <ShieldCheck size={16} /> },
    { id: 'wholesale', label: 'Wholesale', icon: <Building2 size={16} /> },
    { id: 'customers', label: 'Customers', icon: <Users size={16} /> },
    { id: 'analytics', label: 'Analytics', icon: <BarChart3 size={16} /> },
  ];

  const secondaryNav = [
    { id: 'admin', label: 'Administration', icon: <Settings2 size={16} /> },
    { id: 'settings', label: 'Settings', icon: <Sliders size={16} /> },
  ];

  const recentOrders = [
    { id: '#RR-1042', customer: 'Arjun Mehta', amount: '₹3,490', status: 'Processing', date: '23 Nov 2026', pillBg: 'bg-amber-50 text-amber-900 border-amber-200' },
    { id: '#RR-1041', customer: 'Neeraj Saini', amount: '₹4,290', status: 'Shipped', date: '22 Nov 2026', pillBg: 'bg-sky-50 text-sky-900 border-sky-200' },
    { id: '#RR-1040', customer: 'Rohit Kulkarni', amount: '₹2,190', status: 'Delivered', date: '21 Nov 2026', pillBg: 'bg-emerald-50 text-emerald-900 border-emerald-200' },
    { id: '#RR-1039', customer: 'Karan Iyer', amount: '₹5,480', status: 'Processing', date: '21 Nov 2026', pillBg: 'bg-amber-50 text-amber-900 border-amber-200' },
  ];

  const salesData = [
    { month: 'Jun', revenue: 240000, target: 210000, height: 76 },
    { month: 'Jul', revenue: 320000, target: 260000, height: 96 },
    { month: 'Aug', revenue: 290000, target: 250000, height: 88 },
    { month: 'Sep', revenue: 380000, target: 330000, height: 118 },
    { month: 'Oct', revenue: 430000, target: 390000, height: 138 },
    { month: 'Nov', revenue: 482500, target: 440000, height: 166 },
  ];

  return (
    <div className="flex min-h-screen bg-[#F5F2ED] text-[#141414] font-sans antialiased selection:bg-[#7A1C30] selection:text-white m-0 p-0 relative">
      {/* 1. Desktop Persistent Full-Height Dark Sidebar (Hidden on mobile & tablet) */}
      <aside className="hidden lg:flex w-64 bg-[#141414] text-[#E5E5E5] flex-col justify-between shrink-0 border-r border-[#242424] select-none sticky top-0 h-screen">
        <div>
          {/* Top Brand Block */}
          <div className="p-6 pb-4">
            <div className="flex items-center">
              <span className="font-serif text-lg tracking-[0.16em] text-white font-normal uppercase">
                RIVERRIDGE
              </span>
            </div>
            <span className="text-[9px] uppercase tracking-[0.25em] text-[#9E9E9E] font-mono block mt-0.5">
              WORKSPACE
            </span>
          </div>

          {/* Primary Navigation Menu */}
          <nav className="px-3 space-y-1">
            {navItems.map((item) => {
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveNav(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-[4px] transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#7A1C30] text-white font-semibold'
                      : 'text-[#B0B0B0] hover:bg-[#202020] hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className={isActive ? 'text-white' : 'text-[#8A8A8A]'}>{item.icon}</span>
                    <span>{item.label}</span>
                  </div>

                  {item.badge && (
                    <span className="bg-[#2A2A2A] text-[#E0E0E0] text-[10px] font-mono px-1.5 py-0.5 rounded-full font-semibold">
                      {item.badge}
                    </span>
                  )}
                  {item.hasSub && (
                    <ChevronDown size={14} className="text-[#8A8A8A]" />
                  )}
                </button>
              );
            })}

            <div className="pt-3 pb-2 px-1">
              <div className="border-t border-[#242424]" />
            </div>

            {secondaryNav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveNav(item.id)}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#B0B0B0] hover:bg-[#202020] hover:text-white rounded-[4px] transition-colors cursor-pointer"
              >
                <span className="text-[#8A8A8A]">{item.icon}</span>
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        {/* Bottom Sidebar Image: Clean measuring tape on fabric without baked-in text */}
        <div className="relative mt-6 overflow-hidden border-t border-[#242424]">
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

      {/* 2. Mobile / Tablet Navigation Drawer Overlay (Accessible hamburger drawer) */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          {/* Backdrop Overlay */}
          <div
            className="fixed inset-0 bg-black/70 transition-opacity"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />

          {/* Drawer Pane */}
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-[#141414] text-[#E5E5E5] flex flex-col justify-between shadow-2xl z-50 overflow-y-auto">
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
                {navItems.map((item) => {
                  const isActive = activeNav === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveNav(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-medium rounded-[4px] transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#7A1C30] text-white font-semibold'
                          : 'text-[#B0B0B0] hover:bg-[#202020] hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className={isActive ? 'text-white' : 'text-[#8A8A8A]'}>{item.icon}</span>
                        <span>{item.label}</span>
                      </div>
                      {item.badge && (
                        <span className="bg-[#2A2A2A] text-[#E0E0E0] text-[10px] font-mono px-1.5 py-0.5 rounded-full font-semibold">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}

                <div className="pt-2 pb-2 px-1">
                  <div className="border-t border-[#242424]" />
                </div>

                {secondaryNav.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveNav(item.id);
                      setMobileNavOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#B0B0B0] hover:bg-[#202020] hover:text-white rounded-[4px] transition-colors cursor-pointer"
                  >
                    <span className="text-[#8A8A8A]">{item.icon}</span>
                    <span>{item.label}</span>
                  </button>
                ))}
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

      {/* 3. Main Operational Workspace Area (Occupies 100% of available viewport) */}
      <div className="flex-1 flex flex-col min-w-0 w-full overflow-y-auto">
        {/* Top Header */}
        <header className="h-16 sm:h-20 border-b border-[#E5E0D8] bg-[#F5F2ED] px-4 sm:px-8 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            {/* Mobile Hamburger Toggle */}
            <button
              type="button"
              aria-label="Open Navigation Menu"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#141414] hover:text-[#7A1C30] transition-colors cursor-pointer"
            >
              <Menu size={22} />
            </button>

            <div>
              <h1 className="font-serif text-xl sm:text-2xl text-[#141414] font-normal tracking-tight">
                Good afternoon, Meera
              </h1>
              <p className="hidden sm:block text-xs text-[#6B6862] font-sans mt-0.5">
                Here's what's happening at Riverridge today.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3 sm:space-x-4">
            {/* Discreet Demo Mode Indicator */}
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#EBE7DF] border border-[#D5CFBF] rounded text-[11px] font-mono text-[#57534E]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#7A1C30]" />
              <span className="hidden sm:inline">Demo Mode</span>
              <span className="text-[10px] text-[#7A1C30] font-semibold">FIXTURE</span>
            </div>

            {/* Search Input Bar (Desktop) */}
            <div className="relative hidden md:flex items-center">
              <Search size={15} className="absolute left-3 text-[#8A8A8A]" />
              <input
                type="text"
                placeholder="Search orders, batches..."
                aria-label="Search orders, batches"
                className="w-56 lg:w-64 bg-white border border-[#CBD5E1] rounded-[4px] pl-9 pr-12 py-1.5 text-xs text-[#141414] placeholder-[#9E9E9E] focus:outline-none focus:border-[#7A1C30]"
              />
              <span className="absolute right-2 text-[10px] font-mono text-[#8A8A8A] border border-[#E2E8F0] px-1 py-0.5 rounded bg-[#F8FAFC]">
                Ctrl K
              </span>
            </div>

            {/* Notification Bell */}
            <button
              type="button"
              aria-label="Notifications"
              className="relative p-2 text-[#6B6862] hover:text-[#141414] transition-colors cursor-pointer"
            >
              <Bell size={18} />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[#7A1C30] rounded-full" />
            </button>

            {/* User Avatar Circle */}
            <div className="w-8 h-8 rounded-full bg-[#7A1C30] text-white flex items-center justify-center font-serif text-sm font-semibold select-none cursor-pointer">
              M
            </div>
          </div>
        </header>

        {/* Dashboard Content Container */}
        <main className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
          {/* Row 1: 4 Metric KPI Cards (Responsive grid: 1 col on mobile, 2 on tablet, 4 on desktop) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {/* Card 1: Total Revenue */}
            <div className="bg-white border border-[#E5E0D8] p-5 rounded-[4px] shadow-none flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-[#6B6862] font-medium">
                <div className="flex items-center gap-2">
                  <Coins size={15} className="text-[#7A1C30]" />
                  <span>Total Revenue</span>
                </div>
                <span className="text-[10px] font-mono text-[#94A3B8]">DEMO</span>
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <div>
                  <span className="text-2xl font-bold font-sans text-[#141414] tnum tracking-tight">
                    ₹4,82,500
                  </span>
                  <div className="flex items-center gap-1 text-[11px] text-[#2D5A27] font-medium mt-1">
                    <span>↑ 12.8%</span>
                    <span className="text-[#6B6862]">vs. last month</span>
                  </div>
                </div>
                <svg className="w-16 sm:w-20 h-8 text-[#7A1C30]" viewBox="0 0 100 30" fill="none">
                  <path
                    d="M0 25 L20 22 L40 18 L60 20 L80 12 L100 5"
                    stroke="#7A1C30"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>

            {/* Card 2: Total Orders */}
            <div className="bg-white border border-[#E5E0D8] p-5 rounded-[4px] shadow-none flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-[#6B6862] font-medium">
                <div className="flex items-center gap-2">
                  <ShoppingBag size={15} className="text-[#7A1C30]" />
                  <span>Total Orders</span>
                </div>
                <span className="text-[10px] font-mono text-[#94A3B8]">DEMO</span>
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <div>
                  <span className="text-2xl font-bold font-sans text-[#141414] tnum tracking-tight">
                    342
                  </span>
                  <div className="flex items-center gap-1 text-[11px] text-[#2D5A27] font-medium mt-1">
                    <span>↑ 8.4%</span>
                    <span className="text-[#6B6862]">vs. last month</span>
                  </div>
                </div>
                <svg className="w-16 sm:w-20 h-8 text-[#7A1C30]" viewBox="0 0 100 30" fill="none">
                  <path
                    d="M0 26 L25 24 L50 20 L75 16 L100 6"
                    stroke="#7A1C30"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>

            {/* Card 3: Available Stock */}
            <div className="bg-white border border-[#E5E0D8] p-5 rounded-[4px] shadow-none flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-[#6B6862] font-medium">
                <div className="flex items-center gap-2">
                  <Box size={15} className="text-[#7A1C30]" />
                  <span>Available Stock</span>
                </div>
                <span className="text-[10px] font-mono text-[#94A3B8]">DEMO</span>
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <div>
                  <span className="text-2xl font-bold font-sans text-[#141414] tnum tracking-tight">
                    12,480
                  </span>
                  <span className="text-[11px] text-[#6B6862] block mt-1">
                    60 products
                  </span>
                </div>
                <svg className="w-16 sm:w-20 h-8 text-[#7A1C30]" viewBox="0 0 100 30" fill="none">
                  <path
                    d="M0 24 L30 20 L60 22 L85 14 L100 8"
                    stroke="#7A1C30"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>

            {/* Card 4: Active Production */}
            <div className="bg-white border border-[#E5E0D8] p-5 rounded-[4px] shadow-none flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-[#6B6862] font-medium">
                <div className="flex items-center gap-2">
                  <Activity size={15} className="text-[#7A1C30]" />
                  <span>Active Production</span>
                </div>
                <span className="text-[10px] font-mono text-[#94A3B8]">DEMO</span>
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <div>
                  <span className="text-2xl font-bold font-sans text-[#141414] tnum tracking-tight">
                    8
                  </span>
                  <span className="text-[11px] text-[#6B6862] block mt-1">
                    4 batches due this week
                  </span>
                </div>
                <svg className="w-16 sm:w-20 h-8 text-[#7A1C30]" viewBox="0 0 100 30" fill="none">
                  <path
                    d="M0 28 L25 22 L55 24 L80 16 L100 10"
                    stroke="#7A1C30"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>
          </div>

          {/* Row 2: Sales Performance & In Production Operational Telemetry */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left: Sales Performance Bar Chart (Strict zero baseline, explicit legend & tooltips) */}
            <div className="lg:col-span-7 bg-white border border-[#E5E0D8] p-5 sm:p-6 rounded-[4px] shadow-none flex flex-col justify-between">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="font-serif text-lg text-[#141414] font-normal tracking-tight">
                    Sales Performance
                  </h2>
                  <div className="flex items-center gap-4 text-[11px] text-[#64748B] mt-1">
                    <span className="flex items-center gap-1.5">
                      <span className="w-3 h-3 bg-[#7A1C30] inline-block" />
                      <span>Monthly Revenue</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-3 h-0.5 bg-[#7A1C30] inline-block" />
                      <span className="w-2 h-2 rounded-full border border-[#7A1C30] bg-white inline-block -ml-2" />
                      <span>Target Trajectory</span>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 border border-[#CBD5E1] px-2.5 py-1 rounded text-xs text-[#475569] font-medium bg-[#F8FAFC] self-start sm:self-auto">
                  <span>Last 6 Months</span>
                  <ChevronDown size={13} />
                </div>
              </div>

              {/* Bar Chart Area with Strict Zero Baseline */}
              <div className="relative pt-6 pb-2 overflow-x-auto">
                <div className="min-w-[320px] w-full flex">
                  {/* Y Axis Labels */}
                  <div className="flex flex-col justify-between text-[10px] text-[#475569] font-medium pr-2 pb-6 tnum select-none text-right w-12 sm:w-14">
                    <span>₹5,00,000</span>
                    <span>₹4,00,000</span>
                    <span>₹3,00,000</span>
                    <span>₹2,00,000</span>
                    <span>₹1,00,000</span>
                    <span>₹0</span>
                  </div>

                  {/* Chart Grid & Bars Container */}
                  <div className="flex-1 relative flex flex-col">
                    {/* Hairline Gridlines */}
                    <div className="absolute inset-0 pb-6 flex flex-col justify-between pointer-events-none">
                      <div className="w-full border-b border-[#F1F5F9]" />
                      <div className="w-full border-b border-[#F1F5F9]" />
                      <div className="w-full border-b border-[#F1F5F9]" />
                      <div className="w-full border-b border-[#F1F5F9]" />
                      <div className="w-full border-b border-[#F1F5F9]" />
                      <div className="w-full border-b border-[#CBD5E1]" />
                    </div>

                    {/* Bars Container Originating Strictly from Baseline Border */}
                    <div className="h-44 flex items-end justify-around relative z-10 px-2 sm:px-4 border-b border-[#CBD5E1]">
                      {salesData.map((d, index) => {
                        const isHovered = hoveredBar === index;
                        return (
                          <div
                            key={d.month}
                            className="flex flex-col items-center group relative cursor-pointer"
                            onMouseEnter={() => setHoveredBar(index)}
                            onMouseLeave={() => setHoveredBar(null)}
                          >
                            {/* Hover Tooltip */}
                            {isHovered && (
                              <div className="absolute -top-12 z-30 bg-[#141414] text-white text-[10px] font-mono py-1 px-2.5 rounded-[2px] whitespace-nowrap shadow-md pointer-events-none">
                                <div><strong>{d.month}:</strong> ₹{(d.revenue / 100000).toFixed(2)}L</div>
                                <div className="text-[#A3A3A3]">Target: ₹{(d.target / 100000).toFixed(2)}L</div>
                              </div>
                            )}

                            {/* Bar Originating from Zero Baseline */}
                            <div
                              className="w-6 sm:w-8 md:w-10 bg-[#7A1C30] rounded-none transition-colors group-hover:bg-[#900C19]"
                              style={{ height: `${d.height}px` }}
                            />
                          </div>
                        );
                      })}

                      {/* Trend Line Overlay */}
                      <svg className="absolute inset-0 w-full h-full pointer-events-none z-20" viewBox="0 0 500 176" preserveAspectRatio="none">
                        <polyline
                          fill="none"
                          stroke="#7A1C30"
                          strokeWidth="2"
                          points="45,98 125,76 205,86 285,54 365,36 445,14"
                        />
                        <circle cx="45" cy="98" r="3.5" fill="white" stroke="#7A1C30" strokeWidth="2" />
                        <circle cx="125" cy="76" r="3.5" fill="white" stroke="#7A1C30" strokeWidth="2" />
                        <circle cx="205" cy="86" r="3.5" fill="white" stroke="#7A1C30" strokeWidth="2" />
                        <circle cx="285" cy="54" r="3.5" fill="white" stroke="#7A1C30" strokeWidth="2" />
                        <circle cx="365" cy="36" r="3.5" fill="white" stroke="#7A1C30" strokeWidth="2" />
                        <circle cx="445" cy="14" r="3.5" fill="white" stroke="#7A1C30" strokeWidth="2" />
                      </svg>
                    </div>

                    {/* X Axis Month Labels Under Baseline */}
                    <div className="flex justify-around px-2 sm:px-4 pt-2">
                      {salesData.map((d) => (
                        <span key={d.month} className="text-[11px] text-[#475569] font-medium text-center w-6 sm:w-8 md:w-10 select-none">
                          {d.month}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: IN PRODUCTION Operational Panel (Stage, planned/completed, on-schedule status) */}
            <div className="lg:col-span-5 bg-white border border-[#E5E0D8] rounded-[4px] shadow-none p-5 sm:p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[10px] font-bold text-[#7A1C30] uppercase tracking-wider font-mono">
                        IN PRODUCTION
                      </span>
                      <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 text-[9px] font-bold font-mono px-1.5 py-0.5 rounded-[2px]">
                        ON SCHEDULE
                      </span>
                    </div>
                    <h3 className="font-serif text-xl text-[#141414] font-normal tracking-tight">
                      Summer Collection
                    </h3>
                    <span className="text-xs text-[#64748B] font-mono block mt-0.5">
                      Batch B-1042 · Linen Band Collar Shirt
                    </span>
                  </div>

                  {/* Compact fabric swatch thumbnail */}
                  <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 bg-[#E2DBD2] border border-[#CBD5E1] overflow-hidden rounded-[2px]">
                    <img
                      src="/images/batch-fabric-label.jpg"
                      alt="Batch B-1042 woven fabric"
                      className="w-full h-full object-cover object-center"
                    />
                  </div>
                </div>

                {/* Manufacturing Stage & Progress Indicator */}
                <div className="mt-5 pt-4 border-t border-[#F1F5F9]">
                  <div className="flex justify-between items-baseline text-xs mb-1.5">
                    <span className="font-medium text-[#334155]">
                      Stage: <strong className="text-[#0F172A]">Stage 4 (Assembly & Sewing)</strong>
                    </span>
                    <span className="font-bold text-[#7A1C30] font-mono">72% complete</span>
                  </div>
                  <div className="w-full h-2.5 bg-[#EFE9DF] rounded-none overflow-hidden">
                    <div className="h-full bg-[#7A1C30]" style={{ width: '72%' }} />
                  </div>
                </div>
              </div>

              {/* Manufacturing Telemetry Grid */}
              <div className="mt-5 pt-4 border-t border-[#F1F5F9] space-y-3">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="bg-[#F8FAFC] p-2.5 rounded-[2px] border border-[#E2E8F0]">
                    <span className="text-[10px] text-[#64748B] uppercase tracking-wider font-medium block">Planned Quantity</span>
                    <span className="font-semibold text-[#0F172A] text-sm tnum">1,200 units</span>
                  </div>
                  <div className="bg-[#F8FAFC] p-2.5 rounded-[2px] border border-[#E2E8F0]">
                    <span className="text-[10px] text-[#64748B] uppercase tracking-wider font-medium block">Completed Quantity</span>
                    <span className="font-semibold text-[#7A1C30] text-sm tnum">864 units</span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-[#475569] pt-1">
                  <span className="flex items-center gap-1.5">
                    <Calendar size={13} className="text-[#64748B]" />
                    <span>Target Due: <strong>28 Nov 2026</strong></span>
                  </span>
                  <span className="text-[#64748B]">Line 02 · Sewing Dept</span>
                </div>
              </div>
            </div>
          </div>

          {/* Row 3: Recent Orders Table & Inventory Allocation Donut */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left: Recent Orders Table (Container-level scroll without page overflow) */}
            <div className="lg:col-span-7 bg-white border border-[#E5E0D8] p-5 sm:p-6 rounded-[4px] shadow-none">
              <div className="flex items-baseline justify-between mb-4">
                <h2 className="font-serif text-lg text-[#141414] font-normal tracking-tight">
                  Recent Orders
                </h2>
                <Link
                  href="#all-orders"
                  className="text-xs font-sans text-[#7A1C30] hover:underline flex items-center gap-1 font-medium"
                >
                  <span>View All</span>
                  <ArrowRight size={12} />
                </Link>
              </div>

              {/* High Contrast Table with Container Scroll */}
              <div className="overflow-x-auto w-full border border-[#E2E8F0] rounded-[2px]">
                <table className="w-full text-left text-xs min-w-[500px]">
                  <thead>
                    <tr className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-[#334155] font-semibold text-[11px] uppercase tracking-wider">
                      <th className="py-2.5 px-3">Order ID</th>
                      <th className="py-2.5 px-3">Customer</th>
                      <th className="py-2.5 px-3">Amount</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Placed On</th>
                      <th className="py-2.5 px-3 text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {recentOrders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="py-3 px-3 font-mono font-bold text-[#7A1C30]">{ord.id}</td>
                        <td className="py-3 px-3 text-[#0F172A] font-medium">{ord.customer}</td>
                        <td className="py-3 px-3 font-semibold text-[#0F172A] tnum">{ord.amount}</td>
                        <td className="py-3 px-3">
                          <span className={`px-2 py-0.5 rounded-[2px] text-[10px] font-bold uppercase tracking-wider border ${ord.pillBg}`}>
                            {ord.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-[#475569] text-[11px] tnum">{ord.date}</td>
                        <td className="py-3 px-3 text-right text-[#64748B] hover:text-[#0F172A] cursor-pointer">
                          <MoreHorizontal size={14} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right: Inventory Allocation Donut Chart */}
            <div className="lg:col-span-5 bg-white border border-[#E5E0D8] p-5 sm:p-6 rounded-[4px] shadow-none flex flex-col justify-between">
              <h2 className="font-serif text-lg text-[#141414] font-normal tracking-tight mb-4">
                Inventory Allocation
              </h2>

              <div className="flex flex-col sm:flex-row items-center justify-around gap-6 my-auto">
                {/* SVG Donut Chart */}
                <div className="relative w-36 h-36 flex items-center justify-center shrink-0">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      fill="transparent"
                      stroke="#7A1C30"
                      strokeWidth="16"
                      strokeDasharray="95.5 238.76"
                      strokeDashoffset="0"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      fill="transparent"
                      stroke="#B5ACA3"
                      strokeWidth="16"
                      strokeDasharray="83.56 238.76"
                      strokeDashoffset="-95.5"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      fill="transparent"
                      stroke="#D8D2C7"
                      strokeWidth="16"
                      strokeDasharray="59.69 238.76"
                      strokeDashoffset="-179.06"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="font-bold text-base text-[#141414] tnum font-sans leading-none">
                      12,480
                    </span>
                    <span className="text-[9px] uppercase tracking-wider text-[#6B6862] font-mono mt-1">
                      TOTAL UNITS
                    </span>
                  </div>
                </div>

                {/* Donut Legend */}
                <div className="space-y-3 text-xs w-full sm:w-auto">
                  <div className="flex items-center gap-2.5">
                    <span className="w-3 h-3 bg-[#7A1C30] shrink-0" />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#141414]">Wholesale</span>
                        <span className="font-mono text-[11px] text-[#6B6862]">40%</span>
                      </div>
                      <span className="text-[10px] text-[#6B6862] tnum">4,992 units</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="w-3 h-3 bg-[#B5ACA3] shrink-0" />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#141414]">Online</span>
                        <span className="font-mono text-[11px] text-[#6B6862]">35%</span>
                      </div>
                      <span className="text-[10px] text-[#6B6862] tnum">4,368 units</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="w-3 h-3 bg-[#D8D2C7] shrink-0" />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#141414]">Shared</span>
                        <span className="font-mono text-[11px] text-[#6B6862]">25%</span>
                      </div>
                      <span className="text-[10px] text-[#6B6862] tnum">3,120 units</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Invariant Footer */}
              <div className="border-t border-[#F1F5F9] pt-3 mt-4 flex items-center justify-between text-[11px] text-[#6B6862]">
                <span>3-Pool Stock Conservation</span>
                <span className="text-[#2D5A27] font-medium">Active & Balanced</span>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
