'use client';

import React, { useEffect, useState } from 'react';
import { FileSpreadsheet, Download } from 'lucide-react';

function fmtInr(paise: number) {
  return `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function FinancialReportsPage() {
  const [prof, setProf] = useState<any>(null);

  useEffect(() => {
    fetch('/api/proxy/api/v1/worker/finance/profitability')
      .then((r) => r.json())
      .then((j) => {
        if (j.success) setProf(j.data);
      });
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-stone-200 pb-4">
        <div>
          <h1 className="text-xl font-semibold text-[#141414] flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-[#5C1A24]" />
            Financial Reports &amp; Channel Profitability
          </h1>
          <p className="text-xs text-stone-600 mt-1">
            Retail vs Wholesale recognised net sales, tax separation, COGS completeness &amp; formula-safe CSV exports.
          </p>
        </div>
        <a
          href="/api/proxy/api/v1/worker/finance/export/trial-balance.csv"
          className="h-8 px-3 border border-stone-300 bg-white text-xs font-medium text-stone-800 inline-flex items-center gap-1.5 hover:bg-stone-50"
        >
          <Download className="w-3.5 h-3.5" /> Export Trial Balance CSV
        </a>
      </div>

      {prof && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white border border-stone-200 p-4">
            <div className="text-[11px] uppercase text-stone-500">Retail Recognised Net Sales</div>
            <div className="text-lg font-mono font-semibold">{fmtInr(prof.retail.recognisedNetSalesPaise)}</div>
            <div className="text-xs text-stone-500 mt-1">{prof.retail.ordersCount} dispatched/delivered orders</div>
          </div>
          <div className="bg-white border border-stone-200 p-4">
            <div className="text-[11px] uppercase text-stone-500">Wholesale Recognised Net Sales</div>
            <div className="text-lg font-mono font-semibold">{fmtInr(prof.wholesale.recognisedNetSalesPaise)}</div>
            <div className="text-xs text-stone-500 mt-1">{prof.wholesale.ordersCount} dispatched/delivered orders</div>
          </div>
          <div className="bg-white border border-stone-200 p-4">
            <div className="text-[11px] uppercase text-stone-500">Ledger COGS ({prof.cogsCompleteness})</div>
            <div className="text-lg font-mono font-semibold">{fmtInr(prof.ledgerCogsPaise)}</div>
          </div>
        </div>
      )}
    </div>
  );
}
