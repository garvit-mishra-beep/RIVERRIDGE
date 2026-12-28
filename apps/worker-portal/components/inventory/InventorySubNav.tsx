'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Boxes,
  Layers,
  Warehouse,
  ArrowLeftRight,
  SlidersHorizontal,
  ClipboardCheck,
  History,
  AlertTriangle,
  FileBarChart2,
} from 'lucide-react';

const LINKS = [
  { href: '/inventory', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/inventory/stock', label: 'Stock Table', icon: Boxes },
  { href: '/inventory/pools', label: '3-Pool Allocation', icon: Layers },
  { href: '/warehouses', label: 'Warehouses', icon: Warehouse },
  { href: '/inventory/transfers', label: 'Transfers', icon: ArrowLeftRight },
  { href: '/inventory/adjustments', label: 'Adjustments & QC', icon: SlidersHorizontal },
  { href: '/inventory/counts', label: 'Physical Counts', icon: ClipboardCheck },
  { href: '/inventory/movements', label: 'Stock Ledger', icon: History },
  { href: '/inventory/alerts', label: 'Alerts & Holds', icon: AlertTriangle },
  { href: '/inventory/reports', label: 'Reports', icon: FileBarChart2 },
];

export function InventorySubNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Inventory Operations Navigation"
      className="flex flex-wrap gap-1 border-b border-[#E5E0D8] bg-[#FFFFFF] px-4 py-2 mb-6"
    >
      {LINKS.map((item) => {
        const Icon = item.icon;
        const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium tracking-wide uppercase border transition-colors ${
              active
                ? 'bg-[#141414] text-[#F5F2ED] border-[#141414]'
                : 'bg-[#F5F2ED] text-[#141414] border-[#E5E0D8] hover:border-[#141414]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
