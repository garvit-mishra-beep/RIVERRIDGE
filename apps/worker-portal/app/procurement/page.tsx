'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ShoppingCart,
  Building2,
  ClipboardCheck,
  FileText,
  CreditCard,
  AlertTriangle,
  Plus,
  CheckCircle2,
  PackagePlus,
} from 'lucide-react';
import { WorkerShell } from '../../components/layout/WorkerShell';
import { useWorker } from '../../components/layout/WorkerContext';
import { workerInventoryFetch, hasPerm } from '../../lib/inventory-api';

type TabKey = 'overview' | 'suppliers' | 'requisitions' | 'pos' | 'inspections' | 'invoices';

function formatInr(paise: number | null | undefined) {
  if (paise === null || paise === undefined) return 'Restricted';
  return `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function ProcurementContent() {
  const { worker, csrfToken } = useWorker();
  const canWriteProc = hasPerm(worker.permissions, worker.roles, 'PROCUREMENT_WRITE');
  const canApproveProc = hasPerm(worker.permissions, worker.roles, 'PROCUREMENT_APPROVE');
  const canWriteSuppliers = hasPerm(worker.permissions, worker.roles, 'SUPPLIERS_WRITE');
  const canApproveQc = hasPerm(worker.permissions, worker.roles, 'QUALITY_APPROVE');
  const canViewCosts = hasPerm(worker.permissions, worker.roles, 'ACQUISITION_COST_READ');
  const canApproveInv = hasPerm(worker.permissions, worker.roles, 'SUPPLIER_INVOICE_APPROVE');
  const canPay = hasPerm(worker.permissions, worker.roles, 'SUPPLIER_PAYMENT_EXECUTE');

  const [tab, setTab] = useState<TabKey>('overview');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [dashboard, setDashboard] = useState<any>(null);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [requisitions, setRequisitions] = useState<any[]>([]);
  const [quotations, setQuotations] = useState<any[]>([]);
  const [pos, setPos] = useState<any[]>([]);
  const [inspections, setInspections] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [search, setSearch] = useState('');

  // Quick-create modal states
  const [showNewSupplier, setShowNewSupplier] = useState(false);
  const [supForm, setSupForm] = useState({
    supplierCode: '',
    name: '',
    contactName: '',
    email: '',
    phone: '',
    address: '',
    categoriesSupplied: 'FABRIC',
    leadTimeDays: '14',
    paymentTerms: 'NET_30',
  });

  const [showNewPo, setShowNewPo] = useState(false);
  const [poForm, setPoForm] = useState({
    supplierId: '',
    materialId: '',
    orderedQuantity: '100',
    unitCostPaise: '45000',
    uom: 'METERS',
    notes: '',
  });

  const [grnTargetPo, setGrnTargetPo] = useState<any>(null);
  const [grnWarehouseId, setGrnWarehouseId] = useState('');
  const [grnQty, setGrnQty] = useState('100');
  const [grnDeliveryNote, setGrnDeliveryNote] = useState('DC-LOCAL-001');

  const [inspectTarget, setInspectTarget] = useState<any>(null);
  const [inspectAcc, setInspectAcc] = useState('0');
  const [inspectRej, setInspectRej] = useState('0');

  const [payTarget, setPayTarget] = useState<any>(null);
  const [payAmountRupees, setPayAmountRupees] = useState('0');
  const [payRef, setPayRef] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [dash, supRes, matRes, whRes] = await Promise.all([
        workerInventoryFetch<any>('/api/v1/worker/procurement/dashboard'),
        workerInventoryFetch<any>(`/api/v1/worker/suppliers?pageSize=50&search=${encodeURIComponent(search)}`),
        workerInventoryFetch<any>('/api/v1/worker/raw-materials?pageSize=100'),
        workerInventoryFetch<any>('/api/v1/worker/warehouses'),
      ]);
      setDashboard(dash);
      setSuppliers(supRes.items ?? []);
      setMaterials(matRes.items ?? []);
      setWarehouses(whRes ?? []);
      if (!grnWarehouseId && Array.isArray(whRes) && whRes.length > 0) {
        setGrnWarehouseId(whRes[0].id);
      }

      if (tab === 'requisitions') {
        const [reqs, qts] = await Promise.all([
          workerInventoryFetch<any[]>('/api/v1/worker/procurement/requisitions'),
          workerInventoryFetch<any[]>('/api/v1/worker/procurement/quotations/compare'),
        ]);
        setRequisitions(reqs);
        setQuotations(qts);
      } else if (tab === 'pos') {
        const poRes = await workerInventoryFetch<any>(`/api/v1/worker/procurement/purchase-orders?pageSize=40&search=${encodeURIComponent(search)}`);
        setPos(poRes.items ?? []);
      } else if (tab === 'inspections') {
        const ins = await workerInventoryFetch<any[]>('/api/v1/worker/procurement/inspections');
        setInspections(ins);
      } else if (tab === 'invoices' && canViewCosts) {
        const invs = await workerInventoryFetch<any[]>('/api/v1/worker/procurement/invoices');
        setInvoices(invs);
      }
    } catch (e: any) {
      setMsg({ type: 'err', text: e?.message || 'Failed to load procurement data' });
    }
  }, [tab, search, canViewCosts, grnWarehouseId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function postAction(path: string, method: 'POST' | 'PATCH' = 'POST', body?: any, successMsg = 'Completed') {
    setMsg(null);
    try {
      await workerInventoryFetch(path, {
        method,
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
            Procurement &amp; Supplier Operations
          </h1>
          <p className="text-xs text-stone-600 mt-0.5">
            Suppliers, Requisitions, RFQs, Purchase Orders, Goods Receipts, Incoming QC &amp; Payables
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search suppliers or POs..."
            className="h-8 px-2.5 text-xs border border-stone-300 bg-white rounded-sm focus:outline-none focus:border-[#5C1A24]"
          />
          {canWriteSuppliers && (
            <button
              onClick={() => setShowNewSupplier(true)}
              className="h-8 px-3 bg-[#141414] text-white text-xs font-medium rounded-sm inline-flex items-center gap-1.5 hover:bg-stone-800"
            >
              <Plus className="w-3.5 h-3.5" /> New Supplier
            </button>
          )}
          {canWriteProc && (
            <button
              onClick={() => setShowNewPo(true)}
              className="h-8 px-3 bg-[#5C1A24] text-white text-xs font-medium rounded-sm inline-flex items-center gap-1.5 hover:bg-[#49141c]"
            >
              <Plus className="w-3.5 h-3.5" /> New PO
            </button>
          )}
        </div>
      </div>

      {msg && (
        <div
          role="alert"
          className={`px-3 py-2 text-xs border rounded-sm ${
            msg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-stone-200">
        {[
          { key: 'overview', label: 'Overview & Alerts', icon: ShoppingCart },
          { key: 'suppliers', label: 'Suppliers', icon: Building2 },
          { key: 'requisitions', label: 'Requisitions & Quotes', icon: FileText },
          { key: 'pos', label: 'Purchase Orders & GRN', icon: PackagePlus },
          { key: 'inspections', label: 'Incoming QC', icon: ClipboardCheck },
          ...(canViewCosts ? [{ key: 'invoices', label: 'Invoices & Payables', icon: CreditCard }] : []),
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key as TabKey)}
              className={`px-3 py-2 text-xs font-medium inline-flex items-center gap-1.5 border-b-2 transition-colors ${
                active
                  ? 'border-[#5C1A24] text-[#5C1A24] bg-white'
                  : 'border-transparent text-stone-600 hover:text-stone-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Overview Tab */}
      {tab === 'overview' && dashboard && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Active Suppliers', val: dashboard.activeSuppliers },
              { label: 'Open Requisitions', val: dashboard.openRequisitions },
              { label: 'POs Awaiting Approval', val: dashboard.posAwaitingApproval },
              { label: 'Open POs', val: dashboard.openPurchaseOrders },
              { label: 'Incoming QC Queue', val: dashboard.incomingInspections },
              { label: 'Outstanding Payables', val: formatInr(dashboard.outstandingPayablesPaise) },
            ].map((k) => (
              <div key={k.label} className="bg-white border border-stone-200 p-3">
                <div className="text-[11px] uppercase tracking-wider text-stone-500">{k.label}</div>
                <div className="text-lg font-mono font-semibold text-[#141414] mt-1">{k.val}</div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-stone-200 p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-700 flex items-center gap-1.5 mb-3">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
              Raw Material Shortage Alerts ({dashboard.shortageAlertsCount})
            </h2>
            {dashboard.shortageAlerts.length === 0 ? (
              <p className="text-xs text-stone-500">All active raw materials are above reorder thresholds.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
                    <tr>
                      <th className="py-2 px-3">Code</th>
                      <th className="py-2 px-3">Material</th>
                      <th className="py-2 px-3 text-right">Available</th>
                      <th className="py-2 px-3 text-right">Reorder Level</th>
                      <th className="py-2 px-3">UOM</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {dashboard.shortageAlerts.map((a: any) => (
                      <tr key={a.id}>
                        <td className="py-2 px-3 font-mono">{a.materialCode}</td>
                        <td className="py-2 px-3">{a.name}</td>
                        <td className="py-2 px-3 text-right font-mono text-red-700">{a.availableQuantity}</td>
                        <td className="py-2 px-3 text-right font-mono">{a.reorderLevel}</td>
                        <td className="py-2 px-3 font-mono">{a.uom}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Suppliers Tab */}
      {tab === 'suppliers' && (
        <div className="bg-white border border-stone-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
              <tr>
                <th className="py-2 px-3">Code</th>
                <th className="py-2 px-3">Supplier Name</th>
                <th className="py-2 px-3">Contact</th>
                <th className="py-2 px-3">Categories</th>
                <th className="py-2 px-3">Terms / Lead</th>
                <th className="py-2 px-3">POs</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {suppliers.map((s) => (
                <tr key={s.id} className="hover:bg-stone-50">
                  <td className="py-2 px-3 font-mono">{s.supplierCode}</td>
                  <td className="py-2 px-3 font-medium">{s.name}</td>
                  <td className="py-2 px-3">{s.contactName}</td>
                  <td className="py-2 px-3">{s.categoriesSupplied}</td>
                  <td className="py-2 px-3 font-mono">{s.paymentTerms} · {s.leadTimeDays}d</td>
                  <td className="py-2 px-3 font-mono">{s.poCount}</td>
                  <td className="py-2 px-3 font-mono">{s.status}</td>
                  <td className="py-2 px-3 text-right">
                    {canWriteSuppliers && (
                      <button
                        onClick={() =>
                          postAction(
                            `/api/v1/worker/suppliers/${s.id}`,
                            'PATCH',
                            { status: s.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' },
                            'Supplier status updated'
                          )
                        }
                        className="px-2 py-1 border border-stone-300 rounded-sm hover:bg-stone-100"
                      >
                        {s.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Requisitions & Quotes Tab */}
      {tab === 'requisitions' && (
        <div className="space-y-4">
          <div className="bg-white border border-stone-200 overflow-x-auto">
            <div className="px-3 py-2 border-b border-stone-200 text-xs font-semibold">Purchase Requisitions</div>
            <table className="w-full text-xs text-left">
              <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
                <tr>
                  <th className="py-2 px-3">Number</th>
                  <th className="py-2 px-3">Material</th>
                  <th className="py-2 px-3 text-right">Qty</th>
                  <th className="py-2 px-3">Required By</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {requisitions.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 px-3 font-mono">{r.requisitionNumber || r.id.slice(0, 8)}</td>
                    <td className="py-2 px-3">{r.material?.materialCode} — {r.material?.name}</td>
                    <td className="py-2 px-3 text-right font-mono">{r.requiredQuantity} {r.uom || r.material?.uom}</td>
                    <td className="py-2 px-3 font-mono">{new Date(r.requiredByDate).toLocaleDateString()}</td>
                    <td className="py-2 px-3 font-mono">{r.status}</td>
                    <td className="py-2 px-3 text-right space-x-1">
                      {canApproveProc && r.status !== 'APPROVED' && r.status !== 'REJECTED' && (
                        <button
                          onClick={() => postAction(`/api/v1/worker/procurement/requisitions/${r.id}/approve`, 'POST', {}, 'Requisition approved')}
                          className="px-2 py-1 bg-emerald-700 text-white rounded-sm"
                        >
                          Approve
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white border border-stone-200 overflow-x-auto">
            <div className="px-3 py-2 border-b border-stone-200 text-xs font-semibold">Supplier Quotation Comparison</div>
            <table className="w-full text-xs text-left">
              <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
                <tr>
                  <th className="py-2 px-3">Quote #</th>
                  <th className="py-2 px-3">Supplier</th>
                  <th className="py-2 px-3">Material</th>
                  <th className="py-2 px-3 text-right">Total Landed</th>
                  <th className="py-2 px-3">Lead Time</th>
                  <th className="py-2 px-3">Acceptance</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {quotations.map((q) => (
                  <tr key={q.quotationId}>
                    <td className="py-2 px-3 font-mono">{q.quotationNumber}</td>
                    <td className="py-2 px-3">{q.supplierCode} — {q.supplierName}</td>
                    <td className="py-2 px-3">{q.materialCode}</td>
                    <td className="py-2 px-3 text-right font-mono">{canViewCosts ? formatInr(q.totalLandedPaise) : 'Restricted'}</td>
                    <td className="py-2 px-3 font-mono">{q.leadTimeDays}d</td>
                    <td className="py-2 px-3 font-mono">{q.historicalAcceptanceRate !== null ? `${q.historicalAcceptanceRate}%` : 'No history'}</td>
                    <td className="py-2 px-3 font-mono">{q.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Purchase Orders & GRN Tab */}
      {tab === 'pos' && (
        <div className="bg-white border border-stone-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
              <tr>
                <th className="py-2 px-3">PO Number</th>
                <th className="py-2 px-3">Supplier</th>
                <th className="py-2 px-3">Lines / Received</th>
                <th className="py-2 px-3 text-right">Total</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {pos.map((po) => (
                <tr key={po.id} className="hover:bg-stone-50">
                  <td className="py-2 px-3 font-mono">{po.poNumber}</td>
                  <td className="py-2 px-3">{po.supplier?.supplierCode} — {po.supplier?.name}</td>
                  <td className="py-2 px-3 font-mono">
                    {po.items?.map((i: any) => `${i.material?.materialCode}: ${i.receivedQuantity}/${i.orderedQuantity}`).join(', ')}
                  </td>
                  <td className="py-2 px-3 text-right font-mono">{formatInr(po.totalAmountPaise)}</td>
                  <td className="py-2 px-3 font-mono">{po.status}</td>
                  <td className="py-2 px-3 text-right space-x-1">
                    {canApproveProc && (po.status === 'DRAFT' || po.status === 'PENDING_APPROVAL') && (
                      <button
                        onClick={() => postAction(`/api/v1/worker/procurement/purchase-orders/${po.id}/approve`, 'POST', {}, 'PO approved & issued')}
                        className="px-2 py-1 bg-[#141414] text-white rounded-sm"
                      >
                        Approve &amp; Issue
                      </button>
                    )}
                    {canWriteProc && ['APPROVED', 'ISSUED', 'PARTIALLY_RECEIVED'].includes(po.status) && (
                      <button
                        onClick={() => {
                          setGrnTargetPo(po);
                          const first = po.items?.[0];
                          setGrnQty(first ? String(Math.max(1, first.orderedQuantity - first.receivedQuantity)) : '10');
                        }}
                        className="px-2 py-1 bg-[#5C1A24] text-white rounded-sm"
                      >
                        Receive GRN
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Incoming QC Tab */}
      {tab === 'inspections' && (
        <div className="bg-white border border-stone-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
              <tr>
                <th className="py-2 px-3">Batch Code</th>
                <th className="py-2 px-3">Material</th>
                <th className="py-2 px-3">Supplier</th>
                <th className="py-2 px-3 text-right">Quarantined</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {inspections.map((b) => (
                <tr key={b.id}>
                  <td className="py-2 px-3 font-mono">{b.batchCode}</td>
                  <td className="py-2 px-3">{b.material?.materialCode} — {b.material?.name}</td>
                  <td className="py-2 px-3">{b.supplier?.name}</td>
                  <td className="py-2 px-3 text-right font-mono">{b.quarantinedQuantity} {b.uom}</td>
                  <td className="py-2 px-3 font-mono">{b.inspectionStatus}</td>
                  <td className="py-2 px-3 text-right">
                    {canApproveQc && b.quarantinedQuantity > 0 && (
                      <button
                        onClick={() => {
                          setInspectTarget(b);
                          setInspectAcc(String(b.quarantinedQuantity));
                          setInspectRej('0');
                        }}
                        className="px-2 py-1 bg-[#5C1A24] text-white rounded-sm inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3 h-3" /> Record QC
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Invoices & Payables Tab */}
      {tab === 'invoices' && canViewCosts && (
        <div className="bg-white border border-stone-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
              <tr>
                <th className="py-2 px-3">Invoice #</th>
                <th className="py-2 px-3">Supplier</th>
                <th className="py-2 px-3">PO #</th>
                <th className="py-2 px-3">3-Way Match</th>
                <th className="py-2 px-3 text-right">Total</th>
                <th className="py-2 px-3 text-right">Outstanding</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="py-2 px-3 font-mono">{inv.invoiceNumber}</td>
                  <td className="py-2 px-3">{inv.supplier?.name}</td>
                  <td className="py-2 px-3 font-mono">{inv.purchaseOrder?.poNumber || '—'}</td>
                  <td className="py-2 px-3 font-mono">{inv.threeWayMatchStatus}</td>
                  <td className="py-2 px-3 text-right font-mono">{formatInr(inv.totalAmountPaise)}</td>
                  <td className="py-2 px-3 text-right font-mono">{formatInr(inv.outstandingPaise)}</td>
                  <td className="py-2 px-3 font-mono">{inv.status}</td>
                  <td className="py-2 px-3 text-right space-x-1">
                    {canApproveInv && inv.status === 'MISMATCH_HOLD' && (
                      <button
                        onClick={() => postAction(`/api/v1/worker/procurement/invoices/${inv.id}/approve`, 'POST', {}, 'Invoice exception approved')}
                        className="px-2 py-1 bg-amber-700 text-white rounded-sm"
                      >
                        Approve Exception
                      </button>
                    )}
                    {canPay && inv.outstandingPaise > 0 && inv.status !== 'MISMATCH_HOLD' && (
                      <button
                        onClick={() => {
                          setPayTarget(inv);
                          setPayAmountRupees(String(inv.outstandingPaise / 100));
                          setPayRef(`TXN-${Date.now().toString(36).toUpperCase()}`);
                        }}
                        className="px-2 py-1 bg-[#141414] text-white rounded-sm"
                      >
                        Record Payment
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal: New Supplier */}
      {showNewSupplier && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-stone-300 w-full max-w-md p-4 space-y-3">
            <h3 className="text-sm font-semibold">Create Supplier</h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <input placeholder="Code (e.g. SUP-041)" value={supForm.supplierCode} onChange={(e) => setSupForm({ ...supForm, supplierCode: e.target.value })} className="border p-1.5" />
              <input placeholder="Supplier Name" value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} className="border p-1.5" />
              <input placeholder="Contact Person" value={supForm.contactName} onChange={(e) => setSupForm({ ...supForm, contactName: e.target.value })} className="border p-1.5" />
              <input placeholder="Email" value={supForm.email} onChange={(e) => setSupForm({ ...supForm, email: e.target.value })} className="border p-1.5" />
              <input placeholder="Phone" value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} className="border p-1.5" />
              <input placeholder="Categories" value={supForm.categoriesSupplied} onChange={(e) => setSupForm({ ...supForm, categoriesSupplied: e.target.value })} className="border p-1.5" />
              <input placeholder="Address" value={supForm.address} onChange={(e) => setSupForm({ ...supForm, address: e.target.value })} className="col-span-2 border p-1.5" />
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowNewSupplier(false)} className="px-3 py-1.5 text-xs border">Cancel</button>
              <button
                onClick={async () => {
                  await postAction('/api/v1/worker/suppliers', 'POST', supForm, 'Supplier created');
                  setShowNewSupplier(false);
                }}
                className="px-3 py-1.5 text-xs bg-[#5C1A24] text-white"
              >
                Save Supplier
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: New PO */}
      {showNewPo && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-stone-300 w-full max-w-md p-4 space-y-3">
            <h3 className="text-sm font-semibold">Create Purchase Order</h3>
            <div className="space-y-2 text-xs">
              <select value={poForm.supplierId} onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })} className="w-full border p-1.5">
                <option value="">Select Supplier...</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.supplierCode} — {s.name}</option>)}
              </select>
              <select value={poForm.materialId} onChange={(e) => setPoForm({ ...poForm, materialId: e.target.value })} className="w-full border p-1.5">
                <option value="">Select Material...</option>
                {materials.map((m) => <option key={m.id} value={m.id}>{m.materialCode} — {m.name} ({m.uom})</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" placeholder="Quantity" value={poForm.orderedQuantity} onChange={(e) => setPoForm({ ...poForm, orderedQuantity: e.target.value })} className="border p-1.5" />
                <input type="number" placeholder="Unit Cost (paise)" value={poForm.unitCostPaise} onChange={(e) => setPoForm({ ...poForm, unitCostPaise: e.target.value })} className="border p-1.5" />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowNewPo(false)} className="px-3 py-1.5 text-xs border">Cancel</button>
              <button
                onClick={async () => {
                  const mat = materials.find((m) => m.id === poForm.materialId);
                  await postAction(
                    '/api/v1/worker/procurement/purchase-orders',
                    'POST',
                    {
                      supplierId: poForm.supplierId,
                      items: [{
                        materialId: poForm.materialId,
                        orderedQuantity: Number(poForm.orderedQuantity),
                        unitCostPaise: Number(poForm.unitCostPaise),
                        uom: mat?.uom || 'METERS',
                      }],
                    },
                    'Purchase Order drafted'
                  );
                  setShowNewPo(false);
                }}
                className="px-3 py-1.5 text-xs bg-[#5C1A24] text-white"
              >
                Create PO
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Goods Receipt */}
      {grnTargetPo && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-stone-300 w-full max-w-md p-4 space-y-3">
            <h3 className="text-sm font-semibold">Record Goods Receipt — {grnTargetPo.poNumber}</h3>
            <div className="space-y-2 text-xs">
              <select value={grnWarehouseId} onChange={(e) => setGrnWarehouseId(e.target.value)} className="w-full border p-1.5">
                {warehouses.map((w) => <option key={w.id} value={w.id}>{w.code} — {w.name}</option>)}
              </select>
              <input placeholder="Supplier Delivery Note" value={grnDeliveryNote} onChange={(e) => setGrnDeliveryNote(e.target.value)} className="w-full border p-1.5" />
              <input type="number" placeholder="Received Quantity" value={grnQty} onChange={(e) => setGrnQty(e.target.value)} className="w-full border p-1.5" />
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setGrnTargetPo(null)} className="px-3 py-1.5 text-xs border">Cancel</button>
              <button
                onClick={async () => {
                  const first = grnTargetPo.items?.[0];
                  if (!first) return;
                  await postAction(
                    `/api/v1/worker/procurement/purchase-orders/${grnTargetPo.id}/receive`,
                    'POST',
                    {
                      warehouseId: grnWarehouseId,
                      supplierDeliveryNote: grnDeliveryNote,
                      idempotencyKey: `grn-${grnTargetPo.id}-${Date.now()}`,
                      items: [{ poItemId: first.id, receivedQuantity: Number(grnQty) }],
                    },
                    'Goods Receipt recorded into Quarantine'
                  );
                  setGrnTargetPo(null);
                }}
                className="px-3 py-1.5 text-xs bg-[#5C1A24] text-white"
              >
                Submit GRN
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Incoming QC */}
      {inspectTarget && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-stone-300 w-full max-w-md p-4 space-y-3">
            <h3 className="text-sm font-semibold">Incoming QC — {inspectTarget.batchCode}</h3>
            <p className="text-xs text-stone-600">Quarantined: {inspectTarget.quarantinedQuantity} {inspectTarget.uom}</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className="block">
                Accepted Qty
                <input type="number" value={inspectAcc} onChange={(e) => setInspectAcc(e.target.value)} className="w-full border p-1.5 mt-1" />
              </label>
              <label className="block">
                Rejected Qty
                <input type="number" value={inspectRej} onChange={(e) => setInspectRej(e.target.value)} className="w-full border p-1.5 mt-1" />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setInspectTarget(null)} className="px-3 py-1.5 text-xs border">Cancel</button>
              <button
                onClick={async () => {
                  const acc = Number(inspectAcc);
                  const rej = Number(inspectRej);
                  const rem = Math.max(0, inspectTarget.quarantinedQuantity - acc - rej);
                  await postAction(
                    `/api/v1/worker/procurement/inspections/batches/${inspectTarget.id}`,
                    'POST',
                    { acceptedQuantity: acc, rejectedQuantity: rej, quarantinedQuantity: rem },
                    'Incoming QC outcome recorded'
                  );
                  setInspectTarget(null);
                }}
                className="px-3 py-1.5 text-xs bg-[#5C1A24] text-white"
              >
                Submit QC Decision
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Simulated Supplier Payment */}
      {payTarget && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-stone-300 w-full max-w-md p-4 space-y-3">
            <h3 className="text-sm font-semibold">Record Simulated Payment — {payTarget.invoiceNumber}</h3>
            <div className="space-y-2 text-xs">
              <label className="block">
                Amount (INR)
                <input type="number" value={payAmountRupees} onChange={(e) => setPayAmountRupees(e.target.value)} className="w-full border p-1.5 mt-1" />
              </label>
              <label className="block">
                Transaction Reference
                <input value={payRef} onChange={(e) => setPayRef(e.target.value)} className="w-full border p-1.5 mt-1" />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setPayTarget(null)} className="px-3 py-1.5 text-xs border">Cancel</button>
              <button
                onClick={async () => {
                  await postAction(
                    `/api/v1/worker/procurement/invoices/${payTarget.id}/pay`,
                    'POST',
                    {
                      amountPaise: Math.round(Number(payAmountRupees) * 100),
                      paymentMethod: 'BANK_TRANSFER',
                      paymentType: 'INVOICE_PAYMENT',
                      transactionReference: payRef,
                      idempotencyKey: `spay-${payTarget.id}-${Date.now()}`,
                    },
                    'Supplier payment recorded'
                  );
                  setPayTarget(null);
                }}
                className="px-3 py-1.5 text-xs bg-[#141414] text-white"
              >
                Execute Payment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProcurementPage() {
  return (
    <WorkerShell>
      <ProcurementContent />
    </WorkerShell>
  );
}
