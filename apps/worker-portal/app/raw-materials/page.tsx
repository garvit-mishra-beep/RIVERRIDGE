'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Layers, ScrollText, QrCode, ArrowLeftRight, Search, Plus } from 'lucide-react';
import { WorkerShell } from '../../components/layout/WorkerShell';
import { useWorker } from '../../components/layout/WorkerContext';
import { workerInventoryFetch, hasPerm } from '../../lib/inventory-api';

type MatTab = 'materials' | 'batches' | 'rolls' | 'operations';

function RawMaterialsContent() {
  const { worker, csrfToken } = useWorker();
  const canWrite = hasPerm(worker.permissions, worker.roles, 'RAW_MATERIALS_WRITE');
  const canTransfer = hasPerm(worker.permissions, worker.roles, 'INVENTORY_TRANSFER');

  const [tab, setTab] = useState<MatTab>('materials');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [materials, setMaterials] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [rolls, setRolls] = useState<any[]>([]);
  const [transfers, setTransfers] = useState<any[]>([]);
  const [counts, setCounts] = useState<any[]>([]);
  const [rollLookupCode, setRollLookupCode] = useState('');
  const [lookedUpRoll, setLookedUpRoll] = useState<any>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [showNewMat, setShowNewMat] = useState(false);
  const [matForm, setMatForm] = useState({
    materialCode: '',
    name: '',
    category: 'FABRIC',
    uom: 'METERS',
    reorderLevel: '100',
    standardCostPaise: '42000',
    fabricComposition: '100% Egyptian Cotton',
    gsm: '165',
  });

  const loadData = useCallback(async () => {
    try {
      if (tab === 'materials') {
        const qs = new URLSearchParams({ pageSize: '50' });
        if (search.trim()) qs.set('search', search.trim());
        if (category) qs.set('category', category);
        const res = await workerInventoryFetch<any>(`/api/v1/worker/raw-materials?${qs.toString()}`);
        setMaterials(res.items ?? []);
      } else if (tab === 'batches') {
        const res = await workerInventoryFetch<any>(`/api/v1/worker/raw-materials/batches?pageSize=50&search=${encodeURIComponent(search)}`);
        setBatches(res.items ?? []);
      } else if (tab === 'rolls') {
        const res = await workerInventoryFetch<any>(`/api/v1/worker/raw-materials/rolls?pageSize=50&search=${encodeURIComponent(search)}`);
        setRolls(res.items ?? []);
      } else if (tab === 'operations') {
        const [tr, ct] = await Promise.all([
          workerInventoryFetch<any[]>('/api/v1/worker/raw-materials/transfers'),
          workerInventoryFetch<any[]>('/api/v1/worker/raw-materials/counts'),
        ]);
        setTransfers(tr);
        setCounts(ct);
      }
    } catch (e: any) {
      setMsg({ type: 'err', text: e?.message || 'Failed to load raw material records' });
    }
  }, [tab, search, category]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleLookupRoll() {
    if (!rollLookupCode.trim()) return;
    setMsg(null);
    try {
      const r = await workerInventoryFetch<any>(`/api/v1/worker/raw-materials/rolls/lookup/${encodeURIComponent(rollLookupCode.trim())}`);
      setLookedUpRoll(r);
    } catch (e: any) {
      setLookedUpRoll(null);
      setMsg({ type: 'err', text: e?.message || 'Roll not found' });
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-3">
        <div>
          <h1 className="font-serif text-xl sm:text-2xl text-[#141414] font-normal tracking-tight">
            Raw Materials, Batches &amp; Fabric Rolls
          </h1>
          <p className="text-xs text-stone-600 mt-0.5">
            Unit-aware material stock, batch &amp; dye-lot traceability, individual roll lengths, transfers &amp; physical counts
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-2.5" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code, material, dye lot..."
              className="h-8 pl-8 pr-2.5 text-xs border border-stone-300 bg-white rounded-sm focus:outline-none focus:border-[#5C1A24]"
            />
          </div>
          {canWrite && (
            <button
              onClick={() => setShowNewMat(true)}
              className="h-8 px-3 bg-[#5C1A24] text-white text-xs font-medium rounded-sm inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> New Material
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
          { key: 'materials', label: 'Material Master & Stock', icon: Layers },
          { key: 'batches', label: 'Batches & Dye Lots', icon: ScrollText },
          { key: 'rolls', label: 'Fabric Rolls & QR Lookup', icon: QrCode },
          { key: 'operations', label: 'Transfers & Counts', icon: ArrowLeftRight },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key as MatTab)}
              className={`px-3 py-2 text-xs font-medium inline-flex items-center gap-1.5 border-b-2 ${
                active ? 'border-[#5C1A24] text-[#5C1A24] bg-white' : 'border-transparent text-stone-600'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'materials' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-8 px-2 text-xs border border-stone-300 bg-white">
              <option value="">All Categories</option>
              {['FABRIC', 'THREAD', 'BUTTON', 'ZIPPER', 'LABEL', 'INTERLINING', 'PACKAGING', 'ELASTIC', 'ACCESSORY'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="bg-white border border-stone-200 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
                <tr>
                  <th className="py-2 px-3">Code</th>
                  <th className="py-2 px-3">Material Name</th>
                  <th className="py-2 px-3">Category</th>
                  <th className="py-2 px-3">UOM</th>
                  <th className="py-2 px-3 text-right">Physical</th>
                  <th className="py-2 px-3 text-right">Available</th>
                  <th className="py-2 px-3 text-right">Reserved</th>
                  <th className="py-2 px-3 text-right">Quarantine</th>
                  <th className="py-2 px-3 text-right">Rejected</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {materials.map((m) => (
                  <tr key={m.id} className="hover:bg-stone-50">
                    <td className="py-2 px-3 font-mono">{m.materialCode}</td>
                    <td className="py-2 px-3 font-medium">{m.name}</td>
                    <td className="py-2 px-3 font-mono">{m.category}</td>
                    <td className="py-2 px-3 font-mono">{m.uom}</td>
                    <td className="py-2 px-3 text-right font-mono">{m.totals?.physical ?? 0}</td>
                    <td className="py-2 px-3 text-right font-mono text-emerald-800">{m.totals?.available ?? 0}</td>
                    <td className="py-2 px-3 text-right font-mono">{m.totals?.reserved ?? 0}</td>
                    <td className="py-2 px-3 text-right font-mono text-amber-700">{m.totals?.quarantined ?? 0}</td>
                    <td className="py-2 px-3 text-right font-mono text-red-700">{m.totals?.rejected ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'batches' && (
        <div className="bg-white border border-stone-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
              <tr>
                <th className="py-2 px-3">Batch Code</th>
                <th className="py-2 px-3">Material</th>
                <th className="py-2 px-3">Supplier</th>
                <th className="py-2 px-3">Warehouse</th>
                <th className="py-2 px-3 text-right">Remaining / Initial</th>
                <th className="py-2 px-3">Rolls</th>
                <th className="py-2 px-3">QC Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {batches.map((b) => (
                <tr key={b.id}>
                  <td className="py-2 px-3 font-mono">{b.batchCode}</td>
                  <td className="py-2 px-3">{b.material?.materialCode} — {b.material?.name}</td>
                  <td className="py-2 px-3">{b.supplier?.name}</td>
                  <td className="py-2 px-3 font-mono">{b.warehouse?.code}</td>
                  <td className="py-2 px-3 text-right font-mono">{b.remainingQuantity} / {b.initialQuantity} {b.uom}</td>
                  <td className="py-2 px-3 font-mono">{b.rollCount}</td>
                  <td className="py-2 px-3 font-mono">{b.inspectionStatus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'rolls' && (
        <div className="space-y-3">
          <div className="bg-white border border-stone-200 p-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium">Roll Barcode / QR Lookup:</span>
            <input
              value={rollLookupCode}
              onChange={(e) => setRollLookupCode(e.target.value)}
              placeholder="Enter Roll Code (e.g. ROLL-0001)"
              className="h-8 px-2.5 text-xs border border-stone-300 font-mono"
            />
            <button onClick={handleLookupRoll} className="h-8 px-3 bg-[#141414] text-white text-xs">
              Lookup Roll
            </button>
            {lookedUpRoll && (
              <div className="w-full mt-2 p-2.5 bg-stone-50 border border-stone-200 text-xs flex flex-wrap gap-4 font-mono">
                <span>Roll: <strong>{lookedUpRoll.rollCode}</strong></span>
                <span>Material: {lookedUpRoll.material?.materialCode}</span>
                <span>Dye Lot: {lookedUpRoll.dyeLot}</span>
                <span>Length: {lookedUpRoll.remainingLengthMeters}m / {lookedUpRoll.initialLengthMeters}m</span>
                <span>Width: {lookedUpRoll.widthInches}&quot; · {lookedUpRoll.gsm} GSM</span>
                <span>Status: <strong>{lookedUpRoll.qualityStatus}</strong></span>
              </div>
            )}
          </div>

          <div className="bg-white border border-stone-200 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
                <tr>
                  <th className="py-2 px-3">Roll Code</th>
                  <th className="py-2 px-3">Fabric</th>
                  <th className="py-2 px-3">Dye Lot</th>
                  <th className="py-2 px-3">GSM / Width</th>
                  <th className="py-2 px-3 text-right">Remaining / Initial</th>
                  <th className="py-2 px-3">Warehouse</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {rolls.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 px-3 font-mono">{r.rollCode}</td>
                    <td className="py-2 px-3">{r.fabricType} ({r.color})</td>
                    <td className="py-2 px-3 font-mono">{r.dyeLot}</td>
                    <td className="py-2 px-3 font-mono">{r.gsm} GSM · {r.widthInches}&quot;</td>
                    <td className="py-2 px-3 text-right font-mono">{r.remainingLengthMeters}m / {r.initialLengthMeters}m</td>
                    <td className="py-2 px-3 font-mono">{r.warehouse?.code}</td>
                    <td className="py-2 px-3 font-mono">{r.qualityStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'operations' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-stone-200 overflow-x-auto">
            <div className="px-3 py-2 border-b border-stone-200 text-xs font-semibold">Material Transfers</div>
            <table className="w-full text-xs text-left">
              <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
                <tr>
                  <th className="py-2 px-3">Transfer #</th>
                  <th className="py-2 px-3">Material</th>
                  <th className="py-2 px-3 text-right">Qty</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {transfers.map((tr) => (
                  <tr key={tr.id}>
                    <td className="py-2 px-3 font-mono">{tr.transferNumber}</td>
                    <td className="py-2 px-3">{tr.material?.materialCode}</td>
                    <td className="py-2 px-3 text-right font-mono">{tr.quantity} {tr.uom}</td>
                    <td className="py-2 px-3 font-mono">{tr.status}</td>
                  </tr>
                ))}
                {transfers.length === 0 && (
                  <tr><td colSpan={4} className="py-4 text-center text-stone-500">No material transfers recorded.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="bg-white border border-stone-200 overflow-x-auto">
            <div className="px-3 py-2 border-b border-stone-200 text-xs font-semibold">Physical Material Counts</div>
            <table className="w-full text-xs text-left">
              <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
                <tr>
                  <th className="py-2 px-3">Count #</th>
                  <th className="py-2 px-3">Material</th>
                  <th className="py-2 px-3 text-right">Expected / Counted</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {counts.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2 px-3 font-mono">{c.countNumber}</td>
                    <td className="py-2 px-3">{c.material?.materialCode}</td>
                    <td className="py-2 px-3 text-right font-mono">{c.expectedQuantity} / {c.countedQuantity ?? '—'} {c.uom}</td>
                    <td className="py-2 px-3 font-mono">{c.status}</td>
                  </tr>
                ))}
                {counts.length === 0 && (
                  <tr><td colSpan={4} className="py-4 text-center text-stone-500">No physical counts recorded.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showNewMat && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-stone-300 w-full max-w-md p-4 space-y-3">
            <h3 className="text-sm font-semibold">Create Raw Material</h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <input placeholder="Code (e.g. MAT-081)" value={matForm.materialCode} onChange={(e) => setMatForm({ ...matForm, materialCode: e.target.value })} className="border p-1.5" />
              <input placeholder="Material Name" value={matForm.name} onChange={(e) => setMatForm({ ...matForm, name: e.target.value })} className="border p-1.5" />
              <select value={matForm.category} onChange={(e) => setMatForm({ ...matForm, category: e.target.value })} className="border p-1.5">
                {['FABRIC', 'THREAD', 'BUTTON', 'ZIPPER', 'LABEL', 'INTERLINING', 'PACKAGING', 'ELASTIC', 'ACCESSORY'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select value={matForm.uom} onChange={(e) => setMatForm({ ...matForm, uom: e.target.value })} className="border p-1.5">
                {['METERS', 'KGS', 'UNITS', 'CONES', 'ROLLS', 'BOXES'].map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
              <input placeholder="Standard Cost (paise)" type="number" value={matForm.standardCostPaise} onChange={(e) => setMatForm({ ...matForm, standardCostPaise: e.target.value })} className="border p-1.5" />
              <input placeholder="Reorder Level" type="number" value={matForm.reorderLevel} onChange={(e) => setMatForm({ ...matForm, reorderLevel: e.target.value })} className="border p-1.5" />
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowNewMat(false)} className="px-3 py-1.5 text-xs border">Cancel</button>
              <button
                onClick={async () => {
                  setMsg(null);
                  try {
                    await workerInventoryFetch('/api/v1/worker/raw-materials', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken || '' },
                      body: JSON.stringify({
                        ...matForm,
                        reorderLevel: Number(matForm.reorderLevel),
                        standardCostPaise: Number(matForm.standardCostPaise),
                        gsm: Number(matForm.gsm),
                      }),
                    });
                    setShowNewMat(false);
                    setMsg({ type: 'ok', text: 'Raw material created' });
                    await loadData();
                  } catch (e: any) {
                    setMsg({ type: 'err', text: e?.message || 'Failed to create material' });
                  }
                }}
                className="px-3 py-1.5 text-xs bg-[#5C1A24] text-white"
              >
                Create Material
              </button>
            </div>
          </div>
        </div>
      )}

      {canTransfer && <span className="sr-only">Transfer capability enabled</span>}
    </div>
  );
}

export default function RawMaterialsPage() {
  return (
    <WorkerShell>
      <RawMaterialsContent />
    </WorkerShell>
  );
}
