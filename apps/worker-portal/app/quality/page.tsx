'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { ShieldCheck, PackageCheck, RefreshCw } from 'lucide-react';

export default function QualityControlPage() {
  const [batches, setBatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadBatches = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/proxy/api/v1/worker/mes/batches');
      const json = await res.json();
      if (json.success) setBatches(json.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBatches();
  }, [loadBatches]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-stone-200 pb-4">
        <div>
          <h1 className="text-xl font-semibold text-[#141414] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#5C1A24]" />
            Quality Control, Rework &amp; Finished Goods Receipts
          </h1>
          <p className="text-xs text-stone-600 mt-1">
            Inline &amp; final garment inspections, defect disposition, rework loops, packaging, and 3-pool finished goods receipts.
          </p>
        </div>
        <button
          onClick={() => void loadBatches()}
          className="h-8 px-3 border border-stone-300 bg-white text-xs font-medium text-stone-800 inline-flex items-center gap-1.5 hover:bg-stone-50"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {loading ? (
        <div className="text-xs text-stone-500">Loading batch quality telemetry...</div>
      ) : (
        <div className="bg-white border border-stone-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
              <tr>
                <th className="py-2 px-3">Batch #</th>
                <th className="py-2 px-3">Order #</th>
                <th className="py-2 px-3 text-right">Planned</th>
                <th className="py-2 px-3 text-right">QC Approved</th>
                <th className="py-2 px-3 text-right">Rework</th>
                <th className="py-2 px-3 text-right">Rejected</th>
                <th className="py-2 px-3 text-right">Packaged</th>
                <th className="py-2 px-3 text-right">FG Received</th>
                <th className="py-2 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {batches.map((b) => (
                <tr key={b.id}>
                  <td className="py-2 px-3 font-mono font-medium">{b.batchNumber}</td>
                  <td className="py-2 px-3 font-mono">{b.productionOrder?.orderNumber}</td>
                  <td className="py-2 px-3 text-right font-mono">{b.plannedQuantity}</td>
                  <td className="py-2 px-3 text-right font-mono text-emerald-800">{b.approvedQuantity}</td>
                  <td className="py-2 px-3 text-right font-mono text-amber-800">{b.reworkQuantity}</td>
                  <td className="py-2 px-3 text-right font-mono text-red-800">{b.rejectedQuantity}</td>
                  <td className="py-2 px-3 text-right font-mono">{b.packagedQuantity}</td>
                  <td className="py-2 px-3 text-right font-mono flex items-center justify-end gap-1">
                    <PackageCheck className="w-3.5 h-3.5 text-stone-500" />
                    {b.receivedQuantity}
                  </td>
                  <td className="py-2 px-3 font-mono">{b.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
