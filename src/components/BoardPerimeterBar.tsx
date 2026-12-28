import React from 'react';
import {
  MAX_OUTBREAKS,
  PROPAGATION_RATES,
  THREAT_COLORS,
  THREAT_META,
} from '../game/data';
import { getPropagationRate, getSocCities } from '../game/engine';
import { GameState, ThreatColor } from '../game/types';
import { CheckCircle2, Layers, ShieldAlert, ShieldCheck, Zap } from 'lucide-react';

interface BoardPerimeterBarProps {
  state: GameState;
  onOpenDiscard: () => void;
  onOpenThreatIntel: (color: ThreatColor) => void;
}

export const BoardPerimeterBar: React.FC<BoardPerimeterBarProps> = ({
  state,
  onOpenDiscard,
  onOpenThreatIntel,
}) => {
  const rate = getPropagationRate(state);
  const socCount = getSocCities(state).length;

  return (
    <div className="grid grid-cols-1 gap-2 rounded-lg border border-[#1a2942] bg-[#0b1322] p-2.5 lg:grid-cols-[1.08fr_0.92fr_1.95fr_0.95fr] lg:items-center">
      {/* Outbreaks Track (0..8) */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="flex items-center gap-1 font-medium text-slate-300">
            <Zap className="h-3.5 w-3.5 text-rose-400" />
            Brotes
          </span>
          <span className="font-mono tabular-nums font-semibold text-rose-300">
            {state.outbreaks}/{MAX_OUTBREAKS}
          </span>
        </div>
        <div className="flex items-center gap-1" role="meter" aria-label={`Brotes ${state.outbreaks} de 8`} aria-valuemin={0} aria-valuemax={8} aria-valuenow={state.outbreaks}>
          {Array.from({ length: MAX_OUTBREAKS + 1 }).map((_, idx) => {
            const active = idx === state.outbreaks;
            const passed = idx < state.outbreaks;
            const isMax = idx === MAX_OUTBREAKS;
            return (
              <div
                key={idx}
                className={`flex h-5 flex-1 items-center justify-center rounded-sm border font-mono text-[10px] tabular-nums transition-colors ${
                  active
                    ? isMax
                      ? 'border-rose-400 bg-rose-600 font-bold text-white'
                      : 'border-amber-300 bg-amber-500 font-bold text-slate-950'
                    : passed
                    ? 'border-rose-900/70 bg-rose-950/60 text-rose-300/70'
                    : isMax
                    ? 'border-rose-900/80 bg-[#150e17] text-rose-400'
                    : 'border-[#1e2d45] bg-[#070d18] text-slate-500'
                }`}
              >
                {idx}
              </div>
            );
          })}
        </div>
      </div>

      {/* Propagation Rate Track (2,2,2,3,3,4,4) */}
      <div className="flex flex-col gap-1 lg:border-l lg:border-[#1a2942] lg:pl-3">
        <div className="flex items-center justify-between text-[11px]">
          <span className="flex items-center gap-1 font-medium text-slate-300">
            <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
            Propagación
          </span>
          <span className="font-mono tabular-nums font-semibold text-amber-300">
            {rate} / turno
          </span>
        </div>
        <div className="flex items-center gap-1" role="meter" aria-label={`Velocidad de propagación ${rate}`} aria-valuemin={0} aria-valuemax={6} aria-valuenow={state.rateIndex}>
          {PROPAGATION_RATES.map((val, idx) => {
            const active = idx === state.rateIndex;
            const passed = idx < state.rateIndex;
            return (
              <div
                key={idx}
                className={`flex h-5 flex-1 items-center justify-center rounded-sm border font-mono text-[10px] tabular-nums transition-colors ${
                  active
                    ? 'border-sky-300 bg-sky-500 font-bold text-slate-950'
                    : passed
                    ? 'border-amber-900/60 bg-amber-950/40 text-amber-400/70'
                    : 'border-[#1e2d45] bg-[#070d18] text-slate-400'
                }`}
              >
                {val}
              </div>
            );
          })}
        </div>
      </div>

      {/* 4 Patches + Cube Reserve (24 each) — clickable for MITRE ATT&CK / NIST Intel */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 lg:border-l lg:border-[#1a2942] lg:pl-3">
        {THREAT_COLORS.map((col) => {
          const meta = THREAT_META[col];
          const status = state.patches[col];
          const reserve = state.cubeReserve[col];
          const isLow = reserve <= 6;
          return (
            <button
              key={col}
              type="button"
              onClick={() => onOpenThreatIntel(col)}
              title={`Ver ficha táctica MITRE ATT&CK / NIST de ${meta.threatName}`}
              aria-label={`Ver ficha táctica de ${meta.threatName} (${reserve} de 24 cubos disponibles)`}
              className="flex flex-col justify-between rounded border px-2 py-1 text-left transition-colors hover:brightness-125 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sky-400 cursor-pointer"
              style={{
                borderColor: status !== 'undiscovered' ? meta.hex : '#1e2d45',
                backgroundColor: status !== 'undiscovered' ? meta.bgSoft : '#070d18',
              }}
            >
              <div className="flex w-full items-center justify-between gap-1 text-[10px]">
                <span className="font-semibold whitespace-nowrap" style={{ color: meta.hex }}>
                  {meta.shortLabel}
                </span>
                <span className={`font-mono tabular-nums whitespace-nowrap ${isLow ? 'text-rose-400 font-bold' : 'text-slate-300'}`}>
                  {reserve}/24
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-1 text-[10px] font-medium">
                {status === 'eradicated' ? (
                  <span className="flex items-center gap-0.5 text-emerald-300">
                    <CheckCircle2 className="h-3 w-3 shrink-0" />
                    Erradic.
                  </span>
                ) : status === 'patched' ? (
                  <span className="flex items-center gap-0.5 text-sky-200">
                    <ShieldCheck className="h-3 w-3 shrink-0" />
                    Parcheado
                  </span>
                ) : (
                  <span className="text-slate-400 truncate">Sin parche</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Decks & SOC Reserve */}
      <div className="flex items-center justify-between gap-2 lg:border-l lg:border-[#1a2942] lg:pl-3 text-[11px]">
        <div className="flex flex-col gap-0.5 font-mono tabular-nums">
          <span className="text-slate-400">
            Mazo <strong className="text-slate-100">{state.playerDeck.length}</strong>
          </span>
          <span className="text-slate-400">
            SOC <strong className="text-sky-300">{socCount}/6</strong>
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenDiscard}
          className="flex flex-col items-end rounded border border-[#243857] bg-[#0f1a2e] px-2 py-1 text-right hover:border-sky-400/60 transition-colors cursor-pointer"
          aria-label={`Ver descarte de infección (${state.infectionDiscard.length} cartas)`}
        >
          <span className="flex items-center gap-1 text-[10px] text-slate-300 whitespace-nowrap">
            <Layers className="h-3 w-3 text-sky-300" />
            Infección
          </span>
          <span className="font-mono text-[10px] tabular-nums text-slate-400">
            {state.infectionDeck.length} / <span className="text-amber-300">{state.infectionDiscard.length} desc.</span>
          </span>
        </button>
      </div>
    </div>
  );
};
