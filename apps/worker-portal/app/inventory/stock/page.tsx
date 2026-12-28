'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Search, ChevronLeft, ChevronRight, Sliders } from 'lucide-react';
import { WorkerShell } from '../../../components/layout/WorkerShell';
import { useWorker } from '../../../components/layout/WorkerContext';
import { InventorySubNav } from '../../../components/inventory/InventorySubNav';
import { workerInventoryFetch, hasPerm } from '../../../lib/inventory-api';
import type { StockPositionRowDTO, WarehouseDTO } from '@riverridge/shared-types';

function StockTableContent() {
  const { worker, csrfToken } = useWorker();
  const canEditThreshold = hasPerm(worker.permissions, worker.roles, 'INVENTORY_TRANSFER');

  const [items, setItems] = useState<StockPositionRowDTO[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseDTO[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [pool, setPool] = useState('');
  const [stockState, setStockState] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editingThreshold, setEditingThreshold] = useState<{ stockId: string; sku: string; value: number } | null>(null);
  const [savingThreshold, setSavingThreshold] = useState(false);

  const loadStock = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: '25',
        stockState,
      });
      if (search.trim()) qs.set('search', search.trim());
      if (warehouseId) qs.set('warehouseId', warehouseId);
      if (pool) qs.set('pool', pool);

      const res = await workerInventoryFetch<{
        items: StockPositionRowDTO[];
        total: number;
        page: number;
        totalPages: number;
      }>(`/api/v1/worker/inventory/stock?${qs.toString()}`);

      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [page, search, warehouseId, pool, stockState]);

  useEffect(() => {
    workerInventoryFetch<WarehouseDTO[]>('/api/v1/worker/warehouses')
      .then(setWarehouses)
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadStock();
  }, [loadStock]);

  const handleSaveThreshold = async () => {
    if (!editingThreshold) return;
    setSavingThreshold(true);
    try {
      await workerInventoryFetch(`/api/v1/worker/inventory/stock/${editingThreshold.stockId}/threshold`, {
        method: 'PATCH',
        csrfToken,
        body: JSON.stringify({ lowStockThreshold: editingThreshold.value }),
      });
      setEditingThreshold(null);
      await loadStock();
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setSavingThreshold(false);
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto">
      <div className="mb-4">
        <p className="text-[11px] font-mono uppercase tracking-widest text-[#6B655E]">
          INVENTORY / FINISHED GOODS LEDGER
        </p>
        <h1 className="text-2xl font-semibold text-[#141414] tracking-tight">
          Finished Goods Stock Positions ({total.toLocaleString('en-IN')})
        </h1>
      </div>

      <InventorySubNav />

      {error && (
        <div className="border border-[#7A1C30] bg-[#7A1C30]/10 text-[#7A1C30] px-4 py-3 text-sm mb-4">
          {error}
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="border border-[#E5E0D8] bg-[#FFFFFF] p-4 mb-4 grid grid-cols-1 md:grid-cols-5 gap-3">
        <div className="md:col-span-2 relative">
          <Search className="w-4 h-4 text-[#6B655E] absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search SKU, product code, barcode, or name..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED] text-[#141414] focus:outline-none focus:border-[#141414]"
          />
        </div>
        <select
          value={warehouseId}
          onChange={(e) => {
            setWarehouseId(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by Warehouse"
          className="px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED] text-[#141414]"
        >
          <option value="">All Warehouses</option>
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>
              {w.code} — {w.name}
            </option>
          ))}
        </select>
        <select
          value={pool}
          onChange={(e) => {
            setPool(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by Pool"
          className="px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED] text-[#141414]"
        >
          <option value="">All Pools</option>
          <option value="ONLINE">ONLINE</option>
          <option value="WHOLESALE">WHOLESALE</option>
          <option value="SHARED">SHARED</option>
        </select>
        <select
          value={stockState}
          onChange={(e) => {
            setStockState(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by Stock State"
          className="px-3 py-2 text-xs border border-[#E5E0D8] bg-[#F5F2ED] text-[#141414]"
        >
          <option value="ALL">All States</option>
          <option value="LOW_STOCK">Low Stock (&le; Threshold)</option>
          <option value="OUT_OF_STOCK">Out of Stock (0 Avail)</option>
          <option value="NON_SALEABLE">Has Non-Saleable Units</option>
          <option value="IN_TRANSIT">Has In-Transit Units</option>
        </select>
      </div>

      {/* Stock Table */}
      <div className="border border-[#E5E0D8] bg-[#FFFFFF] overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#E5E0D8] bg-[#F5F2ED] text-[#6B655E] uppercase font-mono">
              <th className="px-3 py-2.5">SKU / Product</th>
              <th className="px-3 py-2.5">Warehouse</th>
              <th className="px-3 py-2.5">Pool</th>
              <th className="px-3 py-2.5 text-right">Physical</th>
              <th className="px-3 py-2.5 text-right">Saleable</th>
              <th className="px-3 py-2.5 text-right">Reserved</th>
              <th className="px-3 py-2.5 text-right">Committed</th>
              <th className="px-3 py-2.5 text-right">Available</th>
              <th className="px-3 py-2.5 text-right">Quar/Dmg</th>
              <th className="px-3 py-2.5 text-right">In-Transit</th>
              <th className="px-3 py-2.5 text-right">Threshold</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={11} className="px-4 py-8 text-center text-[#6B655E]">
                  Loading stock positions...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={11} className="px-4 py-8 text-center text-[#6B655E]">
                  No stock positions match the active filters.
                </td>
              </tr>
            ) : (
              items.map((row) => (
                <tr key={row.stockId} className="border-b border-[#E5E0D8] hover:bg-[#F5F2ED]/50">
                  <td className="px-3 py-2.5">
                    <Link
                      href={`/inventory/stock/${row.stockId}`}
                      className="font-mono font-semibold text-[#7A1C30] hover:underline block"
                    >
                      {row.sku}
                    </Link>
                    <span className="text-[11px] text-[#6B655E]">
                      {row.productName} ({row.color} / {row.size})
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[#141414]">{row.warehouseCode}</td>
                  <td className="px-3 py-2.5">
                    <span className="px-1.5 py-0.5 border border-[#E5E0D8] bg-[#F5F2ED] font-mono text-[10px]">
                      {row.pool}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono">{row.physicalOnHand}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{row.saleableOnHand}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{row.reserved}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{row.committed}</td>
                  <td
                    className={`px-3 py-2.5 text-right font-mono font-semibold ${
                      row.isOutOfStock
                        ? 'text-[#7A1C30]'
                        : row.isLowStock
                        ? 'text-[#B45309]'
                        : 'text-[#1D5E3A]'
                    }`}
                  >
                    {row.available}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-[#7A1C30]">
                    {row.quarantined + row.damaged + row.rejected}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-[#B45309]">{row.inTransit}</td>
                  <td className="px-3 py-2.5 text-right font-mono">
                    {canEditThreshold ? (
                      <button
                        onClick={() =>
                          setEditingThreshold({
                            stockId: row.stockId,
                            sku: row.sku,
                            value: row.lowStockThreshold,
                          })
                        }
                        className="inline-flex items-center gap-1 text-[#141414] hover:text-[#7A1C30]"
                        title="Update low-stock threshold"
                      >
                        {row.lowStockThreshold}
                        <Sliders className="w-3 h-3" />
                      </button>
                    ) : (
                      row.lowStockThreshold
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between mt-4 text-xs text-[#6B655E]">
        <span>
          Page {page} of {totalPages} ({total.toLocaleString('en-IN')} positions)
        </span>
        <div className="flex items-center gap-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#E5E0D8] bg-[#FFFFFF] text-[#141414] disabled:opacity-40"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Prev
          </button>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#E5E0D8] bg-[#FFFFFF] text-[#141414] disabled:opacity-40"
          >
            Next <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Threshold Modal */}
      {editingThreshold && (
        <div className="fixed inset-0 z-50 bg-[#141414]/50 flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] border border-[#141414] p-5 max-w-sm w-full">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#141414]">
              Update Low-Stock Threshold
            </h3>
            <p className="text-xs font-mono text-[#6B655E] mt-1">{editingThreshold.sku}</p>
            <div className="mt-4">
              <label className="block text-xs font-medium text-[#141414] mb-1">
                Alert Threshold (Units)
              </label>
              <input
                type="number"
                min={0}
                value={editingThreshold.value}
                onChange={(e) =>
                  setEditingThreshold({ ...editingThreshold, value: Math.max(0, Number(e.target.value)) })
                }
                className="w-full px-3 py-2 text-sm border border-[#141414] bg-[#F5F2ED]"
              />
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button
                onClick={() => setEditingThreshold(null)}
                className="px-3 py-2 text-xs border border-[#E5E0D8] bg-[#FFFFFF]"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveThreshold}
                disabled={savingThreshold}
                className="px-4 py-2 text-xs bg-[#141414] text-[#F5F2ED] font-medium uppercase tracking-wider"
              >
                {savingThreshold ? 'Saving...' : 'Save Threshold'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function InventoryStockPage() {
  return (
    <WorkerShell>
      <StockTableContent />
    </WorkerShell>
  );
}
