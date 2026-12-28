'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, XCircle, Clock, ShieldCheck, Trash2 } from 'lucide-react';
import { Button } from '@riverridge/design-system';
import type {
  AdminProductDetailDTO,
  CatalogueAuditEntryDTO,
} from '@riverridge/shared-types';
import {
  workerCatalogueFetch,
  getProductStatusBadgeClass,
  hasPerm,
} from '../../lib/catalogue-api';
import { useWorker } from '../layout/WorkerContext';

interface ProductLifecycleTabProps {
  product: AdminProductDetailDTO;
  onUpdated: () => Promise<void>;
  onBanner: (msg: { type: 'success' | 'error'; text: string } | null) => void;
}

export function ProductLifecycleTab({ product, onUpdated, onBanner }: ProductLifecycleTabProps) {
  const router = useRouter();
  const { worker, csrfToken } = useWorker();
  const canWrite = hasPerm(worker.permissions, worker.roles, 'CATALOG_WRITE');
  const canPublish = hasPerm(worker.permissions, worker.roles, 'CATALOG_PUBLISH');
  const canArchive = hasPerm(worker.permissions, worker.roles, 'CATALOG_ARCHIVE');
  const canAudit = hasPerm(worker.permissions, worker.roles, 'CATALOG_AUDIT_READ');

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [auditLogs, setAuditLogs] = useState<CatalogueAuditEntryDTO[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);

  useEffect(() => {
    if (!canAudit) return;
    setAuditLoading(true);
    workerCatalogueFetch<CatalogueAuditEntryDTO[]>(`/audit?productId=${product.id}&limit=30`)
      .then((res) => setAuditLogs(res.data))
      .catch(() => {})
      .finally(() => setAuditLoading(false));
  }, [product.id, product.updatedAt, canAudit]);

  const runLifecycleAction = async (
    endpoint: string,
    method: 'POST' | 'DELETE',
    label: string
  ) => {
    setBusyAction(label);
    onBanner(null);
    try {
      await workerCatalogueFetch(endpoint, { method, csrfToken });
      if (method === 'DELETE') {
        router.push('/products');
        return;
      }
      onBanner({ type: 'success', text: `Lifecycle transition '${label}' completed.` });
      await onUpdated();
    } catch (err: any) {
      onBanner({ type: 'error', text: err.message || `Failed to execute '${label}'.` });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-6 text-xs">
      {/* Publication Readiness & Lifecycle Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-[#E5E0D8] p-5">
          <div className="flex items-center justify-between pb-3 border-b border-[#E5E0D8] mb-4">
            <h3 className="font-serif text-base font-semibold text-[#141414]">
              Storefront Publication Readiness Checklist
            </h3>
            <span
              className={`px-2 py-0.5 font-mono text-[11px] font-semibold ${
                product.readiness.isReady
                  ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
                  : 'bg-[#FEF2F2] text-[#7A1C30] border border-[#FECACA]'
              }`}
            >
              {product.readiness.isReady ? 'READY TO PUBLISH' : 'INCOMPLETE'}
            </span>
          </div>

          <div className="space-y-2.5">
            {product.readiness.checks.map((check) => (
              <div
                key={check.key}
                className="flex items-start gap-2.5 p-2.5 border border-[#E5E0D8] bg-[#FAF9F6]"
              >
                {check.passed ? (
                  <CheckCircle2 size={15} className="text-[#065F46] shrink-0 mt-0.5" />
                ) : (
                  <XCircle size={15} className="text-[#7A1C30] shrink-0 mt-0.5" />
                )}
                <div>
                  <p className="font-semibold text-[#141414]">{check.label}</p>
                  <p className="text-[#64748B] mt-0.5">{check.message}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E5E0D8] p-5 space-y-4">
          <div className="pb-3 border-b border-[#E5E0D8]">
            <h3 className="font-serif text-base font-semibold text-[#141414] flex items-center gap-2">
              <ShieldCheck size={15} className="text-[#7A1C30]" />
              Lifecycle Governance Actions
            </h3>
            <p className="text-[#64748B] mt-1">
              Current Status:{' '}
              <span className={`px-1.5 py-0.5 font-mono font-semibold ${getProductStatusBadgeClass(product.status)}`}>
                {product.status}
              </span>
            </p>
          </div>

          <div className="space-y-2.5">
            {canWrite && (product.status === 'DRAFT' || product.status === 'UNPUBLISHED') && (
              <Button
                className="w-full justify-center"
                variant="outline"
                context="worker"
                isLoading={busyAction === 'submit-approval'}
                onClick={() => runLifecycleAction(`/products/${product.id}/submit-approval`, 'POST', 'submit-approval')}
              >
                Submit for Approval (PENDING_APPROVAL)
              </Button>
            )}

            {canPublish && product.status !== 'PUBLISHED' && product.status !== 'ARCHIVED' && (
              <Button
                className="w-full justify-center"
                context="worker"
                disabled={!product.readiness.isReady}
                isLoading={busyAction === 'publish'}
                onClick={() => runLifecycleAction(`/products/${product.id}/publish`, 'POST', 'publish')}
              >
                Publish to Storefront
              </Button>
            )}

            {canPublish && product.status === 'PUBLISHED' && (
              <Button
                className="w-full justify-center"
                variant="outline"
                context="worker"
                isLoading={busyAction === 'unpublish'}
                onClick={() => runLifecycleAction(`/products/${product.id}/unpublish`, 'POST', 'unpublish')}
              >
                Unpublish from Storefront
              </Button>
            )}

            {canArchive && product.status !== 'ARCHIVED' && (
              <Button
                className="w-full justify-center"
                variant="outline"
                context="worker"
                isLoading={busyAction === 'archive'}
                onClick={() => runLifecycleAction(`/products/${product.id}/archive`, 'POST', 'archive')}
              >
                Archive Product (Preserve History)
              </Button>
            )}

            {canArchive && product.status === 'DRAFT' && (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => runLifecycleAction(`/products/${product.id}`, 'DELETE', 'delete')}
                className="w-full py-2 px-3 border border-[#FECACA] bg-[#FEF2F2] text-[#7A1C30] hover:bg-[#7A1C30] hover:text-white transition-colors font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 size={13} /> Delete Unreferenced Draft
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Audit History Timeline */}
      <div className="bg-white border border-[#E5E0D8] p-5">
        <h3 className="font-serif text-sm font-semibold text-[#141414] flex items-center gap-2 mb-3">
          <Clock size={14} className="text-[#7A1C30]" />
          Catalogue Audit Trail
        </h3>
        {!canAudit ? (
          <p className="text-[#64748B]">Audit trail access requires CATALOG_AUDIT_READ permission.</p>
        ) : auditLoading ? (
          <p className="text-[#64748B]">Loading audit logs...</p>
        ) : auditLogs.length === 0 ? (
          <p className="text-[#64748B]">No catalogue mutations recorded for this item yet.</p>
        ) : (
          <div className="divide-y divide-[#E5E0D8]">
            {auditLogs.map((log) => (
              <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-semibold text-[#141414]">{log.action}</span>
                  <span className="mx-2 text-[#CBD5E1]">|</span>
                  <span className="text-[#475569]">{log.actorName || log.actorId || 'System'}</span>
                  {log.detailsJson && (
                    <pre className="mt-1 text-[10px] font-mono text-[#64748B] whitespace-pre-wrap">
                      {JSON.stringify(log.detailsJson)}
                    </pre>
                  )}
                </div>
                <span className="font-mono text-[11px] text-[#64748B] shrink-0">
                  {new Date(log.timestamp).toLocaleString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
