import React from 'react';
import { ArrowRightLeft, Building2, Cpu, Lightbulb, MapPin, ShieldCheck, Sparkles, Undo2 } from 'lucide-react';
import { EVENTS, MAX_HAND, NODE, NODES, ROLES, THREAT_INFO, THREATS } from '../game/data';
import { activePlayer, canAct, canBuild, canPatch, cardsNeeded, cityCards, infectionOdds, overLimit, rate, shareOptions, waysTo } from '../game/engine';
import type { Action, Card, EventId, GameState, LogKind, NodeId, Player, Threat, Travel } from '../game/types';
import { ThreatIcon } from './ThreatShape';

interface SidePanelProps {
  game: GameState;
  /** Le toca a una persona */
  human: boolean;
  pawn: number;
  selected: NodeId | null;
  advice: string | null;
  canUndo: boolean;
  onPawn: (id: number) => void;
  onSelect: (id: NodeId | null) => void;
  onAct: (a: Action) => void;
  onBuild: () => void;
  onPatch: (t: Threat) => void;
  onEvent: (e: EventId) => void;
  onAdvice: () => void;
  onUndo: () => void;
}

const btn = 'min-h-11 px-3 py-2 rounded-lg border border-slate-600 bg-slate-900 enabled:hover:bg-slate-800 enabled:hover:border-cyan-400 disabled:opacity-45 text-sm font-semibold text-left inline-flex items-center gap-2';
const main = 'w-full min-h-11 px-4 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-sm font-bold';

function travelText(t: Travel, to: NodeId): string {
  switch (t.by) {
    case 'link':
      return 'Ir por la red';
    case 'soc':
      return 'Ir de SOC a SOC';
    case 'join':
      return 'Reunir con quien está allí';
    case 'direct':
      return `Gastar la carta ${NODE[to].name}`;
    case 'charter':
      return `Gastar la carta ${NODE[t.card].name}, donde estás`;
    case 'hop':
      return `Salto de Arquitectura: gastar ${NODE[t.card].name}`;
  }
}

const LOG_TONE: Record<LogKind, string> = {
  info: 'text-slate-300', action: 'text-slate-200', infection: 'text-orange-200', outbreak: 'text-rose-300 font-semibold', zeroday: 'text-amber-300', patch: 'text-emerald-300', event: 'text-violet-200',
};

const HandCard: React.FC<{ card: Card; owner: Player; discarding: boolean; onAct: SidePanelProps['onAct']; onEvent: SidePanelProps['onEvent']; onSelect: SidePanelProps['onSelect'] }> = ({ card, owner, discarding, onAct, onEvent, onSelect }) => {
  if (card.kind === 'zeroday') return null;
  const name = card.kind === 'city' ? NODE[card.id].name : EVENTS[card.id].name;
  const inner = (
    <>
      {card.kind === 'city' ? <ThreatIcon threat={NODE[card.id].threat} /> : <Sparkles className="w-3.5 h-3.5 text-violet-200 shrink-0" />} {name}
    </>
  );
  const cls = `min-h-9 px-2 py-1 rounded-md border text-sm inline-flex items-center gap-1.5 ${card.kind === 'event' ? 'border-violet-400/70 bg-violet-950/60' : 'border-slate-600 bg-slate-900'} hover:border-cyan-400`;
  if (discarding) {
    return (
      <span className="inline-flex gap-0.5">
        <button type="button" aria-label={`Descartar ${name}`} onClick={() => onAct({ type: 'discard', player: owner.id, card: card.id })} className={`${cls} border-amber-400`}>
          {inner}
        </button>
        {card.kind === 'event' && (
          <button type="button" className={cls} aria-label={`Usar ${name}`} onClick={() => onEvent(card.id)}>
            Usar
          </button>
        )}
      </span>
    );
  }
  return (
    <button type="button" data-card={card.id} onClick={() => (card.kind === 'event' ? onEvent(card.id) : onSelect(card.id))} className={cls}>
      {inner}
    </button>
  );
};

export const SidePanel: React.FC<SidePanelProps> = (props) => {
  const { game, human, pawn, selected, advice, canUndo, onPawn, onSelect, onAct, onBuild, onPatch, onEvent, onAdvice, onUndo } = props;
  const me = activePlayer(game);
  const here = game.nodes[me.at];
  const act = human && canAct(game);
  const over = overLimit(game);
  const need = cardsNeeded(me);
  const shares = human ? shareOptions(game) : [];
  const order = [...game.players.slice(game.current), ...game.players.slice(0, game.current)];

  return (
    <aside aria-label="Turno y cartas" className="p-3 space-y-4 lg:h-full lg:overflow-y-auto thin-scroll bg-[#0a1322]">
      <section className="space-y-2.5">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 shrink-0 rounded-full inline-flex items-center justify-center font-bold text-slate-950" style={{ backgroundColor: ROLES[me.role].color }}>
            {me.id + 1}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold leading-tight flex items-center gap-1.5">
              {me.name} {me.cpu && <Cpu className="w-4 h-4 text-cyan-300" aria-label="CPU" />}
            </h2>
            <p className="text-sm text-slate-300">
              {ROLES[me.role].name}, en {NODE[me.at].name}
            </p>
          </div>
          {game.phase === 'actions' && (
            <p className="text-sm text-right whitespace-nowrap">
              <strong className="text-xl font-mono">{game.actionsLeft}</strong> {game.actionsLeft === 1 ? 'acción' : 'acciones'}
            </p>
          )}
        </div>
        <p className="text-sm text-slate-300">{ROLES[me.role].text}</p>

        {over && !over.cpu && (
          <p className="rounded-lg border border-amber-400/70 bg-amber-950/40 px-3 py-2.5 text-sm">
            <strong>{over.name}</strong> tiene {over.hand.length} cartas y caben {MAX_HAND}. Toca una de las suyas para descartarla.
          </p>
        )}
        {human && !over && game.phase === 'draw' && (
          <button type="button" className={main} onClick={() => onAct({ type: 'draw' })}>
            Robar carta ({game.drawsLeft === 2 ? 'quedan 2' : 'queda 1'})
          </button>
        )}
        {human && !over && game.phase === 'infect' && (
          <button type="button" className={`${main} !bg-orange-400 hover:!bg-orange-300`} onClick={() => onAct({ type: 'infect' })}>
            Propagación: revelar ciudad {rate(game) - game.infectLeft + 1} de {rate(game)}
          </button>
        )}

        {act && (
          <div className="space-y-2">
            {me.role === 'coordinator' && (
              <label className="flex items-center gap-2 text-sm">
                Mover a
                <select value={pawn} onChange={(e) => onPawn(Number(e.target.value))} className="flex-1 min-h-11 rounded-md border border-slate-600 bg-slate-900 px-2">
                  {game.players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}, en {NODE[p.at].name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="grid grid-cols-2 gap-2">
              {THREATS.filter((t) => here.foci[t] > 0).map((t) => {
                const all = me.role === 'responder' || game.patches[t] === 'patched';
                return (
                  <button key={t} type="button" className={btn} onClick={() => onAct({ type: 'treat', threat: t })}>
                    <ThreatIcon threat={t} size={18} /> Limpiar {all ? here.foci[t] : 1} de {here.foci[t]}
                  </button>
                );
              })}
              <button type="button" className={btn} disabled={!canBuild(game)} title={here.soc ? 'Aquí ya hay un SOC' : me.role === 'architect' ? 'Sin gastar carta' : `Gasta la carta ${NODE[me.at].name}`} onClick={onBuild}>
                <Building2 className="w-4 h-4 shrink-0" /> Abrir SOC
              </button>
            </div>
            {THREATS.filter((t) => game.patches[t] === 'none' && cityCards(me, t).length >= need).map((t) => (
              <button key={t} type="button" disabled={!canPatch(game, t)} className={`${btn} w-full !border-emerald-400`} onClick={() => onPatch(t)}>
                <ShieldCheck className="w-5 h-5 text-emerald-300 shrink-0" /> {canPatch(game, t) ? 'Desarrollar el parche' : 'Ve a un SOC para el parche'} contra {THREAT_INFO[t].name}
              </button>
            ))}
            {shares.map((o) => (
              <button key={`${o.from}-${o.to}-${o.card}`} type="button" className={`${btn} w-full`} onClick={() => onAct({ type: 'share', ...o })}>
                <ArrowRightLeft className="w-4 h-4 shrink-0" /> {o.from === me.id ? `Dar ${NODE[o.card].name} a ${game.players[o.to].name}` : `Pedir ${NODE[o.card].name} a ${game.players[o.from].name}`}
              </button>
            ))}
          </div>
        )}
        {human && (act || canUndo) && (
          <div className="flex flex-wrap gap-2">
            {act && (
              <button type="button" className={btn} onClick={onAdvice}>
                <Lightbulb className="w-4 h-4 shrink-0" /> Consejo
              </button>
            )}
            {canUndo && (
              <button type="button" className={btn} onClick={onUndo}>
                <Undo2 className="w-4 h-4 shrink-0" /> Deshacer
              </button>
            )}
            {act && (
              <button type="button" className={btn} onClick={() => onAct({ type: 'end' })}>
                Terminar acciones
              </button>
            )}
          </div>
        )}
        {advice && (
          <p role="status" className="text-sm text-cyan-200">
            {advice}
          </p>
        )}
      </section>

      <section className="border-t border-slate-800 pt-3 space-y-2">
        <label className="flex items-center gap-2 text-sm font-semibold">
          <MapPin className="w-4 h-4 shrink-0" /> <span className="sr-only">Ciudad</span>
          <select value={selected ?? ''} onChange={(e) => onSelect(e.target.value || null)} className="flex-1 min-h-11 rounded-md border border-slate-600 bg-slate-900 px-2 font-normal">
            <option value="">Elegir una ciudad</option>
            {THREATS.map((t) => (
              <optgroup key={t} label={`${THREAT_INFO[t].region} (${THREAT_INFO[t].name})`}>
                {NODES.filter((n) => n.threat === t).map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        {selected && (
          <CityInfo game={game} id={selected}>
            {act && (
              <div className="space-y-2">
                {waysTo(game, pawn, selected).map((t) => (
                  <button key={t.by + ('card' in t ? t.card : '')} type="button" className={`${btn} w-full`} onClick={() => onAct({ type: 'move', pawn, to: selected, travel: t })}>
                    {travelText(t, selected)}
                  </button>
                ))}
                {waysTo(game, pawn, selected).length === 0 && game.players[pawn].at !== selected && <p className="text-sm text-slate-300">Ahora no puedes llegar con una sola acción.</p>}
              </div>
            )}
          </CityInfo>
        )}
      </section>

      <section className="border-t border-slate-800 pt-3 space-y-3">
        {order.map((p) => (
          <div key={p.id} data-testid={`hand-${p.id}`}>
            <h3 className="text-sm font-semibold mb-1.5 flex items-center gap-2">
              <span className="w-5 h-5 rounded-full inline-flex items-center justify-center text-xs font-bold text-slate-950" style={{ backgroundColor: ROLES[p.role].color }}>
                {p.id + 1}
              </span>
              {p.name}
              <span className="font-normal text-slate-300">
                {ROLES[p.role].name}
                {p.cpu && ', CPU'} · {p.hand.length} {p.hand.length === 1 ? 'carta' : 'cartas'}
              </span>
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {[...p.hand]
                .sort((a, b) => rank(a) - rank(b))
                .map((c) => (
                  <HandCard key={c.id} card={c} owner={p} discarding={over?.id === p.id && !p.cpu} onAct={onAct} onEvent={onEvent} onSelect={onSelect} />
                ))}
            </div>
          </div>
        ))}
      </section>

      <section className="border-t border-slate-800 pt-3">
        <h3 className="text-sm font-semibold mb-1.5">Registro</h3>
        <ol tabIndex={0} aria-label="Registro" className="max-h-52 overflow-y-auto thin-scroll space-y-1 text-[13px] leading-snug">
          {game.log.map((l) => (
            <li key={l.id} className={LOG_TONE[l.kind]}>
              <span className="font-mono text-slate-400">{l.turn}</span> {l.text}
            </li>
          ))}
        </ol>
      </section>
    </aside>
  );
};

const rank = (c: Card) => (c.kind === 'city' ? THREATS.indexOf(NODE[c.id].threat) : 9);

const CityInfo: React.FC<{ game: GameState; id: NodeId; children?: React.ReactNode }> = ({ game, id, children }) => {
  const n = NODE[id];
  const odds = infectionOdds(game)[id];
  const foci = THREATS.filter((t) => game.nodes[id].foci[t] > 0);
  return (
    <div data-testid="city" className="space-y-2">
      <p className="text-sm text-slate-200">
        {foci.length > 0 ? foci.map((t) => `${game.nodes[id].foci[t]} de ${THREAT_INFO[t].name}`).join(', ') : 'Sin focos'}
        {game.nodes[id].soc && '. Tiene SOC'}. {odds > 0 ? `Riesgo de salir en la próxima propagación: ${Math.max(1, Math.round(odds * 100))} %.` : 'No puede salir en la próxima propagación.'}
      </p>
      <p className="text-sm text-slate-300">Conecta con {n.neighbors.map((m) => NODE[m].name).join(', ')}.</p>
      {children}
    </div>
  );
};
