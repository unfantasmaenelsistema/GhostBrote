export type ThreatColor = 'blue' | 'yellow' | 'black' | 'red';

export type RoleId =
  | 'patch_analyst'
  | 'csirt'
  | 'network_architect'
  | 'soc_coordinator'
  | 'quarantine'
  | 'threat_researcher';

export type EventType =
  | 'maintenance_window'
  | 'remote_access'
  | 'express_deploy'
  | 'predictive_analysis'
  | 'forensic_isolation';

export type Difficulty = 'standard' | 'veteran' | 'nightmare';

export type TurnPhase = 'actions' | 'draw' | 'discard' | 'propagation';

export type GameStatus = 'playing' | 'victory' | 'defeat';

export type PatchStatus = 'undiscovered' | 'patched' | 'eradicated';

export type CityId = string;

export interface CityDef {
  id: CityId;
  name: string;
  shortName: string;
  color: ThreatColor;
  x: number;
  y: number;
  labelOffset: { dx: number; dy: number; anchor: 'start' | 'middle' | 'end' };
  neighbors: CityId[];
}

export interface RoleDef {
  id: RoleId;
  name: string;
  classicName: string;
  color: string;
  badgeColor: string;
  summary: string;
}

export interface EventDef {
  type: EventType;
  name: string;
  classicName: string;
  description: string;
}

export type PlayerCard =
  | { kind: 'city'; id: string; cityId: CityId; color: ThreatColor }
  | { kind: 'event'; id: string; eventType: EventType }
  | { kind: 'epidemic'; id: string };

export interface PlayerState {
  id: number;
  name: string;
  roleId: RoleId;
  cityId: CityId;
  hand: PlayerCard[];
  isCpu: boolean;
  architectSpecialUsedThisTurn: boolean;
}

export interface CityState {
  cubes: Record<ThreatColor, number>;
  hasSoc: boolean;
}

export type LogCategory =
  | 'info'
  | 'action'
  | 'infection'
  | 'outbreak'
  | 'epidemic'
  | 'patch'
  | 'event'
  | 'victory'
  | 'defeat';

export interface LogEntry {
  id: number;
  turn: number;
  category: LogCategory;
  message: string;
}

export interface PendingEpidemic {
  id: string;
  step: 1 | 2 | 3; // 1 = ready to escalate, 2 = draw bottom & infect 3, 3 = reshuffle discard on top
  newRate?: number;
  infectedCityId?: CityId;
  infectedColor?: ThreatColor;
  outbreaksTriggered?: CityId[];
  cubesPlaced?: number;
  blockedByQuarantine?: boolean;
  eradicated?: boolean;
}

export interface PendingDrawResolution {
  cardsRemainingToDraw: number;
  drawnThisPhase: PlayerCard[];
}

export interface PropagationFlash {
  cityId: CityId;
  color: ThreatColor;
  isOutbreak: boolean;
  timestamp: number;
}

export interface GameConfig {
  players: Array<{
    name: string;
    roleId: RoleId;
    isCpu: boolean;
  }>;
  difficulty: Difficulty;
  scenarioId?: 'random' | 'wannacry' | 'mirai' | 'notpetya' | 'solarwinds';
  tutorialEnabled?: boolean;
}

export interface PendingPredictiveAnalysis {
  playerId: number;
  cardId: string;
  topCards: CityId[]; // index 0 = top of deck (next drawn)
}

export interface GameState {
  version: number;
  status: GameStatus;
  defeatReason: 'outbreaks' | 'cubes' | 'deck' | null;
  defeatColor: ThreatColor | null;
  difficulty: Difficulty;
  turnNumber: number;
  currentPlayerIndex: number;
  phase: TurnPhase;
  actionsRemaining: number;
  outbreaks: number;
  rateIndex: number; // 0..6 into [2,2,2,3,3,4,4]
  cubeReserve: Record<ThreatColor, number>;
  patches: Record<ThreatColor, PatchStatus>;
  cities: Record<CityId, CityState>;
  players: PlayerState[];
  playerDeck: PlayerCard[];
  playerDiscard: PlayerCard[];
  infectionDeck: CityId[]; // index 0 = top of deck, last element = bottom of deck
  infectionDiscard: CityId[];
  removedFromGame: CityId[];
  epidemicTopPools: CityId[][]; // stack of reshuffled discard pools sitting on top (index 0 = next pool to draw from)
  scenarioId: 'random' | 'wannacry' | 'mirai' | 'notpetya' | 'solarwinds';
  tutorialEnabled: boolean;
  skipNextPropagation: boolean;
  pendingDraw: PendingDrawResolution | null;
  pendingEpidemic: PendingEpidemic | null;
  pendingPredictiveAnalysis: PendingPredictiveAnalysis | null;
  propagationCardsRemaining: number;
  lastFlashes: PropagationFlash[];
  log: LogEntry[];
  nextLogId: number;
  stats: {
    cubesMitigated: number;
    outbreaksTotal: number;
    epidemicsResolved: number;
    socsBuilt: number;
    eventsPlayed: number;
    longestOutbreakChain: number;
    peakTurn: number;
    peakOutbreaksInTurn: number;
    turnOutbreaksMap: Record<number, number>;
    mitigationsByRole: Partial<Record<RoleId, number>>;
    patchesByRole: Partial<Record<RoleId, number>>;
    quizCorrect: number;
    quizTotal: number;
  };
}

export interface ActionResult {
  state: GameState;
  ok: boolean;
  error?: string;
}

export type ActiveUiMode =
  | { type: 'none' }
  | { type: 'direct_flight'; cardId: string; pawnId: number }
  | { type: 'charter_flight'; cardId: string; pawnId: number }
  | { type: 'soc_shuttle'; pawnId: number }
  | { type: 'architect_special'; discardCardId: string }
  | { type: 'relocate_soc' }
  | { type: 'coordinator_rendezvous'; pawnId: number }
  | { type: 'event_remote_access'; cardId: string; ownerId: number; selectedPawnId: number | null }
  | { type: 'event_express_deploy'; cardId: string; ownerId: number; relocateFrom?: CityId }
  | { type: 'event_forensic_isolation'; cardId: string; ownerId: number };
