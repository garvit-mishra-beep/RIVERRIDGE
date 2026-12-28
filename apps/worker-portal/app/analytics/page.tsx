'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { BarChart3, AlertTriangle, RefreshCw } from 'lucide-react';

function fmtInr(paise: number) {
  return `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function AnalyticsBiPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/proxy/api/v1/worker/finance/analytics/executive');
      const json = await res.json();
      if (json.success) setData(json.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-stone-200 pb-4">
        <div>
          <h1 className="text-xl font-semibold text-[#141414] flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#5C1A24]" />
            Executive Business Intelligence &amp; Analytics
          </h1>
          <p className="text-xs text-stone-600 mt-1">
            Canonical metric registry, commercial, hybrid 3-pool inventory, manufacturing &amp; quality analytics, and rule-based insights.
          </p>
        </div>
        <button
          onClick={() => void loadData()}
          className="h-8 px-3 border border-stone-300 bg-white text-xs font-medium text-stone-800 inline-flex items-center gap-1.5 hover:bg-stone-50"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh BI
        </button>
      </div>

      {loading && <div className="text-xs text-stone-500">Loading executive intelligence...</div>}

      {!loading && data && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white border border-stone-200 p-3">
              <div className="text-[11px] uppercase text-stone-500">Retail Gross Order Value</div>
              <div className="text-base font-mono font-semibold">{fmtInr(data.commercial.retailGrossOrderValuePaise)}</div>
              <div className="text-[11px] text-stone-500">{data.commercial.retailOrdersCount} orders</div>
            </div>
            <div className="bg-white border border-stone-200 p-3">
              <div className="text-[11px] uppercase text-stone-500">Wholesale Gross Order Value</div>
              <div className="text-base font-mono font-semibold">{fmtInr(data.commercial.wholesaleGrossOrderValuePaise)}</div>
              <div className="text-[11px] text-stone-500">{data.commercial.wholesaleOrdersCount} orders</div>
            </div>
            <div className="bg-white border border-stone-200 p-3">
              <div className="text-[11px] uppercase text-stone-500">3-Pool Available Stock</div>
              <div className="text-base font-mono font-semibold">{data.inventory.totalPhysicalAvailableUnits.toLocaleString()}</div>
              <div className="text-[11px] text-stone-500">{data.inventory.lowStockPositionsCount} low-stock positions</div>
            </div>
            <div className="bg-white border border-stone-200 p-3">
              <div className="text-[11px] uppercase text-stone-500">QC First-Pass Yield</div>
              <div className="text-base font-mono font-semibold text-emerald-800">{data.manufacturingAndQuality.firstPassYieldPercent}%</div>
              <div className="text-[11px] text-stone-500">{data.manufacturingAndQuality.activeBatches} active batches</div>
            </div>
          </div>

          <div className="bg-white border border-stone-200 p-4 space-y-2">
            <h2 className="text-xs font-semibold uppercase text-stone-700 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-700" /> Deterministic Rule-Based Business Insights
            </h2>
            {data.insights.length === 0 ? (
              <div className="text-xs text-stone-500">No threshold exceptions triggered.</div>
            ) : (
              <div className="divide-y divide-stone-100">
                {data.insights.map((ins: any) => (
                  <div key={ins.id} className="py-2 text-xs">
                    <div className="font-medium text-[#141414]">{ins.title}</div>
                    <div className="text-stone-600">{ins.detail} <span className="font-mono text-[11px]">({ins.rule})</span></div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
