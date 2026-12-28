import React, { useState } from 'react';
import {
  CITIES,
  CITY_MAP,
  MAP_HEIGHT,
  MAP_WIDTH,
  REGULAR_EDGES,
  ROLES,
  THREAT_COLORS,
  THREAT_META,
  TRANSPACIFIC_PAIRS,
  WORLD_LANDMASS_PATHS,
} from '../game/data';
import { CityRiskEntry, getActivePlayer, getQuarantinedCities, getSocCities } from '../game/engine';
import { ActiveUiMode, CityId, GameState, ThreatColor } from '../game/types';

interface WorldMapSvgProps {
  state: GameState;
  uiMode: ActiveUiMode;
  controlledPawnId: number;
  onCityClick: (cityId: CityId) => void;
  interactive?: boolean;
  nowMs?: number;
  showHeatmap?: boolean;
  riskMap?: Record<CityId, CityRiskEntry>;
}

function getTranspacificSegments(aId: CityId, bId: CityId): Array<{ x1: number; y1: number; x2: number; y2: number; label: string; lx: number; ly: number }> {
  const a = CITY_MAP[aId];
  const b = CITY_MAP[bId];
  // Determine which is western (left side) and eastern (right side)
  const west = a.x < b.x ? a : b;
  const east = a.x < b.x ? b : a;
  const midY = (west.y + east.y) / 2;
  const westTag = west.id === 'san_francisco' ? 'S.F.' : 'L.A.';
  const eastTag = east.id === 'tokyo' ? 'Tokio' : east.id === 'manila' ? 'Manila' : 'Sídney';
  return [
    { x1: west.x, y1: west.y, x2: 0, y2: midY, label: `← ${eastTag}`, lx: 6, ly: midY - 7 },
    { x1: east.x, y1: east.y, x2: MAP_WIDTH, y2: midY, label: `${westTag} →`, lx: MAP_WIDTH - 6, ly: midY - 7 },
  ];
}

function getCubePositions(count: number, cx: number, cy: number, colorIndex: number, activeColorCount: number): Array<{ x: number; y: number }> {
  const offsetAngle = (colorIndex - (activeColorCount - 1) / 2) * 0.9;
  const baseDist = activeColorCount === 1 ? 0 : 11;
  const ox = cx + Math.sin(offsetAngle) * baseDist;
  const oy = cy + Math.cos(offsetAngle) * (activeColorCount === 1 ? 14 : 16);
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < count; i++) {
    pts.push({
      x: ox + (i - (count - 1) / 2) * 8.5,
      y: oy,
    });
  }
  return pts;
}

export const WorldMapSvg: React.FC<WorldMapSvgProps> = ({
  state,
  uiMode,
  controlledPawnId,
  onCityClick,
  interactive = true,
  showHeatmap = false,
  riskMap,
}) => {
  const [hoveredCityId, setHoveredCityId] = useState<CityId | null>(null);
  const actor = getActivePlayer(state);
  const pawn = state.players.find((p) => p.id === controlledPawnId) ?? actor;
  const quarantined = getQuarantinedCities(state);
  const socCities = new Set(getSocCities(state));

  // Determine valid clickable cities for current mode
  const validTargets = new Set<CityId>();
  let modeHintColor = '#38bdf8';

  if (interactive && state.status === 'playing' && !state.pendingEpidemic && !state.pendingPredictiveAnalysis) {
    if (uiMode.type === 'direct_flight') {
      const card = actor.hand.find((c) => c.id === uiMode.cardId && c.kind === 'city');
      if (card && card.kind === 'city' && pawn.cityId !== card.cityId) {
        validTargets.add(card.cityId);
        modeHintColor = '#f59e0b';
      }
    } else if (uiMode.type === 'charter_flight' || uiMode.type === 'architect_special') {
      for (const c of CITIES) {
        if (c.id !== pawn.cityId) validTargets.add(c.id);
      }
      modeHintColor = '#22c55e';
    } else if (uiMode.type === 'soc_shuttle') {
      for (const s of socCities) {
        if (s !== pawn.cityId) validTargets.add(s);
      }
      modeHintColor = '#38bdf8';
    } else if (uiMode.type === 'relocate_soc') {
      for (const s of socCities) {
        if (s !== actor.cityId) validTargets.add(s);
      }
      modeHintColor = '#f59e0b';
    } else if (uiMode.type === 'event_remote_access') {
      if (uiMode.selectedPawnId !== null) {
        const ep = state.players.find((p) => p.id === uiMode.selectedPawnId);
        for (const c of CITIES) {
          if (!ep || c.id !== ep.cityId) validTargets.add(c.id);
        }
        modeHintColor = '#a855f7';
      }
    } else if (uiMode.type === 'event_express_deploy') {
      if (socCities.size >= 6 && !uiMode.relocateFrom) {
        for (const s of socCities) validTargets.add(s);
        modeHintColor = '#f59e0b';
      } else {
        for (const c of CITIES) {
          if (!state.cities[c.id].hasSoc) validTargets.add(c.id);
        }
        modeHintColor = '#a855f7';
      }
    } else if (uiMode.type === 'none' && state.phase === 'actions' && !actor.isCpu) {
      // Standard adjacent moves for controlled pawn
      for (const n of CITY_MAP[pawn.cityId].neighbors) {
        validTargets.add(n);
      }
      // Also allow direct click on other SOCs if standing on a SOC
      if (state.cities[pawn.cityId].hasSoc) {
        for (const s of socCities) {
          if (s !== pawn.cityId) validTargets.add(s);
        }
      }
      // Coordinator SOC can also click any city occupied by another player to rendezvous
      if (actor.roleId === 'soc_coordinator') {
        for (const other of state.players) {
          if (other.cityId !== pawn.cityId) {
            validTargets.add(other.cityId);
          }
        }
      }
    }
  }

  // Group players by city
  const playersByCity: Record<CityId, typeof state.players> = {};
  for (const p of state.players) {
    if (!playersByCity[p.cityId]) playersByCity[p.cityId] = [];
    playersByCity[p.cityId].push(p);
  }

  const hoveredCity = hoveredCityId ? CITY_MAP[hoveredCityId] : null;
  const hoveredState = hoveredCityId ? state.cities[hoveredCityId] : null;
  const latestFlashMap = new Map<CityId, { isOutbreak: boolean; color: ThreatColor }>();
  const cutoff = Date.now() - 4000;
  for (const f of state.lastFlashes) {
    if (f.timestamp >= cutoff) {
      latestFlashMap.set(f.cityId, { isOutbreak: f.isOutbreak, color: f.color });
    }
  }

  return (
    <div className="relative w-full select-none overflow-hidden rounded-lg border border-[#1a2942] bg-[#060b14]">
      <svg
        viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
        className="block w-full h-auto"
        role="img"
        aria-label="Mapa mundial interactivo de 48 nodos de ciberdefensa"
        data-testid="world-map-svg"
      >
        <defs>
          <radialGradient id="oceanGlow" cx="50%" cy="48%" r="60%">
            <stop offset="0%" stopColor="#0f1e36" stopOpacity="0.9" />
            <stop offset="65%" stopColor="#08111f" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#050911" stopOpacity="1" />
          </radialGradient>
          <filter id="nodeGlow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <pattern id="tacticalGrid" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M 60 0 L 0 0 0 60" fill="none" stroke="#15243b" strokeWidth="0.6" strokeOpacity="0.45" />
          </pattern>
        </defs>

        {/* Background ocean & subtle tactical grid */}
        <rect x="0" y="0" width={MAP_WIDTH} height={MAP_HEIGHT} fill="url(#oceanGlow)" />
        <rect x="0" y="0" width={MAP_WIDTH} height={MAP_HEIGHT} fill="url(#tacticalGrid)" />

        {/* Subtle equator / meridian reference lines */}
        <line x1="0" y1="365" x2={MAP_WIDTH} y2="365" stroke="#1e3354" strokeWidth="0.7" strokeDasharray="4 6" opacity="0.55" />
        <line x1={MAP_WIDTH / 2} y1="0" x2={MAP_WIDTH / 2} y2={MAP_HEIGHT} stroke="#1e3354" strokeWidth="0.7" strokeDasharray="4 6" opacity="0.4" />

        {/* World continent silhouettes */}
        <g aria-hidden="true">
          {WORLD_LANDMASS_PATHS.map((d, i) => (
            <path
              key={i}
              d={d}
              fill="#0d1829"
              stroke="#1e3452"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          ))}
        </g>

        {/* Probabilistic risk heatmap overlay (uses public deck/discard info only) */}
        {showHeatmap && riskMap && (
          <g aria-hidden="true" data-testid="heatmap-layer">
            {CITIES.map((city) => {
              const entry = riskMap[city.id];
              if (!entry || entry.probability <= 0) return null;
              const isHigh = entry.riskScore >= 30 || (entry.inTopPool && entry.cubes >= 2);
              const isPool = entry.inTopPool;
              const fillColor = isHigh
                ? 'rgba(239, 68, 68, 0.24)'
                : isPool
                ? 'rgba(245, 158, 11, 0.20)'
                : 'rgba(251, 191, 36, 0.09)';
              const strokeColor = isHigh
                ? 'rgba(248, 113, 113, 0.8)'
                : isPool
                ? 'rgba(251, 191, 36, 0.72)'
                : 'rgba(251, 191, 36, 0.34)';
              const radius = isHigh ? 28 : isPool ? 24 : 18;
              return (
                <g key={`heat-${city.id}`} transform={`translate(${city.x}, ${city.y})`}>
                  <circle
                    r={radius}
                    fill={fillColor}
                    stroke={strokeColor}
                    strokeWidth={isHigh ? 1.5 : isPool ? 1.25 : 0.9}
                    strokeDasharray={isPool ? undefined : '3 3'}
                  />
                </g>
              );
            })}
          </g>
        )}

        {/* Quarantine subtle zone halo */}
        {state.players.some((p) => p.roleId === 'quarantine') && (
          <g aria-hidden="true">
            {[...quarantined].map((cid) => {
              const c = CITY_MAP[cid];
              if (!c) return null;
              return (
                <circle
                  key={`q-${cid}`}
                  cx={c.x}
                  cy={c.y}
                  r="24"
                  fill="rgba(20, 184, 166, 0.08)"
                  stroke="rgba(45, 212, 191, 0.35)"
                  strokeWidth="1.1"
                  strokeDasharray="3 3"
                />
              );
            })}
          </g>
        )}

        {/* Regular network edges */}
        <g aria-hidden="true">
          {REGULAR_EDGES.map(([aId, bId]) => {
            const a = CITY_MAP[aId];
            const b = CITY_MAP[bId];
            const isHighlighted =
              (hoveredCityId === aId || hoveredCityId === bId) ||
              (validTargets.has(bId) && aId === pawn.cityId && uiMode.type === 'none') ||
              (validTargets.has(aId) && bId === pawn.cityId && uiMode.type === 'none');
            const sameColor = a.color === b.color;
            const strokeColor = isHighlighted
              ? '#7dd3fc'
              : sameColor
              ? THREAT_META[a.color].hex
              : '#4a6b94';
            return (
              <line
                key={`${aId}-${bId}`}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={strokeColor}
                strokeWidth={isHighlighted ? 2.2 : 1.15}
                strokeOpacity={isHighlighted ? 0.92 : sameColor ? 0.34 : 0.42}
              />
            );
          })}
        </g>

        {/* Official Transpacific wrap-around edges */}
        <g aria-hidden="true">
          {TRANSPACIFIC_PAIRS.map(([aId, bId]) => {
            const segs = getTranspacificSegments(aId, bId);
            const isActive =
              hoveredCityId === aId ||
              hoveredCityId === bId ||
              (pawn.cityId === aId && validTargets.has(bId)) ||
              (pawn.cityId === bId && validTargets.has(aId));
            return (
              <g key={`tp-${aId}-${bId}`}>
                {segs.map((seg, idx) => (
                  <g key={idx}>
                    <line
                      x1={seg.x1}
                      y1={seg.y1}
                      x2={seg.x2}
                      y2={seg.y2}
                      stroke={isActive ? '#7dd3fc' : '#64748b'}
                      strokeWidth={isActive ? 2 : 1.25}
                      strokeDasharray="6 4"
                      strokeOpacity={isActive ? 0.95 : 0.6}
                    />
                    <text
                      x={seg.lx}
                      y={seg.ly}
                      textAnchor={idx === 0 ? 'start' : 'end'}
                      fontSize="9.5"
                      fontWeight="600"
                      fontFamily="JetBrains Mono, monospace"
                      fill={isActive ? '#bae6fd' : '#cbd5e1'}
                      stroke="#060b14"
                      strokeWidth="3.5"
                      paintOrder="stroke"
                    >
                      {seg.label}
                    </text>
                  </g>
                ))}
              </g>
            );
          })}
        </g>

        {/* Nodes (48 cities) */}
        <g>
          {CITIES.map((city) => {
            const cs = state.cities[city.id];
            const meta = THREAT_META[city.color];
            const isTarget = validTargets.has(city.id);
            const isHovered = hoveredCityId === city.id;
            const isActivePawnHere = pawn.cityId === city.id;
            const flash = latestFlashMap.get(city.id);
            const activeColors = THREAT_COLORS.filter((c) => cs.cubes[c] > 0);
            const totalCubes = activeColors.reduce((sum, c) => sum + cs.cubes[c], 0);
            const hasDanger = activeColors.some((c) => cs.cubes[c] >= 3);
            const pawnsHere = playersByCity[city.id] ?? [];

            return (
              <g
                key={city.id}
                transform={`translate(${city.x}, ${city.y})`}
                role="button"
                tabIndex={0}
                aria-label={`${city.name} (${meta.threatName})${cs.hasSoc ? ', SOC' : ''}${
                  totalCubes > 0 ? `, ${totalCubes} cubo(s)` : ''
                }${isTarget ? ', destino válido' : ''}`}
                className={isTarget ? 'cursor-pointer' : 'cursor-default'}
                onClick={() => interactive && onCityClick(city.id)}
                onKeyDown={(e) => {
                  if (interactive && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onCityClick(city.id);
                  }
                }}
                onMouseEnter={() => setHoveredCityId(city.id)}
                onMouseLeave={() => setHoveredCityId(null)}
                data-city={city.id}
              >
                {/* Hit area for comfortable clicking/touch */}
                <circle r="22" fill="transparent" />

                {/* Recent outbreak / danger pulse ring */}
                {(hasDanger || flash?.isOutbreak) && (
                  <circle
                    r="15"
                    fill="none"
                    stroke={flash?.isOutbreak ? '#ef4444' : meta.hex}
                    strokeWidth="2"
                    className="animate-soc-ring"
                  />
                )}

                {/* Valid target indicator ring */}
                {isTarget && (
                  <circle
                    r={isHovered ? 18 : 15}
                    fill="rgba(56, 189, 248, 0.14)"
                    stroke={modeHintColor}
                    strokeWidth={isHovered ? 2.4 : 1.7}
                    strokeDasharray="4 2"
                  />
                )}

                {/* Active controlled pawn halo */}
                {isActivePawnHere && (
                  <circle r="13.5" fill="none" stroke="#f8fafc" strokeWidth="1.4" strokeOpacity="0.6" />
                )}

                {/* Quarantine badge indicator (tiny teal ring corner) */}
                {quarantined.has(city.id) && (
                  <circle r="12" fill="none" stroke="#2dd4bf" strokeWidth="1.2" strokeOpacity="0.7" />
                )}

                {/* Core city node */}
                <circle
                  r={city.id === hoveredCityId ? 9.5 : 8}
                  fill={city.color === 'black' ? '#1e293b' : '#08111f'}
                  stroke={meta.hex}
                  strokeWidth={cs.hasSoc ? 2.5 : 2.1}
                  filter={isTarget || hasDanger ? 'url(#nodeGlow)' : undefined}
                />

                {/* Inner color pip (shape differs subtly for color-blind clarity) */}
                {city.color === 'blue' && <circle r="3.4" fill={meta.hex} />}
                {city.color === 'yellow' && <polygon points="0,-4 3.8,3 -3.8,3" fill={meta.hex} />}
                {city.color === 'black' && <polygon points="0,-4.2 4.2,0 0,4.2 -4.2,0" fill="#cbd5e1" />}
                {city.color === 'red' && <rect x="-3.1" y="-3.1" width="6.2" height="6.2" fill={meta.hex} />}

                {/* SOC (Research Station) icon — bright white tactical command house/shield */}
                {cs.hasSoc && (
                  <g transform="translate(11, -13)" aria-label="SOC construido">
                    <path
                      d="M 0 -7 L 6.5 -2 L 6.5 6 L -6.5 6 L -6.5 -2 Z"
                      fill="#f8fafc"
                      stroke="#0f172a"
                      strokeWidth="1.3"
                    />
                    <path d="M 0 -3.5 L 2.2 0 L 0 3.5 L -2.2 0 Z" fill="#0ea5e9" />
                  </g>
                )}

                {/* Infection Cubes (0-3 per color, fanned cleanly) */}
                {activeColors.map((col, cIdx) => {
                  const count = cs.cubes[col];
                  const positions = getCubePositions(count, 0, 0, cIdx, activeColors.length);
                  const cMeta = THREAT_META[col];
                  return (
                    <g key={`cubes-${col}`}>
                      {positions.map((pos, i) => (
                        <rect
                          key={i}
                          x={pos.x - 3.6}
                          y={pos.y - 3.6}
                          width="7.2"
                          height="7.2"
                          rx="1.2"
                          fill={cMeta.cubeFill}
                          stroke={cMeta.cubeStroke}
                          strokeWidth="1.05"
                        />
                      ))}
                    </g>
                  );
                })}

                {/* City Name Label with dark stroke halo for crisp legibility */}
                <text
                  x={city.labelOffset.dx}
                  y={city.labelOffset.dy}
                  textAnchor={city.labelOffset.anchor}
                  fontSize="10"
                  fontWeight="600"
                  fontFamily="DM Sans, sans-serif"
                  fill={isTarget || isHovered ? '#f8fafc' : '#cbd5e1'}
                  stroke="#060b14"
                  strokeWidth="3.5"
                  paintOrder="stroke"
                >
                  {city.shortName}
                </text>

                {/* Risk probability badge when heatmap overlay is active */}
                {showHeatmap && riskMap && (() => {
                  const entry = riskMap[city.id];
                  if (!entry || entry.probability <= 0) return null;
                  if (!entry.inTopPool && entry.cubes < 1 && entry.riskScore < 14) return null;
                  const pct = Math.round(entry.probability * 100);
                  const isHigh = entry.riskScore >= 30 || (entry.inTopPool && entry.cubes >= 2);
                  return (
                    <g transform="translate(-14, -14)" aria-hidden="true">
                      <rect
                        x="-14"
                        y="-7"
                        width="28"
                        height="13"
                        rx="3"
                        fill={isHigh ? '#991b1b' : '#78350f'}
                        stroke={isHigh ? '#f87171' : '#fbbf24'}
                        strokeWidth="0.9"
                      />
                      <text
                        textAnchor="middle"
                        dy="2.5"
                        fontSize="7.5"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                        fill={isHigh ? '#fee2e2' : '#fef3c7'}
                      >
                        {pct}%
                      </text>
                    </g>
                  );
                })()}

                {/* Player Pawns stationed in this city */}
                {pawnsHere.length > 0 && (
                  <g transform={`translate(${-(pawnsHere.length - 1) * 7.5}, -17)`}>
                    {pawnsHere.map((p, idx) => {
                      const role = ROLES[p.roleId];
                      const isTurn = p.id === actor.id;
                      const isControlled = p.id === controlledPawnId && state.phase === 'actions';
                      return (
                        <g key={p.id} transform={`translate(${idx * 15}, 0)`}>
                          <circle
                            r={isTurn || isControlled ? 7 : 6}
                            fill={role.badgeColor}
                            stroke={isControlled ? '#ffffff' : '#060b14'}
                            strokeWidth={isControlled ? 2.2 : 1.5}
                          />
                          <text
                            textAnchor="middle"
                            dy="3.2"
                            fontSize="8"
                            fontWeight="700"
                            fontFamily="JetBrains Mono, monospace"
                            fill="#060b14"
                          >
                            {p.id + 1}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                )}
              </g>
            );
          })}
        </g>

        {/* Compact single-row horizontal legend centered in empty southern ocean */}
        <g transform="translate(390, 594)" aria-hidden="true">
          <rect x="0" y="0" width="444" height="30" rx="6" fill="rgba(8, 17, 31, 0.9)" stroke="#1e2f4a" strokeWidth="1" />
          {THREAT_COLORS.map((col, idx) => {
            const x = 18 + idx * 108;
            const m = THREAT_META[col];
            return (
              <g key={col} transform={`translate(${x}, 15)`}>
                {col === 'blue' && <circle r="4" fill={m.hex} />}
                {col === 'yellow' && <polygon points="0,-4.5 4.2,3.5 -4.2,3.5" fill={m.hex} />}
                {col === 'black' && <polygon points="0,-4.5 4.5,0 0,4.5 -4.5,0" fill="#cbd5e1" />}
                {col === 'red' && <rect x="-3.6" y="-3.6" width="7.2" height="7.2" fill={m.hex} />}
                <text x="10" y="3.5" fontSize="9.5" fontFamily="DM Sans, sans-serif" fontWeight="500" fill="#cbd5e1">
                  {m.threatName}
                </text>
              </g>
            );
          })}
        </g>
      </svg>

      {/* Hover node detail chip (only when hovering a node) */}
      {hoveredCity && hoveredState && (
        <div
          className="pointer-events-none absolute top-3 left-3 max-w-xs rounded border border-[#243857] bg-[#0a1324]/95 px-3 py-2 text-xs shadow-lg"
          aria-hidden="true"
        >
          <div className="flex items-center gap-2 font-semibold text-slate-100">
            <span
              className="inline-block h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: THREAT_META[hoveredCity.color].hex }}
            />
            <span>{hoveredCity.name}</span>
            <span className="text-slate-400 font-normal">· {THREAT_META[hoveredCity.color].threatName}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-300 tabular-nums">
            {THREAT_COLORS.map((col) => {
              const count = hoveredState.cubes[col];
              if (count === 0) return null;
              return (
                <span key={col} style={{ color: THREAT_META[col].hex }}>
                  {THREAT_META[col].label}: {count}/3
                </span>
              );
            })}
            {THREAT_COLORS.every((c) => hoveredState.cubes[c] === 0) && (
              <span className="text-slate-400">Sin cubos activos</span>
            )}
            {hoveredState.hasSoc && <span className="text-sky-300">SOC activo</span>}
            {quarantined.has(hoveredCity.id) && <span className="text-teal-300">En cuarentena</span>}
            {showHeatmap && riskMap && riskMap[hoveredCity.id] && (
              <span
                className={
                  riskMap[hoveredCity.id].inTopPool
                    ? 'text-rose-300 font-semibold'
                    : riskMap[hoveredCity.id].probability === 0
                    ? 'text-slate-400'
                    : 'text-amber-300'
                }
              >
                Riesgo: {Math.round(riskMap[hoveredCity.id].probability * 100)}%
                {riskMap[hoveredCity.id].inTopPool
                  ? ' (mazo sup. Zero-Day)'
                  : riskMap[hoveredCity.id].probability === 0
                  ? ' (ya en descarte / erradicada)'
                  : ' (no vista en mazo)'}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Heatmap summary overlay chip (top-right inside map canvas) */}
      {showHeatmap && riskMap && (() => {
        const entries = Object.values(riskMap);
        const topPool = entries.filter((e) => e.inTopPool);
        const unseen = entries.filter((e) => !e.inTopPool && e.probability > 0);
        const maxProb = entries.reduce((m, e) => Math.max(m, e.probability), 0);
        const pct = Math.round(maxProb * 100);
        const discardCount = state.infectionDiscard.length;
        return (
          <div
            data-testid="heatmap-summary"
            className="pointer-events-none absolute top-3 right-3 flex items-center gap-2 rounded border border-amber-400/50 bg-[#0b1322]/95 px-2.5 py-1.5 text-[10px] text-amber-100 shadow-lg tabular-nums"
          >
            {topPool.length > 0 ? (
              <>
                <span className="h-2 w-2 rounded-full bg-rose-400 shrink-0" />
                <span>
                  <strong className="font-mono text-rose-200">{topPool.length}</strong> nodos en mazo sup. Zero-Day · hasta <strong className="font-mono text-amber-200">{pct}%</strong>
                </span>
              </>
            ) : (
              <>
                <span className="h-2 w-2 rounded-full bg-amber-400 shrink-0" />
                <span>
                  Sin Zero-Day aún · <strong className="font-mono text-amber-200">{unseen.length}</strong> posibles ({pct}% c/u) · {discardCount} descartadas (0%)
                </span>
              </>
            )}
          </div>
        );
      })()}
    </div>
  );
};
