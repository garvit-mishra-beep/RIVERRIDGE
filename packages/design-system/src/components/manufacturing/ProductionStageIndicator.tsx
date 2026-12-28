import React from 'react';
import { Check } from 'lucide-react';

export const MES_STAGES = [
  'CUTTING',
  'SEWING',
  'WASHING',
  'FINISHING',
  'QUALITY_CONTROL',
  'PACKAGING',
] as const;

export type MesStage = typeof MES_STAGES[number];

export interface ProductionStageIndicatorProps {
  currentStage: MesStage;
  completedStages?: MesStage[];
  className?: string;
}

export const ProductionStageIndicator: React.FC<ProductionStageIndicatorProps> = ({
  currentStage,
  completedStages = [],
  className = '',
}) => {
  const currentIndex = MES_STAGES.indexOf(currentStage);

  return (
    <div className={`w-full flex items-center justify-between overflow-x-auto py-2 select-none ${className}`}>
      {MES_STAGES.map((stage, idx) => {
        const isCompleted = completedStages.includes(stage) || idx < currentIndex;
        const isCurrent = stage === currentStage;

        return (
          <React.Fragment key={stage}>
            {/* Step Node */}
            <div className="flex flex-col items-center gap-1.5 shrink-0">
              <div 
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold transition-colors ${
                  isCurrent 
                    ? 'bg-[#7A1C30] text-white ring-2 ring-[#7A1C30] ring-offset-2' 
                    : isCompleted 
                    ? 'bg-[#2D5A27] text-white' 
                    : 'bg-[#F1F5F9] text-[#64748B] border border-[#CBD5E1]'
                }`}
              >
                {isCompleted ? <Check size={12} strokeWidth={3} /> : idx + 1}
              </div>

              <span className={`text-[10px] tracking-wider uppercase font-medium ${
                isCurrent ? 'text-[#7A1C30] font-bold' : isCompleted ? 'text-[#0F172A]' : 'text-[#94A3B8]'
              }`}>
                {stage.replace('_', ' ')}
              </span>
            </div>

            {/* Connector Line */}
            {idx < MES_STAGES.length - 1 && (
              <div className={`flex-1 h-0.5 mx-2 min-w-4 transition-colors ${
                idx < currentIndex ? 'bg-[#2D5A27]' : 'bg-[#CBD5E1]'
              }`} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};
