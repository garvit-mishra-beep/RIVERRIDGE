'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Factory, Play, Pause, Layers, PackageCheck, Cpu, Users, RefreshCw } from 'lucide-react';

interface DashboardData {
  releasedProductionOrders: number;
  activeProductionOrders: number;
  activeManufacturingBatches: number;
  workOrdersAwaiting: number;
  workOrdersInProgress: number;
  workOrdersCompleted: number;
  currentWipQuantity: number;
  plannedQuantity: number;
  completedQuantity: number;
  approvedQuantity: number;
  rejectedQuantity: number;
  reworkQuantity: number;
  finishedGoodsAwaitingReceipt: number;
  totalReceivedFinishedGoods: number;
  machineDowntimeMinutes: number;
  openExceptionsCount: number;
  actualManufacturingCostPaise: number | null;
}

export default function ManufacturingMesPage() {
  const [tab, setTab] = useState<'overview' | 'batches' | 'workorders' | 'materials' | 'resources'>('overview');
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [workOrders, setWorkOrders] = useState<any[]>([]);
  const [issues, setIssues] = useState<any[]>([]);
  const [bundles, setBundles] = useState<any[]>([]);
  const [workforce, setWorkforce] = useState<any[]>([]);
  const [machines, setMachines] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [dRes, oRes, bRes, wRes, iRes, bndRes, wfRes, mRes] = await Promise.all([
        fetch('/api/proxy/api/v1/worker/mes/dashboard'),
        fetch('/api/proxy/api/v1/worker/mes/orders'),
        fetch('/api/proxy/api/v1/worker/mes/batches'),
        fetch('/api/proxy/api/v1/worker/mes/work-orders'),
        fetch('/api/proxy/api/v1/worker/mes/materials/issues'),
        fetch('/api/proxy/api/v1/worker/mes/bundles'),
        fetch('/api/proxy/api/v1/worker/mes/workforce'),
        fetch('/api/proxy/api/v1/worker/mes/machines'),
      ]);
      const [d, o, b, w, i, bnd, wf, m] = await Promise.all([
        dRes.json(),
        oRes.json(),
        bRes.json(),
        wRes.json(),
        iRes.json(),
        bndRes.json(),
        wfRes.json(),
        mRes.json(),
      ]);
      if (d.success) setDashboard(d.data);
      if (o.success) setOrders(o.data);
      if (b.success) setBatches(b.data);
      if (w.success) setWorkOrders(w.data);
      if (i.success) setIssues(i.data);
      if (bnd.success) setBundles(bnd.data);
      if (wf.success) setWorkforce(wf.data);
      if (m.success) setMachines(m.data);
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
            <Factory className="w-5 h-5 text-[#5C1A24]" />
            Manufacturing Execution System (MES)
          </h1>
          <p className="text-xs text-stone-600 mt-1">
            Shopfloor production batches, work-order execution, material issues, garment bundles, workforce &amp; machine tracking.
          </p>
        </div>
        <button
          onClick={() => void loadAll()}
          className="h-8 px-3 border border-stone-300 bg-white text-xs font-medium text-stone-800 inline-flex items-center gap-1.5 hover:bg-stone-50"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh Live Telemetry
        </button>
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

      {dashboard && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          <div className="bg-white border border-stone-200 p-3">
            <div className="text-[11px] uppercase text-stone-500">Released Orders</div>
            <div className="text-lg font-mono font-semibold text-[#141414]">{dashboard.releasedProductionOrders}</div>
          </div>
          <div className="bg-white border border-stone-200 p-3">
            <div className="text-[11px] uppercase text-stone-500">Active Batches</div>
            <div className="text-lg font-mono font-semibold text-[#5C1A24]">{dashboard.activeManufacturingBatches}</div>
          </div>
          <div className="bg-white border border-stone-200 p-3">
            <div className="text-[11px] uppercase text-stone-500">Work Orders Active</div>
            <div className="text-lg font-mono font-semibold text-[#141414]">{dashboard.workOrdersInProgress}</div>
          </div>
          <div className="bg-white border border-stone-200 p-3">
            <div className="text-[11px] uppercase text-stone-500">Current WIP</div>
            <div className="text-lg font-mono font-semibold text-[#141414]">{dashboard.currentWipQuantity}</div>
          </div>
          <div className="bg-white border border-stone-200 p-3">
            <div className="text-[11px] uppercase text-stone-500">QC Approved</div>
            <div className="text-lg font-mono font-semibold text-emerald-800">{dashboard.approvedQuantity}</div>
          </div>
          <div className="bg-white border border-stone-200 p-3">
            <div className="text-[11px] uppercase text-stone-500">Awaiting FG Receipt</div>
            <div className="text-lg font-mono font-semibold text-amber-800">{dashboard.finishedGoodsAwaitingReceipt}</div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-1 border-b border-stone-200">
        {[
          { key: 'overview', label: 'Production Orders', icon: Factory },
          { key: 'batches', label: 'Production Batches', icon: Layers },
          { key: 'workorders', label: 'Shopfloor Work Orders', icon: Play },
          { key: 'materials', label: 'Materials & Bundles', icon: PackageCheck },
          { key: 'resources', label: 'Workforce & Machines', icon: Users },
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

      {loading && <div className="text-xs text-stone-500 py-6">Loading MES operational telemetry...</div>}

      {!loading && tab === 'overview' && (
        <div className="bg-white border border-stone-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
              <tr>
                <th className="py-2 px-3">Order #</th>
                <th className="py-2 px-3">SKU</th>
                <th className="py-2 px-3 text-right">Planned</th>
                <th className="py-2 px-3 text-right">Completed</th>
                <th className="py-2 px-3">Pool</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="py-2 px-3 font-mono font-medium">{o.orderNumber}</td>
                  <td className="py-2 px-3 font-mono">{o.variant?.sku}</td>
                  <td className="py-2 px-3 text-right font-mono">{o.plannedQuantity}</td>
                  <td className="py-2 px-3 text-right font-mono">{o.completedQuantity}</td>
                  <td className="py-2 px-3 font-mono">{o.allocationPool}</td>
                  <td className="py-2 px-3 font-mono">{o.status}</td>
                  <td className="py-2 px-3 text-right space-x-2">
                    {o.status === 'APPROVED' && (
                      <button
                        onClick={() => void postAction(`/api/v1/worker/mes/orders/${o.id}/start`, {}, `Started ${o.orderNumber}`)}
                        className="px-2 py-1 bg-[#5C1A24] text-white text-[11px] font-medium"
                      >
                        Start Order
                      </button>
                    )}
                    {(o.status === 'APPROVED' || o.status === 'IN_PROGRESS') && (
                      <button
                        onClick={() =>
                          void postAction(
                            '/api/v1/worker/mes/batches',
                            { productionOrderId: o.id, plannedQuantity: Math.min(25, o.plannedQuantity) },
                            `Created batch for ${o.orderNumber}`
                          )
                        }
                        className="px-2 py-1 border border-stone-300 bg-white text-[11px] font-medium"
                      >
                        + Batch
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && tab === 'batches' && (
        <div className="bg-white border border-stone-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
              <tr>
                <th className="py-2 px-3">Batch #</th>
                <th className="py-2 px-3">Order #</th>
                <th className="py-2 px-3">Stage</th>
                <th className="py-2 px-3 text-right">Planned</th>
                <th className="py-2 px-3 text-right">Approved</th>
                <th className="py-2 px-3 text-right">Received</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3 text-right">Work Orders</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {batches.map((b) => (
                <tr key={b.id}>
                  <td className="py-2 px-3 font-mono font-medium">{b.batchNumber}</td>
                  <td className="py-2 px-3 font-mono">{b.productionOrder?.orderNumber}</td>
                  <td className="py-2 px-3 font-mono">{b.currentStage}</td>
                  <td className="py-2 px-3 text-right font-mono">{b.plannedQuantity}</td>
                  <td className="py-2 px-3 text-right font-mono text-emerald-800">{b.approvedQuantity}</td>
                  <td className="py-2 px-3 text-right font-mono">{b.receivedQuantity}</td>
                  <td className="py-2 px-3 font-mono">{b.status}</td>
                  <td className="py-2 px-3 text-right">
                    <button
                      onClick={() => void postAction(`/api/v1/worker/mes/batches/${b.id}/work-orders`, {}, `Generated work orders for ${b.batchNumber}`)}
                      className="px-2 py-1 border border-stone-300 bg-white text-[11px]"
                    >
                      Generate WOs ({b._count?.workOrders ?? 0})
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && tab === 'workorders' && (
        <div className="bg-white border border-stone-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
              <tr>
                <th className="py-2 px-3">Work Order #</th>
                <th className="py-2 px-3">Batch</th>
                <th className="py-2 px-3">Stage</th>
                <th className="py-2 px-3 text-right">Input</th>
                <th className="py-2 px-3 text-right">Output</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3 text-right">Shopfloor Control</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {workOrders.map((w) => (
                <tr key={w.id}>
                  <td className="py-2 px-3 font-mono font-medium">{w.workOrderNumber}</td>
                  <td className="py-2 px-3 font-mono">{w.manufacturingBatch?.batchNumber}</td>
                  <td className="py-2 px-3 font-mono">{w.stageName}</td>
                  <td className="py-2 px-3 text-right font-mono">{w.inputQuantity}</td>
                  <td className="py-2 px-3 text-right font-mono">{w.outputQuantity}</td>
                  <td className="py-2 px-3 font-mono">{w.status}</td>
                  <td className="py-2 px-3 text-right space-x-1">
                    {w.status === 'SCHEDULED' && (
                      <button
                        onClick={() => void postAction(`/api/v1/worker/mes/work-orders/${w.id}/start`, {}, `Started ${w.workOrderNumber}`)}
                        className="px-2 py-1 bg-[#141414] text-white text-[11px] inline-flex items-center gap-1"
                      >
                        <Play className="w-3 h-3" /> Start
                      </button>
                    )}
                    {w.status === 'ACTIVE' && (
                      <button
                        onClick={() => void postAction(`/api/v1/worker/mes/work-orders/${w.id}/pause`, {}, `Paused ${w.workOrderNumber}`)}
                        className="px-2 py-1 border border-stone-300 bg-white text-[11px] inline-flex items-center gap-1"
                      >
                        <Pause className="w-3 h-3" /> Pause
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && tab === 'materials' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-stone-200 overflow-x-auto">
            <div className="px-3 py-2 border-b border-stone-200 text-xs font-semibold">Material Issues ({issues.length})</div>
            <table className="w-full text-xs text-left">
              <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
                <tr>
                  <th className="py-2 px-3">Issue #</th>
                  <th className="py-2 px-3 text-right">Issued</th>
                  <th className="py-2 px-3 text-right">Consumed</th>
                  <th className="py-2 px-3 text-right">Returned</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {issues.map((i) => (
                  <tr key={i.id}>
                    <td className="py-2 px-3 font-mono">{i.issueNumber}</td>
                    <td className="py-2 px-3 text-right font-mono">{Number(i.issuedQuantity)}</td>
                    <td className="py-2 px-3 text-right font-mono">{Number(i.consumedQuantity)}</td>
                    <td className="py-2 px-3 text-right font-mono">{Number(i.returnedQuantity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="bg-white border border-stone-200 overflow-x-auto">
            <div className="px-3 py-2 border-b border-stone-200 text-xs font-semibold">Garment Bundles ({bundles.length})</div>
            <table className="w-full text-xs text-left">
              <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
                <tr>
                  <th className="py-2 px-3">Bundle #</th>
                  <th className="py-2 px-3">Stage</th>
                  <th className="py-2 px-3 text-right">Qty</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {bundles.map((b) => (
                  <tr key={b.id}>
                    <td className="py-2 px-3 font-mono">{b.bundleCode}</td>
                    <td className="py-2 px-3 font-mono">{b.stageName}</td>
                    <td className="py-2 px-3 text-right font-mono">{b.quantity}</td>
                    <td className="py-2 px-3 font-mono">{b.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!loading && tab === 'resources' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-stone-200 overflow-x-auto">
            <div className="px-3 py-2 border-b border-stone-200 text-xs font-semibold flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" /> Workforce Roster ({workforce.length})
            </div>
            <table className="w-full text-xs text-left">
              <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
                <tr>
                  <th className="py-2 px-3">Code</th>
                  <th className="py-2 px-3">Name</th>
                  <th className="py-2 px-3">Department</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {workforce.slice(0, 20).map((w) => (
                  <tr key={w.id}>
                    <td className="py-2 px-3 font-mono">{w.employeeCode}</td>
                    <td className="py-2 px-3">{w.fullName}</td>
                    <td className="py-2 px-3">{w.department}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="bg-white border border-stone-200 overflow-x-auto">
            <div className="px-3 py-2 border-b border-stone-200 text-xs font-semibold flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5" /> Factory Machines ({machines.length})
            </div>
            <table className="w-full text-xs text-left">
              <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
                <tr>
                  <th className="py-2 px-3">Code</th>
                  <th className="py-2 px-3">Type</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {machines.slice(0, 20).map((m) => (
                  <tr key={m.id}>
                    <td className="py-2 px-3 font-mono">{m.machineCode}</td>
                    <td className="py-2 px-3 font-mono">{m.machineType}</td>
                    <td className="py-2 px-3 font-mono">{m.status}</td>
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
