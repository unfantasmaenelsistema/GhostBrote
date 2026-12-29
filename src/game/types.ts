export type NodeId = string;
export type Threat = 'botnet' | 'ransomware' | 'worm' | 'spyware';
export type RoleId = 'patcher' | 'responder' | 'architect' | 'coordinator' | 'isolator' | 'intel';
export type EventId = 'maintenance' | 'remote' | 'express' | 'forecast' | 'blocklist';
export type Difficulty = 'easy' | 'normal' | 'hard';
export type ScenarioId = 'random' | 'mirai' | 'wannacry' | 'stuxnet' | 'cloudhopper';
export type PatchState = 'none' | 'patched' | 'eradicated';

export interface MapNode {
  id: NodeId;
  name: string;
  threat: Threat;
  x: number;
  y: number;
  side: 'b' | 't' | 'l' | 'r';
  neighbors: NodeId[];
}

/** El id de una carta de ciudad es el de su ciudad; el de un evento, el del evento */
export type Card = { kind: 'city'; id: NodeId } | { kind: 'event'; id: EventId } | { kind: 'zeroday'; id: string };

export interface Player {
  id: number;
  name: string;
  role: RoleId;
  cpu: boolean;
  at: NodeId;
  hand: Card[];
  hopUsed: boolean;
  removed: number;
  patches: number;
}

export interface NodeState {
  foci: Record<Threat, number>;
  soc: boolean;
}

export type LogKind = 'info' | 'action' | 'infection' | 'outbreak' | 'zeroday' | 'patch' | 'event';
export interface LogEntry {
  id: number;
  turn: number;
  kind: LogKind;
  text: string;
}

export interface GameConfig {
  players: { name: string; role: RoleId; cpu: boolean }[];
  difficulty: Difficulty;
  scenario: ScenarioId;
}

export interface GameState {
  version: 1;
  status: 'playing' | 'won' | 'lost';
  lossReason: 'outbreaks' | 'foci' | 'deck' | null;
  lossThreat: Threat | null;
  difficulty: Difficulty;
  scenario: ScenarioId;
  turn: number;
  current: number;
  phase: 'actions' | 'draw' | 'infect';
  actionsLeft: number;
  /** Cartas que faltan por robar en la fase de robo */
  drawsLeft: number;
  /** Ciudades que faltan por revelar en la fase de propagación */
  infectLeft: number;
  outbreaks: number;
  rateIndex: number;
  patches: Record<Threat, PatchState>;
  nodes: Record<NodeId, NodeState>;
  players: Player[];
  deck: Card[];
  discard: Card[];
  /** El principio de la lista es la parte de arriba del mazo */
  infDeck: NodeId[];
  infDiscard: NodeId[];
  removed: NodeId[];
  /** Montones de ciudades que han vuelto arriba del mazo; el orden dentro de cada uno no se conoce */
  pools: NodeId[][];
  /** Ciudades de arriba cuyo orden conoce el equipo gracias al análisis predictivo */
  known: NodeId[];
  skipInfection: boolean;
  zeroday: { step: 1 | 2; node: NodeId | null; placed: number; blocked: boolean; chain: NodeId[] } | null;
  /** Ciudades por ordenar, y si le toca hacerlo a la CPU */
  forecast: { cpu: boolean; nodes: NodeId[] } | null;
  /** Ciudades afectadas por la última propagación, para resaltarlas */
  flashes: NodeId[];
  log: LogEntry[];
  nextLogId: number;
  stats: { removed: number; zerodays: number; socs: number; events: number; longestChain: number; quizAsked: string[]; quizRight: number };
}

export type Travel =
  | { by: 'link' }
  | { by: 'soc' }
  | { by: 'join' }
  /** Gasta la carta del destino */
  | { by: 'direct'; card: NodeId }
  /** Gasta la carta de la ciudad en la que está el peón */
  | { by: 'charter'; card: NodeId }
  /** Salto de Arquitectura: gasta cualquier carta de ciudad */
  | { by: 'hop'; card: NodeId };

export type Action =
  | { type: 'move'; pawn: number; to: NodeId; travel: Travel }
  | { type: 'treat'; threat: Threat }
  | { type: 'build'; replace?: NodeId }
  | { type: 'share'; from: number; to: number; card: NodeId }
  | { type: 'patch'; threat: Threat; cards: NodeId[]; quiz?: { id: string; right: boolean } }
  | { type: 'end' }
  | { type: 'draw' }
  | { type: 'zeroday' }
  | { type: 'infect' }
  | { type: 'discard'; player: number; card: string }
  | { type: 'maintenance' }
  | { type: 'remote'; pawn: number; to: NodeId }
  | { type: 'express'; to: NodeId; replace?: NodeId }
  | { type: 'forecast'; cpu?: boolean }
  | { type: 'order'; nodes: NodeId[] }
  | { type: 'blocklist'; node: NodeId };
