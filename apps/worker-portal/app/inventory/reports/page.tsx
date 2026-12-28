'use client';

import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { WorkerShell } from '../../../components/layout/WorkerShell';
import { InventorySubNav } from '../../../components/inventory/InventorySubNav';
import { workerInventoryFetch } from '../../../lib/inventory-api';
import type { InventoryOverviewDTO } from '@riverridge/shared-types';

interface ReportPayload {
  generatedAt: string;
  overview: InventoryOverviewDTO;
  movementSummary: Array<{ movementType: string; count: number; totalQuantity: number }>;
}

function ReportsContent() {
  const [report, setReport] = useState<ReportPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    workerInventoryFetch<ReportPayload>('/api/v1/worker/inventory/reports')
      .then(setReport)
      .catch((e: unknown) => setError((e as Error).message));
  }, []);

  const exportCsv = () => {
    if (!report) return;
    const rows = [
      ['Pool', 'SaleableOnHand', 'Reserved', 'Committed', 'Available', 'Quarantined', 'Damaged', 'Rejected', 'InTransit'],
      ...report.overview.pools.map((p) => [
        p.pool,
        p.saleableOnHand,
        p.reserved,
        p.committed,
        p.available,
        p.quarantined,
        p.damaged,
        p.rejected,
        p.inTransit,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `riverridge-inventory-report-${report.generatedAt.slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-[1400px] mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-[#6B655E]">
            INVENTORY / OPERATIONAL REPORTING
          </p>
          <h1 className="text-2xl font-semibold text-[#141414] tracking-tight">
            Inventory Reconciliation & Movement Reports
          </h1>
        </div>
        {report && (
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#141414] text-[#F5F2ED] text-xs font-medium uppercase tracking-wider hover:bg-[#7A1C30]"
          >
            <Download className="w-4 h-4" /> Export Pool Summary CSV
          </button>
        )}
      </div>

      <InventorySubNav />

      {error && (
        <div className="border border-[#7A1C30] bg-[#7A1C30]/10 text-[#7A1C30] px-4 py-3 text-sm mb-4">
          {error}
        </div>
      )}

      {report && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="border border-[#E5E0D8] bg-[#FFFFFF] overflow-x-auto">
            <div className="px-4 py-3 border-b border-[#E5E0D8] bg-[#F5F2ED]">
              <h2 className="text-xs font-semibold uppercase tracking-wider">3-Pool Reconciliation Summary</h2>
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5E0D8] text-[#6B655E] font-mono uppercase">
                  <th className="px-3 py-2">Pool</th>
                  <th className="px-3 py-2 text-right">Saleable</th>
                  <th className="px-3 py-2 text-right">Reserved</th>
                  <th className="px-3 py-2 text-right">Committed</th>
                  <th className="px-3 py-2 text-right">Available</th>
                </tr>
              </thead>
              <tbody>
                {report.overview.pools.map((p) => (
                  <tr key={p.pool} className="border-b border-[#E5E0D8]">
                    <td className="px-3 py-2 font-mono font-medium">{p.pool}</td>
                    <td className="px-3 py-2 text-right font-mono">{p.saleableOnHand.toLocaleString('en-IN')}</td>
                    <td className="px-3 py-2 text-right font-mono">{p.reserved.toLocaleString('en-IN')}</td>
                    <td className="px-3 py-2 text-right font-mono">{p.committed.toLocaleString('en-IN')}</td>
                    <td className="px-3 py-2 text-right font-mono font-semibold text-[#1D5E3A]">{p.available.toLocaleString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border border-[#E5E0D8] bg-[#FFFFFF] overflow-x-auto">
            <div className="px-4 py-3 border-b border-[#E5E0D8] bg-[#F5F2ED]">
              <h2 className="text-xs font-semibold uppercase tracking-wider">Stock Movement Volume by Type</h2>
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5E0D8] text-[#6B655E] font-mono uppercase">
                  <th className="px-3 py-2">Movement Type</th>
                  <th className="px-3 py-2 text-right">Ledger Entries</th>
                  <th className="px-3 py-2 text-right">Total Units Moved</th>
                </tr>
              </thead>
              <tbody>
                {report.movementSummary.map((m) => (
                  <tr key={m.movementType} className="border-b border-[#E5E0D8]">
                    <td className="px-3 py-2 font-mono">{m.movementType}</td>
                    <td className="px-3 py-2 text-right font-mono">{m.count.toLocaleString('en-IN')}</td>
                    <td className="px-3 py-2 text-right font-mono font-semibold">{m.totalQuantity.toLocaleString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default function InventoryReportsPage() {
  return (
    <WorkerShell>
      <ReportsContent />
    </WorkerShell>
  );
}
