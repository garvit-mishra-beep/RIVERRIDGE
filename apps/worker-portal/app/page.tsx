'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { WorkerShell } from '../components/layout/WorkerShell';
import { KPICardsRow } from '../components/dashboard/KPICardsRow';
import { SalesPerformanceChart } from '../components/dashboard/SalesPerformanceChart';
import { InventoryAllocationDonut } from '../components/dashboard/InventoryAllocationDonut';
import { RecentOrdersTable } from '../components/dashboard/RecentOrdersTable';
import { ProductionOverviewCard } from '../components/dashboard/ProductionOverviewCard';
import { DateRangeSelector } from '../components/dashboard/DateRangeSelector';
import { RefreshCw } from 'lucide-react';
import type {
  DashboardSummaryDTO,
  DashboardOrderRowDTO,
  SalesPerformancePointDTO,
  InventoryAllocationDTO,
  ProductionOverviewDTO,
} from '@riverridge/shared-types';

function WorkerDashboardContent() {
  const [period, setPeriod] = useState<string>('last-30-days');
  const [summary, setSummary] = useState<DashboardSummaryDTO | null>(null);
  const [salesPoints, setSalesPoints] = useState<SalesPerformancePointDTO[] | null>(null);
  const [inventoryDetails, setInventoryDetails] = useState<InventoryAllocationDTO | null>(null);
  const [productionDetails, setProductionDetails] = useState<ProductionOverviewDTO | null>(null);
  const [recentOrders, setRecentOrders] = useState<DashboardOrderRowDTO[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  const fetchDashboardData = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    try {
      const [summaryRes, salesRes, inventoryRes, productionRes, ordersRes] = await Promise.all([
        fetch(`/api/proxy/api/v1/worker/dashboard/summary?period=${encodeURIComponent(period)}`),
        fetch(`/api/proxy/api/v1/worker/dashboard/sales?period=${encodeURIComponent(period)}`),
        fetch('/api/proxy/api/v1/worker/dashboard/inventory'),
        fetch('/api/proxy/api/v1/worker/dashboard/production'),
        fetch('/api/proxy/api/v1/worker/dashboard/recent-orders?limit=10'),
      ]);

      if (summaryRes.ok) {
        const sJson = await summaryRes.json();
        if (sJson?.success && sJson?.data) {
          setSummary(sJson.data);
        }
      }

      if (salesRes.ok) {
        const slJson = await salesRes.json();
        if (slJson?.success && slJson?.data?.points) {
          setSalesPoints(slJson.data.points);
        } else {
          setSalesPoints(null);
        }
      } else {
        setSalesPoints(null);
      }

      if (inventoryRes.ok) {
        const iJson = await inventoryRes.json();
        if (iJson?.success && iJson?.data) {
          setInventoryDetails(iJson.data);
        } else {
          setInventoryDetails(null);
        }
      } else {
        setInventoryDetails(null);
      }

      if (productionRes.ok) {
        const pJson = await productionRes.json();
        if (pJson?.success && pJson?.data) {
          setProductionDetails(pJson.data);
        } else {
          setProductionDetails(null);
        }
      } else {
        setProductionDetails(null);
      }

      if (ordersRes.ok) {
        const oJson = await ordersRes.json();
        if (oJson?.success && Array.isArray(oJson?.data)) {
          setRecentOrders(oJson.data);
        }
      }
    } catch {
      // Handled quietly
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [period]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
        {/* Operational Filter Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1 border-b border-[#E5E0D8]/60">
          <div>
            <span className="text-xs text-[#6B6862] font-mono uppercase tracking-wider">
              Operational Telemetry
            </span>
          </div>

          <div className="flex items-center gap-3">
            <DateRangeSelector
              currentPeriod={period}
              onPeriodChange={(newPeriod) => setPeriod(newPeriod)}
            />

            <button
              type="button"
              onClick={() => fetchDashboardData(true)}
              disabled={refreshing}
              aria-label="Refresh operational telemetry"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-[#CBD5E1] hover:border-[#7A1C30] rounded-[4px] text-xs text-[#475569] hover:text-[#141414] transition-colors cursor-pointer shadow-none"
            >
              <RefreshCw size={12} className={refreshing ? 'animate-spin text-[#7A1C30]' : ''} />
              <span className="hidden sm:inline">Sync</span>
            </button>
          </div>
        </div>

        {/* Row 1: 4 Metric KPI Cards */}
        <KPICardsRow
          sales={summary?.sales || null}
          inventory={summary?.inventory || null}
          production={summary?.production || null}
          loading={loading}
        />

        {/* Row 2: Sales Performance & In Production Operational Telemetry */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: Sales Performance Bar Chart (7 cols) */}
          <div className="lg:col-span-7 flex flex-col">
            <SalesPerformanceChart
              points={salesPoints}
              loading={loading}
            />
          </div>

          {/* Right: In Production Operational Panel (5 cols) */}
          <div className="lg:col-span-5 flex flex-col">
            <ProductionOverviewCard
              production={productionDetails}
              loading={loading}
            />
          </div>
        </div>

        {/* Row 3: Recent Orders Table & Inventory Allocation Donut */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: Recent Orders Table (7 cols) */}
          <div className="lg:col-span-7 flex flex-col">
            <RecentOrdersTable
              orders={recentOrders}
              loading={loading}
              isRestricted={summary !== null && summary.sales === null}
            />
          </div>

          {/* Right: Inventory Allocation Donut Chart (5 cols) */}
          <div className="lg:col-span-5 flex flex-col">
            <InventoryAllocationDonut
              inventory={inventoryDetails}
              loading={loading}
            />
          </div>
        </div>
      </div>
  );
}

export default function WorkerDashboardPage() {
  return (
    <WorkerShell>
      <WorkerDashboardContent />
    </WorkerShell>
  );
}
