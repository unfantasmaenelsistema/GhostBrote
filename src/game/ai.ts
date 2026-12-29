import { DISTANCE, MAX_FOCI, MAX_SOCS, NODE, NODE_IDS, NODES, THREATS } from './data';
import { apply, activePlayer, canAct, canBuild, canPatch, cardsNeeded, cityCards, infectionOdds, isolatedNodes, overLimit, rate, shareOptions, socNodes, waysTo, withoutLog } from './engine';
import type { Action, GameState, NodeId, Player, Threat } from './types';

/**
 * CPU del equipo. Prueba secuencias de acciones y se queda con la que deja el mejor tablero.
 * Usa solo lo que cualquiera ve en la mesa: nunca mira el orden de los mazos.
 */
const WEIGHT = [0, 1, 4, 11];

function risk(s: GameState, id: NodeId, odds: Record<NodeId, number>, isolated: Set<NodeId>): number {
  let total = 0;
  for (const t of THREATS) {
    const n = s.nodes[id].foci[t];
    if (n === 0) continue;
    const k = s.patches[t] === 'patched' ? 0.6 : 1;
    total += WEIGHT[n] * k;
    if (n === 3 && t === NODE[id].threat && !isolated.has(id)) total += odds[id] * (26 + 14 * NODE[id].neighbors.filter((m) => s.nodes[m].foci[t] === 3).length);
  }
  return total;
}

const near = (from: NodeId, places: NodeId[]) => Math.min(9, ...places.map((p) => DISTANCE[from][p]));

/** Cuánto le falta al equipo para el parche: cartas reunidas, reuniones posibles y distancia a un SOC */
function progress(s: GameState, t: Threat, socs: NodeId[]): number {
  let best = 0;
  for (const p of s.players) {
    const need = cardsNeeded(p);
    const have = Math.min(cityCards(p, t).length, need);
    let v = 90 * (have / need) ** 2;
    if (have === need) v += 60 - 7 * near(p.at, socs);
    else {
      let help = 0;
      for (const mate of s.players) {
        if (mate.id === p.id) continue;
        const cards = cityCards(mate, t);
        if (cards.length === 0) continue;
        const cost = mate.role === 'intel' ? DISTANCE[p.at][mate.at] : Math.min(...cards.map((c) => DISTANCE[p.at][c] + DISTANCE[mate.at][c]));
        const useful = Math.min(cards.length, need - have);
        help = Math.max(help, (have + useful >= need ? 26 : 12) - 2.2 * cost);
      }
      v += help;
    }
    best = Math.max(best, v);
  }
  return best;
}

export function evaluate(s: GameState, odds: Record<NodeId, number>): number {
  if (s.status === 'won') return 1e6;
  if (s.status === 'lost') return -1e6;
  const socs = socNodes(s);
  const isolated = isolatedNodes(s);
  let v = 0;
  const hot: { id: NodeId; r: number }[] = [];
  const count: Record<Threat, number> = { botnet: 0, ransomware: 0, worm: 0, spyware: 0 };
  for (const id of NODE_IDS) {
    const r = risk(s, id, odds, isolated);
    v -= r;
    if (r >= 4) hot.push({ id, r });
    for (const t of THREATS) count[t] += s.nodes[id].foci[t];
    v -= 0.35 * near(id, socs);
  }
  for (const t of THREATS) {
    if (s.patches[t] === 'none') v += progress(s, t, socs);
    else v += 320 + (s.patches[t] === 'eradicated' ? 45 : 0);
    const spare = MAX_FOCI - count[t];
    if (spare < 8) v -= (8 - spare) ** 2 * 2;
  }
  // Que alguien esté cerca de cada punto peligroso
  hot.sort((a, b) => b.r - a.r);
  for (const { id, r } of hot.slice(0, 6)) v -= Math.min(...s.players.map((p) => DISTANCE[p.at][id])) * Math.min(r, 30) * 0.16;
  for (const p of s.players) for (const c of cityCards(p)) if (s.patches[NODE[c].threat] === 'none') v += 2.5;
  return v;
}

/** Con cinco SOC ya abiertos, el que menos falta hace */
function spareSoc(s: GameState): NodeId | undefined {
  const socs = socNodes(s);
  if (socs.length < MAX_SOCS) return undefined;
  const near2 = (id: NodeId) => Math.min(...socs.filter((x) => x !== id).map((x) => DISTANCE[id][x]));
  return socs.filter((id) => !s.players.some((p) => p.at === id)).sort((a, b) => near2(a) - near2(b))[0];
}

function options(s: GameState): Action[] {
  const me = activePlayer(s);
  const out: Action[] = [];
  for (const t of THREATS) {
    if (canPatch(s, t)) return [{ type: 'patch', threat: t, cards: pickCards(s, me, t) }];
    if (s.nodes[me.at].foci[t] > 0) out.push({ type: 'treat', threat: t });
  }
  if (canBuild(s)) out.push({ type: 'build', replace: spareSoc(s) });
  for (const o of shareOptions(s)) if (s.players[o.from].cpu || s.players[o.from].id === me.id || s.players[o.to].id !== me.id) out.push({ type: 'share', ...o });
  const pawns = me.role === 'coordinator' ? s.players.map((p) => p.id) : [me.id];
  for (const pawn of pawns) {
    for (const to of NODE_IDS) {
      // La forma más barata de llegar: `waysTo` las devuelve de menos a más gasto
      const [travel] = waysTo(s, pawn, to);
      if (travel) out.push({ type: 'move', pawn, to, travel });
    }
  }
  return out;
}

/** Gasta primero las cartas de ciudades menos útiles para viajar */
function pickCards(s: GameState, p: Player, t: Threat): NodeId[] {
  return cityCards(p, t).slice(0, cardsNeeded(p));
}

const keyOf = (s: GameState) =>
  s.actionsLeft + s.players.map((p) => `${p.at}:${p.hand.map((c) => c.id).sort().join(',')}`).join('|') + NODE_IDS.map((id) => THREATS.reduce((n, t) => n * 4 + s.nodes[id].foci[t], s.nodes[id].soc ? 1 : 0)).join('.') + THREATS.map((t) => s.patches[t]).join();

/** Mejor primera acción mirando todas las que quedan en el turno */
export function planTurn(start: GameState, width = 14): Action {
  return withoutLog(() => {
    const odds = infectionOdds(start);
    let best: { score: number; first: Action } = { score: evaluate(start, odds), first: { type: 'end' } };
    let beam: { s: GameState; first: Action | null; score: number }[] = [{ s: start, first: null, score: best.score }];
    const seen = new Set<string>();
    for (let depth = 0; depth < start.actionsLeft && beam.length > 0; depth++) {
      const next: typeof beam = [];
      for (const b of beam) {
        for (const a of options(b.s)) {
          const s = apply(b.s, a);
          if (!s) continue;
          const key = keyOf(s);
          if (seen.has(key)) continue;
          seen.add(key);
          const first = b.first ?? a;
          const score = evaluate(s, odds);
          // A igualdad, mejor lo que se consigue antes
          if (score > best.score + 0.01) best = { score, first };
          if (s.status === 'won') return first;
          if (canAct(s)) next.push({ s, first, score });
        }
      }
      beam = next.sort((x, y) => y.score - x.score).slice(0, width);
    }
    return best.first;
  });
}

/** Carta que menos falta hace al equipo */
export function worstCard(s: GameState, p: Player): string {
  const need = cardsNeeded(p);
  const value = (id: string) => {
    if (!NODE[id]) return 50;
    const t = NODE[id].threat;
    if (s.patches[t] !== 'none') return 0;
    const n = cityCards(p, t).length;
    const rival = Math.max(...s.players.map((q) => (q.id === p.id ? 0 : cityCards(q, t).length)));
    return n > need ? 1 : 10 * n - (rival > n ? 4 : 0);
  };
  return [...p.hand].sort((a, b) => value(a.id) - value(b.id))[0].id;
}

const threatens = (s: GameState, id: NodeId) => {
  const t = NODE[id].threat;
  return s.patches[t] === 'eradicated' ? 0 : s.nodes[id].foci[t] + (s.nodes[id].foci[t] === 3 ? 4 : 0);
};

/** Eventos: solo los que están en manos de la CPU */
function useEvent(s: GameState): Action | null {
  const mine = new Set(s.players.filter((p) => p.cpu).flatMap((p) => p.hand.filter((c) => c.kind === 'event').map((c) => c.id as string)));
  if (mine.size === 0) return null;
  const odds = infectionOdds(s);
  const expected = NODES.reduce((sum, n) => sum + (s.nodes[n.id].foci[n.threat] === 3 ? odds[n.id] : 0), 0);

  if (s.zeroday?.step === 2 && mine.has('blocklist') && s.infDiscard.length > 0) {
    const node = [...s.infDiscard].sort((a, b) => threatens(s, b) - threatens(s, a))[0];
    if (threatens(s, node) >= 7) return { type: 'blocklist', node };
  }
  if (s.phase === 'infect' && s.infectLeft === rate(s) && !s.skipInfection) {
    if (mine.has('forecast') && s.known.length === 0 && expected > 0.7) return { type: 'forecast', cpu: true };
    if (mine.has('maintenance') && expected > 0.7) return { type: 'maintenance' };
  }
  if (canAct(s) && s.actionsLeft === 4) {
    const me = activePlayer(s);
    const ready = THREATS.some((t) => s.patches[t] === 'none' && cityCards(me, t).length >= cardsNeeded(me));
    const socs = socNodes(s);
    if (ready && near(me.at, socs) >= 4) {
      if (mine.has('express')) return { type: 'express', to: me.at, replace: spareSoc(s) };
      if (mine.has('remote')) return { type: 'remote', pawn: me.id, to: socs[0] };
    }
    if (mine.has('express') && s.turn > 8 && socs.length < MAX_SOCS) {
      const to = [...NODE_IDS].sort((a, b) => near(b, socs) - near(a, socs))[0];
      return { type: 'express', to };
    }
  }
  return null;
}

/** Siguiente paso de la CPU, o null si le toca decidir a una persona */
export function cpuAction(s: GameState): Action | null {
  if (s.status !== 'playing') return null;
  if (s.forecast) {
    const { cpu, nodes } = s.forecast;
    if (!cpu) return null;
    return { type: 'order', nodes: [...nodes].sort((a, b) => threatens(s, a) - threatens(s, b)) };
  }
  const over = overLimit(s);
  if (over) return over.cpu ? { type: 'discard', player: over.id, card: worstCard(s, over) } : null;
  if (!activePlayer(s).cpu) return null;
  const event = useEvent(s);
  if (event) return event;
  // Con personas en la mesa, son ellas quienes hacen avanzar el día cero
  if (s.zeroday) return s.players.every((p) => p.cpu) ? { type: 'zeroday' } : null;
  if (s.phase === 'draw') return { type: 'draw' };
  if (s.phase === 'infect') return { type: 'infect' };
  return planTurn(s);
}

