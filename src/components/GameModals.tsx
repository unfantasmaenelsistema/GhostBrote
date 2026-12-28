import React, { useState } from 'react';
import {
  CITY_MAP,
  MAX_OUTBREAKS,
  ROLES,
  THREAT_COLORS,
  THREAT_META,
} from '../game/data';
import {
  generatePostMortemTips,
  pickQuizForColor,
  SCENARIO_MAP,
  THREAT_INTEL,
} from '../game/education';
import { getActivePlayer, getPatchCardRequirement } from '../game/engine';
import { CityId, GameState, PlayerCard, ThreatColor } from '../game/types';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Layers,
  ShieldCheck,
  Skull,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';

interface EpidemicModalProps {
  state: GameState;
  onAdvanceStep: () => void;
  onPlayForensic?: () => void;
}

export const EpidemicModal: React.FC<EpidemicModalProps> = ({
  state,
  onAdvanceStep,
  onPlayForensic,
}) => {
  const epi = state.pendingEpidemic;
  if (!epi) return null;

  const hasForensicAvailable = state.players.some((p) =>
    p.hand.some((c) => c.kind === 'event' && c.eventType === 'forensic_isolation')
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#04060c]/85 p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="epidemic-title"
        className="w-full max-w-md rounded-xl border border-rose-500/80 bg-[#120b12] p-5 shadow-2xl"
      >
        <div className="flex items-center gap-3 text-rose-400">
          <AlertTriangle className="h-7 w-7 shrink-0 animate-outbreak-flash" />
          <div>
            <h2 id="epidemic-title" className="font-display text-2xl font-bold tracking-wide text-rose-100">
              ZERO-DAY CRÍTICO
            </h2>
            <p className="text-xs text-rose-300/90">Protocolo oficial de epidemia (3 pasos)</p>
          </div>
        </div>

        <div className="mt-4 space-y-2.5 text-xs">
          <div
            className={`rounded border p-2.5 ${
              epi.step === 1
                ? 'border-amber-400 bg-amber-950/35 text-amber-100'
                : 'border-emerald-500/40 bg-emerald-950/20 text-emerald-200'
            }`}
          >
            <div className="font-semibold">1. Acelerar Propagación</div>
            <div className="mt-0.5 text-[11px] opacity-90">
              {epi.step === 1
                ? 'Aumenta 1 paso el indicador de Velocidad de Propagación.'
                : `Velocidad elevada a ${epi.newRate} carta(s) por turno.`}
            </div>
          </div>

          <div
            className={`rounded border p-2.5 ${
              epi.step === 2
                ? 'border-amber-400 bg-amber-950/35 text-amber-100'
                : epi.step > 2
                ? 'border-emerald-500/40 bg-emerald-950/20 text-emerald-200'
                : 'border-[#2b202d] bg-[#0b070c] text-slate-400'
            }`}
          >
            <div className="font-semibold">2. Infección Profunda (carta inferior)</div>
            <div className="mt-0.5 text-[11px] opacity-90">
              {epi.step < 2 && 'Roba la carta inferior del mazo de infección y coloca 3 cubos.'}
              {epi.step === 2 && 'Pulsa para revelar la carta inferior y aplicar 3 cubos (o brote).'}
              {epi.step > 2 && epi.infectedCityId && (
                <span>
                  {CITY_MAP[epi.infectedCityId].name} ({THREAT_META[epi.infectedColor!].label}):{' '}
                  {epi.eradicated
                    ? 'amenaza erradicada.'
                    : epi.blockedByQuarantine
                    ? 'bloqueado por Cuarentena.'
                    : `${epi.cubesPlaced} cubo(s) colocados${
                        epi.outbreaksTriggered && epi.outbreaksTriggered.length > 0
                          ? ` y ${epi.outbreaksTriggered.length} brote(s)!`
                          : '.'
                      }`}
                </span>
              )}
            </div>
          </div>

          <div
            className={`rounded border p-2.5 ${
              epi.step === 3
                ? 'border-amber-400 bg-amber-950/35 text-amber-100'
                : 'border-[#2b202d] bg-[#0b070c] text-slate-400'
            }`}
          >
            <div className="font-semibold">3. Intensificar</div>
            <div className="mt-0.5 text-[11px] opacity-90">
              Baraja las {state.infectionDiscard.length} cartas del descarte de infección y colócalas ENCIMA del mazo.
            </div>
          </div>

          {epi.step === 3 && epi.infectedColor && (
            <div className="rounded border border-sky-500/40 bg-[#0b1526] p-2.5 text-[11px] text-slate-300">
              <div className="flex items-center gap-1.5 font-semibold text-sky-200 mb-1">
                <BookOpen className="h-3.5 w-3.5 shrink-0" />
                <span>Inteligencia MITRE · {THREAT_INTEL[epi.infectedColor].mitreTechniques[0].id}</span>
              </div>
              <p className="leading-snug">{THREAT_INTEL[epi.infectedColor].mitigations[0]}</p>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-2">
          {epi.step === 3 && hasForensicAvailable && onPlayForensic && (
            <button
              type="button"
              onClick={onPlayForensic}
              className="flex w-full items-center justify-center gap-1.5 rounded border border-purple-400/70 bg-purple-950/50 px-3 py-2 text-xs font-semibold text-purple-100 hover:bg-purple-900/60 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Jugar Aislamiento Forense antes de barajar
            </button>
          )}
          <button
            type="button"
            onClick={onAdvanceStep}
            className="w-full rounded bg-rose-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-400 transition-colors cursor-pointer"
          >
            {epi.step === 1
              ? 'Ejecutar Paso 1 (Subir velocidad)'
              : epi.step === 2
              ? 'Ejecutar Paso 2 (Robar carta inferior)'
              : 'Ejecutar Paso 3 (Barajar descarte encima)'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface PredictiveAnalysisModalProps {
  state: GameState;
  onCommit: (reordered: CityId[]) => void;
  onCancel: () => void;
}

export const PredictiveAnalysisModal: React.FC<PredictiveAnalysisModalProps> = ({
  state,
  onCommit,
  onCancel,
}) => {
  const pending = state.pendingPredictiveAnalysis;
  const [order, setOrder] = useState<CityId[]>(pending ? pending.topCards : []);
  if (!pending) return null;

  const move = (idx: number, delta: number) => {
    const target = idx + delta;
    if (target < 0 || target >= order.length) return;
    setOrder((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040812]/85 p-4">
      <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-xl border border-purple-500/70 bg-[#0b1121] p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-purple-100">Análisis Predictivo</h2>
            <p className="text-xs text-slate-400">Ordena las próximas {order.length} cartas (arriba = se roba primero)</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancelar"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-1.5">
          {order.map((cid, idx) => {
            const c = CITY_MAP[cid];
            const meta = THREAT_META[c.color];
            return (
              <div
                key={cid}
                className="flex items-center justify-between gap-2 rounded border border-[#223452] bg-[#070d18] px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-slate-500 w-4">{idx + 1}.</span>
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: meta.hex }} />
                  <span className="font-medium text-slate-100">{c.name}</span>
                  <span className="text-[10px] text-slate-400">({meta.threatName})</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => move(idx, -1)}
                    aria-label={`Subir ${c.name}`}
                    className="rounded border border-[#243857] p-1 text-slate-300 hover:border-sky-400 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === order.length - 1}
                    onClick={() => move(idx, 1)}
                    aria-label={`Bajar ${c.name}`}
                    className="rounded border border-[#243857] p-1 text-slate-300 hover:border-sky-400 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onCommit(order)}
          className="mt-4 w-full rounded bg-purple-500 px-4 py-2 text-xs font-bold text-white hover:bg-purple-400 transition-colors cursor-pointer"
        >
          Confirmar nuevo orden
        </button>
      </div>
    </div>
  );
};

interface ForensicModalProps {
  state: GameState;
  onSelectCity: (cityId: CityId) => void;
  onCancel: () => void;
}

export const ForensicModal: React.FC<ForensicModalProps> = ({
  state,
  onSelectCity,
  onCancel,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040812]/85 p-4">
      <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-xl border border-purple-500/70 bg-[#0b1121] p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-purple-100">Aislamiento Forense</h2>
            <p className="text-xs text-slate-400">Retira definitivamente 1 carta del descarte de infección</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancelar"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="soc-scroll mt-4 max-h-64 overflow-y-auto grid grid-cols-2 gap-1.5">
          {state.infectionDiscard.length === 0 ? (
            <div className="col-span-2 text-xs text-slate-400 py-4 text-center">
              No hay cartas en el descarte de infección.
            </div>
          ) : (
            state.infectionDiscard.map((cid, i) => {
              const c = CITY_MAP[cid];
              return (
                <button
                  key={`${cid}-${i}`}
                  type="button"
                  onClick={() => onSelectCity(cid)}
                  className="flex items-center gap-2 rounded border border-[#243857] bg-[#070d18] px-2.5 py-2 text-left text-xs text-slate-100 hover:border-purple-400 hover:bg-purple-950/30 cursor-pointer"
                >
                  <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ backgroundColor: THREAT_META[c.color].hex }} />
                  <span className="truncate">{c.name}</span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

interface PatchSelectModalProps {
  state: GameState;
  color: ThreatColor;
  onConfirm: (selectedIds: string[], quizOutcome?: 'correct' | 'wrong') => void;
  onCancel: () => void;
}

export const PatchSelectModal: React.FC<PatchSelectModalProps> = ({
  state,
  color,
  onConfirm,
  onCancel,
}) => {
  const actor = getActivePlayer(state);
  const req = getPatchCardRequirement(actor);
  const matching = actor.hand.filter(
    (c): c is Extract<PlayerCard, { kind: 'city' }> => c.kind === 'city' && c.color === color
  );
  const [selected, setSelected] = useState<string[]>(matching.slice(0, req).map((c) => c.id));
  const [step, setStep] = useState<'cards' | 'quiz'>('cards');
  const [chosenOpt, setChosenOpt] = useState<number | null>(null);

  const quiz = pickQuizForColor(color, state.turnNumber + state.stats.quizTotal);
  const isAnswered = chosenOpt !== null;
  const isCorrect = chosenOpt === quiz.correctIndex;

  const toggle = (id: string) => {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= req) return prev;
      return [...prev, id];
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040812]/85 p-4">
      <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-xl border border-sky-500/70 bg-[#0b1322] p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-100">
              Desarrollar Parche {THREAT_META[color].label}
            </h2>
            <p className="text-xs text-slate-400">
              {step === 'cards'
                ? `Selecciona ${req} cartas para descartar (${selected.length}/${req})`
                : 'Desafío técnico opcional: si aciertas, el Parche no gasta acción (+1)'}
            </p>
          </div>
          <button type="button" onClick={onCancel} aria-label="Cancelar" className="rounded p-1 text-slate-400 hover:text-white cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        {step === 'cards' ? (
          <>
            {matching.length > req && (
              <div className="mt-4 space-y-1.5">
                {matching.map((c) => {
                  const active = selected.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggle(c.id)}
                      className={`flex w-full items-center justify-between rounded border px-3 py-2 text-xs cursor-pointer transition-colors ${
                        active
                          ? 'border-sky-400 bg-sky-950/50 text-sky-100'
                          : 'border-[#1f304d] bg-[#070d18] text-slate-300'
                      }`}
                    >
                      <span>{CITY_MAP[c.cityId].name}</span>
                      {active && <CheckCircle2 className="h-4 w-4 text-sky-300" />}
                    </button>
                  );
                })}
              </div>
            )}

            {matching.length === req && (
              <div className="mt-4 rounded border border-[#1e2f4a] bg-[#070d18] p-3 text-xs text-slate-300">
                Se descartarán:{' '}
                <strong className="text-slate-100">
                  {matching.map((c) => CITY_MAP[c.cityId].name).join(', ')}
                </strong>
                .
              </div>
            )}

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                disabled={selected.length !== req}
                onClick={() => setStep('quiz')}
                className="flex w-full items-center justify-center gap-1.5 rounded bg-sky-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-40 cursor-pointer"
              >
                <GraduationCap className="h-4 w-4" />
                Hacer reto técnico (+1 acción si aciertas)
              </button>
              <button
                type="button"
                disabled={selected.length !== req}
                onClick={() => onConfirm(selected)}
                className="w-full rounded border border-[#2b3f5e] bg-[#0e1829] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-[#17263f] disabled:opacity-40 cursor-pointer"
              >
                Desarrollar directamente sin reto
              </button>
            </div>
          </>
        ) : (
          <div className="mt-4 space-y-3 text-xs">
            <p className="font-medium text-slate-100 leading-relaxed">{quiz.question}</p>
            <div className="space-y-1.5">
              {quiz.options.map((opt, idx) => {
                let cls = 'border-[#243857] bg-[#070d18] text-slate-200 hover:border-sky-400';
                if (isAnswered) {
                  if (idx === quiz.correctIndex) {
                    cls = 'border-emerald-400 bg-emerald-950/45 text-emerald-100';
                  } else if (idx === chosenOpt) {
                    cls = 'border-rose-400 bg-rose-950/45 text-rose-100';
                  } else {
                    cls = 'border-[#1a2942] bg-[#070d18] text-slate-500';
                  }
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={isAnswered}
                    onClick={() => setChosenOpt(idx)}
                    className={`w-full rounded border px-3 py-2 text-left text-xs transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {isAnswered && (
              <div
                className={`rounded border p-2.5 text-[11px] leading-snug ${
                  isCorrect
                    ? 'border-emerald-500/60 bg-emerald-950/30 text-emerald-100'
                    : 'border-amber-500/60 bg-amber-950/30 text-amber-100'
                }`}
              >
                <strong>{isCorrect ? '¡Correcto! Bonus +1 acción obtenido.' : 'Respuesta incorrecta, el Parche se completa igualmente.'}</strong>{' '}
                {quiz.explanation}
              </div>
            )}

            <button
              type="button"
              disabled={!isAnswered}
              onClick={() => onConfirm(selected, isCorrect ? 'correct' : 'wrong')}
              className="w-full rounded bg-sky-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-40 cursor-pointer"
            >
              Desplegar Parche {THREAT_META[color].label}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

interface DiscardViewerModalProps {
  state: GameState;
  onClose: () => void;
}

export const DiscardViewerModal: React.FC<DiscardViewerModalProps> = ({ state, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040812]/85 p-4">
      <div role="dialog" aria-modal="true" className="w-full max-w-2xl rounded-xl border border-[#243857] bg-[#0b1322] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#1a2942] pb-3">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-sky-300" />
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-100">Descarte de Infección</h2>
              <p className="text-xs text-slate-400">
                {state.infectionDiscard.length} en descarte · {state.infectionDeck.length} en mazo ·{' '}
                {state.removedFromGame.length} retiradas definitivamente
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto soc-scroll">
          {THREAT_COLORS.map((col) => {
            const meta = THREAT_META[col];
            const items = state.infectionDiscard.filter((cid) => CITY_MAP[cid].color === col);
            return (
              <div key={col} className="rounded border border-[#1a2942] bg-[#070d18] p-3">
                <div className="flex items-center justify-between text-xs font-semibold" style={{ color: meta.hex }}>
                  <span>{meta.label} · {meta.threatName}</span>
                  <span className="font-mono tabular-nums">{items.length}</span>
                </div>
                {items.length === 0 ? (
                  <p className="mt-2 text-[11px] text-slate-500">Ninguna carta descartada.</p>
                ) : (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {items.map((cid, i) => (
                      <span
                        key={`${cid}-${i}`}
                        className="rounded border border-[#223452] bg-[#0e182a] px-2 py-0.5 text-[11px] text-slate-200"
                      >
                        {CITY_MAP[cid].name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {state.removedFromGame.length > 0 && (
          <div className="mt-3 rounded border border-purple-500/40 bg-purple-950/20 p-2.5 text-xs">
            <span className="font-semibold text-purple-200">Aislamiento Forense (fuera del juego): </span>
            <span className="text-slate-300">
              {state.removedFromGame.map((cid) => CITY_MAP[cid].name).join(', ')}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

interface EndGameModalProps {
  state: GameState;
  onRestart: () => void;
  onReturnToSetup: () => void;
}

export const EndGameModal: React.FC<EndGameModalProps> = ({
  state,
  onRestart,
  onReturnToSetup,
}) => {
  if (state.status === 'playing') return null;
  const isWin = state.status === 'victory';
  const patchesDone = THREAT_COLORS.filter((c) => state.patches[c] !== 'undiscovered').length;

  const reasonText =
    state.defeatReason === 'outbreaks'
      ? `El marcador de Brotes alcanzó ${MAX_OUTBREAKS}/${MAX_OUTBREAKS}.`
      : state.defeatReason === 'cubes'
      ? `Se agotó la reserva de 24 cubos de amenaza ${state.defeatColor ? THREAT_META[state.defeatColor].label : ''}.`
      : 'Se agotó el Mazo de Jugador antes de completar el robo.';

  const scenario = SCENARIO_MAP[state.scenarioId] ?? SCENARIO_MAP.random;
  const tips = generatePostMortemTips(state);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040812]/88 p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        className={`w-full max-w-2xl rounded-xl border p-6 shadow-2xl max-h-[92vh] overflow-y-auto soc-scroll ${
          isWin ? 'border-emerald-400/80 bg-[#08161a]' : 'border-rose-500/80 bg-[#150b10]'
        }`}
      >
        <div className="flex items-center gap-3">
          {isWin ? (
            <Trophy className="h-9 w-9 text-emerald-400 shrink-0" />
          ) : (
            <Skull className="h-9 w-9 text-rose-400 shrink-0" />
          )}
          <div>
            <h2 className={`font-display text-3xl font-bold tracking-wide ${isWin ? 'text-emerald-200' : 'text-rose-200'}`}>
              {isWin ? 'VICTORIA GLOBAL' : 'COLAPSO GLOBAL'}
            </h2>
            <p className="text-xs text-slate-300">
              {isWin ? 'Los 4 Parches han sido desplegados con éxito.' : reasonText} · {scenario.name}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs tabular-nums">
          <div className="rounded border border-white/10 bg-black/25 p-2.5">
            <div className="text-[10px] text-slate-400">Parches</div>
            <div className="font-mono text-lg font-bold text-slate-100">{patchesDone}/4</div>
          </div>
          <div className="rounded border border-white/10 bg-black/25 p-2.5">
            <div className="text-[10px] text-slate-400">Brotes totales</div>
            <div className="font-mono text-lg font-bold text-slate-100">{state.outbreaks}/{MAX_OUTBREAKS}</div>
          </div>
          <div className="rounded border border-white/10 bg-black/25 p-2.5">
            <div className="text-[10px] text-slate-400">Cubos mitigados</div>
            <div className="font-mono text-lg font-bold text-slate-100">{state.stats.cubesMitigated}</div>
          </div>
          <div className="rounded border border-white/10 bg-black/25 p-2.5">
            <div className="text-[10px] text-slate-400">Turnos / Zero-Day</div>
            <div className="font-mono text-lg font-bold text-slate-100">
              {state.turnNumber} · {state.stats.epidemicsResolved}
            </div>
          </div>
        </div>

        {/* Post-Mortem Analytical Report */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded border border-white/10 bg-black/25 p-3">
            <div className="text-[10px] font-mono text-sky-300 mb-1.5">INFORME POST-MORTEM</div>
            <div className="space-y-1 text-slate-300 tabular-nums">
              <div className="flex justify-between">
                <span>Turno más crítico:</span>
                <strong className="text-slate-100">
                  {state.stats.peakOutbreaksInTurn > 0
                    ? `T${state.stats.peakTurn} (${state.stats.peakOutbreaksInTurn} brotes)`
                    : 'Sin brotes'}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Cadena más larga:</span>
                <strong className="text-slate-100">{state.stats.longestOutbreakChain} nodo(s)</strong>
              </div>
              <div className="flex justify-between">
                <span>SOC construidos / Eventos:</span>
                <strong className="text-slate-100">
                  {state.stats.socsBuilt} · {state.stats.eventsPlayed}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Retos técnicos acertados:</span>
                <strong className="text-slate-100">
                  {state.stats.quizTotal > 0 ? `${state.stats.quizCorrect}/${state.stats.quizTotal}` : 'Omitidos'}
                </strong>
              </div>
            </div>
          </div>

          <div className="rounded border border-white/10 bg-black/25 p-3">
            <div className="text-[10px] font-mono text-emerald-300 mb-1.5">EFICIENCIA POR ESPECIALISTA</div>
            <div className="space-y-1 text-slate-300 tabular-nums">
              {state.players.map((p) => {
                const mit = state.stats.mitigationsByRole[p.roleId] ?? 0;
                const pat = state.stats.patchesByRole[p.roleId] ?? 0;
                return (
                  <div key={p.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">
                      {p.name} <span className="text-slate-500">({ROLES[p.roleId].name})</span>
                    </span>
                    <strong className="shrink-0 text-slate-100">
                      {mit} cubos · {pat} p.
                    </strong>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Dynamic Strategic Tips */}
        <div className="mt-3 rounded border border-white/10 bg-black/25 p-3 text-xs">
          <div className="text-[10px] font-mono text-amber-300 mb-1.5">LECCIONES APRENDIDAS</div>
          <ul className="space-y-1 text-slate-300 list-disc pl-4 leading-snug">
            {tips.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
          {state.scenarioId !== 'random' && (
            <p className="mt-2 border-t border-white/10 pt-2 text-[11px] text-sky-200/90 leading-snug">
              <strong>Comparación histórica ({scenario.year}):</strong> {scenario.realResponseComparison}
            </p>
          )}
        </div>

        <div className="mt-5 flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            data-start="true"
            onClick={onRestart}
            className="flex-1 rounded-lg bg-sky-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer"
          >
            Jugar de nuevo
          </button>
          <button
            type="button"
            onClick={onReturnToSetup}
            className="flex-1 rounded-lg border border-[#2b3f5e] bg-[#0b1322] px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-[#132038] transition-colors cursor-pointer"
          >
            Configurar equipo
          </button>
        </div>
      </div>
    </div>
  );
};

interface RulesModalProps {
  onClose: () => void;
  onNewGame: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ onClose, onNewGame }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040812]/85 p-4">
      <div role="dialog" aria-modal="true" className="w-full max-w-lg rounded-xl border border-[#243857] bg-[#0b1322] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#1a2942] pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-sky-400" />
            <h2 className="font-display text-2xl font-bold text-slate-100">Reglas Rápidas — SOC Mundial</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded p-1 text-slate-400 hover:text-white cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-300">
          <p><strong className="text-slate-100">Victoria:</strong> Desarrolla los 4 Parches (Azul, Amarillo, Negro y Rojo). No es necesario erradicar las amenazas.</p>
          <p><strong className="text-slate-100">Derrota:</strong> El marcador de Brotes llega a 8, se agota cualquiera de las 4 reservas de 24 cubos o se termina el Mazo de Jugador al robar.</p>
          <p><strong className="text-slate-100">Fase 1 (4 acciones):</strong> Haz clic en nodos adyacentes iluminados para moverte. Usa los botones laterales para Mitigar, Construir SOC, Enlace SOC, Compartir Inteligencia o Desarrollar Parche. Desde las cartas en mano puedes hacer Salto Directo (Ir) o Chárter.</p>
          <p><strong className="text-slate-100">Fase 2 (Robar 2 cartas):</strong> Límite de mano de 7 cartas. Si aparece una carta Zero-Day Crítico se ejecuta en 3 pasos oficiales: subir velocidad, infectar carta inferior con 3 cubos y barajar el descarte encima del mazo.</p>
          <p><strong className="text-slate-100">Fase 3 (Propagación):</strong> Revela cartas de infección según la velocidad. Un 4º cubo del mismo color provoca un brote en cadena hacia nodos adyacentes.</p>
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onNewGame}
            className="rounded border border-[#2b3f5e] px-3 py-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
          >
            Nueva operación
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded bg-sky-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400 cursor-pointer"
          >
            Continuar
          </button>
        </div>
      </div>
    </div>
  );
};
