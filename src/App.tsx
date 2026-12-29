import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Flame, House, Layers, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { btnPrimary } from './components/Dialog';
import { DiscardDialog, EndDialog, EventDialog, ForecastDialog, HelpDialog, PatchDialog, ReplaceDialog, ThreatDialog, ZeroDayDialog } from './components/Dialogs';
import { SidePanel } from './components/SidePanel';
import { ThreatIcon } from './components/ThreatShape';
import { DEFAULT_SETUP, Setup, TitleScreen } from './components/TitleScreen';
import { WorldMap } from './components/WorldMap';
import { cpuAction, planTurn } from './game/ai';
import { audio, SoundType } from './game/audio';
import { DIFFICULTIES, MAX_FOCI, MAX_OUTBREAKS, MAX_SOCS, NODE, NODE_IDS, THREAT_INFO, THREATS } from './game/data';
import { SCENARIOS } from './game/education';
import { activePlayer, apply, canAct, createGame, infectionOdds, overLimit, rate, socNodes, totalFoci, waysTo } from './game/engine';
import { loadGame, loadMuted, saveGame, saveMuted } from './game/storage';
import type { Action, EventId, GameState, NodeId, Threat } from './game/types';

type Modal = { kind: 'help' } | { kind: 'end' } | { kind: 'discard' } | { kind: 'threat'; threat: Threat } | { kind: 'patch'; threat: Threat } | { kind: 'event'; event: EventId } | { kind: 'replace'; to: NodeId; express: boolean };
/** Evento a la espera de que se elija una ciudad en el mapa */
type Pick = { kind: 'express' } | { kind: 'remote'; pawn: number };

const CPU_DELAY_MS = 1000;
/** Acciones que no descubren nada oculto y, por tanto, se pueden deshacer */
const UNDOABLE: Action['type'][] = ['move', 'treat', 'build', 'share', 'end', 'maintenance', 'remote', 'express'];

function soundFor(prev: GameState, next: GameState, a: Action): SoundType {
  if (next.status === 'won') return 'victory';
  if (next.status === 'lost') return 'defeat';
  if (THREATS.some((t) => next.patches[t] === 'eradicated' && prev.patches[t] !== 'eradicated')) return 'eradicate';
  if (next.outbreaks > prev.outbreaks) return 'outbreak';
  if (next.zeroday && !prev.zeroday) return 'epidemic';
  const map: Partial<Record<Action['type'], SoundType>> = { move: 'move', treat: 'mitigate', build: 'soc', express: 'soc', patch: 'patch', share: 'card', draw: 'card', discard: 'card', infect: 'click', end: 'click', order: 'click' };
  return map[a.type] ?? 'event';
}

function adviceText(s: GameState, a: Action): string {
  const me = activePlayer(s);
  switch (a.type) {
    case 'move':
      return `Consejo: ${a.pawn === me.id ? 've' : `lleva a ${s.players[a.pawn].name}`} a ${NODE[a.to].name}${'card' in a.travel ? ` gastando la carta ${NODE[a.travel.card].name}` : ''}.`;
    case 'treat':
      return `Consejo: limpia ${THREAT_INFO[a.threat].name} aquí.`;
    case 'build':
      return 'Consejo: abre un SOC aquí.';
    case 'share':
      return `Consejo: que ${s.players[a.from].name} entregue ${NODE[a.card].name} a ${s.players[a.to].name}.`;
    case 'patch':
      return `Consejo: desarrolla el parche contra ${THREAT_INFO[a.threat].name}.`;
    default:
      return 'Consejo: no hay nada urgente, puedes terminar tus acciones.';
  }
}

const savedText = (s: GameState | null) => s && `Partida guardada: turno ${s.turn}, ${THREATS.filter((t) => s.patches[t] !== 'none').length} de 4 parches, dificultad ${DIFFICULTIES[s.difficulty].label.toLowerCase()}.`;

export default function App() {
  const [game, setGame] = useState<GameState | null>(null);
  const [saved, setSaved] = useState<GameState | null>(loadGame);
  const [setup, setSetup] = useState<Setup>(DEFAULT_SETUP);
  const [modal, setModal] = useState<Modal | null>(null);
  const [pick, setPick] = useState<Pick | null>(null);
  const [selected, setSelected] = useState<NodeId | null>(null);
  const [pawnChoice, setPawnChoice] = useState<number | null>(null);
  const [advice, setAdvice] = useState<string | null>(null);
  const [showRisk, setShowRisk] = useState(false);
  const [paused, setPaused] = useState(false);
  const [history, setHistory] = useState<GameState[]>([]);
  const [muted, setMuted] = useState(() => {
    const m = loadMuted();
    audio.setMuted(m);
    return m;
  });
  const gameRef = useRef<GameState | null>(null);

  const show = useCallback((s: GameState) => {
    gameRef.current = s;
    setGame(s);
    saveGame(s);
  }, []);

  /** Único punto por el que avanza la partida: guarda, suena y anota lo que se puede deshacer */
  const act = useCallback(
    (a: Action) => {
      const prev = gameRef.current;
      const next = prev && apply(prev, a);
      if (!prev || !next) return;
      const byCpu = activePlayer(prev).cpu;
      show(next);
      audio.play(soundFor(prev, next, a));
      setHistory((h) => (UNDOABLE.includes(a.type) && !byCpu && next.current === prev.current ? [...h, prev] : []));
      setModal(next.status === 'playing' ? null : { kind: 'end' });
      setPick(null);
      setAdvice(null);
      setSelected(null);
      if (next.current !== prev.current) setPawnChoice(null);
    },
    [show]
  );

  const open = (s: GameState) => {
    show(s);
    setModal(null);
    setPick(null);
    setSelected(null);
    setPawnChoice(null);
    setAdvice(null);
    setPaused(false);
    setHistory([]);
    window.scrollTo(0, 0);
  };

  const goHome = () => {
    setSaved(loadGame());
    gameRef.current = null;
    setGame(null);
    setModal(null);
    window.scrollTo(0, 0);
  };

  // La CPU espera mientras haya una ventana abierta o una ciudad por elegir
  useEffect(() => {
    if (!game || modal || pick || paused) return;
    const id = window.setTimeout(() => {
      const a = cpuAction(game);
      if (a) act(a);
    }, CPU_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [game, modal, pick, paused, act]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // La pregunta del parche no se puede cerrar: su ventana no tiene botón «Cerrar»
      if (e.key !== 'Escape' || (modal && !document.querySelector('[role="dialog"] [aria-label="Cerrar"]') && modal.kind !== 'end')) return;
      if (modal) setModal(null);
      else if (pick) setPick(null);
      else setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, pick]);

  const me = game && activePlayer(game);
  const human = Boolean(game && me && !me.cpu && game.status === 'playing');
  const pawn = me ? (me.role === 'coordinator' && pawnChoice !== null ? pawnChoice : me.id) : 0;
  const reachable = useMemo(() => {
    if (!game) return new Set<NodeId>();
    if (pick) return new Set(NODE_IDS.filter((id) => (pick.kind === 'express' ? !game.nodes[id].soc : game.players[pick.pawn].at !== id)));
    if (!human || !canAct(game)) return new Set<NodeId>();
    return new Set(NODE_IDS.filter((id) => waysTo(game, pawn, id).some((t) => !('card' in t))));
  }, [game, human, pawn, pick]);
  const odds = useMemo(() => (game && showRisk && game.status === 'playing' ? infectionOdds(game) : null), [game, showRisk]);

  if (!game || !me) {
    const { count, players, difficulty, scenario } = setup;
    return <TitleScreen setup={setup} saved={savedText(saved)} onChange={setSetup} onStart={() => open(createGame({ difficulty, scenario, players: players.slice(0, count) }))} onContinue={() => saved && open(saved)} />;
  }

  const openSoc = (to: NodeId, express: boolean) => {
    if (socNodes(game).length >= MAX_SOCS) setModal({ kind: 'replace', to, express });
    else act(express ? { type: 'express', to } : { type: 'build' });
  };

  const clickNode = (id: NodeId) => {
    if (pick) {
      if (!reachable.has(id)) return;
      if (pick.kind === 'express') openSoc(id, true);
      else act({ type: 'remote', pawn: pick.pawn, to: id });
      return;
    }
    const free = reachable.has(id) ? waysTo(game, pawn, id).find((t) => !('card' in t)) : undefined;
    if (free) act({ type: 'move', pawn, to: id, travel: free });
    else setSelected((s) => (s === id ? null : id));
  };

  const over = overLimit(game);
  const headline =
    game.status !== 'playing'
      ? 'Partida terminada'
      : pick
        ? pick.kind === 'express'
          ? 'Elige la ciudad del nuevo SOC'
          : `Elige a qué ciudad va ${game.players[pick.pawn].name}`
        : over && !over.cpu
          ? `${over.name} tiene que descartar`
          : me.cpu
            ? `Turno de ${me.name} (CPU)`
            : game.phase === 'actions'
              ? `Turno de ${me.name}: elige una acción`
              : game.phase === 'draw'
                ? `${me.name}: roba tus cartas`
                : `${me.name}: revela la propagación`;

  const iconBtn = 'h-10 px-3 inline-flex items-center gap-2 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-sm';
  const zeroday = game.zeroday && game.status === 'playing' && game.players.some((p) => !p.cpu);
  const forecast = game.forecast && !game.forecast.cpu ? game.forecast : null;
  const dialog = modal !== null || zeroday || forecast !== null;
  const scenario = SCENARIOS[game.scenario];

  return (
    <>
      <div className="min-h-screen lg:h-screen flex flex-col" inert={dialog}>
        <header className="border-b border-slate-800 bg-[#0a1322] px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img src="./logo.png" alt="" className="w-10 h-10" />
            <h1 className="font-display text-2xl font-bold hidden sm:block">GhostBrote</h1>
            <span className="text-sm text-slate-300 whitespace-nowrap">Turno {game.turn}</span>
            {scenario.year && <span className="text-sm text-slate-300 hidden md:inline">· {scenario.name}</span>}
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" className={`${iconBtn} ${showRisk ? '!border-orange-400 !bg-orange-950' : ''}`} aria-label="Ver riesgo" aria-pressed={showRisk} title="Probabilidad de cada ciudad en la próxima propagación" onClick={() => setShowRisk((v) => !v)}>
              <Flame className="w-4 h-4" /> <span className="hidden md:inline">Ver riesgo</span>
            </button>
            <button type="button" className={iconBtn} aria-label="Ayuda" onClick={() => setModal({ kind: 'help' })}>
              <BookOpen className="w-4 h-4" /> <span className="hidden md:inline">Ayuda</span>
            </button>
            <button
              type="button"
              className={iconBtn}
              aria-label={muted ? 'Activar sonido' : 'Silenciar'}
              onClick={() => {
                audio.setMuted(!muted);
                saveMuted(!muted);
                setMuted(!muted);
              }}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button type="button" className={iconBtn} aria-label="Inicio" title="La partida queda guardada" onClick={goHome}>
              <House className="w-4 h-4" /> <span className="hidden md:inline">Inicio</span>
            </button>
          </div>
        </header>

        <div className="border-b border-slate-800 bg-[#0a1322] px-3 py-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <span className={game.outbreaks >= 5 ? 'text-rose-300' : ''}>
            Brotes{' '}
            <strong data-testid="outbreaks" className="font-mono">
              {game.outbreaks}/{MAX_OUTBREAKS}
            </strong>
          </span>
          <span>
            Propagación <strong className="font-mono">{rate(game)}</strong> por turno
          </span>
          <span className={game.deck.length <= 8 ? 'text-amber-300' : ''}>
            Mazo <strong className="font-mono">{game.deck.length}</strong>
          </span>
          <button type="button" className="inline-flex items-center gap-1.5 underline underline-offset-2 decoration-slate-500 hover:text-white min-h-8" onClick={() => setModal({ kind: 'discard' })}>
            <Layers className="w-4 h-4" /> Ya han salido {game.infDiscard.length}
          </button>
          <div className="flex flex-wrap gap-x-2 gap-y-1.5 lg:ml-auto">
            {THREATS.map((t) => {
              const n = totalFoci(game, t);
              const state = game.patches[t];
              return (
                <button key={t} type="button" data-threat={t} onClick={() => setModal({ kind: 'threat', threat: t })} title={`Ficha de ${THREAT_INFO[t].name}`} className={`min-h-8 px-2 rounded-md border inline-flex items-center gap-1.5 hover:border-cyan-400 ${state === 'none' ? 'border-slate-700' : 'border-emerald-500'}`}>
                  <ThreatIcon threat={t} /> {THREAT_INFO[t].name}
                  <span className={`font-mono ${n >= MAX_FOCI - 5 ? 'text-rose-300 font-bold' : ''}`}>
                    {n}/{MAX_FOCI}
                  </span>
                  {state !== 'none' && <span className="text-emerald-300">{state === 'patched' ? 'parcheado' : 'erradicado'}</span>}
                </button>
              );
            })}
          </div>
        </div>

        <main className="flex-1 lg:min-h-0 lg:grid lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="lg:min-h-0 flex flex-col">
            <div className="flex items-center justify-between gap-3 px-3 py-2 min-h-[60px] bg-[#0c1829]">
              <div role="status" className="min-w-0 text-sm">
                <p className="font-semibold">{headline}</p>
                <p className="text-slate-300">{game.log[0]?.text}</p>
              </div>
              <div className="flex gap-2 shrink-0">
                {pick && (
                  <button type="button" className={iconBtn} onClick={() => setPick(null)}>
                    Cancelar
                  </button>
                )}
                {me.cpu && game.status === 'playing' && (
                  <button type="button" className={iconBtn} onClick={() => setPaused((v) => !v)}>
                    {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />} {paused ? 'Seguir' : 'Pausar'}
                  </button>
                )}
                {game.status !== 'playing' && (
                  <button type="button" className={btnPrimary} onClick={() => setModal({ kind: 'end' })}>
                    Ver resultado
                  </button>
                )}
              </div>
            </div>
            <div className="h-[52vh] lg:h-auto lg:flex-1 lg:min-h-0">
              <WorldMap game={game} reachable={reachable} selected={selected} odds={odds} onNodeClick={clickNode} />
            </div>
          </div>
          <SidePanel
            game={game}
            human={human}
            pawn={pawn}
            selected={selected}
            advice={advice}
            canUndo={history.length > 0}
            onPawn={setPawnChoice}
            onSelect={(id) => (pick && id ? clickNode(id) : setSelected(id))}
            onAct={act}
            onBuild={() => openSoc(me.at, false)}
            onPatch={(threat) => setModal({ kind: 'patch', threat })}
            onEvent={(event) => game.status === 'playing' && setModal({ kind: 'event', event })}
            onAdvice={() => setAdvice(adviceText(game, planTurn(game)))}
            onUndo={() => {
              show(history.at(-1)!);
              setHistory((h) => h.slice(0, -1));
              setAdvice(null);
              setSelected(null);
            }}
          />
        </main>
      </div>

      {modal?.kind === 'help' && <HelpDialog game={game} onThreat={(threat) => setModal({ kind: 'threat', threat })} onClose={() => setModal(null)} />}
      {modal?.kind === 'threat' && <ThreatDialog threat={modal.threat} onClose={() => setModal(null)} />}
      {modal?.kind === 'discard' && <DiscardDialog game={game} onClose={() => setModal(null)} />}
      {modal?.kind === 'patch' && <PatchDialog game={game} threat={modal.threat} onAct={act} onClose={() => setModal(null)} />}
      {modal?.kind === 'event' && (
        <EventDialog
          game={game}
          event={modal.event}
          onAct={act}
          onClose={() => setModal(null)}
          onPickCity={(p) => {
            setPick(p);
            setModal(null);
          }}
        />
      )}
      {modal?.kind === 'replace' && <ReplaceDialog game={game} onPick={(replace) => act(modal.express ? { type: 'express', to: modal.to, replace } : { type: 'build', replace })} onClose={() => setModal(null)} />}
      {modal?.kind === 'end' && <EndDialog game={game} onInspect={() => setModal(null)} onNew={goHome} />}
      {!modal && forecast && <ForecastDialog nodes={forecast.nodes} onAct={act} />}
      {!modal && !forecast && zeroday && <ZeroDayDialog game={game} onAct={act} onBlocklist={() => setModal({ kind: 'event', event: 'blocklist' })} />}
    </>
  );
}
