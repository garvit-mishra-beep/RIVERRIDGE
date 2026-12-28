import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { Ruler } from 'lucide-react';
import { StorefrontLayout } from '@/components/StorefrontLayout';
import { getSizeGuides } from '@/lib/api';

export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Sartorial Size Guide — RIVERRIDGE Menswear',
  description: 'Detailed measurement charts and measuring advice for RIVERRIDGE shirts, trousers, and t-shirts.',
};

export default async function SizeGuidePage() {
  const sizeGuides = await getSizeGuides();

  return (
    <StorefrontLayout>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-10 sm:py-16">
        <div className="flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-[#6B6862] mb-6">
          <Link href="/" className="hover:text-[#7A1C30] transition-colors">
            Home
          </Link>
          <span>/</span>
          <span className="text-[#141414] font-semibold">Sartorial Size Guide</span>
        </div>

        {/* Page Header */}
        <div className="max-w-3xl mb-12">
          <div className="flex items-center gap-2 mb-2">
            <Ruler size={16} className="text-[#7A1C30]" />
            <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#7A1C30] font-semibold">
              Fit & Proportions
            </span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-[#141414] font-normal tracking-tight leading-tight mb-4">
            Master Size Guide
          </h1>
          <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
            All garments are calibrated to classical tailoring proportions. All measurements shown below are in inches and represent the garment laid flat.
          </p>
        </div>

        {/* Size Guide Sections */}
        <div className="space-y-16 pb-16 border-b border-[#E5E0D8]">
          {sizeGuides.map((guide) => {
            const measurements = guide.measurements || [];
            const columns = measurements.length > 0 ? Object.keys(measurements[0]) : [];

            return (
              <div key={guide.id} className="border border-[#CBD5E1] bg-white p-6 sm:p-8">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#E5E0D8] mb-6">
                  <h3 className="font-serif text-2xl text-[#141414]">
                    {guide.name}
                  </h3>
                  <span className="text-xs font-mono uppercase text-[#7A1C30]">
                    Units: {guide.unit}
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#141414] bg-[#F5F2ED]">
                        {columns.map((col) => (
                          <th
                            key={col}
                            className="py-3 px-4 uppercase font-mono tracking-wider font-semibold text-[#141414]"
                          >
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E0D8]">
                      {measurements.map((row, idx) => (
                        <tr key={idx} className="hover:bg-[#F5F2ED]/50 transition-colors">
                          {columns.map((col) => (
                            <td key={col} className="py-3 px-4 font-mono text-[#2B2927]">
                              {row[col] ?? '—'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>

        {/* Measurement Guidance */}
        <div className="pt-16 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="border border-[#E5E0D8] bg-[#F7F4EE] p-6 space-y-3">
            <h4 className="font-serif text-lg text-[#141414]">How to Measure Chest</h4>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Wrap a flexible tape measure horizontally under your arms at the widest part of your chest. Keep tape comfortably snug but not tight.
            </p>
          </div>

          <div className="border border-[#E5E0D8] bg-[#F7F4EE] p-6 space-y-3">
            <h4 className="font-serif text-lg text-[#141414]">How to Measure Collar</h4>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Measure around the lower part of your neck where your shirt collar naturally sits. Insert your index finger behind the tape for breathing ease.
            </p>
          </div>

          <div className="border border-[#E5E0D8] bg-[#F7F4EE] p-6 space-y-3">
            <h4 className="font-serif text-lg text-[#141414]">How to Measure Waist</h4>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Measure horizontally around your natural waistline, approximately 1 inch below your navel, where you prefer your trouser waistband to rest.
            </p>
          </div>
        </div>
      </div>
    </StorefrontLayout>
  );
}
