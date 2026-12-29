import { DIFFICULTIES, EVENTS, NODE, NODE_IDS, RATES, ROLES, THREATS } from './data';
import { SCENARIOS } from './education';
import type { GameState } from './types';

const SAVE_KEY = 'ghostbrote_save_v1';
const MUTE_KEY = 'ghostbrote_muted_v1';

const int = (v: unknown, min: number, max: number): boolean => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const isNodes = (v: unknown): v is string[] => Array.isArray(v) && v.every((id) => typeof id === 'string' && Object.hasOwn(NODE, id)) && new Set(v).size === v.length;
const sameSet = (a: string[], b: string[]): boolean => a.length === b.length && [...a].sort().join() === [...b].sort().join();

/** Comprueba la partida entera: una dañada se descarta en vez de romper la pantalla */
export function isValidSave(v: unknown): v is GameState {
  try {
    const s = v as GameState;
    if (s.version !== 1 || s.status !== 'playing' || !Object.hasOwn(DIFFICULTIES, s.difficulty) || !Object.hasOwn(SCENARIOS, s.scenario)) return false;
    if (!['actions', 'draw', 'infect'].includes(s.phase) || !int(s.turn, 1, 999) || !int(s.actionsLeft, 0, 4) || !int(s.drawsLeft, 0, 2) || !int(s.infectLeft, 0, 4) || !int(s.outbreaks, 0, 7) || !int(s.rateIndex, 0, RATES.length - 1) || !int(s.nextLogId, 1, 1e6)) return false;
    if (typeof s.skipInfection !== 'boolean' || !THREATS.every((t) => ['none', 'patched', 'eradicated'].includes(s.patches[t]))) return false;
    if (!NODE_IDS.every((id) => typeof s.nodes[id].soc === 'boolean' && THREATS.every((t) => int(s.nodes[id].foci[t], 0, 3)))) return false;
    if (!int(s.players.length, 2, 4) || !int(s.current, 0, s.players.length - 1) || new Set(s.players.map((p) => p.role)).size !== s.players.length) return false;
    if (!s.players.every((p, i) => p.id === i && typeof p.name === 'string' && typeof p.cpu === 'boolean' && typeof p.hopUsed === 'boolean' && Object.hasOwn(ROLES, p.role) && Object.hasOwn(NODE, p.at) && int(p.removed, 0, 999) && int(p.patches, 0, 4))) return false;
    // Ninguna carta puede faltar ni estar repetida
    const zerodays = Array.from({ length: DIFFICULTIES[s.difficulty].zerodays }, (_, i) => `zeroday:zeroday${i + 1}`);
    const every = [...NODE_IDS.map((id) => `city:${id}`), ...Object.keys(EVENTS).map((id) => `event:${id}`), ...zerodays];
    if (!sameSet([...s.deck, ...s.discard, ...s.players.flatMap((p) => p.hand)].map((c) => `${c.kind}:${c.id}`), every)) return false;
    if (!sameSet([...s.infDeck, ...s.infDiscard, ...s.removed], NODE_IDS)) return false;
    if (!isNodes(s.known) || !isNodes(s.pools.flat()) || !isNodes([...new Set(s.flashes)])) return false;
    if (s.forecast && (typeof s.forecast.cpu !== 'boolean' || !sameSet(s.forecast.nodes, s.infDeck.slice(0, 6)))) return false;
    if (s.zeroday && (!int(s.zeroday.step, 1, 2) || !(s.zeroday.node === null || Object.hasOwn(NODE, s.zeroday.node)) || !int(s.zeroday.placed, 0, 3) || typeof s.zeroday.blocked !== 'boolean' || !isNodes(s.zeroday.chain))) return false;
    const st = s.stats;
    if (![st.removed, st.zerodays, st.socs, st.events, st.longestChain, st.quizRight].every((n) => int(n, 0, 9999)) || !st.quizAsked.every((q) => typeof q === 'string')) return false;
    return s.log.every((l) => typeof l.text === 'string' && typeof l.kind === 'string' && int(l.id, 1, 1e6) && int(l.turn, 1, 999));
  } catch {
    return false;
  }
}

/** Guarda la partida en curso; al terminar, la borra */
export function saveGame(s: GameState): void {
  try {
    if (s.status === 'playing') localStorage.setItem(SAVE_KEY, JSON.stringify(s));
    else localStorage.removeItem(SAVE_KEY);
  } catch {
    // Sin almacenamiento se puede jugar igual, pero la partida no se conserva
  }
}

export function loadGame(): GameState | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null');
    return isValidSave(v) ? v : null;
  } catch {
    return null;
  }
}

export function loadMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, String(muted));
  } catch {
    // La preferencia dura hasta cerrar la página
  }
}
