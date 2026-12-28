import React, { useState } from 'react';
import { DIFFICULTY_EPIDEMICS, ROLE_LIST, ROLES, THREAT_META } from '../game/data';
import { HISTORICAL_SCENARIOS, ScenarioId } from '../game/education';
import { Difficulty, GameConfig, RoleId } from '../game/types';
import { Cpu, GraduationCap, History, Play, RotateCcw, Shield, User } from 'lucide-react';

interface SetupModalProps {
  hasSavedGame: boolean;
  onContinue: () => void;
  onStartNew: (config: GameConfig) => void;
}

const DEFAULT_NAMES = ['Elena', 'Marcos', 'Sofía', 'Diego'];
const DEFAULT_ROLES: RoleId[] = [
  'patch_analyst',
  'csirt',
  'network_architect',
  'quarantine',
];

export const SetupModal: React.FC<SetupModalProps> = ({
  hasSavedGame,
  onContinue,
  onStartNew,
}) => {
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(2);
  const [difficulty, setDifficulty] = useState<Difficulty>('standard');
  const [scenarioId, setScenarioId] = useState<ScenarioId>('random');
  const [tutorialEnabled, setTutorialEnabled] = useState<boolean>(false);
  const [players, setPlayers] = useState<
    Array<{ name: string; roleId: RoleId; isCpu: boolean }>
  >(
    DEFAULT_NAMES.map((name, idx) => ({
      name,
      roleId: DEFAULT_ROLES[idx],
      isCpu: false,
    }))
  );

  const activePlayers = players.slice(0, playerCount);
  const activeScenario =
    HISTORICAL_SCENARIOS.find((s) => s.id === scenarioId) ?? HISTORICAL_SCENARIOS[0];

  const handleSelectScenario = (id: ScenarioId) => {
    setScenarioId(id);
    const chosen = HISTORICAL_SCENARIOS.find((s) => s.id === id);
    if (chosen) {
      setDifficulty(chosen.recommendedDifficulty);
    }
  };

  const handleRoleChange = (idx: number, roleId: RoleId) => {
    setPlayers((prev) => {
      const next = [...prev];
      const existingIdx = next.findIndex((p, i) => i !== idx && i < playerCount && p.roleId === roleId);
      if (existingIdx !== -1) {
        next[existingIdx] = { ...next[existingIdx], roleId: next[idx].roleId };
      }
      next[idx] = { ...next[idx], roleId };
      return next;
    });
  };

  const handleStart = () => {
    onStartNew({
      difficulty,
      players: activePlayers,
      scenarioId,
      tutorialEnabled,
    });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#040812]/80 p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="setup-title"
        className="w-full max-w-3xl rounded-xl border border-[#243857] bg-[#0a1220] p-5 sm:p-6 shadow-2xl"
      >
        {/* Custom SVG Emblem Title Lockup */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#1a2942] pb-4">
          <div className="flex items-center gap-3">
            <svg viewBox="0 0 48 48" className="h-12 w-12 shrink-0" aria-hidden="true">
              <polygon
                points="24,3 44,14 44,34 24,45 4,34 4,14"
                fill="#0f1f38"
                stroke="#38bdf8"
                strokeWidth="2.2"
              />
              <path
                d="M 24 10 L 36 16 L 34 29 L 24 37 L 14 29 L 12 16 Z"
                fill="#081224"
                stroke="#f87171"
                strokeWidth="1.6"
              />
              <circle cx="24" cy="23" r="4.5" fill="#38bdf8" />
              <line x1="24" y1="14" x2="24" y2="18.5" stroke="#e0f2fe" strokeWidth="1.6" />
              <line x1="24" y1="27.5" x2="24" y2="32" stroke="#e0f2fe" strokeWidth="1.6" />
              <line x1="16" y1="23" x2="19.5" y2="23" stroke="#e0f2fe" strokeWidth="1.6" />
              <line x1="28.5" y1="23" x2="32" y2="23" stroke="#e0f2fe" strokeWidth="1.6" />
            </svg>
            <div>
              <h1
                id="setup-title"
                className="font-display text-3xl sm:text-4xl font-bold tracking-wide text-slate-50 leading-none"
              >
                ZERO-DAY OUTBREAK
              </h1>
              <p className="mt-1 text-xs text-slate-400">
                Centro Global de Ciberdefensa · Cooperativo de 48 nodos
              </p>
            </div>
          </div>

          {hasSavedGame && (
            <button
              type="button"
              onClick={onContinue}
              className="flex items-center justify-center gap-2 rounded-lg border border-emerald-400/70 bg-emerald-950/50 px-4 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Continuar partida
            </button>
          )}
        </div>

        {/* Team Size & Difficulty */}
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <div className="text-xs font-medium text-slate-300 mb-1.5">Número de especialistas</div>
            <div className="grid grid-cols-3 gap-1.5">
              {([2, 3, 4] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setPlayerCount(n)}
                  className={`rounded-md border py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    playerCount === n
                      ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                      : 'border-[#1f304d] bg-[#070d18] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {n} Especialistas
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-300 mb-1.5">Dificultad (cartas Zero-Day)</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['standard', 'veteran', 'nightmare'] as Difficulty[]).map((d) => {
                const info = DIFFICULTY_EPIDEMICS[d];
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDifficulty(d)}
                    className={`rounded-md border py-2 px-1 text-xs font-semibold transition-colors cursor-pointer ${
                      difficulty === d
                        ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                        : 'border-[#1f304d] bg-[#070d18] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div>{info.label}</div>
                    <div className="text-[10px] font-normal opacity-80">{info.epidemics} Zero-Day</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Specialists Configuration */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {activePlayers.map((p, idx) => {
            const role = ROLES[p.roleId];
            return (
              <div
                key={idx}
                className="rounded-lg border border-[#1e2f4a] bg-[#070e1b] p-3"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold text-slate-950"
                    style={{ backgroundColor: role.badgeColor }}
                  >
                    {idx + 1}
                  </span>
                  <input
                    type="text"
                    value={p.name}
                    aria-label={`Nombre del especialista ${idx + 1}`}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPlayers((prev) => {
                        const next = [...prev];
                        next[idx] = { ...next[idx], name: val };
                        return next;
                      });
                    }}
                    className="min-w-0 flex-1 rounded border border-[#243857] bg-[#0b1526] px-2 py-1 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
                    maxLength={18}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setPlayers((prev) => {
                        const next = [...prev];
                        next[idx] = { ...next[idx], isCpu: !next[idx].isCpu };
                        return next;
                      });
                    }}
                    aria-label={`Alternar control humano o CPU para especialista ${idx + 1}`}
                    className={`flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      p.isCpu
                        ? 'border-sky-400/70 bg-sky-950/60 text-sky-200'
                        : 'border-[#243857] bg-[#0b1526] text-slate-300'
                    }`}
                  >
                    {p.isCpu ? <Cpu className="h-3 w-3" /> : <User className="h-3 w-3" />}
                    {p.isCpu ? 'CPU' : 'Local'}
                  </button>
                </div>

                <select
                  value={p.roleId}
                  aria-label={`Rol del especialista ${idx + 1}`}
                  onChange={(e) => handleRoleChange(idx, e.target.value as RoleId)}
                  className="mt-2 w-full rounded border border-[#243857] bg-[#0b1526] px-2 py-1.5 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
                >
                  {ROLE_LIST.map((rd) => (
                    <option key={rd.id} value={rd.id}>
                      {rd.name} ({rd.classicName})
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-[11px] leading-snug text-slate-400">
                  {role.summary}
                </p>
              </div>
            );
          })}
        </div>

        {/* Historical Scenario Selector */}
        <div className="mt-4">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
              <History className="h-3.5 w-3.5 text-sky-400" />
              Escenario histórico
            </span>
            <span className="text-[11px] text-slate-400 truncate max-w-[60%]">
              {activeScenario.shortSummary}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
            {HISTORICAL_SCENARIOS.map((sc) => {
              const selected = sc.id === scenarioId;
              const meta = THREAT_META[sc.primaryColor];
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => handleSelectScenario(sc.id)}
                  aria-pressed={selected}
                  data-scenario={sc.id}
                  className={`flex flex-col items-start rounded-md border px-2 py-1.5 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-sky-400 bg-sky-500/20 text-slate-50'
                      : 'border-[#1f304d] bg-[#070d18] text-slate-300 hover:border-[#314a75] hover:text-slate-100'
                  }`}
                >
                  <span
                    className="font-mono text-[9px] font-semibold uppercase tracking-wide"
                    style={{ color: selected ? '#bae6fd' : meta.hex }}
                  >
                    {sc.year}
                  </span>
                  <span className="mt-0.5 text-[11px] font-semibold leading-tight">
                    {sc.id === 'random' ? 'Estándar' : sc.name.replace('Operación ', '')}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Primary CTA + Tutorial Toggle */}
        <div className="mt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-[#1a2942] pt-4">
          <div className="flex flex-col gap-1.5">
            <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none w-fit">
              <input
                type="checkbox"
                checked={tutorialEnabled}
                onChange={(e) => setTutorialEnabled(e.target.checked)}
                data-testid="tutorial-toggle"
                className="h-3.5 w-3.5 rounded border-[#2c446a] bg-[#070d18] accent-sky-400 cursor-pointer"
              />
              <GraduationCap className="h-3.5 w-3.5 text-sky-400 shrink-0" />
              <span>Activar tutorial guiado (5 pasos)</span>
            </label>
            <div className="flex items-center gap-2 text-[11px] text-slate-400">
              <Shield className="h-3.5 w-3.5 text-sky-400 shrink-0" />
              <span>
                Objetivo: desarrolla los 4 Parches antes de 8 Brotes o de agotar cubos / mazo.
              </span>
            </div>
          </div>
          <button
            type="button"
            data-start="true"
            onClick={handleStart}
            className="flex items-center justify-center gap-2 rounded-lg bg-sky-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="h-4 w-4 fill-current" />
            Iniciar operación
          </button>
        </div>
      </div>
    </div>
  );
};
