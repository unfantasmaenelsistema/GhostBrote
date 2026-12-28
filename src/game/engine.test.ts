import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CITIES,
  CITY_MAP,
  MAX_OUTBREAKS,
  PROPAGATION_RATES,
  STARTING_SOC_CITY,
  THREAT_COLORS,
  TRANSPACIFIC_PAIRS,
} from './data';
import {
  buildSoc,
  commitPredictiveAnalysis,
  computeRiskHeatmap,
  coordinatorRendezvous,
  createInitialState,
  developPatch,
  drawNextPlayerCard,
  drawPropagationCard,
  getTotalBoardCubes,
  mitigateThreat,
  moveAdjacent,
  placeCube,
  playExpressDeploy,
  playForensicIsolation,
  playMaintenanceWindow,
  playRemoteAccess,
  resolveEpidemicStep,
  shareIntel,
  startPredictiveAnalysis,
} from './engine';
import { GameConfig, PlayerCard } from './types';

function makeSeededRng(seed = 42): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function defaultConfig(playersCount = 2, difficulty: GameConfig['difficulty'] = 'standard'): GameConfig {
  const pool = [
    { name: 'Ana', roleId: 'patch_analyst' as const, isCpu: false },
    { name: 'Luis', roleId: 'csirt' as const, isCpu: false },
    { name: 'Marta', roleId: 'network_architect' as const, isCpu: false },
    { name: 'Sofía', roleId: 'quarantine' as const, isCpu: false },
  ];
  return { players: pool.slice(0, playersCount), difficulty };
}

test('graph has exactly 48 cities (12 per threat color) and symmetric edges', () => {
  assert.equal(CITIES.length, 48);
  for (const color of THREAT_COLORS) {
    const count = CITIES.filter((c) => c.color === color).length;
    assert.equal(count, 12, `Expected 12 ${color} cities`);
  }
  for (const city of CITIES) {
    assert.ok(city.neighbors.length >= 1, `${city.id} has no neighbors`);
    for (const n of city.neighbors) {
      assert.ok(CITY_MAP[n], `Neighbor ${n} of ${city.id} missing`);
      assert.ok(CITY_MAP[n].neighbors.includes(city.id), `Edge ${city.id} -> ${n} not symmetric`);
    }
  }
  for (const [a, b] of TRANSPACIFIC_PAIRS) {
    assert.ok(CITY_MAP[a].neighbors.includes(b), `Transpacific edge ${a} <-> ${b} missing`);
    assert.ok(CITY_MAP[b].neighbors.includes(a), `Transpacific edge ${b} <-> ${a} missing`);
  }
});

test('official setup infects 9 cities (18 cubes total), sets Atlanta SOC, deals hands and epidemic count', () => {
  const s2 = createInitialState(defaultConfig(2, 'standard'), makeSeededRng(1));
  assert.equal(s2.cities[STARTING_SOC_CITY].hasSoc, true);
  assert.equal(s2.players[0].hand.length, 4);
  assert.equal(s2.players[1].hand.length, 4);
  assert.equal(s2.infectionDiscard.length, 9);
  assert.equal(s2.infectionDeck.length, 39);
  const totalBoard = THREAT_COLORS.reduce((acc, c) => acc + getTotalBoardCubes(s2, c), 0);
  const totalReserve = THREAT_COLORS.reduce((acc, c) => acc + s2.cubeReserve[c], 0);
  assert.equal(totalBoard, 18);
  assert.equal(totalReserve, 96 - 18);
  assert.equal(s2.playerDeck.filter((c) => c.kind === 'epidemic').length, 4);

  const s3 = createInitialState(defaultConfig(3, 'veteran'), makeSeededRng(2));
  assert.equal(s3.players[0].hand.length, 3);
  assert.equal(s3.playerDeck.filter((c) => c.kind === 'epidemic').length, 5);

  const s4 = createInitialState(defaultConfig(4, 'nightmare'), makeSeededRng(3));
  assert.equal(s4.players[0].hand.length, 2);
  assert.equal(s4.playerDeck.filter((c) => c.kind === 'epidemic').length, 6);
});

test('patch analyst develops patch with 4 cards and triggers eradication when 0 cubes remain', () => {
  let state = createInitialState(defaultConfig(2, 'standard'), makeSeededRng(10));
  // Clear all blue cubes on board
  for (const c of CITIES) {
    state.cubeReserve.blue += state.cities[c.id].cubes.blue;
    state.cities[c.id].cubes.blue = 0;
  }
  const blueCards: PlayerCard[] = CITIES.filter((c) => c.color === 'blue')
    .slice(0, 4)
    .map((c) => ({ kind: 'city', id: `city_${c.id}`, cityId: c.id, color: 'blue' }));
  state.players[0].hand = blueCards;
  state.players[0].roleId = 'patch_analyst';
  state.players[0].cityId = 'atlanta'; // has SOC

  const res = developPatch(state, 'blue');
  assert.equal(res.ok, true);
  assert.equal(res.state.patches.blue, 'eradicated');
  assert.equal(res.state.actionsRemaining, 3);
});

test('csirt clears all cubes in 1 action and auto-clears patched threats on entry', () => {
  let state = createInitialState(defaultConfig(2, 'standard'), makeSeededRng(11));
  state.currentPlayerIndex = 1; // CSIRT
  state.players[1].cityId = 'chicago';
  state.cities.chicago.cubes.blue = 3;
  state.cubeReserve.blue = 21;

  const mitRes = mitigateThreat(state, 'blue');
  assert.equal(mitRes.ok, true);
  assert.equal(mitRes.state.cities.chicago.cubes.blue, 0);

  // Now patch yellow and move CSIRT into miami (neighbor of atlanta) with yellow cubes
  let s2 = mitRes.state;
  s2.players[1].cityId = 'atlanta';
  s2.cities.miami.cubes.yellow = 2;
  s2.patches.yellow = 'patched';
  const moveRes = moveAdjacent(s2, 'miami');
  assert.equal(moveRes.ok, true);
  assert.equal(moveRes.state.cities.miami.cubes.yellow, 0);
});

test('chain outbreaks prevent 4th cube, avoid loops, and trigger defeat at 8', () => {
  let state = createInitialState(defaultConfig(2, 'standard'), makeSeededRng(12));
  // Remove Quarantine Specialist from config
  state.players = [
    { id: 0, name: 'Ana', roleId: 'patch_analyst', cityId: 'atlanta', hand: [], isCpu: false, architectSpecialUsedThisTurn: false },
    { id: 1, name: 'Luis', roleId: 'csirt', cityId: 'atlanta', hand: [], isCpu: false, architectSpecialUsedThisTurn: false },
  ];
  for (const c of CITIES) {
    state.cities[c.id].cubes = { blue: 0, yellow: 0, black: 0, red: 0 };
  }
  state.cubeReserve = { blue: 24, yellow: 24, black: 24, red: 24 };
  state.cities.paris.cubes.blue = 3;
  state.cities.london.cubes.blue = 3;
  state.cities.madrid.cubes.blue = 1;

  const outbreaks: string[] = [];
  placeCube(state, 'paris', 'blue', new Set(), outbreaks);
  // Both Paris and London should outbreak once each (not infinitely!)
  assert.equal(outbreaks.length, 2);
  assert.equal(state.outbreaks, 2);
  assert.equal(state.cities.paris.cubes.blue, 3);
  assert.equal(state.cities.london.cubes.blue, 3);
  // Madrid is adjacent to both Paris and London -> receives +2 cubes
  assert.equal(state.cities.madrid.cubes.blue, 3);

  // Reaching 8 outbreaks causes defeat
  state.outbreaks = MAX_OUTBREAKS - 1;
  placeCube(state, 'paris', 'blue', new Set(), []);
  assert.equal(state.status, 'defeat');
  assert.equal(state.defeatReason, 'outbreaks');
});

test('quarantine specialist blocks cube placement and outbreaks in own and adjacent nodes', () => {
  let state = createInitialState(defaultConfig(2, 'standard'), makeSeededRng(15));
  state.players = [
    { id: 0, name: 'Sofía', roleId: 'quarantine', cityId: 'paris', hand: [], isCpu: false, architectSpecialUsedThisTurn: false },
    { id: 1, name: 'Luis', roleId: 'csirt', cityId: 'atlanta', hand: [], isCpu: false, architectSpecialUsedThisTurn: false },
  ];
  state.cities.paris.cubes.blue = 3;
  state.cities.london.cubes.blue = 2;

  const r1 = placeCube(state, 'paris', 'blue');
  assert.equal(r1.blockedByQuarantine, true);
  assert.equal(state.outbreaks, 0);

  const r2 = placeCube(state, 'london', 'blue');
  assert.equal(r2.blockedByQuarantine, true);
  assert.equal(state.cities.london.cubes.blue, 2);
});

test('epidemic executes exact 3 official steps', () => {
  let state = createInitialState(defaultConfig(2, 'standard'), makeSeededRng(20));
  state.players = [
    { id: 0, name: 'Ana', roleId: 'patch_analyst', cityId: 'atlanta', hand: [], isCpu: false, architectSpecialUsedThisTurn: false },
    { id: 1, name: 'Luis', roleId: 'csirt', cityId: 'atlanta', hand: [], isCpu: false, architectSpecialUsedThisTurn: false },
  ];
  state.phase = 'draw';
  state.pendingDraw = { cardsRemainingToDraw: 2, drawnThisPhase: [] };
  const bottomCity = state.infectionDeck[state.infectionDeck.length - 1];
  state.cities[bottomCity].cubes[CITY_MAP[bottomCity].color] = 0;
  state.playerDeck = [{ kind: 'epidemic', id: 'epi_test' }, ...state.playerDeck];

  const drawRes = drawNextPlayerCard(state);
  assert.equal(drawRes.ok, true);
  assert.ok(drawRes.state.pendingEpidemic);
  assert.equal(drawRes.state.pendingEpidemic!.step, 1);

  const step1 = resolveEpidemicStep(drawRes.state, makeSeededRng(21));
  assert.equal(step1.state.rateIndex, 1);
  assert.equal(step1.state.pendingEpidemic!.step, 2);

  const step2 = resolveEpidemicStep(step1.state, makeSeededRng(21));
  assert.equal(step2.state.pendingEpidemic!.infectedCityId, bottomCity);
  assert.equal(step2.state.cities[bottomCity].cubes[CITY_MAP[bottomCity].color], 3);
  assert.equal(step2.state.pendingEpidemic!.step, 3);

  const discardSizeBefore = step2.state.infectionDiscard.length;
  const deckSizeBefore = step2.state.infectionDeck.length;
  const step3 = resolveEpidemicStep(step2.state, makeSeededRng(21));
  assert.equal(step3.state.pendingEpidemic, null);
  assert.equal(step3.state.infectionDiscard.length, 0);
  assert.equal(step3.state.infectionDeck.length, deckSizeBefore + discardSizeBefore);
  assert.equal(PROPAGATION_RATES[step3.state.rateIndex], 2);
});

test('all 5 events, network architect free SOC, coordinator rendezvous, and threat researcher sharing work', () => {
  let state = createInitialState(defaultConfig(3, 'standard'), makeSeededRng(30));
  state.players[0].roleId = 'threat_researcher';
  state.players[0].cityId = 'atlanta';
  state.players[0].hand = [
    { kind: 'city', id: 'city_tokyo', cityId: 'tokyo', color: 'red' },
    { kind: 'event', id: 'ev_mw', eventType: 'maintenance_window' },
    { kind: 'event', id: 'ev_ra', eventType: 'remote_access' },
    { kind: 'event', id: 'ev_ed', eventType: 'express_deploy' },
    { kind: 'event', id: 'ev_pa', eventType: 'predictive_analysis' },
    { kind: 'event', id: 'ev_fi', eventType: 'forensic_isolation' },
  ];
  state.players[1].cityId = 'atlanta';

  // Threat Researcher gives Tokyo while in Atlanta
  const sh = shareIntel(state, 'give', 1, 'city_tokyo');
  assert.equal(sh.ok, true);
  assert.ok(sh.state.players[1].hand.some((c) => c.id === 'city_tokyo'));

  // Events
  const e1 = playMaintenanceWindow(sh.state, 0, 'ev_mw');
  assert.equal(e1.ok, true);
  assert.equal(e1.state.skipNextPropagation, true);

  const e2 = playRemoteAccess(e1.state, 0, 'ev_ra', 1, 'sydney');
  assert.equal(e2.ok, true);
  assert.equal(e2.state.players[1].cityId, 'sydney');

  const e3 = playExpressDeploy(e2.state, 0, 'ev_ed', 'sydney');
  assert.equal(e3.ok, true);
  assert.equal(e3.state.cities.sydney.hasSoc, true);

  const e4a = startPredictiveAnalysis(e3.state, 0, 'ev_pa');
  assert.equal(e4a.ok, true);
  assert.equal(e4a.state.pendingPredictiveAnalysis!.topCards.length, 6);
  const reversed = [...e4a.state.pendingPredictiveAnalysis!.topCards].reverse();
  const e4b = commitPredictiveAnalysis(e4a.state, reversed);
  assert.equal(e4b.ok, true);
  assert.deepEqual(e4b.state.infectionDeck.slice(0, 6), reversed);

  const discardedCity = e4b.state.infectionDiscard[0];
  const e5 = playForensicIsolation(e4b.state, 0, 'ev_fi', discardedCity);
  assert.equal(e5.ok, true);
  assert.ok(e5.state.removedFromGame.includes(discardedCity));

  // Network Architect builds free SOC
  let sArch = e5.state;
  sArch.currentPlayerIndex = 2;
  sArch.players[2].roleId = 'network_architect';
  sArch.players[2].cityId = 'london';
  sArch.players[2].hand = [];
  const socRes = buildSoc(sArch);
  assert.equal(socRes.ok, true);
  assert.equal(socRes.state.cities.london.hasSoc, true);

  // Coordinator SOC rendezvous
  let sCoord = socRes.state;
  sCoord.players[2].roleId = 'soc_coordinator';
  const rendRes = coordinatorRendezvous(sCoord, 0, 1);
  assert.equal(rendRes.ok, true);
  assert.equal(rendRes.state.players[0].cityId, 'sydney');
});

test('victory when all 4 patches developed; defeat on empty player deck or depleted cubes', () => {
  let state = createInitialState(defaultConfig(2, 'standard'), makeSeededRng(40));
  state.patches = { blue: 'patched', yellow: 'patched', black: 'patched', red: 'undiscovered' };
  state.players[0].cityId = 'atlanta';
  state.players[0].hand = CITIES.filter((c) => c.color === 'red')
    .slice(0, 5)
    .map((c) => ({ kind: 'city', id: `city_${c.id}`, cityId: c.id, color: 'red' }));
  const win = developPatch(state, 'red');
  assert.equal(win.ok, true);
  assert.equal(win.state.status, 'victory');

  // Empty deck defeat
  let sDeck = createInitialState(defaultConfig(2, 'standard'), makeSeededRng(41));
  sDeck.phase = 'draw';
  sDeck.pendingDraw = { cardsRemainingToDraw: 2, drawnThisPhase: [] };
  sDeck.playerDeck = [];
  const deckLoss = drawNextPlayerCard(sDeck);
  assert.equal(deckLoss.state.status, 'defeat');
  assert.equal(deckLoss.state.defeatReason, 'deck');

  // Empty cube reserve defeat
  let sCube = createInitialState(defaultConfig(2, 'standard'), makeSeededRng(42));
  sCube.players[0].roleId = 'patch_analyst';
  sCube.players[1].roleId = 'csirt';
  sCube.cubeReserve.red = 0;
  sCube.cities.tokyo.cubes.red = 0;
  placeCube(sCube, 'tokyo', 'red');
  assert.equal(sCube.status, 'defeat');
  assert.equal(sCube.defeatReason, 'cubes');

  // Propagation advances turn when done
  let sProp = createInitialState(defaultConfig(2, 'standard'), makeSeededRng(43));
  sProp.phase = 'propagation';
  sProp.propagationCardsRemaining = 1;
  const pRes = drawPropagationCard(sProp);
  assert.equal(pRes.ok, true);
  assert.equal(pRes.state.currentPlayerIndex, 1);
  assert.equal(pRes.state.turnNumber, 2);
  assert.equal(pRes.state.phase, 'actions');
});

test('historical scenario WannaCry sets exact 9 cities (18 cubes) and stores scenarioId', () => {
  const s = createInitialState(
    { ...defaultConfig(2, 'veteran'), scenarioId: 'wannacry', tutorialEnabled: true },
    makeSeededRng(77)
  );
  assert.equal(s.scenarioId, 'wannacry');
  assert.equal(s.tutorialEnabled, true);
  assert.equal(s.cities.london.cubes.blue, 3);
  assert.equal(s.cities.madrid.cubes.blue, 3);
  assert.equal(s.cities.moscow.cubes.black, 3);
  assert.equal(s.infectionDiscard.length, 9);
  assert.equal(s.infectionDeck.length, 39);
  const totalBoard = THREAT_COLORS.reduce((acc, c) => acc + getTotalBoardCubes(s, c), 0);
  assert.equal(totalBoard, 18);
});

test('computeRiskHeatmap highlights epidemic reshuffled top pool accurately and updates on draw', () => {
  let state = createInitialState({ ...defaultConfig(2, 'standard'), scenarioId: 'mirai' }, makeSeededRng(88));
  state.phase = 'draw';
  state.pendingDraw = { cardsRemainingToDraw: 2, drawnThisPhase: [] };
  state.playerDeck = [{ kind: 'epidemic', id: 'epi_heat' }, ...state.playerDeck];

  const d1 = drawNextPlayerCard(state);
  const st1 = resolveEpidemicStep(d1.state, makeSeededRng(89)).state;
  const st2 = resolveEpidemicStep(st1, makeSeededRng(89)).state;
  const st3 = resolveEpidemicStep(st2, makeSeededRng(89)).state;

  // Now epidemicTopPools[0] contains 10 cities (9 initial + 1 bottom card)
  assert.equal(st3.epidemicTopPools.length, 1);
  assert.equal(st3.epidemicTopPools[0].length, 10);

  const heat = computeRiskHeatmap(st3);
  assert.equal(heat.tokyo.inTopPool, true);
  assert.ok(heat.tokyo.probability > 0.15);
  assert.ok(heat.tokyo.riskScore > heat.lima.riskScore);

  // Draining a card from top pool reduces pool size by 1
  st3.phase = 'propagation';
  st3.propagationCardsRemaining = 1;
  const drawn = drawPropagationCard(st3).state;
  assert.equal(drawn.epidemicTopPools[0].length, 9);
});

test('optional patch quiz grants bonus action when correct and tracks post-mortem telemetry', () => {
  let state = createInitialState(defaultConfig(2, 'standard'), makeSeededRng(99));
  state.players[0].roleId = 'patch_analyst';
  state.players[0].cityId = 'atlanta';
  const blueCards: PlayerCard[] = CITIES.filter((c) => c.color === 'blue')
    .slice(0, 4)
    .map((c) => ({ kind: 'city', id: `city_${c.id}`, cityId: c.id, color: 'blue' }));
  state.players[0].hand = blueCards;

  const res = developPatch(state, 'blue', blueCards.map((c) => c.id), 'correct');
  assert.equal(res.ok, true);
  assert.equal(res.state.actionsRemaining, 4); // +1 bonus (net 0 consumed)
  assert.equal(res.state.stats.quizCorrect, 1);
  assert.equal(res.state.stats.quizTotal, 1);
  assert.equal(res.state.stats.patchesByRole.patch_analyst, 1);

  // Wrong answer still develops patch, consumes 1 action, increments quizTotal only
  let state2 = createInitialState(defaultConfig(2, 'standard'), makeSeededRng(100));
  state2.players[0].roleId = 'patch_analyst';
  state2.players[0].cityId = 'atlanta';
  state2.players[0].hand = blueCards;
  const res2 = developPatch(state2, 'blue', blueCards.map((c) => c.id), 'wrong');
  assert.equal(res2.ok, true);
  assert.equal(res2.state.actionsRemaining, 3);
  assert.equal(res2.state.stats.quizCorrect, 0);
  assert.equal(res2.state.stats.quizTotal, 1);
});

