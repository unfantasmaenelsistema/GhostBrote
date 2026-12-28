import React from 'react';
import { THREAT_COLORS, THREAT_META } from '../game/data';
import { THREAT_INTEL } from '../game/education';
import { ThreatColor } from '../game/types';
import { AlertCircle, BookOpen, ShieldCheck, X } from 'lucide-react';

interface ThreatIntelModalProps {
  activeColor: ThreatColor;
  onSelectColor: (color: ThreatColor) => void;
  onClose: () => void;
}

export const ThreatIntelModal: React.FC<ThreatIntelModalProps> = ({
  activeColor,
  onSelectColor,
  onClose,
}) => {
  const intel = THREAT_INTEL[activeColor];
  const meta = THREAT_META[activeColor];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040812]/85 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="intel-title"
        className="w-full max-w-2xl rounded-xl border border-[#243857] bg-[#0a1220] p-5 shadow-2xl max-h-[90vh] overflow-y-auto soc-scroll"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#1a2942] pb-3">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 shrink-0" style={{ color: meta.hex }} />
            <div>
              <h2 id="intel-title" className="font-display text-2xl font-bold text-slate-100 leading-none">
                Ficha Táctica — {intel.title}
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Marco de referencia MITRE ATT&amp;CK · Fase NIST CSF: <strong className="text-slate-200">{intel.nistPhase}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ficha táctica"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Threat Tabs */}
        <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {THREAT_COLORS.map((col) => {
            const m = THREAT_META[col];
            const selected = col === activeColor;
            return (
              <button
                key={col}
                type="button"
                onClick={() => onSelectColor(col)}
                className={`flex items-center justify-center gap-1.5 rounded border px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  selected ? 'text-slate-50' : 'border-[#1f304d] bg-[#070d18] text-slate-400 hover:text-slate-200'
                }`}
                style={
                  selected
                    ? { borderColor: m.hex, backgroundColor: m.bgSoft }
                    : undefined
                }
              >
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: m.hex }}
                />
                <span className="truncate">{m.threatName}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 space-y-3 text-xs">
          <div className="rounded border border-[#1a2942] bg-[#070d18] p-3">
            <div className="text-[10px] font-mono text-slate-400">VECTOR DE ENTRADA</div>
            <p className="mt-1 text-slate-200 leading-relaxed">{intel.vector}</p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {intel.mitreTechniques.map((t) => (
                <span
                  key={t.id}
                  className="font-mono text-[10px] rounded border border-[#243857] bg-[#0d1729] px-2 py-0.5 text-sky-200"
                >
                  {t.id} · {t.name}
                </span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded border border-[#1a2942] bg-[#070d18] p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300 mb-1.5">
                <AlertCircle className="h-3.5 w-3.5" />
                Indicadores de compromiso (IoC)
              </div>
              <ul className="space-y-1.5 text-slate-300 list-disc pl-4 leading-snug">
                {intel.symptoms.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ul>
            </div>

            <div className="rounded border border-[#1a2942] bg-[#070d18] p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300 mb-1.5">
                <ShieldCheck className="h-3.5 w-3.5" />
                Controles de mitigación reales
              </div>
              <ul className="space-y-1.5 text-slate-300 list-disc pl-4 leading-snug">
                {intel.mitigations.map((m, idx) => (
                  <li key={idx}>{m}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded border border-[#243857] bg-[#0c1628] px-3 py-2 text-[11px] text-slate-300">
            <strong className="text-slate-100">Caso histórico de referencia:</strong> {intel.realWorldExample}
          </div>
        </div>
      </div>
    </div>
  );
};
