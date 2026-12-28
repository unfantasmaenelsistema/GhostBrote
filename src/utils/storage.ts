import { GameState } from '../game/types';

const SAVE_KEY = 'zero_day_outbreak_save_v1';
const MUTE_KEY = 'zero_day_outbreak_muted_v1';

export function saveGame(state: GameState): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota or privacy mode errors
  }
}

export function loadSavedGame(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || parsed.version !== 1 || !parsed.cities || !parsed.players || !parsed.playerDeck) {
      return null;
    }
    return {
      ...parsed,
      epidemicTopPools: Array.isArray(parsed.epidemicTopPools) ? parsed.epidemicTopPools : [],
      scenarioId: parsed.scenarioId ?? 'random',
      tutorialEnabled: Boolean(parsed.tutorialEnabled),
      stats: {
        cubesMitigated: parsed.stats?.cubesMitigated ?? 0,
        outbreaksTotal: parsed.stats?.outbreaksTotal ?? 0,
        epidemicsResolved: parsed.stats?.epidemicsResolved ?? 0,
        socsBuilt: parsed.stats?.socsBuilt ?? 1,
        eventsPlayed: parsed.stats?.eventsPlayed ?? 0,
        longestOutbreakChain: parsed.stats?.longestOutbreakChain ?? 0,
        peakTurn: parsed.stats?.peakTurn ?? 1,
        peakOutbreaksInTurn: parsed.stats?.peakOutbreaksInTurn ?? 0,
        turnOutbreaksMap: parsed.stats?.turnOutbreaksMap ?? {},
        mitigationsByRole: parsed.stats?.mitigationsByRole ?? {},
        patchesByRole: parsed.stats?.patchesByRole ?? {},
        quizCorrect: parsed.stats?.quizCorrect ?? 0,
        quizTotal: parsed.stats?.quizTotal ?? 0,
      },
    };
  } catch {
    return null;
  }
}

export function clearSavedGame(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}

export function loadMutedPreference(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMutedPreference(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // ignore
  }
}
