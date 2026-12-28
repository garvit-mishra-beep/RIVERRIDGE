'use client';

import React from 'react';
import Link from 'next/link';
import { WorkerShell } from './WorkerShell';
import { ArrowLeft, Clock, ShieldAlert, Layers } from 'lucide-react';

interface ModuleUnavailableProps {
  title: string;
  moduleKey: string;
  plannedPhase: number;
  phaseName: string;
  description: string;
  keyFeatures: string[];
}

export function ModuleUnavailable({
  title,
  moduleKey,
  plannedPhase,
  phaseName,
  description,
  keyFeatures,
}: ModuleUnavailableProps) {
  return (
    <WorkerShell pageTitle={title} pageSubtitle={`Module scheduled for Phase ${plannedPhase.toString().padStart(2, '0')}`}>
      <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
        {/* Navigation Breadcrumb / Back button */}
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-[#6B6862] hover:text-[#7A1C30] transition-colors"
          >
            <ArrowLeft size={14} /> Back to Operations Overview
          </Link>
        </div>

        {/* Phase Boundary Card */}
        <div className="bg-white border border-[#E5E0D8] rounded-[4px] p-6 sm:p-8 space-y-6 shadow-none">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E5E0D8]">
            <div>
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-[#EBE7DF] border border-[#D5CFBF] text-[11px] font-mono text-[#57534E] mb-3">
                <Clock size={12} className="text-[#7A1C30]" />
                <span>PLANNED IN PHASE {plannedPhase.toString().padStart(2, '0')}</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl text-[#141414] font-normal tracking-tight">
                {title}
              </h2>
              <p className="text-xs text-[#6B6862] mt-1 font-mono uppercase tracking-wider">
                {phaseName}
              </p>
            </div>

            <div className="text-right sm:text-right">
              <span className="text-[10px] font-mono px-2 py-1 rounded bg-[#F8FAFC] border border-[#CBD5E1] text-[#475569] block">
                MODULE ID: {moduleKey.toUpperCase()}
              </span>
            </div>
          </div>

          {/* Architectural Description */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#141414]">
              Architectural Scope & Boundaries
            </h3>
            <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
              {description}
            </p>
          </div>

          {/* Planned Deliverables */}
          <div className="space-y-3 pt-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#141414]">
              Planned Phase Capabilities
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {keyFeatures.map((feature, idx) => (
                <div
                  key={idx}
                  className="p-3 bg-[#FDFCFB] border border-[#E5E0D8] rounded-[4px] flex items-start gap-2.5 text-xs text-[#141414]"
                >
                  <Layers size={14} className="text-[#7A1C30] shrink-0 mt-0.5" />
                  <span>{feature}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Strict Phase Governance Notice */}
          <div className="p-4 bg-[#F5F2ED] border border-[#E5E0D8] rounded-[4px] flex items-start gap-3 text-xs text-[#57534E]">
            <ShieldAlert size={16} className="text-[#7A1C30] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#141414]">
                Strict Phase Boundary Enforced
              </p>
              <p className="mt-0.5 leading-relaxed">
                As mandated by AGENTS.md § 1 (Core Operating Principles), premature business logic, database migrations, or operational mutations outside Phase 08 are strictly prohibited. This module will be activated during its designated phase.
              </p>
            </div>
          </div>

          {/* Return Action */}
          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#141414] hover:bg-[#202020] text-white text-xs font-medium rounded-[4px] transition-colors"
            >
              Return to Live Operations Overview
            </Link>
          </div>
        </div>
      </div>
    </WorkerShell>
  );
}
