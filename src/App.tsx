import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CITY_MAP,
  MAX_SOCS,
  THREAT_COLORS,
} from './game/data';
import {
  architectSpecialMove,
  buildSoc,
  charterFlight,
  commitPredictiveAnalysis,
  computeRiskHeatmap,
  coordinatorRendezvous,
  createInitialState,
  developPatch,
  directFlight,
  discardExcessCard,
  drawNextPlayerCard,
  drawPropagationCard,
  endActionsEarly,
  executeCpuStep,
  getActivePlayer,
  getSocCities,
  mitigateThreat,
  moveAdjacent,
  playExpressDeploy,
  playForensicIsolation,
  playMaintenanceWindow,
  playRemoteAccess,
  resolveEpidemicStep,
  shareIntel,
  socShuttle,
  startPredictiveAnalysis,
} from './game/engine';
import {
  ActiveUiMode,
  CityId,
  GameConfig,
  GameState,
  PlayerCard,
  ThreatColor,
} from './game/types';
import { audio } from './utils/audio';
import {
  clearSavedGame,
  loadMutedPreference,
  loadSavedGame,
  saveGame,
  saveMutedPreference,
} from './utils/storage';
import { WorldMapSvg } from './components/WorldMapSvg';
import { BoardPerimeterBar } from './components/BoardPerimeterBar';
import { SideHud } from './components/SideHud';
import { SetupModal } from './components/SetupModal';
import { ThreatIntelModal } from './components/ThreatIntelModal';
import { TutorialBar } from './components/TutorialBar';
import {
  DiscardViewerModal,
  EndGameModal,
  EpidemicModal,
  ForensicModal,
  PatchSelectModal,
  PredictiveAnalysisModal,
  RulesModal,
} from './components/GameModals';
import { BookOpen, Flame, GraduationCap, RotateCcw, Volume2, VolumeX } from 'lucide-react';

const DEFAULT_CONFIG: GameConfig = {
  difficulty: 'standard',
  scenarioId: 'random',
  tutorialEnabled: false,
  players: [
    { name: 'Elena', roleId: 'patch_analyst', isCpu: false },
    { name: 'Marcos', roleId: 'csirt', isCpu: false },
  ],
};

function createPreviewState(): GameState {
  return createInitialState(DEFAULT_CONFIG);
}

export default function App() {
  const [savedGame, setSavedGame] = useState<GameState | null>(() => loadSavedGame());
  const [screen, setScreen] = useState<'title' | 'playing'>(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('autostart') === '1') {
      return 'playing';
    }
    return 'title';
  });
  const [lastConfig, setLastConfig] = useState<GameConfig>(DEFAULT_CONFIG);
  const [gameState, setGameState] = useState<GameState>(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('autostart') === '1') {
      return createInitialState(DEFAULT_CONFIG);
    }
    return createPreviewState();
  });
  const [muted, setMuted] = useState<boolean>(() => {
    const pref = loadMutedPreference();
    audio.setMuted(pref);
    return pref;
  });
  const [uiMode, setUiMode] = useState<ActiveUiMode>({ type: 'none' });
  const [controlledPawnId, setControlledPawnId] = useState<number>(0);
  const [patchColorModal, setPatchColorModal] = useState<ThreatColor | null>(null);
  const [intelColor, setIntelColor] = useState<ThreatColor | null>(null);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(false);
  const [showTutorial, setShowTutorial] = useState<boolean>(false);
  const [tutorialStep, setTutorialStep] = useState<number>(0);
  const [showDiscard, setShowDiscard] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const riskMap = useMemo(() => computeRiskHeatmap(gameState), [gameState]);

  const prevOutbreaksRef = useRef(gameState.outbreaks);
  const prevStatusRef = useRef(gameState.status);
  const prevPatchesRef = useRef(gameState.patches);
  const prevEpidemicIdRef = useRef<string | null>(gameState.pendingEpidemic?.id ?? null);

  // Sync document.body.dataset.state for shell consistency & testability
  useEffect(() => {
    if (screen === 'title') {
      document.body.dataset.state = 'title';
    } else if (showRules) {
      document.body.dataset.state = 'paused';
    } else if (gameState.status !== 'playing') {
      document.body.dataset.state = 'gameover';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [screen, showRules, gameState.status]);

  // Keep controlledPawnId synced to active player when turn changes
  useEffect(() => {
    if (screen !== 'playing') return;
    const active = getActivePlayer(gameState);
    if (active.roleId !== 'soc_coordinator') {
      setControlledPawnId(active.id);
    }
  }, [gameState.currentPlayerIndex, screen]);

  // Auto-save to localStorage while playing
  useEffect(() => {
    if (screen === 'playing') {
      saveGame(gameState);
      setSavedGame(gameState);
    }
  }, [gameState, screen]);

  // Sound cues on major state transitions
  useEffect(() => {
    if (screen !== 'playing') return;

    if (gameState.outbreaks > prevOutbreaksRef.current) {
      audio.play('outbreak');
    }
    prevOutbreaksRef.current = gameState.outbreaks;

    const currentEpiId = gameState.pendingEpidemic?.id ?? null;
    if (currentEpiId && currentEpiId !== prevEpidemicIdRef.current) {
      audio.play('epidemic');
    }
    prevEpidemicIdRef.current = currentEpiId;

    for (const col of THREAT_COLORS) {
      const prev = prevPatchesRef.current[col];
      const curr = gameState.patches[col];
      if (prev !== curr) {
        if (curr === 'eradicated') audio.play('eradicate');
        else if (curr === 'patched') audio.play('patch');
      }
    }
    prevPatchesRef.current = { ...gameState.patches };

    if (gameState.status !== prevStatusRef.current) {
      if (gameState.status === 'victory') audio.play('victory');
      else if (gameState.status === 'defeat') audio.play('defeat');
    }
    prevStatusRef.current = gameState.status;
  }, [gameState, screen]);

  // Clear inline error banner after 3.2s
  useEffect(() => {
    if (!bannerError) return;
    const t = window.setTimeout(() => setBannerError(null), 3200);
    return () => window.clearTimeout(t);
  }, [bannerError]);

  // CPU teammate automated execution loop
  useEffect(() => {
    if (screen !== 'playing' || gameState.status !== 'playing' || showRules) return;
    if (gameState.pendingPredictiveAnalysis || uiMode.type !== 'none') return;
    const actor = getActivePlayer(gameState);
    if (!actor.isCpu) return;

    const timer = window.setTimeout(() => {
      setGameState((curr) => executeCpuStep(curr));
    }, 520);
    return () => window.clearTimeout(timer);
  }, [screen, gameState, showRules, uiMode.type]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audio.setMuted(next);
      saveMutedPreference(next);
      return next;
    });
  }, []);

  const handleStartNew = useCallback((config: GameConfig) => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const fresh = createInitialState(config);
    prevOutbreaksRef.current = fresh.outbreaks;
    prevStatusRef.current = fresh.status;
    prevPatchesRef.current = { ...fresh.patches };
    prevEpidemicIdRef.current = null;
    setLastConfig(config);
    setGameState(fresh);
    setControlledPawnId(0);
    setUiMode({ type: 'none' });
    setPatchColorModal(null);
    setIntelColor(null);
    setShowTutorial(Boolean(config.tutorialEnabled));
    setTutorialStep(0);
    setShowDiscard(false);
    setShowRules(false);
    setBannerError(null);
    setScreen('playing');
    audio.play('soc');
  }, []);

  const handleContinueSaved = useCallback(() => {
    if (!savedGame) return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    prevOutbreaksRef.current = savedGame.outbreaks;
    prevStatusRef.current = savedGame.status;
    prevPatchesRef.current = { ...savedGame.patches };
    prevEpidemicIdRef.current = savedGame.pendingEpidemic?.id ?? null;
    setGameState(savedGame);
    setControlledPawnId(getActivePlayer(savedGame).id);
    setShowTutorial(Boolean(savedGame.tutorialEnabled));
    setTutorialStep(0);
    setIntelColor(null);
    setUiMode({ type: 'none' });
    setScreen('playing');
    audio.play('click');
  }, [savedGame]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA');

      if (screen === 'title' && !isInput && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        handleStartNew(lastConfig);
        return;
      }

      if (isInput) return;

      if (e.key === 'm' || e.key === 'M') {
        toggleMute();
      } else if (e.key === 'Escape') {
        if (uiMode.type !== 'none') {
          setUiMode({ type: 'none' });
        } else if (intelColor) {
          setIntelColor(null);
        } else if (patchColorModal) {
          setPatchColorModal(null);
        } else if (showDiscard) {
          setShowDiscard(false);
        } else if (screen === 'playing') {
          setShowRules((prev) => !prev);
        }
      } else if (e.key === '?' && screen === 'playing') {
        setShowRules((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, lastConfig, handleStartNew, toggleMute, uiMode.type, intelColor, patchColorModal, showDiscard]);

  const applyResult = (res: { state: GameState; ok: boolean; error?: string }, sfx?: Parameters<typeof audio.play>[0]) => {
    if (!res.ok) {
      if (res.error) setBannerError(res.error);
      return false;
    }
    setGameState(res.state);
    setBannerError(null);
    if (sfx) audio.play(sfx);
    return true;
  };

  const handleCityClick = (cityId: CityId) => {
    if (screen !== 'playing' || gameState.status !== 'playing') return;
    if (gameState.pendingEpidemic || gameState.pendingPredictiveAnalysis) return;

    const actor = getActivePlayer(gameState);

    // Handle active targeting modes first
    if (uiMode.type === 'direct_flight') {
      if (applyResult(directFlight(gameState, uiMode.cardId, uiMode.pawnId), 'move')) {
        setUiMode({ type: 'none' });
      }
      return;
    }

    if (uiMode.type === 'charter_flight') {
      if (applyResult(charterFlight(gameState, uiMode.cardId, cityId, uiMode.pawnId), 'move')) {
        setUiMode({ type: 'none' });
      }
      return;
    }

    if (uiMode.type === 'soc_shuttle') {
      if (applyResult(socShuttle(gameState, cityId, uiMode.pawnId), 'move')) {
        setUiMode({ type: 'none' });
      }
      return;
    }

    if (uiMode.type === 'architect_special') {
      if (applyResult(architectSpecialMove(gameState, uiMode.discardCardId, cityId), 'move')) {
        setUiMode({ type: 'none' });
      }
      return;
    }

    if (uiMode.type === 'relocate_soc') {
      if (applyResult(buildSoc(gameState, cityId), 'soc')) {
        setUiMode({ type: 'none' });
      }
      return;
    }

    if (uiMode.type === 'event_remote_access') {
      if (uiMode.selectedPawnId === null) {
        setBannerError('Selecciona primero qué especialista mover.');
        return;
      }
      if (applyResult(playRemoteAccess(gameState, uiMode.ownerId, uiMode.cardId, uiMode.selectedPawnId, cityId), 'event')) {
        setUiMode({ type: 'none' });
      }
      return;
    }

    if (uiMode.type === 'event_express_deploy') {
      const socCount = getSocCities(gameState).length;
      if (socCount >= MAX_SOCS && !uiMode.relocateFrom) {
        if (!gameState.cities[cityId].hasSoc) {
          setBannerError('Haz clic primero en un SOC existente para reubicarlo.');
          return;
        }
        setUiMode({ ...uiMode, relocateFrom: cityId });
        return;
      }
      if (applyResult(playExpressDeploy(gameState, uiMode.ownerId, uiMode.cardId, cityId, uiMode.relocateFrom), 'soc')) {
        setUiMode({ type: 'none' });
      }
      return;
    }

    // Default Phase 1 board click: move adjacent, SOC shuttle, or Coordinator rendezvous
    if (gameState.phase !== 'actions' || actor.isCpu) return;
    const pawn = gameState.players.find((p) => p.id === controlledPawnId) ?? actor;

    if (CITY_MAP[pawn.cityId].neighbors.includes(cityId)) {
      applyResult(moveAdjacent(gameState, cityId, pawn.id), 'move');
      return;
    }

    if (gameState.cities[pawn.cityId].hasSoc && gameState.cities[cityId].hasSoc && pawn.cityId !== cityId) {
      applyResult(socShuttle(gameState, cityId, pawn.id), 'move');
      return;
    }

    if (actor.roleId === 'soc_coordinator') {
      const targetMate = gameState.players.find((p) => p.cityId === cityId && p.id !== pawn.id);
      if (targetMate) {
        applyResult(coordinatorRendezvous(gameState, pawn.id, targetMate.id), 'move');
        return;
      }
    }
  };

  const handlePlayEvent = (ownerId: number, card: Extract<PlayerCard, { kind: 'event' }>) => {
    setBannerError(null);
    switch (card.eventType) {
      case 'maintenance_window':
        applyResult(playMaintenanceWindow(gameState, ownerId, card.id), 'event');
        break;
      case 'remote_access':
        setUiMode({ type: 'event_remote_access', cardId: card.id, ownerId, selectedPawnId: null });
        break;
      case 'express_deploy':
        setUiMode({ type: 'event_express_deploy', cardId: card.id, ownerId });
        break;
      case 'predictive_analysis':
        applyResult(startPredictiveAnalysis(gameState, ownerId, card.id), 'event');
        break;
      case 'forensic_isolation':
        if (gameState.infectionDiscard.length === 0) {
          setBannerError('El descarte de infección está vacío.');
          return;
        }
        setUiMode({ type: 'event_forensic_isolation', cardId: card.id, ownerId });
        break;
    }
  };

  const handleBuildSoc = () => {
    if (getSocCities(gameState).length >= MAX_SOCS) {
      setUiMode({ type: 'relocate_soc' });
      return;
    }
    applyResult(buildSoc(gameState), 'soc');
  };

  const handleRequestPatch = (color: ThreatColor) => {
    setPatchColorModal(color);
  };

  const handleOpenForensicFromEpidemic = () => {
    for (const p of gameState.players) {
      const card = p.hand.find((c): c is Extract<PlayerCard, { kind: 'event' }> => c.kind === 'event' && c.eventType === 'forensic_isolation');
      if (card) {
        setUiMode({ type: 'event_forensic_isolation', cardId: card.id, ownerId: p.id });
        return;
      }
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#060b14] text-slate-100 flex flex-col">
      {/* Compact Game Shell Top Utility Bar */}
      <div className="flex items-center justify-between gap-4 border-b border-[#162338] bg-[#080f1c] px-4 py-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <svg viewBox="0 0 28 28" className="h-6 w-6 shrink-0" aria-hidden="true">
            <polygon points="14,2 25,8 25,20 14,26 3,20 3,8" fill="#0f1f38" stroke="#38bdf8" strokeWidth="1.8" />
            <circle cx="14" cy="14" r="3.5" fill="#f87171" />
          </svg>
          <span className="font-display text-xl font-bold tracking-wide text-slate-100 whitespace-nowrap shrink-0">
            ZERO-DAY OUTBREAK
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            aria-pressed={showHeatmap}
            onClick={(e) => {
              e.currentTarget.blur();
              setShowHeatmap((prev) => !prev);
            }}
            aria-label={showHeatmap ? 'Ocultar mapa de calor de riesgo' : 'Mostrar mapa de calor de riesgo'}
            title="Asistente de riesgo probabilístico"
            className={`flex h-8 items-center gap-1.5 rounded border px-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              showHeatmap
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-[#223452] bg-[#0c1628] text-slate-200 hover:border-sky-400/70'
            }`}
          >
            <Flame className={`h-3.5 w-3.5 ${showHeatmap ? 'text-amber-300' : 'text-slate-300'}`} />
            <span className="hidden md:inline">Mapa de calor</span>
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-pressed={showTutorial}
            onClick={(e) => {
              e.currentTarget.blur();
              setShowTutorial((prev) => !prev);
            }}
            aria-label={showTutorial ? 'Ocultar tutorial guiado' : 'Mostrar tutorial guiado'}
            title="Tutorial guiado (5 pasos)"
            className={`flex h-8 items-center gap-1.5 rounded border px-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              showTutorial
                ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                : 'border-[#223452] bg-[#0c1628] text-slate-200 hover:border-sky-400/70'
            }`}
          >
            <GraduationCap className={`h-3.5 w-3.5 ${showTutorial ? 'text-sky-300' : 'text-slate-300'}`} />
            <span className="hidden md:inline">Tutorial</span>
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              toggleMute();
            }}
            aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
            title={muted ? 'Activar sonido (M)' : 'Silenciar sonido (M)'}
            className="flex h-8 w-8 items-center justify-center rounded border border-[#223452] bg-[#0c1628] text-slate-200 hover:border-sky-400/70 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4 text-sky-300" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setShowRules(true);
            }}
            aria-label="Reglas rápidas"
            title="Reglas rápidas (?)"
            className="flex h-8 w-8 items-center justify-center rounded border border-[#223452] bg-[#0c1628] text-slate-200 hover:border-sky-400/70 transition-colors cursor-pointer"
          >
            <BookOpen className="h-4 w-4 text-slate-200" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setScreen('title');
            }}
            aria-label="Volver al menú de configuración"
            title="Nueva partida / Configurar"
            className="flex h-8 items-center gap-1.5 rounded border border-[#223452] bg-[#0c1628] px-2.5 text-xs font-medium text-slate-200 hover:border-sky-400/70 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Inicio</span>
          </button>
        </div>
      </div>

      {/* Main Board + Side HUD Layout */}
      <main className="flex-1 w-full max-w-[1640px] mx-auto p-2.5 sm:p-3 grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-2.5 items-start">
        <section className="flex flex-col gap-2 min-w-0">
          <BoardPerimeterBar
            state={gameState}
            onOpenDiscard={() => setShowDiscard(true)}
            onOpenThreatIntel={(col) => setIntelColor(col)}
          />

          {screen === 'playing' && showTutorial && (
            <TutorialBar
              stepIndex={tutorialStep}
              onChangeStep={setTutorialStep}
              onClose={() => setShowTutorial(false)}
            />
          )}

          {bannerError && (
            <div
              role="alert"
              className="rounded border border-amber-400/70 bg-amber-950/50 px-3 py-1.5 text-xs font-medium text-amber-100"
            >
              {bannerError}
            </div>
          )}

          <WorldMapSvg
            state={gameState}
            uiMode={uiMode}
            controlledPawnId={controlledPawnId}
            onCityClick={handleCityClick}
            interactive={screen === 'playing'}
            showHeatmap={showHeatmap}
            riskMap={riskMap}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-400">
            <span>
              Haz clic en un nodo iluminado para moverte · Los bordes laterales conectan San Francisco ↔ Tokio / Manila y Los Ángeles ↔ Sídney.
            </span>
            <span className="font-mono text-[10px] text-slate-500">
              Guardado automático localStorage · Atajos: M silenciar · Esc cancelar
            </span>
          </div>
        </section>

        <div className="xl:h-[calc(100vh-76px)] xl:sticky xl:top-3">
          <SideHud
            state={gameState}
            uiMode={uiMode}
            controlledPawnId={controlledPawnId}
            onChangeControlledPawn={(pid) => {
              if (uiMode.type === 'event_remote_access') {
                setUiMode({ ...uiMode, selectedPawnId: pid });
              } else {
                setControlledPawnId(pid);
              }
            }}
            onMitigate={(color) => applyResult(mitigateThreat(gameState, color), 'mitigate')}
            onBuildSoc={handleBuildSoc}
            onRequestPatch={handleRequestPatch}
            onStartSocShuttle={() => setUiMode({ type: 'soc_shuttle', pawnId: controlledPawnId })}
            onStartArchitectSpecial={(discardCardId) => setUiMode({ type: 'architect_special', discardCardId })}
            onCoordinatorRendezvous={(pawnId, targetPlayerId) =>
              applyResult(coordinatorRendezvous(gameState, pawnId, targetPlayerId), 'move')
            }
            onShareIntel={(direction, otherPlayerId, cardId) =>
              applyResult(shareIntel(gameState, direction, otherPlayerId, cardId), 'card')
            }
            onStartDirectFlight={(cardId) => setUiMode({ type: 'direct_flight', cardId, pawnId: controlledPawnId })}
            onStartCharterFlight={(cardId) => setUiMode({ type: 'charter_flight', cardId, pawnId: controlledPawnId })}
            onPlayEvent={handlePlayEvent}
            onDiscardCard={(playerId, cardId) => applyResult(discardExcessCard(gameState, playerId, cardId), 'card')}
            onEndActionsEarly={() => applyResult(endActionsEarly(gameState), 'click')}
            onDrawPlayerCard={() => applyResult(drawNextPlayerCard(gameState), 'card')}
            onDrawPropagationCard={() => applyResult(drawPropagationCard(gameState), 'card')}
            onCancelMode={() => setUiMode({ type: 'none' })}
            onOpenDiscard={() => setShowDiscard(true)}
          />
        </div>
      </main>

      {/* Title & Setup Modal */}
      {screen === 'title' && (
        <SetupModal
          hasSavedGame={Boolean(savedGame && savedGame.status === 'playing')}
          onContinue={handleContinueSaved}
          onStartNew={handleStartNew}
        />
      )}

      {/* Epidemic 3-step modal (hidden temporarily while picking card for Forensic Isolation) */}
      {screen === 'playing' &&
        gameState.pendingEpidemic &&
        uiMode.type !== 'event_forensic_isolation' && (
          <EpidemicModal
            state={gameState}
            onAdvanceStep={() => applyResult(resolveEpidemicStep(gameState), 'click')}
            onPlayForensic={handleOpenForensicFromEpidemic}
          />
        )}

      {/* Predictive Analysis Reorder Modal */}
      {screen === 'playing' && gameState.pendingPredictiveAnalysis && (
        <PredictiveAnalysisModal
          state={gameState}
          onCommit={(reordered) => applyResult(commitPredictiveAnalysis(gameState, reordered), 'event')}
          onCancel={() =>
            setGameState((curr) => ({ ...curr, pendingPredictiveAnalysis: null }))
          }
        />
      )}

      {/* Forensic Isolation Modal */}
      {screen === 'playing' && uiMode.type === 'event_forensic_isolation' && (
        <ForensicModal
          state={gameState}
          onSelectCity={(cityId) => {
            if (applyResult(playForensicIsolation(gameState, uiMode.ownerId, uiMode.cardId, cityId), 'event')) {
              setUiMode({ type: 'none' });
            }
          }}
          onCancel={() => setUiMode({ type: 'none' })}
        />
      )}

      {/* Patch Card Picker + Optional Technical Quiz Modal */}
      {screen === 'playing' && patchColorModal && (
        <PatchSelectModal
          state={gameState}
          color={patchColorModal}
          onConfirm={(selectedIds, quizOutcome) => {
            if (applyResult(developPatch(gameState, patchColorModal, selectedIds, quizOutcome), 'patch')) {
              setPatchColorModal(null);
            }
          }}
          onCancel={() => setPatchColorModal(null)}
        />
      )}

      {/* MITRE ATT&CK / NIST Tactical Intel Modal */}
      {intelColor && (
        <ThreatIntelModal
          activeColor={intelColor}
          onSelectColor={setIntelColor}
          onClose={() => setIntelColor(null)}
        />
      )}

      {/* Infection Discard Pile Viewer */}
      {showDiscard && (
        <DiscardViewerModal state={gameState} onClose={() => setShowDiscard(false)} />
      )}

      {/* Quick Rules Modal */}
      {showRules && (
        <RulesModal
          onClose={() => setShowRules(false)}
          onNewGame={() => {
            clearSavedGame();
            setSavedGame(null);
            setShowRules(false);
            setScreen('title');
          }}
        />
      )}

      {/* End Game Modal (Victory / Defeat) */}
      {screen === 'playing' && gameState.status !== 'playing' && (
        <EndGameModal
          state={gameState}
          onRestart={() => handleStartNew(lastConfig)}
          onReturnToSetup={() => {
            clearSavedGame();
            setSavedGame(null);
            setScreen('title');
          }}
        />
      )}
    </div>
  );
}
