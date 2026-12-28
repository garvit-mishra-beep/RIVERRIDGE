'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Layers,
  GitBranch,
  Calculator,
  Route as RouteIcon,
  FileCode2,
  RefreshCw,
  Plus,
  CheckCircle2,
  Search,
} from 'lucide-react';
import { WorkerShell } from '../../components/layout/WorkerShell';
import { useWorker } from '../../components/layout/WorkerContext';
import { workerInventoryFetch, hasPerm } from '../../lib/inventory-api';

type EngTab = 'overview' | 'boms' | 'changes' | 'routes' | 'techpacks';

function formatInr(paise: number | null | undefined) {
  if (paise === null || paise === undefined) return 'Restricted';
  return `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function EngineeringContent() {
  const { worker, csrfToken } = useWorker();
  const canWrite = hasPerm(worker.permissions, worker.roles, 'ENGINEERING_WRITE');
  const canApprove = hasPerm(worker.permissions, worker.roles, 'ENGINEERING_APPROVE');
  const canViewCosts = hasPerm(worker.permissions, worker.roles, 'ENGINEERING_COST_READ');

  const [tab, setTab] = useState<EngTab>('overview');
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [dashboard, setDashboard] = useState<any>(null);
  const [boms, setBoms] = useState<any[]>([]);
  const [selectedBom, setSelectedBom] = useState<any>(null);
  const [explosion, setExplosion] = useState<any>(null);
  const [costSheet, setCostSheet] = useState<any>(null);
  const [explodeQty, setExplodeQty] = useState('100');
  const [ecrs, setEcrs] = useState<any[]>([]);
  const [subs, setSubs] = useState<any[]>([]);
  const [routes, setRoutes] = useState<any[]>([]);
  const [techPacks, setTechPacks] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [showNewBom, setShowNewBom] = useState(false);
  const [bomForm, setBomForm] = useState({ bomCode: '', productId: '', name: '', bomType: 'PRODUCT' });

  const loadAll = useCallback(async () => {
    try {
      const dash = await workerInventoryFetch<any>('/api/v1/worker/engineering/dashboard');
      setDashboard(dash);

      if (tab === 'boms') {
        const [bomRes, prodRes] = await Promise.all([
          workerInventoryFetch<any>(`/api/v1/worker/engineering/boms?pageSize=40&search=${encodeURIComponent(search)}`),
          workerInventoryFetch<any>('/api/v1/worker/catalogue/products?pageSize=50'),
        ]);
        setBoms(bomRes.items ?? []);
        setProducts(prodRes.items ?? []);
      } else if (tab === 'changes') {
        const [e, s] = await Promise.all([
          workerInventoryFetch<any[]>('/api/v1/worker/engineering/ecrs'),
          workerInventoryFetch<any[]>('/api/v1/worker/engineering/substitutions'),
        ]);
        setEcrs(e);
        setSubs(s);
      } else if (tab === 'routes') {
        setRoutes(await workerInventoryFetch<any[]>('/api/v1/worker/engineering/routes'));
      } else if (tab === 'techpacks') {
        setTechPacks(await workerInventoryFetch<any[]>('/api/v1/worker/engineering/technical-packs'));
      }
    } catch (e: any) {
      setMsg({ type: 'err', text: e?.message || 'Failed to load engineering data' });
    }
  }, [tab, search]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function openBomDetail(id: string) {
    setMsg(null);
    setExplosion(null);
    setCostSheet(null);
    try {
      const detail = await workerInventoryFetch<any>(`/api/v1/worker/engineering/boms/${id}`);
      setSelectedBom(detail);
    } catch (e: any) {
      setMsg({ type: 'err', text: e?.message || 'Failed to load BOM detail' });
    }
  }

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
      if (selectedBom) await openBomDetail(selectedBom.id);
    } catch (e: any) {
      setMsg({ type: 'err', text: e?.message || 'Operation failed' });
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-3">
        <div>
          <h1 className="font-serif text-xl sm:text-2xl text-[#141414] font-normal tracking-tight">
            Product Engineering, BOM &amp; Routing
          </h1>
          <p className="text-xs text-stone-600 mt-0.5">
            Multi-level BOMs, variant overrides, immutable revisions, ECRs, manufacturing routes, technical packs &amp; standard costing
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-2.5" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search BOM code or product..."
              className="h-8 pl-8 pr-2.5 text-xs border border-stone-300 bg-white rounded-sm focus:outline-none focus:border-[#5C1A24]"
            />
          </div>
          {canWrite && (
            <button
              onClick={() => setShowNewBom(true)}
              className="h-8 px-3 bg-[#5C1A24] text-white text-xs font-medium rounded-sm inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> New BOM Draft
            </button>
          )}
        </div>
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
          { key: 'overview', label: 'Overview & Readiness', icon: Calculator },
          { key: 'boms', label: 'BOM Register', icon: Layers },
          { key: 'changes', label: 'ECRs & Substitutions', icon: GitBranch },
          { key: 'routes', label: 'Manufacturing Routes', icon: RouteIcon },
          { key: 'techpacks', label: 'Technical Packs', icon: FileCode2 },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key as EngTab)}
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
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Total BOMs', val: dashboard.totalBoms },
            { label: 'Approved Versions', val: dashboard.approvedVersions },
            { label: 'Drafts / Awaiting Review', val: `${dashboard.draftVersions} / ${dashboard.awaitingReview}` },
            { label: 'Superseded Versions', val: dashboard.supersededVersions },
            { label: 'Pending ECRs', val: dashboard.pendingEcrs },
            { label: 'Active Routes', val: dashboard.activeRoutes },
            { label: 'Technical Packs', val: dashboard.technicalPacks },
            { label: 'Products Ready / Missing BOM', val: `${dashboard.productsReadyCount} / ${dashboard.productsMissingBomCount}` },
          ].map((k) => (
            <div key={k.label} className="bg-white border border-stone-200 p-3">
              <div className="text-[11px] uppercase tracking-wider text-stone-500">{k.label}</div>
              <div className="text-lg font-mono font-semibold text-[#141414] mt-1">{k.val}</div>
            </div>
          ))}
        </div>
      )}

      {tab === 'boms' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 bg-white border border-stone-200 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
                <tr>
                  <th className="py-2 px-3">BOM Code</th>
                  <th className="py-2 px-3">Product / Name</th>
                  <th className="py-2 px-3">Type</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {boms.map((b) => (
                  <tr
                    key={b.id}
                    onClick={() => openBomDetail(b.id)}
                    className={`cursor-pointer hover:bg-stone-50 ${selectedBom?.id === b.id ? 'bg-stone-100' : ''}`}
                  >
                    <td className="py-2 px-3 font-mono">{b.bomCode}</td>
                    <td className="py-2 px-3">{b.name}</td>
                    <td className="py-2 px-3 font-mono">{b.bomType}</td>
                    <td className="py-2 px-3 font-mono">{b.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-7 bg-white border border-stone-200 p-4 space-y-3">
            {!selectedBom ? (
              <p className="text-xs text-stone-500">Select a BOM from the register to inspect versions, components, explosion, and standard cost.</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-2">
                  <div>
                    <h2 className="text-sm font-semibold">{selectedBom.bomCode} — {selectedBom.name}</h2>
                    <p className="text-xs text-stone-500">Product: {selectedBom.product?.name} · Output: {selectedBom.outputQuantity} {selectedBom.outputUom}</p>
                  </div>
                  {canWrite && (
                    <button
                      onClick={() => postAction(`/api/v1/worker/engineering/boms/${selectedBom.id}/revisions`, { revisionReason: 'Engineering revision' }, 'Draft revision created')}
                      className="px-2.5 py-1 text-xs border border-stone-300 rounded-sm inline-flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" /> New Revision
                    </button>
                  )}
                </div>

                {selectedBom.versions?.[0] && (() => {
                  const v = selectedBom.versions[0];
                  return (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-stone-50 p-2 border border-stone-200 text-xs">
                        <span className="font-mono">Version v{v.versionNumber} · {v.status} ({v.reviewStatus})</span>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            value={explodeQty}
                            onChange={(e) => setExplodeQty(e.target.value)}
                            className="w-20 h-7 px-2 border bg-white font-mono"
                          />
                          <button
                            onClick={async () => {
                              const exp = await workerInventoryFetch<any>(`/api/v1/worker/engineering/bom-versions/${v.id}/explode?quantity=${explodeQty}`);
                              setExplosion(exp);
                              if (canViewCosts) {
                                const cs = await workerInventoryFetch<any>(`/api/v1/worker/engineering/bom-versions/${v.id}/cost?quantity=${explodeQty}`);
                                setCostSheet(cs);
                              }
                            }}
                            className="px-2.5 py-1 bg-[#141414] text-white rounded-sm"
                          >
                            Explode &amp; Cost
                          </button>
                          {canApprove && v.status === 'DRAFT' && (
                            <button
                              onClick={() => postAction(`/api/v1/worker/engineering/bom-versions/${v.id}/approve`, {}, 'BOM version approved & locked')}
                              className="px-2.5 py-1 bg-[#5C1A24] text-white rounded-sm inline-flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-3 h-3" /> Approve
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                          <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
                            <tr>
                              <th className="py-1.5 px-2">Material</th>
                              <th className="py-1.5 px-2">Stage</th>
                              <th className="py-1.5 px-2 text-right">Net Qty</th>
                              <th className="py-1.5 px-2 text-right">Wastage %</th>
                              <th className="py-1.5 px-2 text-right">Unit Cost</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-stone-100">
                            {v.components.map((c: any) => (
                              <tr key={c.id}>
                                <td className="py-1.5 px-2 font-mono">{c.material?.materialCode} — {c.componentDescription}</td>
                                <td className="py-1.5 px-2 font-mono">{c.manufacturingStage}</td>
                                <td className="py-1.5 px-2 text-right font-mono">{c.requiredQuantity} {c.uom}</td>
                                <td className="py-1.5 px-2 text-right font-mono">{c.wastageAllowancePercent}%</td>
                                <td className="py-1.5 px-2 text-right font-mono">{formatInr(c.estimatedUnitCostPaise)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {explosion && (
                        <div className="border border-stone-200 p-2.5 bg-stone-50 space-y-2">
                          <div className="text-xs font-semibold">Recursive Explosion ({explosion.outputQuantity} units) &amp; Read-Only Material Availability</div>
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs text-left">
                              <thead className="border-b border-stone-200 text-stone-600">
                                <tr>
                                  <th className="py-1 px-2">Material</th>
                                  <th className="py-1 px-2 text-right">Gross Req</th>
                                  <th className="py-1 px-2 text-right">Available</th>
                                  <th className="py-1 px-2 text-right">Shortage</th>
                                </tr>
                              </thead>
                              <tbody>
                                {explosion.requirements.map((r: any) => (
                                  <tr key={`${r.materialId}-${r.uom}`}>
                                    <td className="py-1 px-2 font-mono">{r.materialCode}</td>
                                    <td className="py-1 px-2 text-right font-mono">{r.grossQuantity} {r.uom}</td>
                                    <td className="py-1 px-2 text-right font-mono">{r.availableStock}</td>
                                    <td className="py-1 px-2 text-right font-mono text-red-700">{r.indicativeShortage}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {costSheet && (
                        <div className="border border-stone-200 p-2.5 bg-white text-xs flex flex-wrap gap-4 font-mono">
                          <span>Material: {formatInr(costSheet.materialCostPaise)}</span>
                          <span>Wastage: {formatInr(costSheet.wastageCostPaise)}</span>
                          <span>Labour: {formatInr(costSheet.labourCostPaise)}</span>
                          <span>Overhead: {formatInr(costSheet.overheadCostPaise)}</span>
                          <strong>Total Standard Cost: {formatInr(costSheet.totalCostPaise)}</strong>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'changes' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-stone-200 overflow-x-auto">
            <div className="px-3 py-2 border-b border-stone-200 text-xs font-semibold">Engineering Change Requests (ECR)</div>
            <table className="w-full text-xs text-left">
              <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
                <tr>
                  <th className="py-2 px-3">ECR #</th>
                  <th className="py-2 px-3">Title</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {ecrs.map((e) => (
                  <tr key={e.id}>
                    <td className="py-2 px-3 font-mono">{e.ecrNumber}</td>
                    <td className="py-2 px-3">{e.title}</td>
                    <td className="py-2 px-3 font-mono">{e.status}</td>
                    <td className="py-2 px-3 text-right">
                      {canApprove && e.status !== 'EXECUTED' && (
                        <button
                          onClick={() => postAction(`/api/v1/worker/engineering/ecrs/${e.id}/execute`, { idempotencyKey: `ecr-${e.id}-${Date.now()}` }, 'ECR executed')}
                          className="px-2 py-1 bg-[#5C1A24] text-white rounded-sm"
                        >
                          Execute
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {ecrs.length === 0 && <tr><td colSpan={4} className="py-4 text-center text-stone-500">No ECRs recorded.</td></tr>}
              </tbody>
            </table>
          </div>

          <div className="bg-white border border-stone-200 overflow-x-auto">
            <div className="px-3 py-2 border-b border-stone-200 text-xs font-semibold">Approved Material Substitutions</div>
            <table className="w-full text-xs text-left">
              <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
                <tr>
                  <th className="py-2 px-3">Original</th>
                  <th className="py-2 px-3">Substitute</th>
                  <th className="py-2 px-3 text-right">Ratio</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {subs.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2 px-3 font-mono">{s.originalMaterial?.materialCode}</td>
                    <td className="py-2 px-3 font-mono">{s.substituteMaterial?.materialCode}</td>
                    <td className="py-2 px-3 text-right font-mono">{s.conversionRatio}</td>
                    <td className="py-2 px-3 font-mono">{s.approvalStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'routes' && (
        <div className="bg-white border border-stone-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
              <tr>
                <th className="py-2 px-3">Route Code</th>
                <th className="py-2 px-3">Name</th>
                <th className="py-2 px-3">Category</th>
                <th className="py-2 px-3">Stages</th>
                <th className="py-2 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {routes.map((r) => (
                <tr key={r.id}>
                  <td className="py-2 px-3 font-mono">{r.routeCode}</td>
                  <td className="py-2 px-3 font-medium">{r.name}</td>
                  <td className="py-2 px-3 font-mono">{r.category}</td>
                  <td className="py-2 px-3 font-mono">{r.stages?.map((s: any) => `${s.stageNumber}.${s.stageName}`).join(' → ')}</td>
                  <td className="py-2 px-3 font-mono">{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'techpacks' && (
        <div className="bg-white border border-stone-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
              <tr>
                <th className="py-2 px-3">Pack Code</th>
                <th className="py-2 px-3">Description</th>
                <th className="py-2 px-3">Version</th>
                <th className="py-2 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {techPacks.map((tp) => (
                <tr key={tp.id}>
                  <td className="py-2 px-3 font-mono">{tp.packCode}</td>
                  <td className="py-2 px-3">{tp.garmentDescription || '—'}</td>
                  <td className="py-2 px-3 font-mono">v{tp.versionNumber}</td>
                  <td className="py-2 px-3 font-mono">{tp.status}</td>
                </tr>
              ))}
              {techPacks.length === 0 && <tr><td colSpan={4} className="py-4 text-center text-stone-500">No technical packs created yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {showNewBom && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-stone-300 w-full max-w-md p-4 space-y-3">
            <h3 className="text-sm font-semibold">Create BOM Draft</h3>
            <div className="space-y-2 text-xs">
              <input placeholder="BOM Code (e.g. BOM-OXF-01)" value={bomForm.bomCode} onChange={(e) => setBomForm({ ...bomForm, bomCode: e.target.value })} className="w-full border p-1.5" />
              <input placeholder="BOM Name" value={bomForm.name} onChange={(e) => setBomForm({ ...bomForm, name: e.target.value })} className="w-full border p-1.5" />
              <select value={bomForm.productId} onChange={(e) => setBomForm({ ...bomForm, productId: e.target.value })} className="w-full border p-1.5">
                <option value="">Select Product...</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <select value={bomForm.bomType} onChange={(e) => setBomForm({ ...bomForm, bomType: e.target.value })} className="w-full border p-1.5">
                <option value="PRODUCT">PRODUCT</option>
                <option value="VARIANT">VARIANT</option>
                <option value="SUBASSEMBLY">SUBASSEMBLY</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowNewBom(false)} className="px-3 py-1.5 text-xs border">Cancel</button>
              <button
                onClick={async () => {
                  await postAction('/api/v1/worker/engineering/boms', bomForm, 'BOM Draft created');
                  setShowNewBom(false);
                }}
                className="px-3 py-1.5 text-xs bg-[#5C1A24] text-white"
              >
                Create Draft
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function EngineeringPage() {
  return (
    <WorkerShell>
      <EngineeringContent />
    </WorkerShell>
  );
}
