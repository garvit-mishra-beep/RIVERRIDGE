'use client';

import React, { useEffect } from 'react';
import { X, Ruler } from 'lucide-react';
import type { PublicSizeGuide } from '@riverridge/shared-types';

interface SizeGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  sizeGuide?: PublicSizeGuide | null;
  categoryName: string;
}

export function SizeGuideModal({
  isOpen,
  onClose,
  sizeGuide,
  categoryName,
}: SizeGuideModalProps) {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const measurements = sizeGuide?.measurements || [];
  const unit = sizeGuide?.unit || 'inches';

  // Extract columns dynamically from the first measurement object
  const columns = measurements.length > 0
    ? Object.keys(measurements[0])
    : ['Size', 'Chest', 'Waist', 'Length'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Dialog Content */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="size-guide-title"
        className="relative bg-[#F5F2ED] text-[#141414] border border-[#CBD5E1] shadow-2xl max-w-2xl w-full p-6 sm:p-8 z-10 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between pb-4 border-b border-[#E5E0D8]">
          <div className="flex items-center gap-2.5">
            <Ruler size={18} className="text-[#7A1C30]" />
            <div>
              <h3 id="size-guide-title" className="font-serif text-xl sm:text-2xl font-normal">
                Sartorial Size Guide
              </h3>
              <p className="text-xs text-[#6B6862] font-sans mt-0.5">
                {categoryName} · All measurements in {unit} (garment laid flat)
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Size Guide"
            onClick={onClose}
            className="p-1.5 text-[#141414] hover:text-[#7A1C30] transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Measurement Table */}
        <div className="mt-6 overflow-x-auto">
          {measurements.length > 0 ? (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#141414] bg-[#EFE9DF]">
                  {columns.map((col) => (
                    <th
                      key={col}
                      className="py-2.5 px-3 uppercase font-mono tracking-wider font-semibold text-[#141414]"
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0D8]">
                {measurements.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#EAE4D8]/50 transition-colors">
                    {columns.map((col) => (
                      <td key={col} className="py-2.5 px-3 font-mono text-[#2B2927]">
                        {row[col] ?? '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-xs text-[#6B6862] py-4">
              Detailed measurements for {categoryName} are calibrated to standard UK/European tailoring proportions.
            </p>
          )}
        </div>

        {/* Measuring Guide Instructions */}
        <div className="mt-8 pt-6 border-t border-[#E5E0D8] space-y-3 bg-[#EFE9DF] p-4 text-xs">
          <h4 className="font-mono uppercase tracking-wider text-[#141414] font-semibold">
            How to Measure For an Exact Fit
          </h4>
          <ul className="space-y-1.5 text-[#57534E] list-disc list-inside">
            <li><strong className="text-[#141414]">Chest / Torso:</strong> Measure horizontally around the fullest part of the chest under the armpits.</li>
            <li><strong className="text-[#141414]">Collar:</strong> Measure around the base of the neck, inserting one finger for comfortable ease.</li>
            <li><strong className="text-[#141414]">Waist:</strong> Measure around the natural waistline where trousers typically sit.</li>
            <li><strong className="text-[#141414]">Sartorial Ease:</strong> Tailored fits provide 2–3 inches of ease; relaxed cuts provide 4 inches.</li>
          </ul>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 bg-[#141414] text-white text-xs font-mono uppercase tracking-wider hover:bg-[#7A1C30] transition-colors cursor-pointer"
          >
            Close Guide
          </button>
        </div>
      </div>
    </div>
  );
}
