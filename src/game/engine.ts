import { CARDS_FOR_PATCH, DIFFICULTIES, EVENT_IDS, EVENTS, MAX_FOCI, MAX_HAND, MAX_OUTBREAKS, MAX_SOCS, NODE, NODE_IDS, NODES, RATES, ROLES, START_NODE, THREAT_INFO, THREATS } from './data';
import { SCENARIOS } from './education';
import type { Action, Card, EventId, GameConfig, GameState, LogKind, NodeId, Player, Threat, Travel } from './types';

/**
 * Reglas de la partida. `apply` recibe un estado y una acción y devuelve el estado siguiente;
 * si la acción no está permitida, devuelve null.
 */
export type Rng = () => number;

export function shuffle<T>(list: readonly T[], rng: Rng = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const MAX_LOG = 150;
/** La CPU prueba miles de jugadas: mientras lo hace no se escribe el registro */
let muted = false;
export function withoutLog<T>(fn: () => T): T {
  muted = true;
  try {
    return fn();
  } finally {
    muted = false;
  }
}

function log(s: GameState, kind: LogKind, text: string): void {
  if (muted) return;
  s.log = [{ id: s.nextLogId++, turn: s.turn, kind, text }, ...s.log].slice(0, MAX_LOG);
}

function clone(s: GameState): GameState {
  const nodes: GameState['nodes'] = {};
  for (const id of NODE_IDS) nodes[id] = { foci: { ...s.nodes[id].foci }, soc: s.nodes[id].soc };
  return { ...s, nodes, players: s.players.map((p) => ({ ...p, hand: [...p.hand] })), patches: { ...s.patches }, stats: { ...s.stats } };
}

export const activePlayer = (s: GameState): Player => s.players[s.current];
export const rate = (s: GameState): number => RATES[s.rateIndex];
export const socNodes = (s: GameState): NodeId[] => NODE_IDS.filter((id) => s.nodes[id].soc);
export const totalFoci = (s: GameState, t: Threat): number => NODE_IDS.reduce((sum, id) => sum + s.nodes[id].foci[t], 0);
export const cardsNeeded = (p: Player): number => (p.role === 'patcher' ? CARDS_FOR_PATCH - 1 : CARDS_FOR_PATCH);
export const cityCards = (p: Player, t?: Threat): NodeId[] => p.hand.flatMap((c) => (c.kind === 'city' && (!t || NODE[c.id].threat === t) ? [c.id] : []));
/** Quién tiene que descartar antes de seguir */
export const overLimit = (s: GameState): Player | undefined => s.players.find((p) => p.hand.length > MAX_HAND);
export const canAct = (s: GameState): boolean => s.status === 'playing' && s.phase === 'actions' && s.actionsLeft > 0 && !s.zeroday && !s.forecast && !overLimit(s);
export const eventOwner = (s: GameState, id: EventId): Player | undefined => s.players.find((p) => p.hand.some((c) => c.id === id));

export function isolatedNodes(s: GameState): Set<NodeId> {
  const p = s.players.find((x) => x.role === 'isolator');
  return new Set(p ? [p.at, ...NODE[p.at].neighbors] : []);
}

function checkEradicated(s: GameState, t: Threat): void {
  if (s.patches[t] !== 'patched' || totalFoci(s, t) > 0) return;
  s.patches[t] = 'eradicated';
  log(s, 'patch', `${THREAT_INFO[t].name}: erradicado. Ya no aparecerán focos nuevos.`);
}

/** Respuesta limpia gratis lo que ya tiene parche en la ciudad donde está */
function autoClean(s: GameState): void {
  const p = s.players.find((x) => x.role === 'responder');
  if (!p) return;
  for (const t of THREATS) {
    const n = s.nodes[p.at].foci[t];
    if (n === 0 || s.patches[t] !== 'patched') continue;
    s.nodes[p.at].foci[t] = 0;
    s.stats.removed += n;
    p.removed += n;
    log(s, 'action', `${p.name} limpia ${n} de ${THREAT_INFO[t].name} en ${NODE[p.at].name} sin gastar acción.`);
    checkEradicated(s, t);
  }
}

function lose(s: GameState, reason: NonNullable<GameState['lossReason']>, threat: Threat | null, text: string): void {
  s.status = 'lost';
  s.lossReason = reason;
  s.lossThreat = threat;
  log(s, 'outbreak', text);
}

/** Añade un foco o, si la ciudad ya tiene tres, provoca un brote. `chain` guarda las ciudades que ya han brotado. */
function addFocus(s: GameState, id: NodeId, t: Threat, chain: NodeId[]): 'placed' | 'blocked' | 'outbreak' | 'none' {
  if (s.status !== 'playing' || s.patches[t] === 'eradicated' || chain.includes(id)) return 'none';
  const guarded = s.patches[t] === 'patched' && s.players.some((p) => p.role === 'responder' && p.at === id);
  if (guarded || isolatedNodes(s).has(id)) {
    log(s, 'info', `${NODE[id].name} está protegida: no aparece ningún foco.`);
    return 'blocked';
  }
  const foci = s.nodes[id].foci;
  s.flashes = [...s.flashes, id];
  if (foci[t] < 3) {
    foci[t] += 1;
    if (totalFoci(s, t) > MAX_FOCI) lose(s, 'foci', t, `${THREAT_INFO[t].name} supera los ${MAX_FOCI} focos activos.`);
    return 'placed';
  }
  chain.push(id);
  s.outbreaks += 1;
  s.stats.longestChain = Math.max(s.stats.longestChain, chain.length);
  log(s, 'outbreak', `Brote de ${THREAT_INFO[t].name} en ${NODE[id].name}: salta a las ciudades conectadas.`);
  if (s.outbreaks >= MAX_OUTBREAKS) {
    lose(s, 'outbreaks', t, `Se ha llegado a ${MAX_OUTBREAKS} brotes.`);
    return 'outbreak';
  }
  for (const n of NODE[id].neighbors) addFocus(s, n, t, chain);
  return 'outbreak';
}

function takeTop(s: GameState): NodeId | undefined {
  const [id, ...rest] = s.infDeck;
  if (id) forget(s, id, rest);
  return id;
}

function forget(s: GameState, id: NodeId, deck: NodeId[]): void {
  s.infDeck = deck;
  s.infDiscard = [...s.infDiscard, id];
  s.known = s.known.filter((n) => n !== id);
  s.pools = s.pools.map((p) => p.filter((n) => n !== id)).filter((p) => p.length > 0);
}

export function createGame(config: GameConfig, rng: Rng = Math.random): GameState {
  const zerodays = DIFFICULTIES[config.difficulty].zerodays;
  const players: Player[] = config.players.map((p, id) => ({ id, name: p.name.trim() || ROLES[p.role].name, role: p.role, cpu: p.cpu, at: START_NODE, hand: [], hopUsed: false, removed: 0, patches: 0 }));
  const cards: Card[] = shuffle([...NODE_IDS.map((id): Card => ({ kind: 'city', id })), ...EVENT_IDS.map((id): Card => ({ kind: 'event', id }))], rng);
  const handSize = 6 - players.length;
  for (const p of players) p.hand = cards.splice(0, handSize);

  // Una carta de día cero en cada montón, para que se repartan a lo largo de la partida
  const piles: Card[][] = Array.from({ length: zerodays }, (_, i) => [{ kind: 'zeroday', id: `zeroday${i + 1}` }]);
  cards.forEach((c, i) => piles[i % zerodays].push(c));

  const s: GameState = {
    version: 1, status: 'playing', lossReason: null, lossThreat: null, difficulty: config.difficulty, scenario: config.scenario,
    turn: 1, current: 0, phase: 'actions', actionsLeft: 4, drawsLeft: 0, infectLeft: 0, outbreaks: 0, rateIndex: 0,
    patches: { botnet: 'none', ransomware: 'none', worm: 'none', spyware: 'none' },
    nodes: Object.fromEntries(NODE_IDS.map((id) => [id, { foci: { botnet: 0, ransomware: 0, worm: 0, spyware: 0 }, soc: id === START_NODE }])),
    players, deck: piles.flatMap((p) => shuffle(p, rng)), discard: [], infDeck: shuffle(NODE_IDS, rng), infDiscard: [], removed: [], pools: [], known: [],
    skipInfection: false, zeroday: null, forecast: null, flashes: [], log: [], nextLogId: 1,
    stats: { removed: 0, zerodays: 0, socs: 1, events: 0, longestChain: 0, quizAsked: [], quizRight: 0 },
  };
  const fixed = SCENARIOS[config.scenario].start;
  const start = fixed.length > 0 ? fixed : s.infDeck.slice(0, 9);
  s.infDeck = s.infDeck.filter((id) => !start.includes(id));
  s.infDiscard = [...start];
  start.forEach((id, i) => {
    s.nodes[id].foci[NODE[id].threat] = 3 - Math.floor(i / 3);
  });
  log(s, 'infection', `Focos iniciales: ${start.map((id, i) => `${NODE[id].name} ${3 - Math.floor(i / 3)}`).join(', ')}.`);
  log(s, 'info', `Empieza ${players[0].name} en ${NODE[START_NODE].name}.`);
  return s;
}

/** Formas que tiene quien juega de llevar un peón a una ciudad */
export function waysTo(s: GameState, pawnId: number, to: NodeId): Travel[] {
  if (!canAct(s)) return [];
  const me = activePlayer(s);
  const pawn = s.players[pawnId];
  if (!pawn || pawn.at === to || (pawnId !== me.id && me.role !== 'coordinator')) return [];
  const out: Travel[] = [];
  if (NODE[pawn.at].neighbors.includes(to)) out.push({ by: 'link' });
  if (s.nodes[pawn.at].soc && s.nodes[to].soc) out.push({ by: 'soc' });
  if (me.role === 'coordinator' && s.players.some((p) => p.id !== pawnId && p.at === to)) out.push({ by: 'join' });
  const cards = cityCards(me);
  if (cards.includes(to)) out.push({ by: 'direct', card: to });
  if (cards.includes(pawn.at)) out.push({ by: 'charter', card: pawn.at });
  if (me.role === 'architect' && !me.hopUsed && s.nodes[me.at].soc) for (const card of cards) if (card !== to && card !== me.at) out.push({ by: 'hop', card });
  return out;
}

export interface ShareOption {
  from: number;
  to: number;
  card: NodeId;
}

export function shareOptions(s: GameState): ShareOption[] {
  if (!canAct(s)) return [];
  const me = activePlayer(s);
  return s.players
    .filter((p) => p.id !== me.id && p.at === me.at)
    .flatMap((mate) => [[me, mate], [mate, me]].flatMap(([from, to]) => cityCards(from).filter((c) => from.role === 'intel' || c === me.at).map((card) => ({ from: from.id, to: to.id, card }))));
}

export function canPatch(s: GameState, t: Threat): boolean {
  const me = activePlayer(s);
  return canAct(s) && s.nodes[me.at].soc && s.patches[t] === 'none' && cityCards(me, t).length >= cardsNeeded(me);
}

export function canBuild(s: GameState): boolean {
  const me = activePlayer(s);
  return canAct(s) && !s.nodes[me.at].soc && (me.role === 'architect' || cityCards(me).includes(me.at));
}

function dropCard(s: GameState, p: Player, id: string): boolean {
  const i = p.hand.findIndex((c) => c.id === id);
  if (i < 0) return false;
  s.discard = [...s.discard, p.hand[i]];
  p.hand.splice(i, 1);
  return true;
}

function openSoc(s: GameState, at: NodeId, replace?: NodeId): boolean {
  if (!NODE[at] || s.nodes[at].soc) return false;
  if (socNodes(s).length >= MAX_SOCS) {
    if (!replace || !s.nodes[replace]?.soc) return false;
    s.nodes[replace].soc = false;
  }
  s.nodes[at].soc = true;
  s.stats.socs += 1;
  return true;
}

/** Avanza de fase cuando no queda nada pendiente */
function settle(s: GameState): void {
  if (s.status !== 'playing' || s.zeroday || s.forecast || overLimit(s)) return;
  if (s.phase === 'actions' && s.actionsLeft === 0) {
    s.phase = 'draw';
    s.drawsLeft = 2;
  } else if (s.phase === 'draw' && s.drawsLeft === 0) {
    s.phase = 'infect';
    s.infectLeft = rate(s);
  }
  if (s.phase === 'infect' && s.skipInfection) {
    s.skipInfection = false;
    s.infectLeft = 0;
    log(s, 'event', 'Ventana de mantenimiento: este turno no hay propagación.');
  }
  if (s.phase === 'infect' && s.infectLeft === 0) {
    s.current = (s.current + 1) % s.players.length;
    s.turn += 1;
    s.phase = 'actions';
    s.actionsLeft = 4;
    for (const p of s.players) p.hopUsed = false;
  }
}

/** Devuelve false si la acción no está permitida */
function run(s: GameState, a: Action, rng: Rng): boolean {
  const me = activePlayer(s);
  const free = s.status === 'playing' && !s.forecast;
  const useEvent = (id: EventId): Player | null => {
    const owner = free ? eventOwner(s, id) : undefined;
    if (!owner) return null;
    dropCard(s, owner, id);
    s.stats.events += 1;
    return owner;
  };

  switch (a.type) {
    case 'move': {
      const { travel } = a;
      const same = (t: Travel) => t.by === travel.by && ('card' in t ? t.card : '') === ('card' in travel ? travel.card : '');
      if (!waysTo(s, a.pawn, a.to).some(same)) return false;
      const pawn = s.players[a.pawn];
      if ('card' in travel) dropCard(s, me, travel.card);
      if (travel.by === 'hop') me.hopUsed = true;
      pawn.at = a.to;
      s.actionsLeft -= 1;
      log(s, 'action', `${me.name} ${pawn.id === me.id ? 'va' : `lleva a ${pawn.name}`} a ${NODE[a.to].name}${'card' in travel ? ` gastando la carta ${NODE[travel.card].name}` : ''}.`);
      autoClean(s);
      return true;
    }
    case 'treat': {
      const foci = s.nodes[me.at].foci;
      if (!canAct(s) || foci[a.threat] === 0) return false;
      const n = me.role === 'responder' || s.patches[a.threat] === 'patched' ? foci[a.threat] : 1;
      foci[a.threat] -= n;
      me.removed += n;
      s.stats.removed += n;
      s.actionsLeft -= 1;
      log(s, 'action', `${me.name} limpia ${n} de ${THREAT_INFO[a.threat].name} en ${NODE[me.at].name}.`);
      checkEradicated(s, a.threat);
      return true;
    }
    case 'build':
      if (!canBuild(s) || !openSoc(s, me.at, a.replace)) return false;
      if (me.role !== 'architect') dropCard(s, me, me.at);
      s.actionsLeft -= 1;
      log(s, 'action', `${me.name} abre un SOC en ${NODE[me.at].name}.`);
      return true;
    case 'share': {
      if (!shareOptions(s).some((o) => o.from === a.from && o.to === a.to && o.card === a.card)) return false;
      const from = s.players[a.from];
      const i = from.hand.findIndex((c) => c.id === a.card);
      s.players[a.to].hand.push(...from.hand.splice(i, 1));
      s.actionsLeft -= 1;
      log(s, 'action', `${from.name} entrega la carta ${NODE[a.card].name} a ${s.players[a.to].name}.`);
      return true;
    }
    case 'patch': {
      const mine = cityCards(me, a.threat);
      if (!canPatch(s, a.threat) || a.cards.length !== cardsNeeded(me) || new Set(a.cards).size !== a.cards.length || !a.cards.every((c) => mine.includes(c))) return false;
      for (const c of a.cards) dropCard(s, me, c);
      s.patches[a.threat] = 'patched';
      me.patches += 1;
      log(s, 'patch', `${me.name} desarrolla el parche contra ${THREAT_INFO[a.threat].name}.`);
      if (a.quiz) {
        s.stats.quizAsked = [...s.stats.quizAsked, a.quiz.id];
        if (a.quiz.right) s.stats.quizRight += 1;
      }
      if (!a.quiz?.right) s.actionsLeft -= 1;
      autoClean(s);
      checkEradicated(s, a.threat);
      if (THREATS.every((t) => s.patches[t] !== 'none')) {
        s.status = 'won';
        log(s, 'patch', 'Los cuatro parches están listos.');
      }
      return true;
    }
    case 'end':
      if (!canAct(s)) return false;
      s.actionsLeft = 0;
      return true;
    case 'draw': {
      if (!free || s.phase !== 'draw' || s.drawsLeft === 0 || s.zeroday || overLimit(s)) return false;
      const [card, ...rest] = s.deck;
      if (!card) {
        lose(s, 'deck', null, 'No quedan cartas que robar.');
        return true;
      }
      s.deck = rest;
      s.drawsLeft -= 1;
      if (card.kind === 'zeroday') {
        s.zeroday = { step: 1, node: null, placed: 0, blocked: false, chain: [] };
        s.discard = [...s.discard, card];
        log(s, 'zeroday', `${me.name} roba una carta de día cero.`);
      } else {
        me.hand.push(card);
        log(s, 'info', `${me.name} roba ${card.kind === 'city' ? NODE[card.id].name : EVENTS[card.id].name}.`);
      }
      return true;
    }
    case 'zeroday': {
      if (!free || !s.zeroday) return false;
      if (s.zeroday.step === 2) {
        // Las ciudades que ya habían salido vuelven arriba del mazo
        const back = shuffle(s.infDiscard, rng);
        s.infDeck = [...back, ...s.infDeck];
        s.infDiscard = [];
        s.known = [];
        if (back.length > 0) s.pools = [back, ...s.pools];
        s.zeroday = null;
        log(s, 'zeroday', `Vuelven arriba del mazo las ${back.length} ciudades que ya habían salido.`);
        return true;
      }
      s.rateIndex = Math.min(s.rateIndex + 1, RATES.length - 1);
      s.stats.zerodays += 1;
      s.flashes = [];
      const node = s.infDeck.at(-1) ?? null;
      const chain: NodeId[] = [];
      let placed = 0;
      let blocked = false;
      if (node) {
        forget(s, node, s.infDeck.slice(0, -1));
        for (let i = 0; i < 3; i++) {
          const r = addFocus(s, node, NODE[node].threat, chain);
          if (r === 'placed') placed += 1;
          else {
            blocked = r === 'blocked';
            break;
          }
        }
        log(s, 'zeroday', `Día cero en ${NODE[node].name}: ${placed === 0 ? 'ningún foco nuevo' : `${placed} ${placed === 1 ? 'foco nuevo' : 'focos nuevos'}`}. Se revelarán ${rate(s)} ciudades por turno.`);
      }
      s.zeroday = { step: 2, node, placed, blocked, chain };
      return true;
    }
    case 'infect': {
      if (!free || s.phase !== 'infect' || s.infectLeft === 0) return false;
      if (s.infectLeft === rate(s)) s.flashes = [];
      s.infectLeft -= 1;
      const id = takeTop(s);
      if (!id) return true;
      const t = NODE[id].threat;
      const r = addFocus(s, id, t, []);
      if (r === 'placed') log(s, 'infection', `${THREAT_INFO[t].name}: un foco más en ${NODE[id].name}.`);
      else if (r === 'none') log(s, 'info', `${NODE[id].name}: sin efecto, ${THREAT_INFO[t].name} está erradicado.`);
      return true;
    }
    case 'discard': {
      const p = s.players[a.player];
      if (!free || !p || p.hand.length <= MAX_HAND || !dropCard(s, p, a.card)) return false;
      const c = s.discard.at(-1)!;
      log(s, 'info', `${p.name} descarta ${c.kind === 'event' ? EVENTS[c.id].name : NODE[c.id].name}.`);
      return true;
    }
    case 'maintenance': {
      const owner = useEvent('maintenance');
      if (!owner) return false;
      s.skipInfection = true;
      log(s, 'event', `${owner.name} usa Ventana de mantenimiento.`);
      return true;
    }
    case 'remote': {
      const pawn = s.players[a.pawn];
      if (!pawn || !NODE[a.to] || pawn.at === a.to) return false;
      const owner = useEvent('remote');
      if (!owner) return false;
      pawn.at = a.to;
      log(s, 'event', `${owner.name} usa Acceso remoto: ${pawn.name} aparece en ${NODE[a.to].name}.`);
      autoClean(s);
      return true;
    }
    case 'express': {
      const owner = useEvent('express');
      if (!owner || !openSoc(s, a.to, a.replace)) return false;
      log(s, 'event', `${owner.name} usa Despliegue exprés: nuevo SOC en ${NODE[a.to].name}.`);
      return true;
    }
    case 'forecast': {
      const owner = useEvent('forecast');
      if (!owner) return false;
      // La carta se gasta al mirar: si se pudiera cancelar, se vería el futuro gratis
      s.forecast = { cpu: a.cpu === true, nodes: s.infDeck.slice(0, 6) };
      log(s, 'event', `${owner.name} usa Análisis predictivo.`);
      return true;
    }
    case 'order': {
      const f = s.forecast?.nodes;
      if (!f || a.nodes.length !== f.length || [...a.nodes].sort().join() !== [...f].sort().join()) return false;
      s.infDeck = [...a.nodes, ...s.infDeck.slice(f.length)];
      s.known = [...a.nodes];
      s.forecast = null;
      return true;
    }
    case 'blocklist': {
      if (!s.infDiscard.includes(a.node)) return false;
      const owner = useEvent('blocklist');
      if (!owner) return false;
      s.infDiscard = s.infDiscard.filter((n) => n !== a.node);
      s.removed = [...s.removed, a.node];
      log(s, 'event', `${owner.name} usa Lista de bloqueo: ${NODE[a.node].name} no volverá a salir.`);
      return true;
    }
  }
}

export function apply(prev: GameState, action: Action, rng: Rng = Math.random): GameState | null {
  const s = clone(prev);
  if (!run(s, action, rng)) return null;
  settle(s);
  return s;
}

/** Probabilidad de que cada ciudad salga en la próxima propagación, con lo que sabe todo el equipo */
export function infectionOdds(s: GameState): Record<NodeId, number> {
  const odds: Record<NodeId, number> = Object.fromEntries(NODE_IDS.map((id) => [id, 0]));
  let left = s.phase === 'infect' ? s.infectLeft : rate(s);
  const known = new Set(s.known);
  for (const id of s.known.slice(0, left)) odds[id] = 1;
  left -= Math.min(left, s.known.length);
  const inPools = new Set(s.pools.flat());
  const out = new Set([...s.infDiscard, ...s.removed]);
  const rest = NODE_IDS.filter((id) => !out.has(id) && !inPools.has(id));
  for (const pool of [...s.pools, rest].map((p) => p.filter((id) => !known.has(id)))) {
    if (left <= 0) break;
    const take = Math.min(left, pool.length);
    for (const id of pool) odds[id] = take / pool.length;
    left -= take;
  }
  for (const n of NODES) if (s.patches[n.threat] === 'eradicated') odds[n.id] = 0;
  return odds;
}
