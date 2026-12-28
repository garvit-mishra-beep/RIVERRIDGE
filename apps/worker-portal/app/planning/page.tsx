'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Cpu,
  CalendarClock,
  ClipboardList,
  Play,
  CheckCircle2,
  FlaskConical,
} from 'lucide-react';
import { WorkerShell } from '../../components/layout/WorkerShell';
import { useWorker } from '../../components/layout/WorkerContext';
import { workerInventoryFetch, hasPerm } from '../../lib/inventory-api';

type PlanTab = 'overview' | 'demand' | 'recommendations' | 'capacity' | 'orders';

function formatInr(paise: number | null | undefined) {
  if (paise === null || paise === undefined) return 'Restricted';
  return `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function PlanningContent() {
  const { worker, csrfToken } = useWorker();
  const canWrite = hasPerm(worker.permissions, worker.roles, 'PLANNING_WRITE');
  const canApprove = hasPerm(worker.permissions, worker.roles, 'PLANNING_APPROVE');
  const canRelease = hasPerm(worker.permissions, worker.roles, 'PLANNING_RELEASE');

  const [tab, setTab] = useState<PlanTab>('overview');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [dashboard, setDashboard] = useState<any>(null);
  const [demand, setDemand] = useState<any[]>([]);
  const [runs, setRuns] = useState<any[]>([]);
  const [recs, setRecs] = useState<any[]>([]);
  const [capacity, setCapacity] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [selectedWh, setSelectedWh] = useState('');
  const [horizonDays, setHorizonDays] = useState('30');
  const [lotMultiple, setLotMultiple] = useState('50');

  const loadAll = useCallback(async () => {
    try {
      const [dash, whs] = await Promise.all([
        workerInventoryFetch<any>('/api/v1/worker/planning/dashboard'),
        workerInventoryFetch<any[]>('/api/v1/worker/warehouses'),
      ]);
      setDashboard(dash);
      setWarehouses(whs ?? []);
      if (!selectedWh && Array.isArray(whs) && whs.length > 0) setSelectedWh(whs[0].id);

      if (tab === 'overview') {
        setRuns(await workerInventoryFetch<any[]>('/api/v1/worker/planning/runs'));
      } else if (tab === 'demand') {
        setDemand(await workerInventoryFetch<any[]>(`/api/v1/worker/planning/demand?horizonDays=${horizonDays}`));
      } else if (tab === 'recommendations') {
        setRecs(await workerInventoryFetch<any[]>('/api/v1/worker/planning/recommendations'));
      } else if (tab === 'capacity') {
        setCapacity(await workerInventoryFetch<any>('/api/v1/worker/planning/capacity'));
      } else if (tab === 'orders') {
        setOrders(await workerInventoryFetch<any[]>('/api/v1/worker/planning/orders'));
      }
    } catch (e: any) {
      setMsg({ type: 'err', text: e?.message || 'Failed to load planning data' });
    }
  }, [tab, horizonDays, selectedWh]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function postAction(path: string, body?: any, successMsg = 'Completed') {
    setMsg(null);
    try {
      await workerInventoryFetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken || '' },
        body: body ? JSON.stringify(body) : undefined,
      });
      setMsg({ type: 'ok', text: successMsg });
      await loadAll();
    } catch (e: any) {
      setMsg({ type: 'err', text: e?.message || 'Operation failed' });
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-3">
        <div>
          <h1 className="font-serif text-xl sm:text-2xl text-[#141414] font-normal tracking-tight">
            Intelligent Production Planning &amp; MRP
          </h1>
          <p className="text-xs text-stone-600 mt-0.5">
            3-Pool Demand Netting, Recursive MRP, Finite-Capacity Scheduling, What-If Scenarios &amp; Production Order Release
          </p>
        </div>
        {canWrite && (
          <div className="flex flex-wrap items-center gap-2">
            <select value={horizonDays} onChange={(e) => setHorizonDays(e.target.value)} className="h-8 px-2 text-xs border border-stone-300 bg-white">
              <option value="7">7 Days</option>
              <option value="14">14 Days</option>
              <option value="30">30 Days</option>
              <option value="60">60 Days</option>
            </select>
            <input
              type="number"
              value={lotMultiple}
              onChange={(e) => setLotMultiple(e.target.value)}
              className="w-20 h-8 px-2 text-xs border border-stone-300 bg-white font-mono"
              title="Lot Multiple"
            />
            <button
              onClick={() =>
                postAction(
                  '/api/v1/worker/planning/runs',
                  { horizonDays: Number(horizonDays), lotMultiple: Number(lotMultiple), isScenario: true, scenarioName: 'Demand +25% Stress Test', scenarioOverrides: { demandMultiplier: 1.25 } },
                  'Isolated What-If Scenario simulated (no live stock modified)'
                )
              }
              className="h-8 px-3 bg-[#141414] text-white text-xs font-medium rounded-sm inline-flex items-center gap-1.5"
            >
              <FlaskConical className="w-3.5 h-3.5" /> Run What-If (+25%)
            </button>
            <button
              onClick={() =>
                postAction(
                  '/api/v1/worker/planning/runs',
                  { horizonDays: Number(horizonDays), lotMultiple: Number(lotMultiple), isScenario: false },
                  'Production planning run calculated'
                )
              }
              className="h-8 px-3 bg-[#5C1A24] text-white text-xs font-medium rounded-sm inline-flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" /> Execute Planning Run
            </button>
          </div>
        )}
      </div>

      {msg && (
        <div
          role="alert"
          className={`px-3 py-2 text-xs border rounded-sm ${
            msg.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {msg.text}
        </div>
      )}

      <div className="flex flex-wrap gap-1 border-b border-stone-200">
        {[
          { key: 'overview', label: 'Overview & Runs', icon: BarChart3 },
          { key: 'demand', label: 'Demand & 3-Pool Netting', icon: ClipboardList },
          { key: 'recommendations', label: 'Recommendations & Release', icon: CheckCircle2 },
          { key: 'capacity', label: 'Capacity & Shifts', icon: CalendarClock },
          { key: 'orders', label: 'Production Orders', icon: Cpu },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key as PlanTab)}
              className={`px-3 py-2 text-xs font-medium inline-flex items-center gap-1.5 border-b-2 ${
                active ? 'border-[#5C1A24] text-[#5C1A24] bg-white' : 'border-transparent text-stone-600'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'overview' && dashboard && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Unfulfilled Retail / B2B', val: `${dashboard.unfulfilledRetailDemand} / ${dashboard.unfulfilledWholesaleDemand}` },
              { label: 'Recommended Production Qty', val: dashboard.recommendedProductionQuantity },
              { label: 'Open / Released Orders', val: `${dashboard.openProductionOrders} / ${dashboard.releasedProductionOrders}` },
              { label: 'Material / Cap Constrained', val: `${dashboard.materialConstrainedCount} / ${dashboard.capacityConstrainedCount}` },
              { label: 'Plans Awaiting Approval', val: dashboard.plansAwaitingApproval },
              { label: 'Operational Machines', val: dashboard.operationalMachines },
              { label: 'Active Shift Calendars', val: dashboard.activeShiftCalendars },
              { label: 'Estimated Planned Cost', val: formatInr(dashboard.estimatedPlannedCostPaise) },
            ].map((k) => (
              <div key={k.label} className="bg-white border border-stone-200 p-3">
                <div className="text-[11px] uppercase tracking-wider text-stone-500">{k.label}</div>
                <div className="text-lg font-mono font-semibold text-[#141414] mt-1">{k.val}</div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-stone-200 overflow-x-auto">
            <div className="px-3 py-2 border-b border-stone-200 text-xs font-semibold">Planning Runs &amp; What-If Scenarios</div>
            <table className="w-full text-xs text-left">
              <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
                <tr>
                  <th className="py-2 px-3">Run #</th>
                  <th className="py-2 px-3">Type</th>
                  <th className="py-2 px-3">Horizon</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {runs.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 px-3 font-mono">{r.runNumber}</td>
                    <td className="py-2 px-3">{r.isScenario ? `Scenario (${r.scenarioName || 'What-If'})` : 'Live Plan'}</td>
                    <td className="py-2 px-3 font-mono">{r.horizonDays}D</td>
                    <td className="py-2 px-3 font-mono">{r.status}</td>
                    <td className="py-2 px-3 text-right">
                      {canApprove && !r.isScenario && r.status === 'CALCULATED' && (
                        <button
                          onClick={() => postAction(`/api/v1/worker/planning/runs/${r.id}/approve`, {}, 'Planning run approved')}
                          className="px-2 py-1 bg-[#141414] text-white rounded-sm"
                        >
                          Approve Plan
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {runs.length === 0 && <tr><td colSpan={5} className="py-4 text-center text-stone-500">Click Execute Planning Run to generate recommendations.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'demand' && (
        <div className="bg-white border border-stone-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
              <tr>
                <th className="py-2 px-3">SKU</th>
                <th className="py-2 px-3">Product</th>
                <th className="py-2 px-3 text-right">Retail / B2B</th>
                <th className="py-2 px-3 text-right">Online / B2B / Shared</th>
                <th className="py-2 px-3 text-right">30d Velocity</th>
                <th className="py-2 px-3 text-right">Net Req</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {demand.slice(0, 40).map((d) => (
                <tr key={d.variantId}>
                  <td className="py-2 px-3 font-mono">{d.sku}</td>
                  <td className="py-2 px-3">{d.productName} ({d.color}/{d.size})</td>
                  <td className="py-2 px-3 text-right font-mono">{d.retailDemand} / {d.wholesaleDemand}</td>
                  <td className="py-2 px-3 text-right font-mono">{d.onlineStock} / {d.wholesaleStock} / {d.sharedStock}</td>
                  <td className="py-2 px-3 text-right font-mono">{d.velocity30d}</td>
                  <td className="py-2 px-3 text-right font-mono font-semibold">{d.netRequirement}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'recommendations' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs">
            <span>Release Warehouse:</span>
            <select value={selectedWh} onChange={(e) => setSelectedWh(e.target.value)} className="h-8 px-2 border border-stone-300 bg-white">
              {warehouses.map((w) => <option key={w.id} value={w.id}>{w.code} — {w.name}</option>)}
            </select>
          </div>
          <div className="bg-white border border-stone-200 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
                <tr>
                  <th className="py-2 px-3">Rec #</th>
                  <th className="py-2 px-3">SKU</th>
                  <th className="py-2 px-3 text-right">Net / Proposed</th>
                  <th className="py-2 px-3">Feasibility</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {recs.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 px-3 font-mono">{r.recommendationCode}</td>
                    <td className="py-2 px-3 font-mono">{r.variant?.sku}</td>
                    <td className="py-2 px-3 text-right font-mono">{r.netRequirement} / {r.proposedQuantity}</td>
                    <td className="py-2 px-3 font-mono">
                      Mat: {r.materialFeasible ? 'OK' : 'SHORT'} · Cap: {r.capacityFeasible ? 'OK' : 'OVER'}
                    </td>
                    <td className="py-2 px-3 font-mono">{r.status}</td>
                    <td className="py-2 px-3 text-right">
                      {canRelease && r.status !== 'RELEASED' && selectedWh && (
                        <button
                          onClick={() =>
                            postAction(
                              '/api/v1/worker/planning/orders/release',
                              {
                                recommendationId: r.id,
                                warehouseId: selectedWh,
                                idempotencyKey: `rel-${r.id}-${Date.now()}`,
                                priority: 'NORMAL',
                                reserveMaterials: r.materialFeasible,
                              },
                              'Production Order released'
                            )
                          }
                          className="px-2 py-1 bg-[#5C1A24] text-white rounded-sm"
                        >
                          Release Order
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'capacity' && capacity && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white border border-stone-200 p-3">
              <div className="text-[11px] uppercase text-stone-500">Operational Machines</div>
              <div className="text-lg font-mono font-semibold">{capacity.operationalMachinesCount}</div>
            </div>
            <div className="bg-white border border-stone-200 p-3">
              <div className="text-[11px] uppercase text-stone-500">Shift Min / Day</div>
              <div className="text-lg font-mono font-semibold">{capacity.shiftMinutesPerDay}</div>
            </div>
            <div className="bg-white border border-stone-200 p-3">
              <div className="text-[11px] uppercase text-stone-500">Booked Minutes</div>
              <div className="text-lg font-mono font-semibold">{capacity.bookedMinutes}</div>
            </div>
            <div className="bg-white border border-stone-200 p-3">
              <div className="text-[11px] uppercase text-stone-500">Available Minutes (30d)</div>
              <div className="text-lg font-mono font-semibold text-emerald-800">{capacity.totalAvailableMinutes}</div>
            </div>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="bg-white border border-stone-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
              <tr>
                <th className="py-2 px-3">Order #</th>
                <th className="py-2 px-3">SKU</th>
                <th className="py-2 px-3 text-right">Planned</th>
                <th className="py-2 px-3">BOM v</th>
                <th className="py-2 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="py-2 px-3 font-mono">{o.orderNumber}</td>
                  <td className="py-2 px-3 font-mono">{o.variant?.sku}</td>
                  <td className="py-2 px-3 text-right font-mono">{o.plannedQuantity}</td>
                  <td className="py-2 px-3 font-mono">v{o.bomVersion?.versionNumber}</td>
                  <td className="py-2 px-3 font-mono">{o.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function PlanningPage() {
  return (
    <WorkerShell>
      <PlanningContent />
    </WorkerShell>
  );
}
