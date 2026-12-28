'use client';

import React from 'react';
import { WorkerShell } from '../../components/layout/WorkerShell';

export default function SettingsPage() {
  return (
    <WorkerShell
      pageTitle="Workspace Settings"
      pageSubtitle="Configure enterprise operational preferences and system parameters"
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
        <div className="bg-white border border-[#E5E0D8] rounded-[4px] p-6 space-y-6 shadow-none">
          <div className="flex items-center justify-between pb-4 border-b border-[#E5E0D8]">
            <div>
              <h2 className="font-serif text-xl text-[#141414] font-normal">
                Operational Preferences
              </h2>
              <p className="text-xs text-[#6B6862] mt-0.5">
                Local ERP environment configuration and worker workstation settings.
              </p>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
              ACTIVE SESSION
            </span>
          </div>

          <div className="space-y-4 text-xs text-[#141414]">
            <div className="flex items-center justify-between p-4 bg-[#FDFCFB] border border-[#E5E0D8] rounded-[4px]">
              <div>
                <p className="font-semibold text-sm">Currency & Timezone</p>
                <p className="text-[#6B6862] mt-0.5">
                  Standard enterprise currency is set to Indian Rupee (INR ₹) with Asia/Kolkata (IST) timezone.
                </p>
              </div>
              <span className="font-mono text-xs px-2.5 py-1 rounded bg-[#EBE7DF] text-[#57534E]">
                INR (₹) / IST
              </span>
            </div>

            <div className="flex items-center justify-between p-4 bg-[#FDFCFB] border border-[#E5E0D8] rounded-[4px]">
              <div>
                <p className="font-semibold text-sm">Inventory Safety Stock Alerting</p>
                <p className="text-[#6B6862] mt-0.5">
                  Automated notifications trigger when available stock drops below threshold (default: 20 units).
                </p>
              </div>
              <span className="font-mono text-xs px-2.5 py-1 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                ENABLED
              </span>
            </div>

            <div className="flex items-center justify-between p-4 bg-[#FDFCFB] border border-[#E5E0D8] rounded-[4px]">
              <div>
                <p className="font-semibold text-sm">Synthetic Database Environment</p>
                <p className="text-[#6B6862] mt-0.5">
                  Direct connection to PostgreSQL 19 local cluster (port 5433). Real ACID transactions enabled.
                </p>
              </div>
              <span className="font-mono text-xs px-2.5 py-1 rounded bg-[#EBE7DF] text-[#7A1C30] font-semibold">
                POSTGRESQL 19
              </span>
            </div>
          </div>
        </div>
      </div>
    </WorkerShell>
  );
}
