'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Plus, MapPin } from 'lucide-react';
import { WorkerShell } from '../../components/layout/WorkerShell';
import { useWorker } from '../../components/layout/WorkerContext';
import { InventorySubNav } from '../../components/inventory/InventorySubNav';
import { workerInventoryFetch, hasPerm } from '../../lib/inventory-api';
import type { WarehouseDTO } from '@riverridge/shared-types';

function WarehousesContent() {
  const { worker, csrfToken } = useWorker();
  const canManage = hasPerm(worker.permissions, worker.roles, 'WAREHOUSE_MANAGE');

  const [warehouses, setWarehouses] = useState<WarehouseDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [showNewWh, setShowNewWh] = useState(false);
  const [whForm, setWhForm] = useState({
    code: '',
    name: '',
    address: '',
    city: '',
    state: '',
    warehouseType: 'REGIONAL',
  });

  const [zoneTargetWh, setZoneTargetWh] = useState<WarehouseDTO | null>(null);
  const [zoneForm, setZoneForm] = useState({
    code: '',
    name: '',
    zoneType: 'FINISHED_GOODS',
    rack: '',
    shelf: '',
    bin: '',
  });

  const loadWarehouses = useCallback(async () => {
    setLoading(true);
    try {
      const data = await workerInventoryFetch<WarehouseDTO[]>('/api/v1/worker/warehouses');
      setWarehouses(data);
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWarehouses();
  }, [loadWarehouses]);

  const handleCreateWarehouse = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    try {
      await workerInventoryFetch('/api/v1/worker/warehouses', {
        method: 'POST',
        csrfToken,
        body: JSON.stringify(whForm),
      });
      setShowNewWh(false);
      setWhForm({ code: '', name: '', address: '', city: '', state: '', warehouseType: 'REGIONAL' });
      setMessage({ type: 'ok', text: 'Warehouse facility created.' });
      await loadWarehouses();
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  };

  const handleCreateZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!zoneTargetWh) return;
    setMessage(null);
    try {
      await workerInventoryFetch(`/api/v1/worker/warehouses/${zoneTargetWh.id}/zones`, {
        method: 'POST',
        csrfToken,
        body: JSON.stringify(zoneForm),
      });
      setZoneTargetWh(null);
      setZoneForm({ code: '', name: '', zoneType: 'FINISHED_GOODS', rack: '', shelf: '', bin: '' });
      setMessage({ type: 'ok', text: 'Storage zone added.' });
      await loadWarehouses();
    } catch (e: unknown) {
      setMessage({ type: 'err', text: (e as Error).message });
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-[#6B655E]">
            OPERATIONS / WAREHOUSE NETWORK
          </p>
          <h1 className="text-2xl font-semibold text-[#141414] tracking-tight">
            Warehouses & Storage Locations
          </h1>
        </div>
        {canManage && (
          <button
            onClick={() => setShowNewWh(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#141414] text-[#F5F2ED] text-xs font-medium uppercase tracking-wider hover:bg-[#7A1C30]"
          >
            <Plus className="w-4 h-4" /> New Warehouse
          </button>
        )}
      </div>

      <InventorySubNav />

      {message && (
        <div
          className={`border px-4 py-3 text-xs mb-4 ${
            message.type === 'ok'
              ? 'border-[#1D5E3A] bg-[#1D5E3A]/10 text-[#1D5E3A]'
              : 'border-[#7A1C30] bg-[#7A1C30]/10 text-[#7A1C30]'
          }`}
        >
          {message.text}
        </div>
      )}

      {loading ? (
        <div className="h-40 border border-[#E5E0D8] bg-[#FFFFFF] animate-pulse" />
      ) : (
        <div className="space-y-6">
          {warehouses.map((wh) => (
            <div key={wh.id} className="border border-[#E5E0D8] bg-[#FFFFFF]">
              <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b border-[#E5E0D8] bg-[#F5F2ED]">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs px-2 py-0.5 bg-[#141414] text-[#F5F2ED]">{wh.code}</span>
                    <h2 className="text-base font-semibold text-[#141414]">{wh.name}</h2>
                    <span className="text-[10px] font-mono px-2 py-0.5 border border-[#E5E0D8] bg-[#FFFFFF]">
                      {wh.warehouseType}
                    </span>
                  </div>
                  <p className="text-xs text-[#6B655E] mt-1 inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> {wh.address}
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs font-mono">
                  <div>
                    <span className="text-[#6B655E] block text-[10px]">SALEABLE</span>
                    <span className="font-semibold text-[#141414]">
                      {(wh.totals?.saleableOnHand ?? 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6B655E] block text-[10px]">AVAILABLE</span>
                    <span className="font-semibold text-[#1D5E3A]">
                      {(wh.totals?.available ?? 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  {canManage && (
                    <button
                      onClick={() => setZoneTargetWh(wh)}
                      className="px-3 py-1.5 border border-[#141414] bg-[#FFFFFF] text-[#141414] hover:bg-[#141414] hover:text-[#F5F2ED]"
                    >
                      + Add Zone
                    </button>
                  )}
                </div>
              </div>

              <div className="p-4">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#6B655E] mb-2">
                  Storage Zones & Bins ({wh.storageZones.length})
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {wh.storageZones.map((z) => (
                    <div key={z.id} className="border border-[#E5E0D8] p-3 text-xs bg-[#F5F2ED]/40">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold text-[#141414]">{z.code}</span>
                        <span className="text-[10px] font-mono text-[#6B655E]">{z.zoneType}</span>
                      </div>
                      <p className="text-[#141414] mt-1">{z.name}</p>
                      <p className="text-[11px] font-mono text-[#6B655E] mt-1">
                        Rack: {z.rack || '-'} · Shelf: {z.shelf || '-'} · Bin: {z.bin || '-'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Warehouse Modal */}
      {showNewWh && (
        <div className="fixed inset-0 z-50 bg-[#141414]/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateWarehouse} className="bg-[#FFFFFF] border border-[#141414] p-5 max-w-md w-full space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#141414]">
              Create Warehouse Facility
            </h3>
            <input
              required
              placeholder="Code (e.g. WH-HYD-04)"
              value={whForm.code}
              onChange={(e) => setWhForm({ ...whForm, code: e.target.value.toUpperCase() })}
              className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]"
            />
            <input
              required
              placeholder="Facility Name"
              value={whForm.name}
              onChange={(e) => setWhForm({ ...whForm, name: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]"
            />
            <input
              required
              placeholder="Street Address"
              value={whForm.address}
              onChange={(e) => setWhForm({ ...whForm, address: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]"
            />
            <select
              value={whForm.warehouseType}
              onChange={(e) => setWhForm({ ...whForm, warehouseType: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]"
            >
              <option value="REGIONAL">REGIONAL</option>
              <option value="CENTRAL">CENTRAL</option>
              <option value="QUARANTINE">QUARANTINE</option>
              <option value="TRANSIT">TRANSIT</option>
            </select>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowNewWh(false)} className="px-3 py-2 text-xs border border-[#E5E0D8]">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-xs bg-[#141414] text-[#F5F2ED] uppercase tracking-wider">
                Create
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Storage Zone Modal */}
      {zoneTargetWh && (
        <div className="fixed inset-0 z-50 bg-[#141414]/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateZone} className="bg-[#FFFFFF] border border-[#141414] p-5 max-w-md w-full space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#141414]">
              Add Storage Zone — {zoneTargetWh.code}
            </h3>
            <input
              required
              placeholder="Zone Code (e.g. ZONE-D)"
              value={zoneForm.code}
              onChange={(e) => setZoneForm({ ...zoneForm, code: e.target.value.toUpperCase() })}
              className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]"
            />
            <input
              required
              placeholder="Zone Name"
              value={zoneForm.name}
              onChange={(e) => setZoneForm({ ...zoneForm, name: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]"
            />
            <select
              value={zoneForm.zoneType}
              onChange={(e) => setZoneForm({ ...zoneForm, zoneType: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]"
            >
              <option value="FINISHED_GOODS">FINISHED_GOODS</option>
              <option value="QUARANTINE">QUARANTINE</option>
              <option value="DAMAGED">DAMAGED</option>
              <option value="PACKING">PACKING</option>
              <option value="STANDARD">STANDARD</option>
            </select>
            <div className="grid grid-cols-3 gap-2">
              <input
                placeholder="Rack"
                value={zoneForm.rack}
                onChange={(e) => setZoneForm({ ...zoneForm, rack: e.target.value })}
                className="px-2 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]"
              />
              <input
                placeholder="Shelf"
                value={zoneForm.shelf}
                onChange={(e) => setZoneForm({ ...zoneForm, shelf: e.target.value })}
                className="px-2 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]"
              />
              <input
                placeholder="Bin"
                value={zoneForm.bin}
                onChange={(e) => setZoneForm({ ...zoneForm, bin: e.target.value })}
                className="px-2 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setZoneTargetWh(null)} className="px-3 py-2 text-xs border border-[#E5E0D8]">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-xs bg-[#141414] text-[#F5F2ED] uppercase tracking-wider">
                Add Zone
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function WarehousesPage() {
  return (
    <WorkerShell>
      <WarehousesContent />
    </WorkerShell>
  );
}
