import React, { useState } from 'react';
import {
  CITY_MAP,
  EVENTS,
  MAX_HAND_SIZE,
  MAX_SOCS,
  ROLES,
  THREAT_COLORS,
  THREAT_META,
} from '../game/data';
import {
  getActivePlayer,
  getPatchCardRequirement,
  getPropagationRate,
  getSocCities,
} from '../game/engine';
import {
  ActiveUiMode,
  GameState,
  PlayerCard,
  PlayerState,
  ThreatColor,
} from '../game/types';
import {
  ArrowRightLeft,
  Building2,
  Cpu,
  Hand,
  Navigation,
  ScrollText,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';

interface SideHudProps {
  state: GameState;
  uiMode: ActiveUiMode;
  controlledPawnId: number;
  onChangeControlledPawn: (pawnId: number) => void;
  onMitigate: (color: ThreatColor) => void;
  onBuildSoc: () => void;
  onRequestPatch: (color: ThreatColor) => void;
  onStartSocShuttle: () => void;
  onStartArchitectSpecial: (discardCardId: string) => void;
  onCoordinatorRendezvous: (pawnId: number, targetPlayerId: number) => void;
  onShareIntel: (direction: 'give' | 'take', otherPlayerId: number, cardId: string) => void;
  onStartDirectFlight: (cardId: string) => void;
  onStartCharterFlight: (cardId: string) => void;
  onPlayEvent: (ownerId: number, card: Extract<PlayerCard, { kind: 'event' }>) => void;
  onDiscardCard: (playerId: number, cardId: string) => void;
  onEndActionsEarly: () => void;
  onDrawPlayerCard: () => void;
  onDrawPropagationCard: () => void;
  onCancelMode: () => void;
  onOpenDiscard: () => void;
}

const PHASE_LABEL: Record<GameState['phase'], string> = {
  actions: 'Fase 1 · Acciones',
  draw: 'Fase 2 · Robar cartas',
  discard: 'Límite de mano (7)',
  propagation: 'Fase 3 · Propagación',
};

export const SideHud: React.FC<SideHudProps> = ({
  state,
  uiMode,
  controlledPawnId,
  onChangeControlledPawn,
  onMitigate,
  onBuildSoc,
  onRequestPatch,
  onStartSocShuttle,
  onStartArchitectSpecial,
  onCoordinatorRendezvous,
  onShareIntel,
  onStartDirectFlight,
  onStartCharterFlight,
  onPlayEvent,
  onDiscardCard,
  onEndActionsEarly,
  onDrawPlayerCard,
  onDrawPropagationCard,
  onCancelMode,
  onOpenDiscard,
}) => {
  const [bottomTab, setBottomTab] = useState<'log' | 'discard'>('log');
  const actor = getActivePlayer(state);
  const role = ROLES[actor.roleId];
  const currentCity = state.cities[actor.cityId];
  const cityDef = CITY_MAP[actor.cityId];
  const controlledPawn = state.players.find((p) => p.id === controlledPawnId) ?? actor;
  const socCities = getSocCities(state);
  const patchReq = getPatchCardRequirement(actor);
  const canAct = state.status === 'playing' && state.phase === 'actions' && state.actionsRemaining > 0 && !actor.isCpu && !state.pendingEpidemic;

  const hasCurrentCityCard = actor.hand.some((c) => c.kind === 'city' && c.cityId === actor.cityId);
  const canBuildSocHere = canAct && !currentCity.hasSoc && (actor.roleId === 'network_architect' || hasCurrentCityCard);
  const canSocShuttle =
    canAct && state.cities[controlledPawn.cityId].hasSoc && socCities.length >= 2;
  const canArchitectSpecial =
    canAct &&
    actor.roleId === 'network_architect' &&
    !actor.architectSpecialUsedThisTurn &&
    currentCity.hasSoc &&
    actor.hand.some((c) => c.kind === 'city');

  // Share Intel possibilities
  const sameCityTeammates = state.players.filter((p) => p.id !== actor.id && p.cityId === actor.cityId);
  const shareOptions: Array<{ direction: 'give' | 'take'; other: PlayerState; card: Extract<PlayerCard, { kind: 'city' }> }> = [];
  if (canAct) {
    for (const mate of sameCityTeammates) {
      // Give from actor to mate
      for (const c of actor.hand) {
        if (c.kind === 'city' && (actor.roleId === 'threat_researcher' || c.cityId === actor.cityId)) {
          shareOptions.push({ direction: 'give', other: mate, card: c });
        }
      }
      // Take from mate to actor
      for (const c of mate.hand) {
        if (c.kind === 'city' && (mate.roleId === 'threat_researcher' || c.cityId === actor.cityId)) {
          shareOptions.push({ direction: 'take', other: mate, card: c });
        }
      }
    }
  }

  // Sort players so active player is first in open hands list
  const orderedPlayers = [actor, ...state.players.filter((p) => p.id !== actor.id)];

  const modeBannerText =
    uiMode.type === 'direct_flight'
      ? 'Salto Directo: haz clic en la ciudad iluminada.'
      : uiMode.type === 'charter_flight'
      ? 'Salto Chárter: haz clic en cualquier nodo del mapa.'
      : uiMode.type === 'soc_shuttle'
      ? 'Enlace SOC: haz clic en otro SOC destino.'
      : uiMode.type === 'architect_special'
      ? 'Salto de Arquitecto: elige cualquier destino en el mapa.'
      : uiMode.type === 'relocate_soc'
      ? 'Máximo 6 SOC: haz clic en el SOC que deseas mover.'
      : uiMode.type === 'event_remote_access'
      ? uiMode.selectedPawnId === null
        ? 'Acceso Remoto: selecciona qué especialista mover.'
        : 'Acceso Remoto: haz clic en cualquier nodo destino.'
      : uiMode.type === 'event_express_deploy'
      ? socCities.length >= MAX_SOCS && !uiMode.relocateFrom
        ? 'Despliegue Express: elige un SOC existente para reubicar.'
        : 'Despliegue Express: haz clic en el nodo donde instalar el SOC.'
      : null;

  return (
    <aside className="flex h-full flex-col gap-2.5 rounded-lg border border-[#1a2942] bg-[#0b1322] p-3 text-sm">
      {/* Turn Header & Action Pips */}
      <div className="border-b border-[#1a2942] pb-2.5">
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-400">
          <span>TURNO {state.turnNumber}</span>
          <span
            className={`font-semibold ${
              state.phase === 'discard'
                ? 'text-amber-300'
                : state.phase === 'propagation'
                ? 'text-rose-300'
                : state.phase === 'draw'
                ? 'text-sky-300'
                : 'text-emerald-300'
            }`}
          >
            {PHASE_LABEL[state.phase]}
          </span>
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-white/80 font-mono text-xs font-bold text-slate-950"
              style={{ backgroundColor: role.badgeColor }}
            >
              {actor.id + 1}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-semibold text-slate-100 truncate">
                <span className="truncate">{actor.name}</span>
                {actor.isCpu && <Cpu className="h-3.5 w-3.5 shrink-0 text-sky-300" aria-label="Controlado por CPU" />}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {role.name} · {cityDef.name}
              </div>
            </div>
          </div>

          <div className="shrink-0 text-right">
            <div className="text-[10px] text-slate-400 font-mono">ACCIONES</div>
            <div className="flex items-center gap-1 mt-0.5" aria-label={`${state.actionsRemaining} de 4 acciones restantes`}>
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className={`h-2.5 w-4 rounded-sm border ${
                    i < state.actionsRemaining && state.phase === 'actions'
                      ? 'border-sky-300 bg-sky-400'
                      : 'border-[#243857] bg-[#070d18]'
                  }`}
                />
              ))}
              <span className="ml-1 font-mono text-xs font-bold tabular-nums text-slate-100">
                {state.actionsRemaining}/4
              </span>
            </div>
          </div>
        </div>

        <p className="mt-1.5 text-[11px] leading-snug text-slate-400">{role.summary}</p>
      </div>

      {/* Interactive Mode Banner */}
      {modeBannerText && (
        <div className="flex items-center justify-between gap-2 rounded border border-sky-400/60 bg-sky-950/40 px-2.5 py-2 text-xs text-sky-100">
          <span>{modeBannerText}</span>
          <button
            type="button"
            onClick={onCancelMode}
            className="shrink-0 rounded border border-sky-400/50 px-2 py-0.5 text-[11px] font-medium hover:bg-sky-900/60 cursor-pointer"
          >
            Cancelar
          </button>
        </div>
      )}

      {/* Remote Access Pawn Picker */}
      {uiMode.type === 'event_remote_access' && uiMode.selectedPawnId === null && (
        <div className="grid grid-cols-2 gap-1.5">
          {state.players.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onChangeControlledPawn(p.id)}
              className="rounded border border-purple-400/60 bg-purple-950/40 px-2 py-1.5 text-left text-xs text-purple-100 hover:bg-purple-900/50 cursor-pointer"
            >
              Mover a {p.name} ({CITY_MAP[p.cityId].shortName})
            </button>
          ))}
        </div>
      )}

      {/* Primary Phase Controls */}
      {state.phase === 'draw' && !actor.isCpu && !state.pendingEpidemic && (
        <div className="rounded border border-sky-500/50 bg-sky-950/30 p-2.5">
          <div className="text-xs text-sky-100 font-medium">
            Fase 2: roba {state.pendingDraw?.cardsRemainingToDraw ?? 0} carta(s) del Mazo de Jugador.
          </div>
          <button
            type="button"
            onClick={onDrawPlayerCard}
            className="mt-2 w-full rounded bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer"
          >
            Robar carta de jugador ({state.pendingDraw?.cardsRemainingToDraw ?? 0} restantes)
          </button>
        </div>
      )}

      {state.phase === 'propagation' && !actor.isCpu && !state.pendingEpidemic && (
        <div className="rounded border border-rose-500/50 bg-rose-950/30 p-2.5">
          <div className="text-xs text-rose-100 font-medium">
            Fase 3: {state.skipNextPropagation
              ? 'Ventana de Mantenimiento activa (se omitirá la propagación).'
              : `revela ${state.propagationCardsRemaining} de ${getPropagationRate(state)} cartas de infección.`}
          </div>
          <button
            type="button"
            onClick={onDrawPropagationCard}
            className="mt-2 w-full rounded bg-rose-500 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-400 transition-colors cursor-pointer"
          >
            {state.skipNextPropagation
              ? 'Saltar propagación y finalizar turno'
              : `Propagar amenaza (${state.propagationCardsRemaining} restante${state.propagationCardsRemaining === 1 ? '' : 's'})`}
          </button>
        </div>
      )}

      {state.phase === 'discard' && (
        <div className="rounded border border-amber-500/60 bg-amber-950/35 p-2.5 text-xs text-amber-100">
          Alguien supera el límite de <strong>{MAX_HAND_SIZE} cartas</strong>. Haz clic en una carta de ciudad marcada abajo para descartarla (o juega un Evento).
        </div>
      )}

      {actor.isCpu && state.status === 'playing' && !state.pendingEpidemic && (
        <div className="rounded border border-[#243857] bg-[#0e192c] px-2.5 py-2 text-xs text-sky-200 flex items-center gap-2">
          <Cpu className="h-4 w-4 shrink-0 text-sky-300" />
          <span>{actor.name} (CPU) está ejecutando su turno cooperativo...</span>
        </div>
      )}

      {/* Contextual Action Bar (Phase 1) */}
      {state.phase === 'actions' && !actor.isCpu && (
        <div className="flex flex-col gap-1.5 border-b border-[#1a2942] pb-2.5">
          {/* Coordinator SOC Pawn Selector */}
          {actor.roleId === 'soc_coordinator' && (
            <div className="flex flex-wrap items-center gap-1 text-[11px]">
              <span className="text-pink-300 font-medium mr-1">Mover peón:</span>
              {state.players.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onChangeControlledPawn(p.id)}
                  className={`rounded border px-2 py-0.5 cursor-pointer transition-colors ${
                    controlledPawnId === p.id
                      ? 'border-pink-400 bg-pink-500/25 text-pink-100 font-semibold'
                      : 'border-[#243857] bg-[#08101e] text-slate-300 hover:border-pink-400/50'
                  }`}
                >
                  #{p.id + 1} {p.name}
                </button>
              ))}
            </div>
          )}

          {/* Mitigate buttons for active cubes in actor's city */}
          <div className="grid grid-cols-2 gap-1.5">
            {THREAT_COLORS.filter((c) => currentCity.cubes[c] > 0).map((col) => {
              const all = actor.roleId === 'csirt' || state.patches[col] === 'patched';
              return (
                <button
                  key={col}
                  type="button"
                  disabled={!canAct}
                  onClick={() => onMitigate(col)}
                  className="flex items-center justify-center gap-1.5 rounded border px-2 py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  style={{
                    borderColor: THREAT_META[col].hex,
                    backgroundColor: THREAT_META[col].bgSoft,
                    color: '#f8fafc',
                  }}
                >
                  <Shield className="h-3.5 w-3.5 shrink-0" style={{ color: THREAT_META[col].hex }} />
                  <span className="truncate">
                    Mitigar {all ? `todo (${currentCity.cubes[col]})` : '1'} {THREAT_META[col].shortLabel}
                  </span>
                </button>
              );
            })}

            {/* Build SOC */}
            <button
              type="button"
              disabled={!canBuildSocHere}
              onClick={onBuildSoc}
              title={
                currentCity.hasSoc
                  ? 'Ya existe un SOC aquí'
                  : actor.roleId === 'network_architect'
                  ? 'Gratis por Arquitecto de Red'
                  : `Requiere descartar ${cityDef.name}`
              }
              className="flex items-center justify-center gap-1.5 rounded border border-[#2b4266] bg-[#101c30] px-2 py-1.5 text-xs font-medium text-slate-100 hover:border-sky-400/70 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Building2 className="h-3.5 w-3.5 text-sky-300 shrink-0" />
              <span className="truncate">
                {socCities.length >= MAX_SOCS ? 'Mover SOC' : 'Construir SOC'}
              </span>
            </button>

            {/* SOC Shuttle */}
            {canSocShuttle && (
              <button
                type="button"
                onClick={onStartSocShuttle}
                className="flex items-center justify-center gap-1.5 rounded border border-sky-500/60 bg-sky-950/35 px-2 py-1.5 text-xs font-medium text-sky-100 hover:bg-sky-900/40 transition-colors cursor-pointer"
              >
                <Navigation className="h-3.5 w-3.5 shrink-0" />
                <span>Enlace SOC</span>
              </button>
            )}

            {/* Architect Special Move */}
            {canArchitectSpecial && (
              <button
                type="button"
                onClick={() => {
                  const firstCityCard = actor.hand.find((c) => c.kind === 'city');
                  if (firstCityCard) onStartArchitectSpecial(firstCityCard.id);
                }}
                className="flex items-center justify-center gap-1.5 rounded border border-emerald-500/60 bg-emerald-950/35 px-2 py-1.5 text-xs font-medium text-emerald-100 hover:bg-emerald-900/40 transition-colors cursor-pointer"
              >
                <Navigation className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Salto SOC (Arq.)</span>
              </button>
            )}

            {/* Develop Patch buttons */}
            {THREAT_COLORS.filter((c) => state.patches[c] === 'undiscovered').map((col) => {
              const count = actor.hand.filter((c) => c.kind === 'city' && c.color === col).length;
              if (count < Math.max(patchReq - 1, 3) && count < patchReq) return null;
              const eligible = canAct && currentCity.hasSoc && count >= patchReq;
              return (
                <button
                  key={`patch-${col}`}
                  type="button"
                  disabled={!eligible}
                  onClick={() => onRequestPatch(col)}
                  title={!currentCity.hasSoc ? 'Debes estar en un SOC' : `Requiere ${patchReq} cartas`}
                  className="col-span-2 flex items-center justify-center gap-1.5 rounded border px-2 py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  style={{
                    borderColor: THREAT_META[col].hex,
                    backgroundColor: eligible ? THREAT_META[col].border : '#0f1828',
                    color: '#f8fafc',
                  }}
                >
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Desarrollar Parche {THREAT_META[col].label} ({count}/{patchReq})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Coordinator Rendezvous quick buttons */}
          {actor.roleId === 'soc_coordinator' && (
            <div className="flex flex-wrap gap-1">
              {state.players
                .filter((p) => p.id !== controlledPawn.id && p.cityId !== controlledPawn.cityId)
                .map((target) => (
                  <button
                    key={`rend-${target.id}`}
                    type="button"
                    disabled={!canAct}
                    onClick={() => onCoordinatorRendezvous(controlledPawn.id, target.id)}
                    className="rounded border border-pink-500/40 bg-pink-950/30 px-2 py-1 text-[11px] text-pink-200 hover:bg-pink-900/40 cursor-pointer disabled:opacity-40"
                  >
                    Reunir #{controlledPawn.id + 1} con {target.name}
                  </button>
                ))}
            </div>
          )}

          {/* Share Intel Options */}
          {shareOptions.length > 0 && (
            <div className="flex flex-col gap-1">
              <div className="text-[10px] font-mono text-purple-300">COMPARTIR INTELIGENCIA</div>
              <div className="flex flex-wrap gap-1">
                {shareOptions.slice(0, 8).map((opt) => (
                  <button
                    key={`${opt.direction}-${opt.other.id}-${opt.card.id}`}
                    type="button"
                    onClick={() => onShareIntel(opt.direction, opt.other.id, opt.card.id)}
                    className="flex items-center gap-1 rounded border border-purple-400/50 bg-purple-950/35 px-2 py-1 text-[11px] text-purple-100 hover:bg-purple-900/50 cursor-pointer"
                  >
                    <ArrowRightLeft className="h-3 w-3 shrink-0" />
                    <span>
                      {opt.direction === 'give' ? 'Dar' : 'Pedir'} {CITY_MAP[opt.card.cityId].shortName} (
                      {opt.other.name})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* End Actions Early */}
          <button
            type="button"
            disabled={!canAct}
            onClick={onEndActionsEarly}
            className="w-full rounded border border-[#243857] bg-[#0e1829] px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:border-slate-400 hover:text-white transition-colors cursor-pointer disabled:opacity-40"
          >
            Pasar a Fase 2 (Robar cartas)
          </button>
        </div>
      )}

      {/* Open Hands of ALL Players */}
      <div className="soc-scroll flex-1 min-h-0 overflow-y-auto space-y-2 pr-0.5">
        <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
          <Hand className="h-3.5 w-3.5" />
          <span>MANOS ABIERTAS ({state.players.length} ESPECIALISTAS)</span>
        </div>

        {orderedPlayers.map((p) => {
          const r = ROLES[p.roleId];
          const isTurn = p.id === actor.id;
          const overLimit = p.hand.length > MAX_HAND_SIZE;
          return (
            <div
              key={p.id}
              className={`rounded border p-2 ${
                overLimit
                  ? 'border-amber-400/80 bg-amber-950/20'
                  : isTurn
                  ? 'border-sky-500/50 bg-[#0d192d]'
                  : 'border-[#1a2942] bg-[#08101d]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: r.badgeColor }}
                  />
                  <span className="font-semibold text-slate-100 truncate">{p.name}</span>
                  <span className="text-[10px] text-slate-400 truncate">
                    {p.isCpu ? '(CPU)' : <User className="inline h-3 w-3 -mt-0.5" />}
                  </span>
                </div>
                <span className={`font-mono text-[10px] tabular-nums shrink-0 ${overLimit ? 'text-amber-300 font-bold' : 'text-slate-400'}`}>
                  {CITY_MAP[p.cityId].shortName} · {p.hand.length}/{MAX_HAND_SIZE}
                </span>
              </div>

              {p.hand.length === 0 ? (
                <div className="mt-1.5 text-[11px] text-slate-500">Sin cartas en mano</div>
              ) : (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {p.hand.map((card) => {
                    if (card.kind === 'event') {
                      const ev = EVENTS[card.eventType];
                      return (
                        <button
                          key={card.id}
                          type="button"
                          disabled={state.status !== 'playing' || !!state.pendingPredictiveAnalysis}
                          onClick={() => onPlayEvent(p.id, card)}
                          title={ev.description}
                          className="flex items-center gap-1 rounded border border-amber-400/70 bg-amber-950/45 px-2 py-1 text-[11px] font-medium text-amber-100 hover:bg-amber-900/60 transition-colors cursor-pointer disabled:opacity-40"
                        >
                          <Sparkles className="h-3 w-3 text-amber-300 shrink-0" />
                          <span className="truncate max-w-[155px]">{ev.name}</span>
                        </button>
                      );
                    }

                    if (card.kind === 'city') {
                      const meta = THREAT_META[card.color];
                      const cDef = CITY_MAP[card.cityId];
                      const canDiscard = overLimit && state.phase === 'discard';
                      const isCharter = isTurn && canAct && card.cityId === controlledPawn.cityId;
                      const isDirect = isTurn && canAct && card.cityId !== controlledPawn.cityId;
                      const canUseArchitectCard =
                        isTurn && canAct && actor.roleId === 'network_architect' && !actor.architectSpecialUsedThisTurn && currentCity.hasSoc;

                      return (
                        <div key={card.id} className="inline-flex items-center rounded border overflow-hidden" style={{ borderColor: `${meta.hex}99`, backgroundColor: '#0c1526' }}>
                          <span className="h-full w-1.5 self-stretch shrink-0" style={{ backgroundColor: meta.hex }} />
                          <span className="px-1.5 py-0.5 text-[11px] text-slate-100 truncate max-w-[115px]">
                            {cDef.shortName}
                          </span>
                          {canDiscard && (
                            <button
                              type="button"
                              onClick={() => onDiscardCard(p.id, card.id)}
                              className="bg-amber-600/80 px-1.5 py-0.5 text-[10px] font-semibold text-white hover:bg-amber-500 cursor-pointer"
                              aria-label={`Descartar ${cDef.name}`}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                          {!canDiscard && isDirect && (
                            <button
                              type="button"
                              onClick={() => onStartDirectFlight(card.id)}
                              title={`Salto Directo a ${cDef.name}`}
                              className="border-l border-[#1f304d] px-1.5 py-0.5 text-[10px] text-sky-300 hover:bg-sky-900/50 cursor-pointer"
                            >
                              Ir
                            </button>
                          )}
                          {!canDiscard && isCharter && (
                            <button
                              type="button"
                              onClick={() => onStartCharterFlight(card.id)}
                              title={`Salto Chárter desde ${cDef.name} a cualquier nodo`}
                              className="border-l border-[#1f304d] px-1.5 py-0.5 text-[10px] text-emerald-300 hover:bg-emerald-900/50 cursor-pointer"
                            >
                              Chárter
                            </button>
                          )}
                          {!canDiscard && canUseArchitectCard && !isCharter && (
                            <button
                              type="button"
                              onClick={() => onStartArchitectSpecial(card.id)}
                              title="Descartar para salto especial Arquitecto de Red"
                              className="border-l border-[#1f304d] px-1.5 py-0.5 text-[10px] text-emerald-300 hover:bg-emerald-900/50 cursor-pointer"
                            >
                              Arq
                            </button>
                          )}
                        </div>
                      );
                    }
                    return null;
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom Log & Infection Discard Drawer */}
      <div className="border-t border-[#1a2942] pt-2">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-1 rounded bg-[#070d18] p-0.5 border border-[#1a2942]">
            <button
              type="button"
              onClick={() => setBottomTab('log')}
              className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium cursor-pointer transition-colors ${
                bottomTab === 'log' ? 'bg-[#17263f] text-slate-100' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ScrollText className="h-3 w-3" />
              Registro
            </button>
            <button
              type="button"
              onClick={() => setBottomTab('discard')}
              className={`rounded px-2 py-0.5 text-[11px] font-medium cursor-pointer transition-colors ${
                bottomTab === 'discard' ? 'bg-[#17263f] text-slate-100' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Descarte ({state.infectionDiscard.length})
            </button>
          </div>
          <button
            type="button"
            onClick={onOpenDiscard}
            className="text-[10px] text-sky-300 hover:underline cursor-pointer"
          >
            Ampliar
          </button>
        </div>

        <div className="soc-scroll h-28 overflow-y-auto rounded border border-[#162338] bg-[#070d18] p-2 text-[11px] space-y-1">
          {bottomTab === 'log' ? (
            state.log.slice(0, 35).map((entry) => (
              <div
                key={entry.id}
                className={`leading-snug ${
                  entry.category === 'outbreak' || entry.category === 'defeat'
                    ? 'text-rose-300 font-medium'
                    : entry.category === 'epidemic'
                    ? 'text-amber-300 font-medium'
                    : entry.category === 'patch' || entry.category === 'victory'
                    ? 'text-emerald-300 font-medium'
                    : entry.category === 'event'
                    ? 'text-purple-200'
                    : entry.category === 'infection'
                    ? 'text-slate-300'
                    : 'text-slate-400'
                }`}
              >
                <span className="font-mono text-[10px] text-slate-500 mr-1.5">T{entry.turn}</span>
                {entry.message}
              </div>
            ))
          ) : state.infectionDiscard.length === 0 ? (
            <div className="text-slate-500">El descarte de infección está vacío.</div>
          ) : (
            <div className="flex flex-wrap gap-1">
              {[...state.infectionDiscard].reverse().map((cid, idx) => {
                const c = CITY_MAP[cid];
                return (
                  <span
                    key={`${cid}-${idx}`}
                    className="inline-flex items-center gap-1 rounded border border-[#223452] bg-[#0d1729] px-1.5 py-0.5 text-[10px] text-slate-200"
                  >
                    <span
                      className="inline-block h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: THREAT_META[c.color].hex }}
                    />
                    {c.shortName}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
