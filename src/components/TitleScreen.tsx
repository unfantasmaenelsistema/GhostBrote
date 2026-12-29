import React from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { DIFFICULTIES, ROLE_IDS, ROLES, THREAT_INFO } from '../game/data';
import { SCENARIO_IDS, SCENARIOS } from '../game/education';
import type { Difficulty, GameConfig, RoleId } from '../game/types';
import { ThreatIcon } from './ThreatShape';

/** La portada guarda siempre cuatro puestos; solo juegan los primeros `count` */
export interface Setup extends GameConfig {
  count: number;
}

export const DEFAULT_SETUP: Setup = {
  count: 2,
  difficulty: 'easy',
  scenario: 'random',
  players: [
    { name: 'Elena', role: 'responder', cpu: false },
    { name: 'Marcos', role: 'patcher', cpu: true },
    { name: 'Sofía', role: 'architect', cpu: true },
    { name: 'Diego', role: 'isolator', cpu: true },
  ],
};

interface TitleScreenProps {
  setup: Setup;
  saved: string | null;
  onChange: (s: Setup) => void;
  onStart: () => void;
  onContinue: () => void;
}

const box = (on: boolean) => `rounded-lg border cursor-pointer ${on ? 'bg-cyan-950/60 border-cyan-400' : 'bg-[#0a1424] border-slate-700 hover:border-slate-500'}`;

export const TitleScreen: React.FC<TitleScreenProps> = ({ setup, saved, onChange, onStart, onContinue }) => {
  const set = (patch: Partial<Setup>) => onChange({ ...setup, ...patch });
  const setPlayer = (i: number, patch: Partial<Setup['players'][number]>) => set({ players: setup.players.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  /** Los papeles no se repiten: si otra persona lo tenía, se intercambian */
  const setRole = (i: number, role: RoleId) => set({ players: setup.players.map((p, j) => (j === i ? { ...p, role } : p.role === role ? { ...p, role: setup.players[i].role } : p)) });
  const scenario = SCENARIOS[setup.scenario];

  return (
    <div className="min-h-screen flex flex-col">
      <main className="w-full max-w-3xl mx-auto px-4 py-6 flex-1">
        <header className="flex items-center gap-4">
          <img src="./logo.png" alt="Logo de Un Fantasma en el Sistema" className="w-20 h-20" />
          <div>
            <h1 className="font-display text-5xl sm:text-6xl font-bold leading-none">GhostBrote</h1>
            <p className="text-slate-200 mt-1.5">Cuatro amenazas se extienden por el mundo. Frenadlas en equipo y desarrollad los cuatro parches.</p>
          </div>
        </header>

        {saved && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-cyan-950/50 border border-cyan-500/50 px-4 py-3">
            <p className="text-sm">{saved}</p>
            <button type="button" onClick={onContinue} className="px-5 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-sm font-bold inline-flex items-center gap-2">
              <RotateCcw className="w-4 h-4" /> Continuar partida
            </button>
          </div>
        )}

        <div className="mt-6 space-y-6">
          <div className="grid sm:grid-cols-2 gap-5">
            <fieldset>
              <legend className="text-sm font-semibold mb-2">Equipo</legend>
              <div className="grid grid-cols-3 gap-2">
                {[2, 3, 4].map((n) => (
                  <label key={n} className={`${box(setup.count === n)} flex items-center justify-center gap-2 py-2.5 text-sm`}>
                    <input type="radio" name="count" checked={setup.count === n} onChange={() => set({ count: n })} className="accent-cyan-400" />
                    {n}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="text-sm font-semibold mb-2">Dificultad</legend>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(DIFFICULTIES) as Difficulty[]).map((d) => (
                  <label key={d} className={`${box(setup.difficulty === d)} flex items-center justify-center gap-2 py-2.5 text-sm`}>
                    <input type="radio" name="difficulty" checked={setup.difficulty === d} onChange={() => set({ difficulty: d })} className="accent-cyan-400" />
                    {DIFFICULTIES[d].label}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            {setup.players.slice(0, setup.count).map((p, i) => (
              <div key={i} data-testid="seat" className="rounded-lg border border-slate-700 bg-[#0a1424] p-3 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 shrink-0 rounded-full inline-flex items-center justify-center text-sm font-bold text-slate-950" style={{ backgroundColor: ROLES[p.role].color }}>
                    {i + 1}
                  </span>
                  <input value={p.name} maxLength={16} aria-label={`Nombre ${i + 1}`} onChange={(e) => setPlayer(i, { name: e.target.value })} className="flex-1 min-w-0 rounded-md border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-sm" />
                  <label className="inline-flex items-center gap-1.5 text-sm cursor-pointer">
                    <input type="checkbox" checked={p.cpu} aria-label={`CPU ${i + 1}`} onChange={(e) => setPlayer(i, { cpu: e.target.checked })} className="w-4 h-4 accent-cyan-400" /> CPU
                  </label>
                </div>
                <select value={p.role} aria-label={`Papel ${i + 1}`} onChange={(e) => setRole(i, e.target.value as RoleId)} className="w-full rounded-md border border-slate-600 bg-slate-900 px-2 py-2 text-sm">
                  {ROLE_IDS.map((r) => (
                    <option key={r} value={r}>
                      {ROLES[r].name}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-300 leading-relaxed">{ROLES[p.role].text}</p>
              </div>
            ))}
          </div>

          <fieldset>
            <legend className="text-sm font-semibold mb-2">Focos iniciales</legend>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {SCENARIO_IDS.map((id) => {
                const sc = SCENARIOS[id];
                return (
                  <label key={id} className={`${box(setup.scenario === id)} p-2.5 text-sm flex gap-2`}>
                    <input type="radio" name="scenario" checked={setup.scenario === id} onChange={() => set({ scenario: id })} className="accent-cyan-400 self-start mt-0.5" />
                    <span>
                      <strong className="block font-semibold">{sc.name}</strong>
                      {sc.threat && (
                        <span className="text-xs text-slate-300 inline-flex items-center gap-1">
                          <ThreatIcon threat={sc.threat} size={12} /> {sc.year}
                        </span>
                      )}
                    </span>
                  </label>
                );
              })}
            </div>
            <p className="mt-2 text-sm text-slate-300 sm:min-h-[60px]">
              {scenario.threat && <strong className="text-slate-100">{THREAT_INFO[scenario.threat].name}. </strong>}
              {scenario.summary}
            </p>
          </fieldset>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
          {saved && <p className="text-sm text-amber-300 mr-auto">Al empezar se borrará la partida guardada.</p>}
          <button type="button" onClick={onStart} className={`px-7 py-3 rounded-lg font-bold inline-flex items-center gap-2 ${saved ? 'bg-slate-800 hover:bg-slate-700 border border-slate-600' : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'}`}>
            <Play className="w-4 h-4" /> Nueva partida
          </button>
        </div>
      </main>
      <footer className="text-center text-sm text-slate-300 pb-5 px-4">
        Proyecto de{' '}
        <a className="underline hover:text-white" href="https://www.unfantasmaenelsistema.com/" target="_blank" rel="noopener">
          Un Fantasma en el Sistema
        </a>
        {' · '}
        <a className="underline hover:text-white" href="https://github.com/unfantasmaenelsistema/GhostBrote" target="_blank" rel="noopener">
          Código abierto
        </a>
      </footer>
    </div>
  );
};
