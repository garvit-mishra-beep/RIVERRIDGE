'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { BookOpen, FileSpreadsheet, Landmark, RefreshCw, Download, CheckCircle2, Lock } from 'lucide-react';

function fmtInr(paise: number) {
  return `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function FinancePage() {
  const [tab, setTab] = useState<'statements' | 'coa' | 'journals' | 'arap' | 'expenses' | 'periods'>('statements');
  const [statements, setStatements] = useState<any>(null);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [journals, setJournals] = useState<any[]>([]);
  const [receivables, setReceivables] = useState<any>(null);
  const [payables, setPayables] = useState<any>(null);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [valuation, setValuation] = useState<any>(null);
  const [periods, setPeriods] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, aRes, jRes, rRes, pRes, eRes, vRes, prRes] = await Promise.all([
        fetch('/api/proxy/api/v1/worker/finance/statements'),
        fetch('/api/proxy/api/v1/worker/finance/accounts'),
        fetch('/api/proxy/api/v1/worker/finance/journals'),
        fetch('/api/proxy/api/v1/worker/finance/receivables'),
        fetch('/api/proxy/api/v1/worker/finance/payables'),
        fetch('/api/proxy/api/v1/worker/finance/expenses'),
        fetch('/api/proxy/api/v1/worker/finance/valuation'),
        fetch('/api/proxy/api/v1/worker/finance/periods'),
      ]);
      const [s, a, j, r, p, e, v, pr] = await Promise.all([
        sRes.json(),
        aRes.json(),
        jRes.json(),
        rRes.json(),
        pRes.json(),
        eRes.json(),
        vRes.json(),
        prRes.json(),
      ]);
      if (s.success) setStatements(s.data);
      if (a.success) setAccounts(a.data);
      if (j.success) setJournals(j.data);
      if (r.success) setReceivables(r.data);
      if (p.success) setPayables(p.data);
      if (e.success) setExpenses(e.data);
      if (v.success) setValuation(v.data);
      if (pr.success) setPeriods(pr.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function postAction(url: string, body: unknown, successText: string) {
    setMsg(null);
    const csrfRes = await fetch('/api/proxy/api/v1/public/csrf-token');
    const csrfJson = await csrfRes.json();
    const res = await fetch(`/api/proxy${url}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfJson?.data?.csrfToken || '' },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setMsg({ type: 'err', text: json?.error?.message || 'Action failed' });
      return;
    }
    setMsg({ type: 'ok', text: successText });
    await loadAll();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-stone-200 pb-4">
        <div>
          <h1 className="text-xl font-semibold text-[#141414] flex items-center gap-2">
            <Landmark className="w-5 h-5 text-[#5C1A24]" />
            Finance, Double-Entry Accounting &amp; Valuation
          </h1>
          <p className="text-xs text-stone-600 mt-1">
            INR paise double-entry general ledger, trial balance, P&amp;L, balance sheet, AR/AP ageing, cost layers &amp; financial periods.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href="/api/proxy/api/v1/worker/finance/export/trial-balance.csv"
            className="h-8 px-3 border border-stone-300 bg-white text-xs font-medium text-stone-800 inline-flex items-center gap-1.5 hover:bg-stone-50"
          >
            <Download className="w-3.5 h-3.5" /> Export Trial Balance CSV
          </a>
          <button
            onClick={() => void loadAll()}
            className="h-8 px-3 bg-[#141414] text-white text-xs font-medium inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh Ledger
          </button>
        </div>
      </div>

      {msg && (
        <div
          role="alert"
          className={`px-3 py-2 text-xs border ${
            msg.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {msg.text}
        </div>
      )}

      {statements && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-white border border-stone-200 p-3">
            <div className="text-[11px] uppercase text-stone-500">Recognised Revenue</div>
            <div className="text-base font-mono font-semibold text-[#141414]">{fmtInr(statements.profitAndLoss.recognisedRevenuePaise)}</div>
          </div>
          <div className="bg-white border border-stone-200 p-3">
            <div className="text-[11px] uppercase text-stone-500">COGS</div>
            <div className="text-base font-mono font-semibold text-[#141414]">{fmtInr(statements.profitAndLoss.cogsPaise)}</div>
          </div>
          <div className="bg-white border border-stone-200 p-3">
            <div className="text-[11px] uppercase text-stone-500">Gross Profit</div>
            <div className="text-base font-mono font-semibold text-emerald-800">{fmtInr(statements.profitAndLoss.grossProfitPaise)}</div>
          </div>
          <div className="bg-white border border-stone-200 p-3">
            <div className="text-[11px] uppercase text-stone-500">Total Assets</div>
            <div className="text-base font-mono font-semibold text-[#141414]">{fmtInr(statements.balanceSheet.totalAssetsPaise)}</div>
          </div>
          <div className="bg-white border border-stone-200 p-3">
            <div className="text-[11px] uppercase text-stone-500">Raw Material Value</div>
            <div className="text-base font-mono font-semibold text-[#5C1A24]">
              {valuation ? fmtInr(valuation.rawMaterialValuationPaise) : '—'}
            </div>
          </div>
          <div className="bg-white border border-stone-200 p-3">
            <div className="text-[11px] uppercase text-stone-500">Balance Check</div>
            <div className="text-xs font-mono font-semibold text-emerald-800 inline-flex items-center gap-1 mt-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {statements.balanceSheet.isBalanced ? 'A = L + E (BALANCED)' : 'UNBALANCED'}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-1 border-b border-stone-200">
        {[
          { key: 'statements', label: 'Trial Balance & Statements', icon: FileSpreadsheet },
          { key: 'coa', label: 'Chart of Accounts', icon: BookOpen },
          { key: 'journals', label: 'Journal Register', icon: Landmark },
          { key: 'arap', label: 'Receivables & Payables', icon: FileSpreadsheet },
          { key: 'expenses', label: 'Operating Expenses', icon: FileSpreadsheet },
          { key: 'periods', label: 'Periods & Valuation', icon: Lock },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key as typeof tab)}
              className={`px-3 py-2 text-xs font-medium inline-flex items-center gap-1.5 border-b-2 ${
                active ? 'border-[#5C1A24] text-[#5C1A24] bg-white' : 'border-transparent text-stone-600 hover:text-stone-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {loading && <div className="text-xs text-stone-500 py-6">Loading financial ledger...</div>}

      {!loading && tab === 'statements' && statements && (
        <div className="bg-white border border-stone-200 overflow-x-auto">
          <div className="px-3 py-2 border-b border-stone-200 text-xs font-semibold flex justify-between">
            <span>Trial Balance (Posted Journal Lines)</span>
            <span className="font-mono">
              Dr {fmtInr(statements.trialBalance.totalDebitPaise)} / Cr {fmtInr(statements.trialBalance.totalCreditPaise)}
            </span>
          </div>
          <table className="w-full text-xs text-left">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
              <tr>
                <th className="py-2 px-3">Code</th>
                <th className="py-2 px-3">Account</th>
                <th className="py-2 px-3">Category</th>
                <th className="py-2 px-3 text-right">Debit</th>
                <th className="py-2 px-3 text-right">Credit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {statements.trialBalance.rows.map((r: any) => (
                <tr key={r.accountId}>
                  <td className="py-2 px-3 font-mono">{r.accountCode}</td>
                  <td className="py-2 px-3">{r.name}</td>
                  <td className="py-2 px-3 font-mono">{r.category}</td>
                  <td className="py-2 px-3 text-right font-mono">{fmtInr(r.closingDebitPaise)}</td>
                  <td className="py-2 px-3 text-right font-mono">{fmtInr(r.closingCreditPaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && tab === 'coa' && (
        <div className="bg-white border border-stone-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
              <tr>
                <th className="py-2 px-3">Account Code</th>
                <th className="py-2 px-3">Account Name</th>
                <th className="py-2 px-3">Category</th>
                <th className="py-2 px-3">Normal Balance</th>
                <th className="py-2 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {accounts.map((a) => (
                <tr key={a.id}>
                  <td className="py-2 px-3 font-mono font-medium">{a.accountCode}</td>
                  <td className="py-2 px-3">{a.name}</td>
                  <td className="py-2 px-3 font-mono">{a.category}</td>
                  <td className="py-2 px-3 font-mono">{a.normalBalance}</td>
                  <td className="py-2 px-3 font-mono">{a.isActive ? 'ACTIVE' : 'INACTIVE'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && tab === 'journals' && (
        <div className="bg-white border border-stone-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
              <tr>
                <th className="py-2 px-3">Journal #</th>
                <th className="py-2 px-3">Event</th>
                <th className="py-2 px-3">Description</th>
                <th className="py-2 px-3 text-right">Debit</th>
                <th className="py-2 px-3 text-right">Credit</th>
                <th className="py-2 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {journals.map((j) => (
                <tr key={j.id}>
                  <td className="py-2 px-3 font-mono">{j.journalNumber}</td>
                  <td className="py-2 px-3 font-mono">{j.eventType}</td>
                  <td className="py-2 px-3">{j.description}</td>
                  <td className="py-2 px-3 text-right font-mono">{fmtInr(j.totalDebitPaise)}</td>
                  <td className="py-2 px-3 text-right font-mono">{fmtInr(j.totalCreditPaise)}</td>
                  <td className="py-2 px-3 font-mono">{j.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && tab === 'arap' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-stone-200 p-4 space-y-2">
            <div className="text-xs font-semibold">Wholesale Receivables Ageing</div>
            <div className="text-lg font-mono font-semibold">{receivables ? fmtInr(receivables.totalReceivablesPaise) : '₹0.00'}</div>
            <div className="text-[11px] text-stone-600 font-mono">
              Not Due: {receivables ? fmtInr(receivables.buckets.notDuePaise) : '₹0.00'} | 90+ Days:{' '}
              {receivables ? fmtInr(receivables.buckets.over90DaysPaise) : '₹0.00'}
            </div>
          </div>
          <div className="bg-white border border-stone-200 p-4 space-y-2">
            <div className="text-xs font-semibold">Supplier Payables Ageing</div>
            <div className="text-lg font-mono font-semibold">{payables ? fmtInr(payables.totalPayablesPaise) : '₹0.00'}</div>
            <div className="text-[11px] text-stone-600 font-mono">
              Not Due: {payables ? fmtInr(payables.buckets.notDuePaise) : '₹0.00'} | 90+ Days:{' '}
              {payables ? fmtInr(payables.buckets.over90DaysPaise) : '₹0.00'}
            </div>
          </div>
        </div>
      )}

      {!loading && tab === 'expenses' && (
        <div className="bg-white border border-stone-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
              <tr>
                <th className="py-2 px-3">Expense #</th>
                <th className="py-2 px-3">Category</th>
                <th className="py-2 px-3">Payee</th>
                <th className="py-2 px-3 text-right">Amount</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {expenses.map((e) => (
                <tr key={e.id}>
                  <td className="py-2 px-3 font-mono">{e.expenseNumber}</td>
                  <td className="py-2 px-3">{e.category}</td>
                  <td className="py-2 px-3">{e.payee}</td>
                  <td className="py-2 px-3 text-right font-mono">{fmtInr(e.amountPaise)}</td>
                  <td className="py-2 px-3 font-mono">{e.status}</td>
                  <td className="py-2 px-3 text-right">
                    {e.status === 'DRAFT' && (
                      <button
                        onClick={() => void postAction(`/api/v1/worker/finance/expenses/${e.id}/approve`, {}, `Approved & paid ${e.expenseNumber}`)}
                        className="px-2 py-1 bg-[#5C1A24] text-white text-[11px]"
                      >
                        Approve &amp; Pay
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && tab === 'periods' && (
        <div className="bg-white border border-stone-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
              <tr>
                <th className="py-2 px-3">Period Code</th>
                <th className="py-2 px-3">Fiscal Year</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {periods.map((p) => (
                <tr key={p.id}>
                  <td className="py-2 px-3 font-mono">{p.periodCode}</td>
                  <td className="py-2 px-3 font-mono">{p.fiscalYear}</td>
                  <td className="py-2 px-3 font-mono">{p.status}</td>
                  <td className="py-2 px-3 text-right">
                    {p.status === 'OPEN' && (
                      <button
                        onClick={() => void postAction(`/api/v1/worker/finance/periods/${p.id}/close`, {}, `Closed period ${p.periodCode}`)}
                        className="px-2 py-1 border border-stone-300 bg-white text-[11px]"
                      >
                        Close Period
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
