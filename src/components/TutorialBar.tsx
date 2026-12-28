import React from 'react';
import { TUTORIAL_STEPS } from '../game/education';
import { ChevronLeft, ChevronRight, GraduationCap, X } from 'lucide-react';

interface TutorialBarProps {
  stepIndex: number;
  onChangeStep: (nextIndex: number) => void;
  onClose: () => void;
}

export const TutorialBar: React.FC<TutorialBarProps> = ({
  stepIndex,
  onChangeStep,
  onClose,
}) => {
  const safeIdx = Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, stepIndex));
  const step = TUTORIAL_STEPS[safeIdx];

  return (
    <div
      role="region"
      aria-label="Tutorial guiado"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-lg border border-sky-500/60 bg-[#0b192e] px-3 py-2 text-xs"
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <GraduationCap className="h-4 w-4 text-sky-300 shrink-0 mt-0.5" />
        <div className="min-w-0">
          <div className="font-semibold text-sky-100">{step.title}</div>
          <p className="mt-0.5 text-[11px] leading-snug text-slate-300">
            {step.body} <span className="text-sky-200/90">{step.tip}</span>
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0 self-end sm:self-center">
        <button
          type="button"
          disabled={safeIdx === 0}
          onClick={() => onChangeStep(safeIdx - 1)}
          aria-label="Paso anterior del tutorial"
          className="rounded border border-[#294369] bg-[#0a1426] p-1 text-slate-200 hover:border-sky-400 disabled:opacity-35 cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            if (safeIdx < TUTORIAL_STEPS.length - 1) onChangeStep(safeIdx + 1);
            else onClose();
          }}
          className="flex items-center gap-1 rounded bg-sky-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-sky-400 cursor-pointer whitespace-nowrap"
        >
          {safeIdx < TUTORIAL_STEPS.length - 1 ? (
            <>
              Siguiente
              <ChevronRight className="h-3 w-3" />
            </>
          ) : (
            'Finalizar'
          )}
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar tutorial guiado"
          className="rounded p-1 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
