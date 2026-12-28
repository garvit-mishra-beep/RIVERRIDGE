'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Bell,
  AlertTriangle,
  AlertCircle,
  Info,
  Check,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';
import type { OperationalAlertDTO } from '@riverridge/shared-types';

interface OperationalAlertsDropdownProps {
  csrfToken: string;
}

export function OperationalAlertsDropdown({ csrfToken }: OperationalAlertsDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [alerts, setAlerts] = useState<OperationalAlertDTO[]>([]);
  const [, setLoading] = useState(false);
  const [acknowledgingId, setAcknowledgingId] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const fetchAlerts = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/proxy/api/v1/worker/dashboard/alerts');
      if (res.ok) {
        const json = await res.json();
        if (json?.success && Array.isArray(json?.data)) {
          setAlerts(json.data);
        }
      }
    } catch {
      // Quiet fail
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlerts();
    const interval = setInterval(fetchAlerts, 60000); // 1 min auto refresh
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleAcknowledge = async (e: React.MouseEvent, alertId: string) => {
    e.stopPropagation();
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
      // Quiet fail
    } finally {
      setAcknowledgingId(null);
    }
  };

  const unacknowledgedCount = alerts.filter((a) => !a.acknowledged).length;

  const getSeverityPill = (severity: string) => {
    switch (severity) {
      case 'CRITICAL':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-50 text-rose-900 border border-rose-200 font-semibold">
            <AlertCircle size={10} /> CRITICAL
          </span>
        );
      case 'WARNING':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 font-semibold">
            <AlertTriangle size={10} /> WARNING
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-50 text-sky-900 border border-sky-200 font-semibold">
            <Info size={10} /> INFO
          </span>
        );
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        aria-label="Operational Notifications"
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 text-[#6B6862] hover:text-[#141414] transition-colors cursor-pointer rounded"
      >
        <Bell size={18} />
        {unacknowledgedCount > 0 && (
          <span className="absolute top-1 right-1 min-w-[14px] h-3.5 px-1 bg-[#7A1C30] text-white text-[9px] font-mono font-bold rounded-full flex items-center justify-center">
            {unacknowledgedCount > 9 ? '9+' : unacknowledgedCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-[#CBD5E1] shadow-xl rounded-[4px] z-50 overflow-hidden flex flex-col max-h-[480px]">
          {/* Header */}
          <div className="p-3.5 border-b border-[#E5E0D8] bg-[#FDFCFB] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#141414] uppercase tracking-wider">
                Operational Alerts
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-[#EBE7DF] text-[#57534E]">
                {unacknowledgedCount} unread
              </span>
            </div>
            <Link
              href="/alerts"
              onClick={() => setIsOpen(false)}
              className="text-[11px] text-[#7A1C30] hover:underline flex items-center gap-1 font-medium"
            >
              View all <ChevronRight size={12} />
            </Link>
          </div>

          {/* Alerts List */}
          <div className="overflow-y-auto divide-y divide-[#F1EFEA] p-1">
            {alerts.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#8A8A8A]">
                No active operational alerts.
              </div>
            ) : (
              alerts.slice(0, 6).map((alert) => (
                <div
                  key={alert.id}
                  className={`p-3 transition-colors ${
                    alert.acknowledged ? 'bg-white opacity-75' : 'bg-[#FDFCFB]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        {getSeverityPill(alert.severity)}
                        <span className="text-xs font-semibold text-[#141414]">
                          {alert.title}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#6B6862] leading-relaxed">
                        {alert.description}
                      </p>
                    </div>

                    {!alert.acknowledged && (
                      <button
                        type="button"
                        onClick={(e) => handleAcknowledge(e, alert.id)}
                        disabled={acknowledgingId === alert.id}
                        title="Acknowledge alert"
                        className="shrink-0 p-1 text-[#8A8A8A] hover:text-[#2D5A27] hover:bg-emerald-50 rounded border border-transparent hover:border-emerald-200 cursor-pointer transition-colors"
                      >
                        <Check size={14} />
                      </button>
                    )}
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[10px] text-[#8A8A8A] font-mono">
                    <span>{new Date(alert.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    {alert.actionUrl && (
                      <Link
                        href={alert.actionUrl}
                        onClick={() => setIsOpen(false)}
                        className="text-[#7A1C30] hover:underline inline-flex items-center gap-0.5"
                      >
                        Investigate <ExternalLink size={9} />
                      </Link>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="p-2.5 bg-[#F8FAFC] border-t border-[#E5E0D8] text-center">
            <span className="text-[10px] text-[#8A8A8A] font-mono">
              Live automated signals from inventory, production & orders
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
