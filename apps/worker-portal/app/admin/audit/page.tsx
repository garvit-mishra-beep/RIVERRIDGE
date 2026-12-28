'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { ShieldCheck, Search, Download, RefreshCw, ChevronLeft, ChevronRight, Eye, X } from 'lucide-react';
import { WorkerShell } from '../../../components/layout/WorkerShell';

interface AuditLogItem {
  id: string;
  actorType: 'WORKER' | 'CUSTOMER' | 'SYSTEM';
  actorId: string | null;
  action: string;
  resourceType: string;
  resourceId: string;
  correlationId: string | null;
  detailsJson: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  timestamp: string;
}

interface AuditResponse {
  items: AuditLogItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  summary: {
    totalEvents: number;
    workerEvents: number;
    customerEvents: number;
    systemEvents: number;
  };
}

export default function AuditModulePage() {
  const [data, setData] = useState<AuditResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [page, setPage] = useState<number>(1);
  const [search, setSearch] = useState<string>('');
  const [actorType, setActorType] = useState<string>('');
  const [resourceType, setResourceType] = useState<string>('');
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);

  const buildQueryParams = useCallback(() => {
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', '25');
    if (search.trim()) params.set('search', search.trim());
    if (actorType) params.set('actorType', actorType);
    if (resourceType.trim()) params.set('resourceType', resourceType.trim());
    return params.toString();
  }, [page, search, actorType, resourceType]);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/proxy/api/v1/worker/audit/logs?${buildQueryParams()}`);
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'Unable to load audit logs.');
        return;
      }
      setData(json.data);
    } catch {
      setError('Failed to communicate with audit service.');
    } finally {
      setLoading(false);
    }
  }, [buildQueryParams]);

  useEffect(() => {
    void fetchLogs();
  }, [fetchLogs]);

  const handleExportCsv = () => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (actorType) params.set('actorType', actorType);
    if (resourceType.trim()) params.set('resourceType', resourceType.trim());
    window.open(`/api/proxy/api/v1/worker/audit/export.csv?${params.toString()}`, '_blank');
  };

  return (
    <WorkerShell
      pageTitle="Security Audit & Compliance Logs"
      pageSubtitle="Immutable system-wide security, authentication, financial, and operational audit trail."
    >
      <div className="space-y-6">
        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-stone-200 rounded-md p-4">
            <div className="flex items-center justify-between text-xs font-medium text-stone-500 uppercase tracking-wider">
              <span>Total Audit Events</span>
              <ShieldCheck className="w-4 h-4 text-stone-400" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-stone-900 tabular-nums">
              {data?.summary.totalEvents.toLocaleString() ?? '—'}
            </p>
          </div>
          <div className="bg-white border border-stone-200 rounded-md p-4">
            <div className="text-xs font-medium text-stone-500 uppercase tracking-wider">Worker Actions</div>
            <p className="mt-2 text-2xl font-semibold text-stone-900 tabular-nums">
              {data?.summary.workerEvents.toLocaleString() ?? '—'}
            </p>
          </div>
          <div className="bg-white border border-stone-200 rounded-md p-4">
            <div className="text-xs font-medium text-stone-500 uppercase tracking-wider">Customer Events</div>
            <p className="mt-2 text-2xl font-semibold text-stone-900 tabular-nums">
              {data?.summary.customerEvents.toLocaleString() ?? '—'}
            </p>
          </div>
          <div className="bg-white border border-stone-200 rounded-md p-4">
            <div className="text-xs font-medium text-stone-500 uppercase tracking-wider">System Jobs</div>
            <p className="mt-2 text-2xl font-semibold text-stone-900 tabular-nums">
              {data?.summary.systemEvents.toLocaleString() ?? '—'}
            </p>
          </div>
        </div>

        {/* Filter & Export Controls */}
        <div className="bg-white border border-stone-200 rounded-md p-4">
          <div className="flex flex-col md:flex-row md:items-center gap-3 justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search action, resource ID, actor, IP..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-stone-300 rounded-md focus:outline-none focus:border-stone-900"
                />
              </div>

              <select
                value={actorType}
                onChange={(e) => {
                  setActorType(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by actor type"
                className="px-3 py-2 text-sm border border-stone-300 rounded-md bg-white focus:outline-none focus:border-stone-900"
              >
                <option value="">All Actors</option>
                <option value="WORKER">WORKER</option>
                <option value="CUSTOMER">CUSTOMER</option>
                <option value="SYSTEM">SYSTEM</option>
              </select>

              <input
                type="text"
                value={resourceType}
                onChange={(e) => {
                  setResourceType(e.target.value);
                  setPage(1);
                }}
                placeholder="Resource type (e.g. Order, JournalEntry)"
                className="px-3 py-2 text-sm border border-stone-300 rounded-md focus:outline-none focus:border-stone-900 min-w-[210px]"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void fetchLogs()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-stone-700 bg-white border border-stone-300 rounded-md hover:bg-stone-50"
              >
                <RefreshCw className="w-4 h-4" />
                Refresh
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-stone-900 rounded-md hover:bg-stone-800"
              >
                <Download className="w-4 h-4" />
                Export CSV
              </button>
            </div>
          </div>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-md text-sm text-red-800">
            {error}
          </div>
        )}

        {/* Audit Events Table */}
        <div className="bg-white border border-stone-200 rounded-md overflow-hidden">
          <div className="px-4 py-3 border-b border-stone-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-stone-900">Audit Events</h2>
            <span className="text-xs text-stone-500 tabular-nums">
              {data ? `${data.pagination.total.toLocaleString()} matching records` : 'Loading...'}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-stone-50 border-b border-stone-200 text-xs font-semibold text-stone-600 uppercase tracking-wider">
                  <th className="px-4 py-3">Timestamp (UTC)</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Resource</th>
                  <th className="px-4 py-3">IP Address</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 text-sm">
                {loading && !data ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-stone-500">
                      Loading audit records...
                    </td>
                  </tr>
                ) : data && data.items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-stone-500">
                      No audit records matched the active filters.
                    </td>
                  </tr>
                ) : (
                  data?.items.map((row) => (
                    <tr key={row.id} className="hover:bg-stone-50">
                      <td className="px-4 py-3 font-mono text-xs text-stone-600 whitespace-nowrap">
                        {new Date(row.timestamp).toISOString().replace('T', ' ').slice(0, 19)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-block px-2 py-0.5 text-xs font-medium border border-stone-300 rounded bg-stone-50 text-stone-800">
                          {row.actorType}
                        </span>
                        {row.actorId && (
                          <span className="ml-2 font-mono text-xs text-stone-500">
                            {row.actorId.slice(0, 8)}...
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-medium text-stone-900">{row.action}</td>
                      <td className="px-4 py-3 text-stone-700">
                        <span className="font-medium">{row.resourceType}</span>
                        <span className="ml-1.5 font-mono text-xs text-stone-500">{row.resourceId}</span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-stone-600">
                        {row.ipAddress || '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedLog(row)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-stone-700 border border-stone-300 rounded hover:bg-stone-100"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {data && (
            <div className="px-4 py-3 border-t border-stone-200 flex items-center justify-between bg-stone-50">
              <span className="text-xs text-stone-600 tabular-nums">
                Page {data.pagination.page} of {data.pagination.totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-stone-700 bg-white border border-stone-300 rounded disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= data.pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-stone-700 bg-white border border-stone-300 rounded disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* JSON Payload Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white border border-stone-300 rounded-md max-w-2xl w-full max-h-[85vh] flex flex-col">
            <div className="px-4 py-3 border-b border-stone-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-stone-900">Audit Event Payload</h3>
                <p className="text-xs text-stone-500 font-mono">{selectedLog.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="p-1 text-stone-500 hover:text-stone-900"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 bg-stone-50 p-3 border border-stone-200 rounded">
                <div>
                  <span className="text-stone-500">Action:</span>{' '}
                  <span className="font-medium text-stone-900">{selectedLog.action}</span>
                </div>
                <div>
                  <span className="text-stone-500">Actor:</span>{' '}
                  <span className="font-medium text-stone-900">
                    {selectedLog.actorType} ({selectedLog.actorId || 'N/A'})
                  </span>
                </div>
                <div>
                  <span className="text-stone-500">Resource:</span>{' '}
                  <span className="font-medium text-stone-900">
                    {selectedLog.resourceType} / {selectedLog.resourceId}
                  </span>
                </div>
                <div>
                  <span className="text-stone-500">Correlation ID:</span>{' '}
                  <span className="font-mono text-stone-900">{selectedLog.correlationId || '—'}</span>
                </div>
              </div>
              <div>
                <div className="text-stone-600 font-medium mb-1">Details JSON</div>
                <pre className="p-3 bg-stone-900 text-stone-100 rounded overflow-x-auto font-mono text-xs">
                  {JSON.stringify(selectedLog.detailsJson ?? {}, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </WorkerShell>
  );
}
