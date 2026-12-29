import { test } from 'bun:test';
import assert from 'node:assert/strict';
import { cpuAction, planTurn, worstCard } from './ai';
import { LINKS, MAX_FOCI, MAX_HAND, MAX_SOCS, NODE, NODE_IDS, NODES, ROLE_IDS, THREATS } from './data';
import { pickQuiz, QUIZZES, SCENARIO_IDS, SCENARIOS } from './education';
import { activePlayer, apply, createGame, infectionOdds, isolatedNodes, rate, Rng, shareOptions, totalFoci, waysTo } from './engine';
import { isValidSave } from './storage';
import type { Action, Card, Difficulty, GameState, NodeId, RoleId, Threat } from './types';

function seeded(seed: number): Rng {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const game = (roles: RoleId[] = ['responder', 'patcher'], seed = 1, cpu = false, difficulty: Difficulty = 'easy') =>
  createGame({ difficulty, scenario: 'random', players: roles.map((role) => ({ name: role, role, cpu })) }, seeded(seed));

const must = (s: GameState, a: Action, rng?: Rng): GameState => {
  const next = apply(s, a, rng);
  assert.ok(next, `acción rechazada: ${JSON.stringify(a)}`);
  return next;
};

/** Tablero sin focos y con las cartas indicadas en cada mano; el resto vuelve al mazo */
function board(roles: RoleId[], hands: string[][], foci: [NodeId, Threat, number][] = []): GameState {
  const s = game(roles);
  for (const id of NODE_IDS) for (const t of THREATS) s.nodes[id].foci[t] = 0;
  for (const [id, t, n] of foci) s.nodes[id].foci[t] = n;
  const pool: Card[] = [...s.deck, ...s.players.flatMap((p) => p.hand)];
  s.players.forEach((p, i) => {
    p.hand = hands[i].map((id) => pool.find((c) => c.id === id)!);
  });
  s.deck = pool.filter((c) => !hands.flat().includes(c.id));
  return s;
}

test('el mapa está conectado, sin enlaces repetidos y con diez ciudades por amenaza', () => {
  assert.equal(NODES.length, 40);
  for (const t of THREATS) assert.equal(NODES.filter((n) => n.threat === t).length, 10);
  assert.equal(new Set(LINKS.map((l) => [...l].sort().join())).size, LINKS.length);
  assert.ok(NODES.every((n) => n.neighbors.length >= 2 && n.neighbors.every((m) => NODE[m].neighbors.includes(n.id))));
  const seen = new Set(['frankfurt']);
  for (const id of seen) for (const n of NODE[id].neighbors) seen.add(n);
  assert.equal(seen.size, 40);
});

test('preparación: 18 focos, manos según el número de personas y días cero repartidos', () => {
  for (const [n, hand] of [[2, 4], [3, 3], [4, 2]]) {
    const s = game(ROLE_IDS.slice(0, n), 5, false, 'hard');
    assert.equal(THREATS.reduce((sum, t) => sum + totalFoci(s, t), 0), 18);
    assert.ok(s.players.every((p) => p.hand.length === hand));
    const at = s.deck.flatMap((c, i) => (c.kind === 'zeroday' ? [i] : []));
    assert.equal(at.length, 5);
    const pile = Math.ceil(s.deck.length / 5);
    assert.ok(at.every((pos, i) => pos < pile * (i + 1)));
    assert.ok(isValidSave(s));
  }
});

test('los casos históricos empiezan en nueve ciudades distintas y sobre todo con su amenaza', () => {
  for (const id of SCENARIO_IDS.filter((x) => x !== 'random')) {
    const { start, threat } = SCENARIOS[id];
    assert.equal(new Set(start).size, 9);
    assert.ok(start.every((n) => NODE[n]));
    assert.ok(start.filter((n) => NODE[n].threat === threat).length >= 4);
  }
});

test('viajes: por la red, entre SOC y gastando cada tipo de carta', () => {
  let s = board(['responder', 'patcher'], [['tokio', 'frankfurt'], []]);
  assert.deepEqual(waysTo(s, 0, 'paris').map((w) => w.by), ['link', 'charter']);
  assert.deepEqual(waysTo(s, 0, 'tokio').map((w) => w.by), ['direct', 'charter']);
  assert.deepEqual(waysTo(s, 1, 'paris'), []);
  assert.equal(apply(s, { type: 'move', pawn: 0, to: 'lagos', travel: { by: 'direct', card: 'tokio' } }), null);
  s = must(s, { type: 'move', pawn: 0, to: 'tokio', travel: { by: 'direct', card: 'tokio' } });
  assert.equal(s.players[0].at, 'tokio');
  assert.deepEqual(s.players[0].hand.map((c) => c.id), ['frankfurt']);
  s.nodes.tokio.soc = true;
  assert.equal(waysTo(s, 0, 'frankfurt')[0].by, 'soc');
});

test('Arquitectura abre SOC sin carta y salta una vez por turno', () => {
  let s = board(['architect', 'patcher'], [['tokio', 'lima', 'dakar'].filter((x) => NODE[x]), []]);
  s = must(s, { type: 'move', pawn: 0, to: 'perth', travel: { by: 'hop', card: 'dakar' } });
  s = must(s, { type: 'build' });
  assert.equal(s.nodes.perth.soc, true);
  assert.ok(!waysTo(s, 0, 'lagos').some((w) => w.by === 'hop'));
});

test('Coordinación mueve a los demás y los reúne', () => {
  let s = board(['coordinator', 'patcher'], [[], []]);
  s = must(s, { type: 'move', pawn: 1, to: 'paris', travel: { by: 'link' } });
  s = must(s, { type: 'move', pawn: 1, to: 'bilbao', travel: { by: 'link' } });
  s = must(s, { type: 'move', pawn: 1, to: 'frankfurt', travel: { by: 'join' } });
  assert.equal(s.players[1].at, 'frankfurt');
});

test('limpiar: un foco, todos con Respuesta, y gratis al llegar si hay parche', () => {
  const one = must(board(['patcher', 'intel'], [[], []], [['frankfurt', 'ransomware', 3]]), { type: 'treat', threat: 'ransomware' });
  assert.equal(one.nodes.frankfurt.foci.ransomware, 2);
  let s = board(['responder', 'intel'], [[], []], [['frankfurt', 'ransomware', 3], ['paris', 'ransomware', 2], ['lagos', 'worm', 1]]);
  s = must(s, { type: 'treat', threat: 'ransomware' });
  assert.equal(s.nodes.frankfurt.foci.ransomware, 0);
  s.patches.ransomware = 'patched';
  s = must(s, { type: 'move', pawn: 0, to: 'paris', travel: { by: 'link' } });
  assert.equal(s.nodes.paris.foci.ransomware, 0);
  assert.equal(s.patches.ransomware, 'eradicated');
  assert.equal(s.stats.removed, 5);
});

test('compartir exige estar en la ciudad de la carta, salvo Inteligencia', () => {
  const s = board(['responder', 'patcher'], [['frankfurt', 'tokio'], []]);
  assert.deepEqual(shareOptions(s), [{ from: 0, to: 1, card: 'frankfurt' }]);
  assert.equal(shareOptions(board(['intel', 'patcher'], [['frankfurt', 'tokio'], ['paris']])).length, 2);
});

test('el parche pide 4 cartas, 3 con Parches, y acertar la pregunta ahorra la acción', () => {
  const cards = ['paris', 'londres', 'dublin', 'lisboa'];
  const s = board(['responder', 'patcher'], [cards, []], [['paris', 'ransomware', 1]]);
  assert.equal(apply(s, { type: 'patch', threat: 'ransomware', cards: cards.slice(0, 3) }), null);
  assert.equal(apply(s, { type: 'patch', threat: 'ransomware', cards: ['paris', 'paris', 'londres', 'dublin'] }), null);
  assert.equal(must(s, { type: 'patch', threat: 'ransomware', cards }).actionsLeft, 3);
  assert.equal(must(s, { type: 'patch', threat: 'ransomware', cards, quiz: { id: 'r1', right: true } }).actionsLeft, 4);
  const p = board(['patcher', 'responder'], [cards.slice(0, 3), []]);
  assert.equal(must(p, { type: 'patch', threat: 'ransomware', cards: cards.slice(0, 3) }).patches.ransomware, 'eradicated');
});

test('con el cuarto parche se gana', () => {
  const s = board(['patcher', 'responder'], [['paris', 'londres', 'dublin'], []]);
  s.patches = { botnet: 'patched', worm: 'patched', spyware: 'patched', ransomware: 'none' };
  assert.equal(must(s, { type: 'patch', threat: 'ransomware', cards: ['paris', 'londres', 'dublin'] }).status, 'won');
});

function infectWith(s: GameState, id: NodeId): GameState {
  s.phase = 'infect';
  s.actionsLeft = 0;
  s.infectLeft = 1;
  s.rateIndex = 0;
  s.infDeck = [id, ...s.infDeck.filter((x) => x !== id)];
  s.infDiscard = s.infDiscard.filter((x) => x !== id);
  return must(s, { type: 'infect' });
}

test('un brote salta a las vecinas, se encadena y no repite ciudad', () => {
  const s = infectWith(board(['patcher', 'intel'], [[], []], [['tokio', 'spyware', 3], ['busan', 'spyware', 3]]), 'tokio');
  assert.equal(s.outbreaks, 2);
  assert.equal(s.stats.longestChain, 2);
  assert.equal(s.nodes.tokio.foci.spyware, 3);
  assert.equal(s.nodes.busan.foci.spyware, 3);
  assert.equal(s.nodes.seattle.foci.spyware, 1);
  assert.equal(s.nodes.pekin.foci.spyware, 1);
});

test('Aislamiento protege su ciudad y las conectadas; una amenaza erradicada no vuelve', () => {
  const s = board(['isolator', 'patcher'], [[], []]);
  assert.ok(isolatedNodes(s).has('paris'));
  assert.equal(infectWith(s, 'paris').nodes.paris.foci.ransomware, 0);
  const e = board(['patcher', 'intel'], [[], []]);
  e.patches.worm = 'eradicated';
  assert.equal(infectWith(e, 'lagos').nodes.lagos.foci.worm, 0);
});

test('se pierde por brotes, por focos y al quedarse sin cartas', () => {
  const a = board(['patcher', 'intel'], [[], []], [['tokio', 'spyware', 3]]);
  a.outbreaks = 7;
  assert.equal(infectWith(a, 'tokio').lossReason, 'outbreaks');
  const b = board(['patcher', 'intel'], [[], []], NODES.filter((n) => n.threat === 'worm').map((n) => [n.id, 'worm', 2]));
  assert.equal(totalFoci(b, 'worm'), MAX_FOCI);
  assert.equal(infectWith(b, 'lagos').lossReason, 'foci');
  const c = must(board(['patcher', 'intel'], [[], []]), { type: 'end' });
  c.deck = [];
  assert.equal(must(c, { type: 'draw' }).lossReason, 'deck');
});

test('día cero: acelera, golpea la última ciudad y devuelve las que han salido arriba del mazo', () => {
  let s = must(game(), { type: 'end' });
  s.deck = [...s.deck.filter((c) => c.kind === 'zeroday').slice(0, 1), ...s.deck.filter((c) => c.id !== 'zeroday1')];
  s = must(s, { type: 'draw' });
  assert.equal(apply(s, { type: 'draw' }), null, 'hay que resolverlo antes de seguir');
  const last = s.infDeck.at(-1)!;
  const out = [...s.infDiscard, last].sort();
  s = must(s, { type: 'zeroday' });
  assert.equal(s.zeroday!.node, last);
  assert.equal(s.rateIndex, 1);
  s = must(s, { type: 'zeroday' });
  assert.deepEqual(s.infDeck.slice(0, out.length).sort(), out);
  assert.equal(s.infDiscard.length, 0);
  assert.ok(isValidSave(s));
});

test('los riesgos suman lo que se va a revelar y no delatan el orden del mazo', () => {
  let s = must(game(['responder', 'patcher'], 3), { type: 'end' });
  const sum = (x: GameState) => Object.values(infectionOdds(x)).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum(s) - rate(s)) < 1e-9);
  s.zeroday = { step: 2, node: null, placed: 0, blocked: false, chain: [] };
  s = must(s, { type: 'zeroday' });
  const odds = infectionOdds(s);
  assert.ok(Math.abs(sum(s) - rate(s)) < 1e-9);
  assert.equal(new Set(s.infDeck.slice(0, 9).map((id) => odds[id])).size, 1);
  assert.equal(odds[s.infDeck[12]], 0);
});

test('Análisis predictivo gasta la carta al mirar y solo acepta reordenar', () => {
  let s = must(board(['patcher', 'intel'], [['forecast'], []]), { type: 'forecast' });
  assert.equal(s.players[0].hand.length, 0);
  const nodes = [...s.forecast!.nodes].reverse();
  assert.equal(apply(s, { type: 'order', nodes: ['tokio', ...nodes.slice(1)].map((n, i) => (i === 0 ? s.infDeck[20] : n)) }), null);
  assert.equal(apply(s, { type: 'end' }), null);
  s = must(s, { type: 'order', nodes });
  assert.deepEqual(s.infDeck.slice(0, 6), nodes);
  assert.equal(infectionOdds(s)[nodes[0]], 1);
});

test('los demás eventos', () => {
  const s = board(['patcher', 'intel'], [['maintenance', 'remote', 'express', 'blocklist'], []]);
  const gone = s.infDiscard[0];
  assert.ok(must(s, { type: 'blocklist', node: gone }).removed.includes(gone));
  assert.equal(apply(s, { type: 'blocklist', node: s.infDeck[0] }), null);
  assert.equal(must(s, { type: 'remote', pawn: 1, to: 'perth' }).players[1].at, 'perth');
  assert.equal(must(s, { type: 'express', to: 'perth' }).nodes.perth.soc, true);
  const m = must(must(s, { type: 'maintenance' }), { type: 'end' });
  m.drawsLeft = 0;
  m.phase = 'infect';
  assert.equal(must(m, { type: 'remote', pawn: 1, to: 'lagos' }).current, 1);
});

test(`con ${MAX_SOCS} SOC hay que cerrar uno para abrir otro`, () => {
  const s = board(['architect', 'patcher'], [[], []]);
  for (const id of ['perth', 'lagos', 'miami', 'tokio']) s.nodes[id].soc = true;
  s.players[0].at = 'paris';
  assert.equal(apply(s, { type: 'build' }), null);
  const n = must(s, { type: 'build', replace: 'perth' });
  assert.equal(n.nodes.perth.soc, false);
  assert.equal(n.nodes.paris.soc, true);
});

test('con más de siete cartas la partida se para hasta descartar', () => {
  const cards = NODE_IDS.slice(0, MAX_HAND);
  let s = must(board(['patcher', 'intel'], [cards, []]), { type: 'end' });
  s.deck = [...s.deck.filter((c) => c.kind === 'city'), ...s.deck.filter((c) => c.kind !== 'city')];
  s = must(s, { type: 'draw' });
  assert.equal(apply(s, { type: 'draw' }), null);
  assert.equal(cpuAction({ ...s, players: s.players.map((p) => ({ ...p, cpu: p.id === 1 })), current: 1 }), null, 'la CPU no descarta por una persona');
  s = must(s, { type: 'discard', player: 0, card: cards[0] });
  assert.ok(apply(s, { type: 'draw' }));
});

test('la CPU no mira los mazos: con otro orden decide lo mismo', () => {
  for (let i = 0; i < 6; i++) {
    const s = game(['responder', 'patcher', 'architect'], i, true);
    const other = { ...s, deck: [...s.deck].reverse(), infDeck: [...s.infDeck].reverse() };
    assert.deepEqual(planTurn(other), planTurn(s));
  }
});

test('la CPU desarrolla el parche si puede, descarta lo inútil y no quita cartas a personas', () => {
  const s = board(['patcher', 'intel'], [['paris', 'londres', 'dublin'], []]);
  s.players[0].cpu = true;
  assert.equal(planTurn(s).type, 'patch');
  s.patches.ransomware = 'patched';
  s.players[0].hand.push({ kind: 'city', id: 'tokio' });
  assert.equal(NODE[worstCard(s, s.players[0])].threat, 'ransomware');
});

test('partidas completas de la CPU: terminan, conservan las cartas y suele ganar en fácil', () => {
  let won = 0;
  for (let seed = 0; seed < 15; seed++) {
    const rng = seeded(seed * 977 + 5);
    const n = 2 + (seed % 3);
    let s = createGame({ difficulty: 'easy', scenario: SCENARIO_IDS[seed % 5], players: ROLE_IDS.slice(seed % 3, (seed % 3) + n).map((role) => ({ name: role, role, cpu: true })) }, rng);
    for (let i = 0; s.status === 'playing'; i++) {
      assert.ok(i < 1500, 'la partida no termina');
      s = must(s, cpuAction(s)!, rng);
      if (s.status === 'playing') assert.ok(isValidSave(JSON.parse(JSON.stringify(s))), `guardado no válido en el paso ${i}`);
    }
    if (s.status === 'won') won++;
  }
  assert.ok(won >= 7, `solo gana ${won} de 15`);
}, 60000);

test('guardado: rechaza partidas dañadas', () => {
  const ok = game();
  const broken: ((s: GameState) => void)[] = [
    (s) => { s.players[0].hand = undefined as never; },
    (s) => { s.players[0].hand.push(s.deck[0]); },
    (s) => { s.players[0].at = 'atlantis'; },
    (s) => { s.nodes.tokio.foci.worm = 7; },
    (s) => { s.infDeck.pop(); },
    (s) => { s.current = 5; },
    (s) => { s.log = [null as never]; },
    (s) => { s.players[1].role = s.players[0].role; },
  ];
  for (const b of broken) {
    const s: GameState = JSON.parse(JSON.stringify(ok));
    b(s);
    assert.equal(isValidSave(s), false, b.toString());
  }
  for (const v of [null, 3, [], {}]) assert.equal(isValidSave(v), false);
});

test('preguntas: cinco por amenaza, y la longitud no delata la correcta', () => {
  assert.equal(new Set(QUIZZES.map((q) => q.id)).size, QUIZZES.length);
  let longest = 0;
  let shortest = 0;
  for (const q of QUIZZES) {
    assert.equal(new Set(q.options).size, 4);
    const len = q.options.map((o) => o.length);
    if (len[0] === Math.max(...len)) longest++;
    if (len[0] === Math.min(...len)) shortest++;
  }
  console.log(`correcta más larga ${longest}/20, más corta ${shortest}/20`);
  assert.ok(longest <= 8 && shortest <= 8);
  for (const t of THREATS) {
    const ids = QUIZZES.filter((q) => q.threat === t).map((q) => q.id);
    assert.equal(ids.length, 5);
    assert.equal(pickQuiz(t, ids.slice(1)).id, ids[0]);
  }
});

test('deshacer es posible: `apply` no toca el estado anterior', () => {
  const s = game(['responder', 'patcher'], 4, true);
  const before = JSON.stringify(s);
  apply(s, planTurn(s));
  apply(s, { type: 'end' });
  assert.equal(JSON.stringify(s), before);
  assert.equal(activePlayer(s).id, 0);
});
