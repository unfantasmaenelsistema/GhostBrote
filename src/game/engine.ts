import {
  CITIES,
  CITY_MAP,
  DIFFICULTY_EPIDEMICS,
  EVENTS,
  INITIAL_CUBES_PER_COLOR,
  MAX_HAND_SIZE,
  MAX_OUTBREAKS,
  MAX_SOCS,
  PROPAGATION_RATES,
  ROLES,
  STARTING_SOC_CITY,
  THREAT_COLORS,
  THREAT_META,
} from './data';
import { SCENARIO_MAP } from './education';
import {
  ActionResult,
  CityId,
  CityState,
  EventType,
  GameConfig,
  GameState,
  LogCategory,
  PlayerCard,
  PlayerState,
  RoleId,
  ThreatColor,
} from './types';

export type Rng = () => number;

const defaultRng: Rng = () => Math.random();

export function shuffle<T>(arr: T[], rng: Rng = defaultRng): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function cloneState(state: GameState): GameState {
  return {
    ...state,
    cubeReserve: { ...state.cubeReserve },
    patches: { ...state.patches },
    cities: Object.fromEntries(
      Object.entries(state.cities).map(([id, c]) => [id, { cubes: { ...c.cubes }, hasSoc: c.hasSoc }])
    ),
    players: state.players.map((p) => ({ ...p, hand: [...p.hand] })),
    playerDeck: [...state.playerDeck],
    playerDiscard: [...state.playerDiscard],
    infectionDeck: [...state.infectionDeck],
    infectionDiscard: [...state.infectionDiscard],
    removedFromGame: [...state.removedFromGame],
    epidemicTopPools: (state.epidemicTopPools ?? []).map((pool) => [...pool]),
    pendingDraw: state.pendingDraw
      ? { cardsRemainingToDraw: state.pendingDraw.cardsRemainingToDraw, drawnThisPhase: [...state.pendingDraw.drawnThisPhase] }
      : null,
    pendingEpidemic: state.pendingEpidemic
      ? {
          ...state.pendingEpidemic,
          outbreaksTriggered: state.pendingEpidemic.outbreaksTriggered
            ? [...state.pendingEpidemic.outbreaksTriggered]
            : undefined,
        }
      : null,
    pendingPredictiveAnalysis: state.pendingPredictiveAnalysis
      ? { ...state.pendingPredictiveAnalysis, topCards: [...state.pendingPredictiveAnalysis.topCards] }
      : null,
    lastFlashes: [...state.lastFlashes],
    log: [...state.log],
    stats: {
      ...state.stats,
      turnOutbreaksMap: { ...(state.stats.turnOutbreaksMap ?? {}) },
      mitigationsByRole: { ...(state.stats.mitigationsByRole ?? {}) },
      patchesByRole: { ...(state.stats.patchesByRole ?? {}) },
    },
  };
}

export function addLog(state: GameState, category: LogCategory, message: string): void {
  state.log.unshift({
    id: state.nextLogId++,
    turn: state.turnNumber,
    category,
    message,
  });
  if (state.log.length > 140) {
    state.log.length = 140;
  }
}

export function getPropagationRate(state: GameState): number {
  return PROPAGATION_RATES[Math.min(state.rateIndex, PROPAGATION_RATES.length - 1)];
}

export function getSocCities(state: GameState): CityId[] {
  return Object.entries(state.cities)
    .filter(([, cs]) => cs.hasSoc)
    .map(([id]) => id);
}

export function getTotalBoardCubes(state: GameState, color: ThreatColor): number {
  let total = 0;
  for (const city of Object.values(state.cities)) {
    total += city.cubes[color];
  }
  return total;
}

export function getQuarantinedCities(state: GameState): Set<CityId> {
  const q = new Set<CityId>();
  for (const p of state.players) {
    if (p.roleId === 'quarantine') {
      q.add(p.cityId);
      const def = CITY_MAP[p.cityId];
      if (def) {
        for (const n of def.neighbors) {
          q.add(n);
        }
      }
    }
  }
  return q;
}

export function isCityQuarantined(state: GameState, cityId: CityId): boolean {
  return getQuarantinedCities(state).has(cityId);
}

export function getPatchCardRequirement(player: PlayerState): number {
  return player.roleId === 'patch_analyst' ? 4 : 5;
}

export function checkAndMarkEradication(state: GameState, color: ThreatColor): boolean {
  if (state.patches[color] === 'patched' && getTotalBoardCubes(state, color) === 0) {
    state.patches[color] = 'eradicated';
    addLog(
      state,
      'patch',
      `¡ERRADICADO! La amenaza ${THREAT_META[color].label} (${THREAT_META[color].threatName}) ha sido eliminada por completo y no generará nuevos cubos.`
    );
    return true;
  }
  return false;
}

export function applyCSIRTPower(state: GameState, cityId: CityId): number {
  const hasCsirtHere = state.players.some((p) => p.roleId === 'csirt' && p.cityId === cityId);
  if (!hasCsirtHere) return 0;

  let removed = 0;
  const city = state.cities[cityId];
  for (const color of THREAT_COLORS) {
    if (state.patches[color] === 'patched' && city.cubes[color] > 0) {
      const count = city.cubes[color];
      city.cubes[color] = 0;
      state.cubeReserve[color] += count;
      state.stats.cubesMitigated += count;
      state.stats.mitigationsByRole.csirt = (state.stats.mitigationsByRole.csirt ?? 0) + count;
      removed += count;
      addLog(
        state,
        'action',
        `Respuesta CSIRT eliminó automáticamente ${count} cubo(s) de ${THREAT_META[color].label} parcheado en ${CITY_MAP[cityId].name}.`
      );
      checkAndMarkEradication(state, color);
    }
  }
  return removed;
}

export function checkVictory(state: GameState): void {
  if (state.status !== 'playing') return;
  const allPatched = THREAT_COLORS.every((c) => state.patches[c] === 'patched' || state.patches[c] === 'eradicated');
  if (allPatched) {
    state.status = 'victory';
    addLog(state, 'victory', '¡VICTORIA GLOBAL! Los 4 Parches han sido desarrollados y la red mundial está asegurada.');
  }
}

export function placeCube(
  state: GameState,
  cityId: CityId,
  color: ThreatColor,
  chainVisited: Set<CityId> = new Set(),
  outbreaksOut: CityId[] = [],
  nowMs: number = Date.now(),
  ignoreQuarantine = false
): { placed: number; blockedByQuarantine: boolean; eradicated: boolean } {
  if (state.status !== 'playing') {
    return { placed: 0, blockedByQuarantine: false, eradicated: false };
  }

  // Eradicated threats never spawn new cubes
  if (state.patches[color] === 'eradicated') {
    return { placed: 0, blockedByQuarantine: false, eradicated: true };
  }

  // CSIRT automatically prevents placing cubes of a PATCHED color in their current node
  const csirtHere = state.players.some((p) => p.roleId === 'csirt' && p.cityId === cityId);
  if (csirtHere && state.patches[color] === 'patched') {
    addLog(
      state,
      'info',
      `Respuesta CSIRT bloqueó un cubo ${THREAT_META[color].label} parcheado en ${CITY_MAP[cityId].name}.`
    );
    return { placed: 0, blockedByQuarantine: true, eradicated: false };
  }

  // Quarantine Specialist blocks placement and outbreaks in their node and adjacent nodes
  if (!ignoreQuarantine && isCityQuarantined(state, cityId)) {
    addLog(
      state,
      'info',
      `Cuarentena activa: se bloqueó la propagación (${THREAT_META[color].label}) en ${CITY_MAP[cityId].name}.`
    );
    return { placed: 0, blockedByQuarantine: true, eradicated: false };
  }

  const city = state.cities[cityId];

  // Outbreak check: if city already has 3 cubes of this color, do NOT add a 4th!
  if (city.cubes[color] >= 3) {
    if (chainVisited.has(cityId)) {
      return { placed: 0, blockedByQuarantine: false, eradicated: false };
    }
    chainVisited.add(cityId);
    outbreaksOut.push(cityId);
    state.outbreaks += 1;
    state.stats.outbreaksTotal += 1;
    const turnCount = (state.stats.turnOutbreaksMap[state.turnNumber] ?? 0) + 1;
    state.stats.turnOutbreaksMap[state.turnNumber] = turnCount;
    if (turnCount >= state.stats.peakOutbreaksInTurn) {
      state.stats.peakOutbreaksInTurn = turnCount;
      state.stats.peakTurn = state.turnNumber;
    }
    if (outbreaksOut.length > state.stats.longestOutbreakChain) {
      state.stats.longestOutbreakChain = outbreaksOut.length;
    }
    state.lastFlashes.push({ cityId, color, isOutbreak: true, timestamp: nowMs });
    addLog(
      state,
      'outbreak',
      `¡BROTE EN CADENA #${state.outbreaks}! ${CITY_MAP[cityId].name} (${THREAT_META[color].label}) se desborda hacia nodos adyacentes.`
    );

    if (state.outbreaks >= MAX_OUTBREAKS) {
      state.status = 'defeat';
      state.defeatReason = 'outbreaks';
      state.defeatColor = color;
      addLog(state, 'defeat', 'COLAPSO GLOBAL: el marcador de Brotes alcanzó 8/8.');
      return { placed: 0, blockedByQuarantine: false, eradicated: false };
    }

    for (const neighborId of CITY_MAP[cityId].neighbors) {
      if (state.status !== 'playing') break;
      placeCube(state, neighborId, color, chainVisited, outbreaksOut, nowMs, false);
    }
    return { placed: 0, blockedByQuarantine: false, eradicated: false };
  }

  // Check cube reserve depletion
  if (state.cubeReserve[color] <= 0) {
    state.status = 'defeat';
    state.defeatReason = 'cubes';
    state.defeatColor = color;
    addLog(
      state,
      'defeat',
      `COLAPSO GLOBAL: se agotó la reserva de cubos de amenaza ${THREAT_META[color].label} (${THREAT_META[color].threatName}).`
    );
    return { placed: 0, blockedByQuarantine: false, eradicated: false };
  }

  city.cubes[color] += 1;
  state.cubeReserve[color] -= 1;
  state.lastFlashes.push({ cityId, color, isOutbreak: false, timestamp: nowMs });
  return { placed: 1, blockedByQuarantine: false, eradicated: false };
}

export function createInitialState(config: GameConfig, rng: Rng = defaultRng): GameState {
  const playerCount = Math.max(2, Math.min(4, config.players.length));
  const selectedPlayers = config.players.slice(0, playerCount);

  // Initialize cities
  const cities: Record<CityId, CityState> = {};
  for (const c of CITIES) {
    cities[c.id] = {
      cubes: { blue: 0, yellow: 0, black: 0, red: 0 },
      hasSoc: c.id === STARTING_SOC_CITY,
    };
  }

  // Initialize players in Atlanta
  const players: PlayerState[] = selectedPlayers.map((p, idx) => ({
    id: idx,
    name: p.name.trim() || `Especialista ${idx + 1}`,
    roleId: p.roleId,
    cityId: STARTING_SOC_CITY,
    hand: [],
    isCpu: p.isCpu,
    architectSpecialUsedThisTurn: false,
  }));

  // Build infection deck (48 cities shuffled)
  const infectionDeck: CityId[] = shuffle(
    CITIES.map((c) => c.id),
    rng
  );
  const infectionDiscard: CityId[] = [];

  // Build player deck (48 city cards + 5 event cards)
  const cityCards: PlayerCard[] = CITIES.map((c) => ({
    kind: 'city',
    id: `city_${c.id}`,
    cityId: c.id,
    color: c.color,
  }));
  const eventCards: PlayerCard[] = (Object.keys(EVENTS) as EventType[]).map((et) => ({
    kind: 'event',
    id: `event_${et}`,
    eventType: et,
  }));

  let baseDeck = shuffle([...cityCards, ...eventCards], rng);

  // Deal starting hands: 2p -> 4, 3p -> 3, 4p -> 2
  const handSize = playerCount === 2 ? 4 : playerCount === 3 ? 3 : 2;
  for (let round = 0; round < handSize; round++) {
    for (const player of players) {
      const card = baseDeck.shift();
      if (card) player.hand.push(card);
    }
  }

  // Official Epidemic setup: split remaining deck into k equal-ish piles, shuffle 1 epidemic into each, stack
  const numEpidemics = DIFFICULTY_EPIDEMICS[config.difficulty].epidemics;
  const piles: PlayerCard[][] = Array.from({ length: numEpidemics }, () => []);
  baseDeck.forEach((card, idx) => {
    piles[idx % numEpidemics].push(card);
  });

  const stackedDeck: PlayerCard[] = [];
  for (let i = 0; i < numEpidemics; i++) {
    const pileWithEpidemic: PlayerCard[] = [
      ...piles[i],
      { kind: 'epidemic', id: `epidemic_${i + 1}` },
    ];
    stackedDeck.push(...shuffle(pileWithEpidemic, rng));
  }

  const state: GameState = {
    version: 1,
    status: 'playing',
    defeatReason: null,
    defeatColor: null,
    difficulty: config.difficulty,
    turnNumber: 1,
    currentPlayerIndex: 0,
    phase: 'actions',
    actionsRemaining: 4,
    outbreaks: 0,
    rateIndex: 0,
    cubeReserve: {
      blue: INITIAL_CUBES_PER_COLOR,
      yellow: INITIAL_CUBES_PER_COLOR,
      black: INITIAL_CUBES_PER_COLOR,
      red: INITIAL_CUBES_PER_COLOR,
    },
    patches: {
      blue: 'undiscovered',
      yellow: 'undiscovered',
      black: 'undiscovered',
      red: 'undiscovered',
    },
    cities,
    players,
    playerDeck: stackedDeck,
    playerDiscard: [],
    infectionDeck,
    infectionDiscard,
    removedFromGame: [],
    epidemicTopPools: [],
    scenarioId: config.scenarioId ?? 'random',
    tutorialEnabled: Boolean(config.tutorialEnabled),
    skipNextPropagation: false,
    pendingDraw: null,
    pendingEpidemic: null,
    pendingPredictiveAnalysis: null,
    propagationCardsRemaining: 0,
    lastFlashes: [],
    log: [],
    nextLogId: 1,
    stats: {
      cubesMitigated: 0,
      outbreaksTotal: 0,
      epidemicsResolved: 0,
      socsBuilt: 1,
      eventsPlayed: 0,
      longestOutbreakChain: 0,
      peakTurn: 1,
      peakOutbreaksInTurn: 0,
      turnOutbreaksMap: {},
      mitigationsByRole: {},
      patchesByRole: {},
      quizCorrect: 0,
      quizTotal: 0,
    },
  };

  const scenario = SCENARIO_MAP[state.scenarioId] ?? SCENARIO_MAP.random;
  addLog(
    state,
    'info',
    `Operación iniciada — ${scenario.name} (${DIFFICULTY_EPIDEMICS[config.difficulty].label}: ${numEpidemics} Zero-Day). SOC inicial desplegado en Atlanta.`
  );

  // Official Initial Infection: 3 cards (3 cubes), 3 cards (2 cubes), 3 cards (1 cube)
  if (scenario.initialInfection.length === 9) {
    for (const item of scenario.initialInfection) {
      const idx = state.infectionDeck.indexOf(item.cityId);
      if (idx !== -1) {
        state.infectionDeck.splice(idx, 1);
      }
      state.infectionDiscard.push(item.cityId);
      const cityDef = CITY_MAP[item.cityId];
      state.cities[item.cityId].cubes[cityDef.color] += item.cubes;
      state.cubeReserve[cityDef.color] -= item.cubes;
      addLog(
        state,
        'infection',
        `Infección inicial (${scenario.name}): ${cityDef.name} recibe ${item.cubes} cubo(s) de ${THREAT_META[cityDef.color].label}.`
      );
    }
  } else {
    const initialBatches = [3, 2, 1];
    for (const cubeCount of initialBatches) {
      for (let i = 0; i < 3; i++) {
        const cityId = state.infectionDeck.shift();
        if (!cityId) continue;
        state.infectionDiscard.push(cityId);
        const cityDef = CITY_MAP[cityId];
        // Initial setup places cubes directly without quarantine blocking
        state.cities[cityId].cubes[cityDef.color] += cubeCount;
        state.cubeReserve[cityDef.color] -= cubeCount;
        addLog(
          state,
          'infection',
          `Infección inicial: ${cityDef.name} recibe ${cubeCount} cubo(s) de ${THREAT_META[cityDef.color].label}.`
        );
      }
    }
  }

  // Note: official Pandemic starts with the player whose city card has the highest population,
  // or Player 1 as configured by the group. Keeping Player 1 first matches explicit local selection.
  addLog(
    state,
    'info',
    `Turno 1 — ${players[0].name} (${ROLES[players[0].roleId].name}).`
  );

  return state;
}

export function getActivePlayer(state: GameState): PlayerState {
  return state.players[state.currentPlayerIndex];
}

function canControlPawn(actor: PlayerState, pawnId: number): boolean {
  return actor.id === pawnId || actor.roleId === 'soc_coordinator';
}

function spendAction(state: GameState): void {
  state.actionsRemaining = Math.max(0, state.actionsRemaining - 1);
  if (state.actionsRemaining === 0 && state.phase === 'actions') {
    state.phase = 'draw';
    state.pendingDraw = { cardsRemainingToDraw: 2, drawnThisPhase: [] };
  }
}

export function moveAdjacent(prev: GameState, targetCityId: CityId, pawnId?: number): ActionResult {
  if (prev.status !== 'playing' || prev.phase !== 'actions' || prev.actionsRemaining <= 0) {
    return { state: prev, ok: false, error: 'No puedes realizar acciones ahora.' };
  }
  const state = cloneState(prev);
  const actor = getActivePlayer(state);
  const targetPawnId = pawnId ?? actor.id;
  if (!canControlPawn(actor, targetPawnId)) {
    return { state: prev, ok: false, error: 'Solo el Coordinador SOC puede mover otros peones.' };
  }
  const pawn = state.players.find((p) => p.id === targetPawnId);
  if (!pawn) return { state: prev, ok: false, error: 'Especialista no encontrado.' };

  if (!CITY_MAP[pawn.cityId].neighbors.includes(targetCityId)) {
    return { state: prev, ok: false, error: 'Ese nodo no es adyacente.' };
  }

  const fromName = CITY_MAP[pawn.cityId].name;
  pawn.cityId = targetCityId;
  addLog(
    state,
    'action',
    `${actor.name} movió a ${pawn.id === actor.id ? 'su unidad' : pawn.name} de ${fromName} a ${CITY_MAP[targetCityId].name}.`
  );
  applyCSIRTPower(state, targetCityId);
  spendAction(state);
  return { state, ok: true };
}

export function directFlight(prev: GameState, cardId: string, pawnId?: number): ActionResult {
  if (prev.status !== 'playing' || prev.phase !== 'actions' || prev.actionsRemaining <= 0) {
    return { state: prev, ok: false, error: 'No puedes realizar acciones ahora.' };
  }
  const state = cloneState(prev);
  const actor = getActivePlayer(state);
  const targetPawnId = pawnId ?? actor.id;
  if (!canControlPawn(actor, targetPawnId)) {
    return { state: prev, ok: false, error: 'Solo el Coordinador SOC puede mover otros peones.' };
  }
  const pawn = state.players.find((p) => p.id === targetPawnId);
  if (!pawn) return { state: prev, ok: false, error: 'Especialista no encontrado.' };

  const cardIdx = actor.hand.findIndex((c) => c.id === cardId && c.kind === 'city');
  if (cardIdx === -1) return { state: prev, ok: false, error: 'No posees esa carta de ciudad.' };
  const card = actor.hand[cardIdx] as Extract<PlayerCard, { kind: 'city' }>;
  if (pawn.cityId === card.cityId) {
    return { state: prev, ok: false, error: 'El peón ya está en ese nodo.' };
  }

  actor.hand.splice(cardIdx, 1);
  state.playerDiscard.push(card);
  pawn.cityId = card.cityId;
  addLog(
    state,
    'action',
    `Salto Directo: ${actor.name} descartó ${CITY_MAP[card.cityId].name} para mover a ${pawn.id === actor.id ? 'su unidad' : pawn.name}.`
  );
  applyCSIRTPower(state, card.cityId);
  spendAction(state);
  return { state, ok: true };
}

export function charterFlight(prev: GameState, cardId: string, targetCityId: CityId, pawnId?: number): ActionResult {
  if (prev.status !== 'playing' || prev.phase !== 'actions' || prev.actionsRemaining <= 0) {
    return { state: prev, ok: false, error: 'No puedes realizar acciones ahora.' };
  }
  const state = cloneState(prev);
  const actor = getActivePlayer(state);
  const targetPawnId = pawnId ?? actor.id;
  if (!canControlPawn(actor, targetPawnId)) {
    return { state: prev, ok: false, error: 'Solo el Coordinador SOC puede mover otros peones.' };
  }
  const pawn = state.players.find((p) => p.id === targetPawnId);
  if (!pawn) return { state: prev, ok: false, error: 'Especialista no encontrado.' };

  const cardIdx = actor.hand.findIndex((c) => c.id === cardId && c.kind === 'city');
  if (cardIdx === -1) return { state: prev, ok: false, error: 'No posees esa carta.' };
  const card = actor.hand[cardIdx] as Extract<PlayerCard, { kind: 'city' }>;
  if (card.cityId !== pawn.cityId) {
    return { state: prev, ok: false, error: 'El Salto Chárter requiere descartar la carta del nodo donde está el peón.' };
  }
  if (targetCityId === pawn.cityId) {
    return { state: prev, ok: false, error: 'Elige un destino diferente al nodo actual.' };
  }

  actor.hand.splice(cardIdx, 1);
  state.playerDiscard.push(card);
  pawn.cityId = targetCityId;
  addLog(
    state,
    'action',
    `Salto Chárter: ${actor.name} descartó ${CITY_MAP[card.cityId].name} y movió a ${pawn.id === actor.id ? 'su unidad' : pawn.name} a ${CITY_MAP[targetCityId].name}.`
  );
  applyCSIRTPower(state, targetCityId);
  spendAction(state);
  return { state, ok: true };
}

export function socShuttle(prev: GameState, targetCityId: CityId, pawnId?: number): ActionResult {
  if (prev.status !== 'playing' || prev.phase !== 'actions' || prev.actionsRemaining <= 0) {
    return { state: prev, ok: false, error: 'No puedes realizar acciones ahora.' };
  }
  const state = cloneState(prev);
  const actor = getActivePlayer(state);
  const targetPawnId = pawnId ?? actor.id;
  if (!canControlPawn(actor, targetPawnId)) {
    return { state: prev, ok: false, error: 'Solo el Coordinador SOC puede mover otros peones.' };
  }
  const pawn = state.players.find((p) => p.id === targetPawnId);
  if (!pawn) return { state: prev, ok: false, error: 'Especialista no encontrado.' };

  if (!state.cities[pawn.cityId].hasSoc || !state.cities[targetCityId].hasSoc) {
    return { state: prev, ok: false, error: 'Ambos nodos deben tener un SOC construido.' };
  }
  if (pawn.cityId === targetCityId) {
    return { state: prev, ok: false, error: 'El peón ya está en ese SOC.' };
  }

  pawn.cityId = targetCityId;
  addLog(
    state,
    'action',
    `Enlace SOC: ${actor.name} trasladó a ${pawn.id === actor.id ? 'su unidad' : pawn.name} al SOC de ${CITY_MAP[targetCityId].name}.`
  );
  applyCSIRTPower(state, targetCityId);
  spendAction(state);
  return { state, ok: true };
}

export function coordinatorRendezvous(prev: GameState, pawnId: number, targetPlayerId: number): ActionResult {
  if (prev.status !== 'playing' || prev.phase !== 'actions' || prev.actionsRemaining <= 0) {
    return { state: prev, ok: false, error: 'No puedes realizar acciones ahora.' };
  }
  const state = cloneState(prev);
  const actor = getActivePlayer(state);
  if (actor.roleId !== 'soc_coordinator') {
    return { state: prev, ok: false, error: 'Habilidad exclusiva del Coordinador SOC.' };
  }
  const pawn = state.players.find((p) => p.id === pawnId);
  const targetPlayer = state.players.find((p) => p.id === targetPlayerId);
  if (!pawn || !targetPlayer || pawn.cityId === targetPlayer.cityId) {
    return { state: prev, ok: false, error: 'Destino inválido para reunión SOC.' };
  }

  pawn.cityId = targetPlayer.cityId;
  addLog(
    state,
    'action',
    `Coordinador SOC: ${pawn.name} fue reubicado en ${CITY_MAP[targetPlayer.cityId].name} junto a ${targetPlayer.name}.`
  );
  applyCSIRTPower(state, targetPlayer.cityId);
  spendAction(state);
  return { state, ok: true };
}

export function architectSpecialMove(prev: GameState, discardCardId: string, targetCityId: CityId): ActionResult {
  if (prev.status !== 'playing' || prev.phase !== 'actions' || prev.actionsRemaining <= 0) {
    return { state: prev, ok: false, error: 'No puedes realizar acciones ahora.' };
  }
  const state = cloneState(prev);
  const actor = getActivePlayer(state);
  if (actor.roleId !== 'network_architect') {
    return { state: prev, ok: false, error: 'Habilidad exclusiva del Arquitecto de Red.' };
  }
  if (actor.architectSpecialUsedThisTurn) {
    return { state: prev, ok: false, error: 'Ya usaste el salto especial desde SOC este turno.' };
  }
  if (!state.cities[actor.cityId].hasSoc) {
    return { state: prev, ok: false, error: 'Debes estar en un nodo con SOC.' };
  }
  if (actor.cityId === targetCityId) {
    return { state: prev, ok: false, error: 'Elige otro nodo destino.' };
  }
  const cardIdx = actor.hand.findIndex((c) => c.id === discardCardId && c.kind === 'city');
  if (cardIdx === -1) return { state: prev, ok: false, error: 'Debes descartar una carta de ciudad.' };

  const card = actor.hand[cardIdx] as Extract<PlayerCard, { kind: 'city' }>;
  actor.hand.splice(cardIdx, 1);
  state.playerDiscard.push(card);
  actor.cityId = targetCityId;
  actor.architectSpecialUsedThisTurn = true;
  addLog(
    state,
    'action',
    `Arquitecto de Red: saltó desde SOC a ${CITY_MAP[targetCityId].name} descartando ${CITY_MAP[card.cityId].name}.`
  );
  applyCSIRTPower(state, targetCityId);
  spendAction(state);
  return { state, ok: true };
}

export function buildSoc(prev: GameState, relocateFromCityId?: CityId): ActionResult {
  if (prev.status !== 'playing' || prev.phase !== 'actions' || prev.actionsRemaining <= 0) {
    return { state: prev, ok: false, error: 'No puedes realizar acciones ahora.' };
  }
  const state = cloneState(prev);
  const actor = getActivePlayer(state);
  const cityId = actor.cityId;

  if (state.cities[cityId].hasSoc) {
    return { state: prev, ok: false, error: 'Este nodo ya cuenta con un SOC.' };
  }

  const socCities = getSocCities(state);
  if (socCities.length >= MAX_SOCS) {
    if (!relocateFromCityId || !state.cities[relocateFromCityId]?.hasSoc) {
      return { state: prev, ok: false, error: 'Ya hay 6 SOC en el mapa. Selecciona uno para reubicarlo.' };
    }
    state.cities[relocateFromCityId].hasSoc = false;
  }

  if (actor.roleId !== 'network_architect') {
    const cardIdx = actor.hand.findIndex((c) => c.kind === 'city' && c.cityId === cityId);
    if (cardIdx === -1) {
      return { state: prev, ok: false, error: `Necesitas la carta de ${CITY_MAP[cityId].name} para construir un SOC.` };
    }
    const [removed] = actor.hand.splice(cardIdx, 1);
    state.playerDiscard.push(removed);
  }

  state.cities[cityId].hasSoc = true;
  state.stats.socsBuilt += 1;
  addLog(
    state,
    'action',
    `${actor.name} construyó un SOC en ${CITY_MAP[cityId].name}${
      actor.roleId === 'network_architect' ? ' (sin coste de carta)' : ''
    }${relocateFromCityId ? `, reubicándolo desde ${CITY_MAP[relocateFromCityId].name}` : ''}.`
  );
  spendAction(state);
  return { state, ok: true };
}

export function mitigateThreat(prev: GameState, color: ThreatColor): ActionResult {
  if (prev.status !== 'playing' || prev.phase !== 'actions' || prev.actionsRemaining <= 0) {
    return { state: prev, ok: false, error: 'No puedes realizar acciones ahora.' };
  }
  const state = cloneState(prev);
  const actor = getActivePlayer(state);
  const city = state.cities[actor.cityId];

  if (city.cubes[color] <= 0) {
    return { state: prev, ok: false, error: `No hay cubos de ${THREAT_META[color].label} en este nodo.` };
  }

  const removeAll = actor.roleId === 'csirt' || state.patches[color] === 'patched';
  const amount = removeAll ? city.cubes[color] : 1;

  city.cubes[color] -= amount;
  state.cubeReserve[color] += amount;
  state.stats.cubesMitigated += amount;
  state.stats.mitigationsByRole[actor.roleId] = (state.stats.mitigationsByRole[actor.roleId] ?? 0) + amount;
  addLog(
    state,
    'action',
    `${actor.name} mitigó ${amount} cubo(s) de ${THREAT_META[color].label} en ${CITY_MAP[actor.cityId].name}.`
  );
  checkAndMarkEradication(state, color);
  spendAction(state);
  return { state, ok: true };
}

export function shareIntel(
  prev: GameState,
  direction: 'give' | 'take',
  otherPlayerId: number,
  cardId: string
): ActionResult {
  if (prev.status !== 'playing' || prev.phase !== 'actions' || prev.actionsRemaining <= 0) {
    return { state: prev, ok: false, error: 'No puedes realizar acciones ahora.' };
  }
  const state = cloneState(prev);
  const actor = getActivePlayer(state);
  const other = state.players.find((p) => p.id === otherPlayerId);

  if (!other || other.id === actor.id) {
    return { state: prev, ok: false, error: 'Selecciona otro especialista.' };
  }
  if (other.cityId !== actor.cityId) {
    return { state: prev, ok: false, error: 'Ambos especialistas deben estar en el mismo nodo.' };
  }

  const giver = direction === 'give' ? actor : other;
  const receiver = direction === 'give' ? other : actor;
  const cardIdx = giver.hand.findIndex((c) => c.id === cardId && c.kind === 'city');
  if (cardIdx === -1) {
    return { state: prev, ok: false, error: 'Carta no disponible para compartir.' };
  }
  const card = giver.hand[cardIdx] as Extract<PlayerCard, { kind: 'city' }>;

  // Official rule: card must match shared city, unless the GIVER is Threat Researcher
  if (giver.roleId !== 'threat_researcher' && card.cityId !== actor.cityId) {
    return {
      state: prev,
      ok: false,
      error: 'Solo puedes compartir la carta de la ciudad actual (excepto el Investigador de Amenazas).',
    };
  }

  giver.hand.splice(cardIdx, 1);
  receiver.hand.push(card);
  addLog(
    state,
    'action',
    `${giver.name} entregó inteligencia (${CITY_MAP[card.cityId].name}) a ${receiver.name} en ${CITY_MAP[actor.cityId].name}.`
  );

  spendAction(state);

  // If receiver exceeds hand limit of 7 immediately, they must discard/play event before continuing
  if (receiver.hand.length > MAX_HAND_SIZE) {
    state.phase = 'discard';
  }
  return { state, ok: true };
}

export function developPatch(
  prev: GameState,
  color: ThreatColor,
  selectedCardIds?: string[],
  quizOutcome?: 'correct' | 'wrong'
): ActionResult {
  if (prev.status !== 'playing' || prev.phase !== 'actions' || prev.actionsRemaining <= 0) {
    return { state: prev, ok: false, error: 'No puedes realizar acciones ahora.' };
  }
  const state = cloneState(prev);
  const actor = getActivePlayer(state);

  if (state.patches[color] !== 'undiscovered') {
    return { state: prev, ok: false, error: 'Esta amenaza ya dispone de un Parche.' };
  }
  if (!state.cities[actor.cityId].hasSoc) {
    return { state: prev, ok: false, error: 'Debes estar en un nodo con SOC para desarrollar un Parche.' };
  }

  const req = getPatchCardRequirement(actor);
  const matching = actor.hand.filter((c): c is Extract<PlayerCard, { kind: 'city' }> => c.kind === 'city' && c.color === color);
  if (matching.length < req) {
    return { state: prev, ok: false, error: `Necesitas ${req} cartas de color ${THREAT_META[color].label}.` };
  }

  let toDiscardIds: string[];
  if (selectedCardIds && selectedCardIds.length === req) {
    const validSet = new Set(matching.map((c) => c.id));
    if (!selectedCardIds.every((id) => validSet.has(id))) {
      return { state: prev, ok: false, error: 'Selección de cartas inválida para este Parche.' };
    }
    toDiscardIds = selectedCardIds;
  } else {
    toDiscardIds = matching.slice(0, req).map((c) => c.id);
  }

  const discardSet = new Set(toDiscardIds);
  const discarded = actor.hand.filter((c) => discardSet.has(c.id));
  actor.hand = actor.hand.filter((c) => !discardSet.has(c.id));
  state.playerDiscard.push(...discarded);

  state.patches[color] = 'patched';
  state.stats.patchesByRole[actor.roleId] = (state.stats.patchesByRole[actor.roleId] ?? 0) + 1;
  addLog(
    state,
    'patch',
    `¡PARCHE DESARROLLADO! ${actor.name} completó el parche contra ${THREAT_META[color].label} (${THREAT_META[color].threatName}).`
  );

  if (quizOutcome) {
    state.stats.quizTotal += 1;
    if (quizOutcome === 'correct') {
      state.stats.quizCorrect += 1;
      addLog(
        state,
        'info',
        `Desafío técnico superado por ${actor.name}: bonificación de +1 acción (el Parche no consumió acción).`
      );
    }
  }

  // If CSIRT is currently sitting on a city with cubes of this color, clear them automatically
  for (const p of state.players) {
    if (p.roleId === 'csirt') {
      applyCSIRTPower(state, p.cityId);
    }
  }

  // If zero cubes of this color remain on board, it is immediately Eradicated
  checkAndMarkEradication(state, color);
  checkVictory(state);

  if (state.status === 'playing' && quizOutcome !== 'correct') {
    spendAction(state);
  }
  return { state, ok: true };
}

export function endActionsEarly(prev: GameState): ActionResult {
  if (prev.status !== 'playing' || prev.phase !== 'actions') {
    return { state: prev, ok: false, error: 'No estás en la fase de acciones.' };
  }
  const state = cloneState(prev);
  state.actionsRemaining = 0;
  state.phase = 'draw';
  state.pendingDraw = { cardsRemainingToDraw: 2, drawnThisPhase: [] };
  addLog(state, 'info', `${getActivePlayer(state).name} pasó a la Fase 2 (Robar cartas).`);
  return { state, ok: true };
}

export function drawNextPlayerCard(prev: GameState): ActionResult {
  if (prev.status !== 'playing') return { state: prev, ok: false };
  if (prev.pendingEpidemic) return { state: prev, ok: false, error: 'Resuelve primero la alarma Zero-Day Crítico.' };
  if (prev.phase !== 'draw' || !prev.pendingDraw) {
    return { state: prev, ok: false, error: 'No estás en la fase de robo.' };
  }

  const state = cloneState(prev);
  const pendingDraw = state.pendingDraw;
  if (!pendingDraw) {
    return { state: prev, ok: false, error: 'No estás en la fase de robo.' };
  }
  const actor = getActivePlayer(state);

  if (pendingDraw.cardsRemainingToDraw <= 0) {
    advanceAfterDrawPhase(state);
    return { state, ok: true };
  }

  // Official defeat rule: attempting to draw from an empty player deck
  if (state.playerDeck.length === 0) {
    state.status = 'defeat';
    state.defeatReason = 'deck';
    state.pendingDraw = null;
    addLog(state, 'defeat', 'COLAPSO GLOBAL: el Mazo de Jugador se agotó antes de completar el robo.');
    return { state, ok: true };
  }

  const card = state.playerDeck.shift()!;
  pendingDraw.cardsRemainingToDraw -= 1;

  if (card.kind === 'epidemic') {
    state.playerDiscard.push(card);
    state.pendingEpidemic = {
      id: card.id,
      step: 1,
    };
    addLog(state, 'epidemic', '¡ALERTA ZERO-DAY CRÍTICO (EPIDEMIA)! Resolviendo protocolo en 3 pasos...');
    return { state, ok: true };
  }

  actor.hand.push(card);
  pendingDraw.drawnThisPhase.push(card);
  if (card.kind === 'city') {
    addLog(state, 'info', `${actor.name} robó ${CITY_MAP[card.cityId].name} (${THREAT_META[card.color].label}).`);
  } else if (card.kind === 'event') {
    addLog(state, 'event', `${actor.name} robó Evento: ${EVENTS[card.eventType].name}.`);
  }

  if (pendingDraw.cardsRemainingToDraw <= 0) {
    advanceAfterDrawPhase(state);
  }
  return { state, ok: true };
}

function advanceAfterDrawPhase(state: GameState): void {
  state.pendingDraw = null;
  // Check if any player exceeds hand limit (7)
  if (state.players.some((p) => p.hand.length > MAX_HAND_SIZE)) {
    state.phase = 'discard';
    addLog(state, 'info', 'Límite de mano superado (7 cartas). Descarta o juega un Evento.');
    return;
  }
  if (state.skipNextPropagation) {
    state.skipNextPropagation = false;
    addLog(state, 'event', 'Ventana de Mantenimiento activa: se saltó la Fase 3 (Propagación).');
    advanceToNextPlayerTurn(state);
    return;
  }
  state.phase = 'propagation';
  state.propagationCardsRemaining = getPropagationRate(state);
}

export function resolveEpidemicStep(prev: GameState, rng: Rng = defaultRng, nowMs: number = Date.now()): ActionResult {
  if (prev.status !== 'playing' || !prev.pendingEpidemic) {
    return { state: prev, ok: false };
  }
  const state = cloneState(prev);
  const epi = state.pendingEpidemic!;

  if (epi.step === 1) {
    // Step 1: Increase Propagation Rate marker by 1
    state.rateIndex = Math.min(state.rateIndex + 1, PROPAGATION_RATES.length - 1);
    const newRate = getPropagationRate(state);
    epi.newRate = newRate;
    epi.step = 2;
    addLog(state, 'epidemic', `Zero-Day Paso 1/3: Velocidad de Propagación aumentada a ${newRate} cartas/turno.`);
    return { state, ok: true };
  }

  if (epi.step === 2) {
    // Step 2: Draw BOTTOM card of infection deck and place 3 cubes
    const bottomCityId = state.infectionDeck.pop();
    if (bottomCityId) {
      state.infectionDiscard.push(bottomCityId);
      const cityDef = CITY_MAP[bottomCityId];
      epi.infectedCityId = bottomCityId;
      epi.infectedColor = cityDef.color;
      const outbreaksTriggered: CityId[] = [];
      let totalPlaced = 0;
      let blockedAny = false;
      let eradicated = false;

      if (state.patches[cityDef.color] === 'eradicated') {
        eradicated = true;
        addLog(
          state,
          'epidemic',
          `Zero-Day Paso 2/3: ${cityDef.name} salió del fondo, pero la amenaza ${THREAT_META[cityDef.color].label} está ERRADICADA.`
        );
      } else {
        for (let i = 0; i < 3; i++) {
          if (state.status !== 'playing') break;
          // If an outbreak happens, stop adding more cubes to this city (official rule: epidemic stops adding 2nd/3rd if already at 3)
          const before = state.cities[bottomCityId].cubes[cityDef.color];
          const res = placeCube(state, bottomCityId, cityDef.color, new Set(), outbreaksTriggered, nowMs, false);
          totalPlaced += res.placed;
          if (res.blockedByQuarantine) {
            blockedAny = true;
            break;
          }
          if (before >= 3) break;
        }
        addLog(
          state,
          'epidemic',
          `Zero-Day Paso 2/3: Infección profunda en ${cityDef.name} (${THREAT_META[cityDef.color].label})${
            blockedAny ? ' — bloqueada por Cuarentena.' : ` — ${totalPlaced} cubo(s) colocados.`
          }`
        );
      }
      epi.cubesPlaced = totalPlaced;
      epi.blockedByQuarantine = blockedAny;
      epi.eradicated = eradicated;
      epi.outbreaksTriggered = outbreaksTriggered;
    }
    epi.step = 3;
    return { state, ok: true };
  }

  // Step 3: Shuffle infection discard pile and place ON TOP of infection deck
  const reshuffled = shuffle(state.infectionDiscard, rng);
  state.infectionDeck = [...reshuffled, ...state.infectionDeck];
  if (reshuffled.length > 0) {
    state.epidemicTopPools.unshift([...reshuffled]);
  }
  state.infectionDiscard = [];
  state.stats.epidemicsResolved += 1;
  addLog(
    state,
    'epidemic',
    `Zero-Day Paso 3/3: ${reshuffled.length} carta(s) del descarte barajadas y colocadas ENCIMA del mazo de infección.`
  );
  state.pendingEpidemic = null;

  // Check if draw phase is finished
  if (state.status === 'playing' && state.pendingDraw && state.pendingDraw.cardsRemainingToDraw <= 0) {
    advanceAfterDrawPhase(state);
  }
  return { state, ok: true };
}

export function discardExcessCard(prev: GameState, playerId: number, cardId: string): ActionResult {
  if (prev.status !== 'playing') return { state: prev, ok: false };
  const state = cloneState(prev);
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return { state: prev, ok: false };
  if (player.hand.length <= MAX_HAND_SIZE) {
    return { state: prev, ok: false, error: 'Este jugador no supera el límite de 7 cartas.' };
  }
  const idx = player.hand.findIndex((c) => c.id === cardId);
  if (idx === -1) return { state: prev, ok: false };

  const [removed] = player.hand.splice(idx, 1);
  state.playerDiscard.push(removed);
  const label =
    removed.kind === 'city'
      ? CITY_MAP[removed.cityId].name
      : removed.kind === 'event'
      ? EVENTS[removed.eventType].name
      : 'Zero-Day';
  addLog(state, 'info', `${player.name} descartó ${label} para respetar el límite de 7 cartas.`);

  if (state.phase === 'discard' && state.players.every((p) => p.hand.length <= MAX_HAND_SIZE)) {
    if (state.actionsRemaining > 0) {
      state.phase = 'actions';
    } else if (state.pendingDraw && state.pendingDraw.cardsRemainingToDraw > 0) {
      state.phase = 'draw';
    } else if (state.skipNextPropagation) {
      state.skipNextPropagation = false;
      addLog(state, 'event', 'Ventana de Mantenimiento activa: se saltó la Fase 3 (Propagación).');
      advanceToNextPlayerTurn(state);
    } else {
      state.phase = 'propagation';
      state.propagationCardsRemaining = getPropagationRate(state);
    }
  }
  return { state, ok: true };
}

export function drawPropagationCard(prev: GameState, nowMs: number = Date.now()): ActionResult {
  if (prev.status !== 'playing' || prev.phase !== 'propagation') {
    return { state: prev, ok: false };
  }
  if (prev.pendingEpidemic || prev.pendingPredictiveAnalysis) {
    return { state: prev, ok: false };
  }
  const state = cloneState(prev);

  if (state.skipNextPropagation) {
    state.skipNextPropagation = false;
    state.propagationCardsRemaining = 0;
    addLog(state, 'event', 'Ventana de Mantenimiento activa: se omitió el resto de la Propagación.');
    advanceToNextPlayerTurn(state);
    return { state, ok: true };
  }

  if (state.propagationCardsRemaining <= 0) {
    advanceToNextPlayerTurn(state);
    return { state, ok: true };
  }

  const cityId = state.infectionDeck.shift();
  state.propagationCardsRemaining -= 1;

  if (cityId) {
    state.infectionDiscard.push(cityId);
    // Keep public epidemic top pools in sync as cards are drawn from the top
    if (state.epidemicTopPools.length > 0) {
      const topPool = state.epidemicTopPools[0];
      const pIdx = topPool.indexOf(cityId);
      if (pIdx !== -1) {
        topPool.splice(pIdx, 1);
      }
      if (topPool.length === 0) {
        state.epidemicTopPools.shift();
      }
    }
    const cityDef = CITY_MAP[cityId];
    const outbreaks: CityId[] = [];
    const res = placeCube(state, cityId, cityDef.color, new Set(), outbreaks, nowMs, false);
    if (res.eradicated) {
      addLog(state, 'infection', `Propagación: ${cityDef.name} (${THREAT_META[cityDef.color].label}) erradicada — sin efecto.`);
    } else if (!res.blockedByQuarantine && outbreaks.length === 0 && res.placed > 0) {
      addLog(state, 'infection', `Propagación: +1 cubo ${THREAT_META[cityDef.color].label} en ${cityDef.name}.`);
    }
  }

  if (state.status === 'playing' && state.propagationCardsRemaining <= 0) {
    advanceToNextPlayerTurn(state);
  }
  return { state, ok: true };
}

function advanceToNextPlayerTurn(state: GameState): void {
  if (state.status !== 'playing') return;
  state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
  state.turnNumber += 1;
  state.phase = 'actions';
  state.actionsRemaining = 4;
  state.pendingDraw = null;
  state.propagationCardsRemaining = 0;
  for (const p of state.players) {
    p.architectSpecialUsedThisTurn = false;
  }
  const next = getActivePlayer(state);
  addLog(state, 'info', `Turno ${state.turnNumber} — ${next.name} (${ROLES[next.roleId].name}).`);
}

function consumeEventCard(state: GameState, ownerId: number, cardId: string): boolean {
  const owner = state.players.find((p) => p.id === ownerId);
  if (!owner) return false;
  const idx = owner.hand.findIndex((c) => c.id === cardId && c.kind === 'event');
  if (idx === -1) return false;
  const [removed] = owner.hand.splice(idx, 1);
  state.playerDiscard.push(removed);
  state.stats.eventsPlayed += 1;
  // If exiting discard phase because hand limit is now respected
  if (state.phase === 'discard' && state.players.every((p) => p.hand.length <= MAX_HAND_SIZE)) {
    if (state.actionsRemaining > 0) {
      state.phase = 'actions';
    } else if (state.pendingDraw && state.pendingDraw.cardsRemainingToDraw > 0) {
      state.phase = 'draw';
    } else if (state.skipNextPropagation) {
      state.skipNextPropagation = false;
      addLog(state, 'event', 'Ventana de Mantenimiento activa: se saltó la Fase 3 (Propagación).');
      advanceToNextPlayerTurn(state);
    } else {
      state.phase = 'propagation';
      state.propagationCardsRemaining = getPropagationRate(state);
    }
  }
  return true;
}

export function playMaintenanceWindow(prev: GameState, ownerId: number, cardId: string): ActionResult {
  if (prev.status !== 'playing') return { state: prev, ok: false };
  const state = cloneState(prev);
  const owner = state.players.find((p) => p.id === ownerId);
  if (!owner) return { state: prev, ok: false };
  if (!owner.hand.some((c) => c.id === cardId && c.kind === 'event' && c.eventType === 'maintenance_window')) {
    return { state: prev, ok: false, error: 'Carta no disponible.' };
  }
  state.skipNextPropagation = true;
  consumeEventCard(state, ownerId, cardId);
  addLog(state, 'event', `${owner.name} jugó Ventana de Mantenimiento: la próxima fase de Propagación será omitida.`);
  if (state.phase === 'propagation') {
    state.skipNextPropagation = false;
    state.propagationCardsRemaining = 0;
    advanceToNextPlayerTurn(state);
  }
  return { state, ok: true };
}

export function playRemoteAccess(
  prev: GameState,
  ownerId: number,
  cardId: string,
  pawnId: number,
  targetCityId: CityId
): ActionResult {
  if (prev.status !== 'playing') return { state: prev, ok: false };
  const state = cloneState(prev);
  const owner = state.players.find((p) => p.id === ownerId);
  const pawn = state.players.find((p) => p.id === pawnId);
  if (!owner || !pawn || !CITY_MAP[targetCityId]) return { state: prev, ok: false };
  if (!owner.hand.some((c) => c.id === cardId && c.kind === 'event' && c.eventType === 'remote_access')) {
    return { state: prev, ok: false, error: 'Carta no disponible.' };
  }
  pawn.cityId = targetCityId;
  addLog(state, 'event', `${owner.name} jugó Acceso Remoto: trasladó a ${pawn.name} hasta ${CITY_MAP[targetCityId].name}.`);
  applyCSIRTPower(state, targetCityId);
  consumeEventCard(state, ownerId, cardId);
  return { state, ok: true };
}

export function playExpressDeploy(
  prev: GameState,
  ownerId: number,
  cardId: string,
  targetCityId: CityId,
  relocateFromCityId?: CityId
): ActionResult {
  if (prev.status !== 'playing') return { state: prev, ok: false };
  const state = cloneState(prev);
  const owner = state.players.find((p) => p.id === ownerId);
  if (!owner || !CITY_MAP[targetCityId]) return { state: prev, ok: false };
  if (state.cities[targetCityId].hasSoc) {
    return { state: prev, ok: false, error: 'Ese nodo ya tiene un SOC.' };
  }
  if (!owner.hand.some((c) => c.id === cardId && c.kind === 'event' && c.eventType === 'express_deploy')) {
    return { state: prev, ok: false, error: 'Carta no disponible.' };
  }
  const socCities = getSocCities(state);
  if (socCities.length >= MAX_SOCS) {
    if (!relocateFromCityId || !state.cities[relocateFromCityId]?.hasSoc) {
      return { state: prev, ok: false, error: 'Ya hay 6 SOC. Elige uno para reubicar.' };
    }
    state.cities[relocateFromCityId].hasSoc = false;
  }
  state.cities[targetCityId].hasSoc = true;
  state.stats.socsBuilt += 1;
  addLog(state, 'event', `${owner.name} jugó Despliegue Express: nuevo SOC instalado en ${CITY_MAP[targetCityId].name}.`);
  consumeEventCard(state, ownerId, cardId);
  return { state, ok: true };
}

export function startPredictiveAnalysis(prev: GameState, ownerId: number, cardId: string): ActionResult {
  if (prev.status !== 'playing') return { state: prev, ok: false };
  const state = cloneState(prev);
  const owner = state.players.find((p) => p.id === ownerId);
  if (!owner) return { state: prev, ok: false };
  if (!owner.hand.some((c) => c.id === cardId && c.kind === 'event' && c.eventType === 'predictive_analysis')) {
    return { state: prev, ok: false, error: 'Carta no disponible.' };
  }
  const topCards = state.infectionDeck.slice(0, 6);
  state.pendingPredictiveAnalysis = {
    playerId: ownerId,
    cardId,
    topCards,
  };
  return { state, ok: true };
}

export function commitPredictiveAnalysis(prev: GameState, reorderedTop: CityId[]): ActionResult {
  if (prev.status !== 'playing' || !prev.pendingPredictiveAnalysis) {
    return { state: prev, ok: false };
  }
  const state = cloneState(prev);
  const pending = state.pendingPredictiveAnalysis!;
  const original = state.infectionDeck.slice(0, pending.topCards.length);
  const sortedOrig = [...original].sort().join(',');
  const sortedNew = [...reorderedTop].sort().join(',');
  if (sortedOrig !== sortedNew) {
    return { state: prev, ok: false, error: 'El orden debe contener exactamente las mismas cartas.' };
  }
  state.infectionDeck = [...reorderedTop, ...state.infectionDeck.slice(original.length)];
  const owner = state.players.find((p) => p.id === pending.playerId);
  state.pendingPredictiveAnalysis = null;
  if (owner) {
    addLog(
      state,
      'event',
      `${owner.name} jugó Análisis Predictivo: reordenó las ${reorderedTop.length} cartas superiores del mazo de infección.`
    );
  }
  consumeEventCard(state, pending.playerId, pending.cardId);
  return { state, ok: true };
}

export function playForensicIsolation(
  prev: GameState,
  ownerId: number,
  cardId: string,
  targetCityId: CityId
): ActionResult {
  if (prev.status !== 'playing') return { state: prev, ok: false };
  const state = cloneState(prev);
  const owner = state.players.find((p) => p.id === ownerId);
  if (!owner) return { state: prev, ok: false };
  if (!owner.hand.some((c) => c.id === cardId && c.kind === 'event' && c.eventType === 'forensic_isolation')) {
    return { state: prev, ok: false, error: 'Carta no disponible.' };
  }
  const discIdx = state.infectionDiscard.indexOf(targetCityId);
  if (discIdx === -1) {
    return { state: prev, ok: false, error: 'Esa ciudad no está en el descarte de infección.' };
  }
  state.infectionDiscard.splice(discIdx, 1);
  state.removedFromGame.push(targetCityId);
  addLog(
    state,
    'event',
    `${owner.name} jugó Aislamiento Forense: retiró definitivamente ${CITY_MAP[targetCityId].name} del mazo de infección.`
  );
  consumeEventCard(state, ownerId, cardId);
  return { state, ok: true };
}

// Helper for shortest BFS path between cities
export function shortestPath(from: CityId, to: CityId): CityId[] {
  if (from === to) return [from];
  const queue: CityId[][] = [[from]];
  const visited = new Set<CityId>([from]);
  while (queue.length > 0) {
    const path = queue.shift()!;
    const last = path[path.length - 1];
    for (const n of CITY_MAP[last].neighbors) {
      if (n === to) return [...path, n];
      if (!visited.has(n)) {
        visited.add(n);
        queue.push([...path, n]);
      }
    }
  }
  return [from];
}

// Cooperative CPU heuristic for AI-controlled teammates
export function executeCpuStep(prev: GameState): GameState {
  if (prev.status !== 'playing') return prev;
  const actor = getActivePlayer(prev);

  // Epidemic step resolution
  if (prev.pendingEpidemic) {
    return resolveEpidemicStep(prev).state;
  }

  // Discard phase (discard for any player over limit)
  if (prev.phase === 'discard') {
    const over = prev.players.find((p) => p.hand.length > MAX_HAND_SIZE);
    if (!over) return prev;
    // Prefer discarding a city card of an already patched color, else lowest count color
    const cityCards = over.hand.filter((c): c is Extract<PlayerCard, { kind: 'city' }> => c.kind === 'city');
    const colorCounts: Record<ThreatColor, number> = { blue: 0, yellow: 0, black: 0, red: 0 };
    for (const cc of cityCards) colorCounts[cc.color] += 1;
    let pick = cityCards.find((c) => prev.patches[c.color] !== 'undiscovered');
    if (!pick && cityCards.length > 0) {
      pick = [...cityCards].sort((a, b) => colorCounts[a.color] - colorCounts[b.color])[0];
    }
    const toDiscard = pick ?? over.hand[0];
    return discardExcessCard(prev, over.id, toDiscard.id).state;
  }

  // Draw phase
  if (prev.phase === 'draw') {
    return drawNextPlayerCard(prev).state;
  }

  // Propagation phase
  if (prev.phase === 'propagation') {
    return drawPropagationCard(prev).state;
  }

  // Actions phase
  if (!actor.isCpu || prev.actionsRemaining <= 0) return prev;

  // 1. Develop a Patch if possible!
  const req = getPatchCardRequirement(actor);
  if (prev.cities[actor.cityId].hasSoc) {
    for (const color of THREAT_COLORS) {
      if (prev.patches[color] !== 'undiscovered') continue;
      const cards = actor.hand.filter((c) => c.kind === 'city' && c.color === color);
      if (cards.length >= req) {
        return developPatch(prev, color, cards.slice(0, req).map((c) => c.id)).state;
      }
    }
  }

  // 2. If enough cards for a patch, head to nearest SOC
  const patchableColor = THREAT_COLORS.find(
    (col) =>
      prev.patches[col] === 'undiscovered' &&
      actor.hand.filter((c) => c.kind === 'city' && c.color === col).length >= req
  );
  if (patchableColor) {
    const socs = getSocCities(prev);
    let bestPath: CityId[] | null = null;
    for (const s of socs) {
      const p = shortestPath(actor.cityId, s);
      if (!bestPath || p.length < bestPath.length) bestPath = p;
    }
    if (bestPath && bestPath.length > 1) {
      return moveAdjacent(prev, bestPath[1]).state;
    }
  }

  // 3. Mitigate cubes at current city (prioritize colors with 3 cubes, then 2, then 1)
  const here = prev.cities[actor.cityId];
  const threatColorsHere = THREAT_COLORS.filter((c) => here.cubes[c] > 0).sort(
    (a, b) => here.cubes[b] - here.cubes[a]
  );
  if (threatColorsHere.length > 0 && (here.cubes[threatColorsHere[0]] >= 2 || actor.roleId === 'csirt' || prev.patches[threatColorsHere[0]] === 'patched')) {
    return mitigateThreat(prev, threatColorsHere[0]).state;
  }

  // 4. Network Architect: build SOC if city has none and far from existing SOCs
  if (actor.roleId === 'network_architect' && !here.hasSoc && getSocCities(prev).length < MAX_SOCS) {
    const distToSoc = Math.min(...getSocCities(prev).map((s) => shortestPath(actor.cityId, s).length));
    if (distToSoc >= 4) {
      return buildSoc(prev).state;
    }
  }

  // 5. Move toward highest-threat city on the board (score = maxCube * 10 - distance)
  let bestTarget: CityId | null = null;
  let bestScore = -999;
  for (const cityDef of CITIES) {
    const cs = prev.cities[cityDef.id];
    const maxCube = Math.max(cs.cubes.blue, cs.cubes.yellow, cs.cubes.black, cs.cubes.red);
    if (maxCube === 0) continue;
    const path = shortestPath(actor.cityId, cityDef.id);
    const score = maxCube * 12 - (path.length - 1) * 3;
    if (score > bestScore) {
      bestScore = score;
      bestTarget = cityDef.id;
    }
  }

  if (bestTarget && bestTarget !== actor.cityId) {
    const path = shortestPath(actor.cityId, bestTarget);
    if (path.length > 1) {
      return moveAdjacent(prev, path[1]).state;
    }
  }

  // 6. Mitigate even 1 cube here if nothing better
  if (threatColorsHere.length > 0) {
    return mitigateThreat(prev, threatColorsHere[0]).state;
  }

  // 7. Otherwise patrol to first neighbor
  const neighbor = CITY_MAP[actor.cityId].neighbors[0];
  return moveAdjacent(prev, neighbor).state;
}

export interface CityRiskEntry {
  cityId: CityId;
  probability: number; // 0..1 chance of being drawn during next `rate` draws
  inTopPool: boolean;
  cubes: number;
  riskScore: number; // 0..100 combined urgency score
}

/**
 * Pure public-information probability calculator for the next Propagation phase.
 * Uses only information a sharp player can deduce from the Infection Discard pile,
 * removed cards (Aislamiento Forense), and reshuffled Zero-Day top pools.
 */
export function computeRiskHeatmap(state: GameState): Record<CityId, CityRiskEntry> {
  const rate = state.phase === 'propagation' && state.propagationCardsRemaining > 0
    ? state.propagationCardsRemaining
    : getPropagationRate(state);

  const result: Record<CityId, CityRiskEntry> = {};
  const knownDiscard = new Set(state.infectionDiscard);
  const removed = new Set(state.removedFromGame);
  const quarantined = getQuarantinedCities(state);

  // Determine probability of each city being drawn in the next `rate` draws
  const probs: Record<CityId, number> = {};
  const inTopPoolSet = new Set<CityId>();

  let remainingDraws = rate;
  const pools = state.epidemicTopPools ?? [];
  const usedInTopPools = new Set<CityId>();

  for (const pool of pools) {
    if (remainingDraws <= 0) break;
    const poolSize = pool.length;
    if (poolSize === 0) continue;
    const drawsFromPool = Math.min(remainingDraws, poolSize);
    const p = drawsFromPool / poolSize;
    for (const cid of pool) {
      probs[cid] = Math.max(probs[cid] ?? 0, p);
      inTopPoolSet.add(cid);
      usedInTopPools.add(cid);
    }
    remainingDraws -= drawsFromPool;
  }

  // If draws spill beyond known top pools into unseen bottom deck
  if (remainingDraws > 0) {
    const unseen = CITIES.map((c) => c.id).filter(
      (cid) => !knownDiscard.has(cid) && !removed.has(cid) && !usedInTopPools.has(cid)
    );
    if (unseen.length > 0) {
      const p = Math.min(1, remainingDraws / unseen.length);
      for (const cid of unseen) {
        probs[cid] = probs[cid] ?? p;
      }
    }
  }

  for (const cityDef of CITIES) {
    const cs = state.cities[cityDef.id];
    const isEradicated = state.patches[cityDef.color] === 'eradicated';
    const isQ = quarantined.has(cityDef.id);
    const rawProb = isEradicated ? 0 : probs[cityDef.id] ?? 0;
    const colorCubes = cs.cubes[cityDef.color];
    const totalCubes = cs.cubes.blue + cs.cubes.yellow + cs.cubes.black + cs.cubes.red;
    // Escalate urgency strongly for nodes already at 2 or 3 cubes (potential outbreak)
    const cubeMultiplier = colorCubes >= 3 ? 2.4 : colorCubes === 2 ? 1.5 : 1.0;
    const qFactor = isQ ? 0.2 : 1.0;
    const riskScore = Math.min(100, Math.round(rawProb * 100 * cubeMultiplier * qFactor));

    result[cityDef.id] = {
      cityId: cityDef.id,
      probability: rawProb,
      inTopPool: inTopPoolSet.has(cityDef.id),
      cubes: totalCubes,
      riskScore,
    };
  }

  return result;
}

