'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { WorkerShell } from '../../components/layout/WorkerShell';
import {
  Bell,
  AlertTriangle,
  AlertCircle,
  Info,
  Check,
  CheckCircle2,
  ExternalLink,
  ArrowLeft,
  Filter,
} from 'lucide-react';
import type { OperationalAlertDTO } from '@riverridge/shared-types';

export default function OperationalAlertsPage() {
  const [alerts, setAlerts] = useState<OperationalAlertDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [csrfToken, setCsrfToken] = useState('');
  const [filterSeverity, setFilterSeverity] = useState<string>('ALL');
  const [acknowledgingId, setAcknowledgingId] = useState<string | null>(null);

  const fetchAlerts = async () => {
    try {
      setLoading(true);
      const [csrfRes, alertsRes] = await Promise.all([
        fetch('/api/proxy/api/v1/public/csrf-token'),
        fetch('/api/proxy/api/v1/worker/dashboard/alerts'),
      ]);

      if (csrfRes.ok) {
        const csrfData = await csrfRes.json();
        if (csrfData?.data?.csrfToken) setCsrfToken(csrfData.data.csrfToken);
      }

      if (alertsRes.ok) {
        const json = await alertsRes.json();
        if (json?.success && Array.isArray(json?.data)) {
          setAlerts(json.data);
        }
      }
    } catch {
      // Quiet
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlerts();
  }, []);

  const handleAcknowledge = async (alertId: string) => {
    try {
      setAcknowledgingId(alertId);
      const res = await fetch(`/api/proxy/api/v1/worker/dashboard/alerts/${alertId}/acknowledge`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
      });
      if (res.ok) {
        setAlerts((prev) =>
          prev.map((a) => (a.id === alertId ? { ...a, acknowledged: true } : a))
        );
      }
    } catch {
      // Quiet
    } finally {
      setAcknowledgingId(null);
    }
  };

  const filteredAlerts = alerts.filter((a) => {
    if (filterSeverity === 'ALL') return true;
    return a.severity === filterSeverity;
  });

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case 'CRITICAL':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded bg-rose-50 text-rose-900 border border-rose-200 font-semibold">
            <AlertCircle size={11} /> CRITICAL
          </span>
        );
      case 'WARNING':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 font-semibold">
            <AlertTriangle size={11} /> WARNING
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded bg-sky-50 text-sky-900 border border-sky-200 font-semibold">
            <Info size={11} /> INFO
          </span>
        );
    }
  };

  return (
    <WorkerShell
      pageTitle="Operational Alerts & System Signals"
      pageSubtitle="Automated discrepancy warnings, low stock thresholds, and production notifications"
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
        {/* Breadcrumb & Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-[#6B6862] hover:text-[#7A1C30] transition-colors"
          >
            <ArrowLeft size={14} /> Back to Operations Overview
          </Link>

          <div className="flex items-center gap-2">
            <Filter size={14} className="text-[#8A8A8A]" />
            <span className="text-xs text-[#6B6862] font-medium">Filter Severity:</span>
            <div className="flex items-center gap-1 bg-white border border-[#CBD5E1] rounded-[4px] p-0.5 text-xs">
              {['ALL', 'CRITICAL', 'WARNING', 'INFO'].map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setFilterSeverity(sev)}
                  className={`px-2.5 py-1 rounded text-xs font-mono transition-colors cursor-pointer ${
                    filterSeverity === sev
                      ? 'bg-[#7A1C30] text-white font-semibold'
                      : 'text-[#64748B] hover:text-[#141414]'
                  }`}
                >
                  {sev}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Alerts Table/List Card */}
        <div className="bg-white border border-[#E5E0D8] rounded-[4px] overflow-hidden shadow-none">
          <div className="p-4 bg-[#FDFCFB] border-b border-[#E5E0D8] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell size={16} className="text-[#7A1C30]" />
              <h2 className="font-serif text-base text-[#141414]">
                Active Operational Signals ({filteredAlerts.length})
              </h2>
            </div>
            <span className="text-[10px] font-mono text-[#8A8A8A]">
              Signals evaluate every 60s
            </span>
          </div>

          <div className="divide-y divide-[#E5E0D8]">
            {loading ? (
              <div className="p-8 text-center text-xs text-[#8A8A8A]">
                Evaluating operational metrics...
              </div>
            ) : filteredAlerts.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <CheckCircle2 size={24} className="text-[#2D5A27] mx-auto" />
                <p className="text-xs font-semibold text-[#141414]">
                  All Operational Signals Clear
                </p>
                <p className="text-[11px] text-[#6B6862]">
                  No active warnings matching the current filter.
                </p>
              </div>
            ) : (
              filteredAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                    alert.acknowledged ? 'bg-white opacity-60' : 'bg-[#FDFCFB]'
                  }`}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      {getSeverityBadge(alert.severity)}
                      <span className="text-xs font-semibold text-[#141414]">
                        {alert.title}
                      </span>
                      {alert.acknowledged && (
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-100 text-slate-600">
                          ACKNOWLEDGED
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-[#475569] leading-relaxed">
                      {alert.description}
                    </p>

                    <div className="flex items-center gap-4 text-[10px] font-mono text-[#8A8A8A] pt-1">
                      <span>Source: {alert.domain}</span>
                      <span>•</span>
                      <span>Triggered: {new Date(alert.timestamp).toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {alert.actionUrl && (
                      <Link
                        href={alert.actionUrl}
                        className="inline-flex items-center gap-1 text-xs text-[#7A1C30] hover:underline font-medium"
                      >
                        Investigate <ExternalLink size={12} />
                      </Link>
                    )}

                    {!alert.acknowledged && (
                      <button
                        type="button"
                        onClick={() => handleAcknowledge(alert.id)}
                        disabled={acknowledgingId === alert.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F5F2ED] hover:bg-emerald-50 text-xs font-medium text-[#141414] hover:text-[#2D5A27] border border-[#CBD5E1] hover:border-emerald-200 rounded-[4px] transition-colors cursor-pointer"
                      >
                        <Check size={14} />
                        <span>Acknowledge</span>
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </WorkerShell>
  );
}
