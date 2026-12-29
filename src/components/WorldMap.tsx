import React, { useLayoutEffect, useRef, useState } from 'react';
import { Maximize2, Minus, Plus } from 'lucide-react';
import { LINKS, MAP_HEIGHT, MAP_WIDTH, NODE, NODES, ROLES, THREAT_INFO, THREATS, wraps } from '../game/data';
import { getLandPath } from '../game/land';
import type { GameState, NodeId } from '../game/types';
import { ThreatShape } from './ThreatShape';

interface WorldMapProps {
  game: GameState;
  /** Ciudades a las que se llega con un clic */
  reachable: Set<NodeId>;
  selected: NodeId | null;
  /** Probabilidad de salir en la próxima propagación, si se está mostrando */
  odds: Record<NodeId, number> | null;
  onNodeClick: (id: NodeId) => void;
}

const LAND = getLandPath();
const R = 15;

/** Curvatura de algunos enlaces para que no pasen por encima de otras ciudades */
const BEND: Record<string, number> = {
  'losangeles-valparaiso': 0.22, 'miami-fortaleza': -0.12, 'fortaleza-lisboa': 0.1, 'ashburn-dublin': -0.12, 'ashburn-bilbao': -0.06,
  'lisboa-dakar': 0.15, 'dakar-lagos': 0.1, 'luanda-ciudaddelcabo': 0.15, 'ciudaddelcabo-mombasa': 0.25, 'mombasa-bombay': 0.18,
  'marsella-alejandria': 0.12, 'bombay-singapur': 0.15, 'seattle-ashburn': -0.08, 'varsovia-pekin': -0.16, 'hongkong-busan': 0.1, 'fortaleza-luanda': 0.06,
};

const SHAPES = LINKS.map((l) => {
  const [a, b] = [NODE[l[0]], NODE[l[1]]];
  const id = `${a.id}-${b.id}`;
  if (wraps(l)) return { id, ends: l, paths: [`M${a.x},${a.y} Q${a.x / 2},${a.y - 14} 0,${a.y + 6}`, `M${b.x},${b.y} Q${(b.x + MAP_WIDTH) / 2},${b.y - 14} ${MAP_WIDTH},${b.y + 6}`] };
  const k = BEND[id] ?? 0;
  const cx = (a.x + b.x) / 2 - (b.y - a.y) * k;
  const cy = (a.y + b.y) / 2 + (b.x - a.x) * k;
  return { id, ends: l, paths: [`M${a.x},${a.y} Q${cx.toFixed(1)},${cy.toFixed(1)} ${b.x},${b.y}`] };
});

const LABEL = {
  b: { x: 0, y: R + 16, anchor: 'middle' },
  t: { x: 0, y: -R - 8, anchor: 'middle' },
  l: { x: -R - 7, y: 5, anchor: 'end' },
  r: { x: R + 7, y: 5, anchor: 'start' },
} as const;

const OUTLINE: React.CSSProperties = { paintOrder: 'stroke fill', stroke: '#060c16', strokeWidth: 4, strokeLinejoin: 'round' };

function describe(game: GameState, id: NodeId): string {
  const n = NODE[id];
  const foci = THREATS.filter((t) => game.nodes[id].foci[t] > 0).map((t) => `${game.nodes[id].foci[t]} de ${THREAT_INFO[t].name}`);
  const people = game.players.filter((p) => p.at === id).map((p) => p.name);
  return [n.name, `zona de ${THREAT_INFO[n.threat].name}`, foci.length > 0 ? `focos: ${foci.join(', ')}` : 'sin focos', game.nodes[id].soc && 'con SOC', people.length > 0 && `aquí: ${people.join(', ')}`].filter(Boolean).join(', ');
}

export const WorldMap: React.FC<WorldMapProps> = ({ game, reachable, selected, odds, onNodeClick }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null);
  const at = NODE[game.players[game.current].at];
  const center = useRef({ x: at.x / MAP_WIDTH, y: at.y / MAP_HEIGHT });

  useLayoutEffect(() => {
    const el = boxRef.current!;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const obs = new ResizeObserver(measure);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // A tamaño normal cabe entero; en pantallas pequeñas no baja de un tamaño que se pueda tocar
  const fit = Math.min(box.w, (box.h * MAP_WIDTH) / MAP_HEIGHT);
  const base = Math.max(fit, box.w >= 700 ? 0 : 1000);
  const minZoom = base ? fit / base : 1;
  const width = Math.round(base * Math.max(minZoom, zoom));
  const height = Math.round((width * MAP_HEIGHT) / MAP_WIDTH);

  useLayoutEffect(() => {
    const el = boxRef.current!;
    el.scrollLeft = center.current.x * width - box.w / 2;
    el.scrollTop = center.current.y * height - box.h / 2;
  }, [width, height, box.w, box.h]);

  // Si el mapa no cabe entero, sigue a quien está jugando
  useLayoutEffect(() => {
    center.current = { x: at.x / MAP_WIDTH, y: at.y / MAP_HEIGHT };
    boxRef.current!.scrollTo(center.current.x * width - box.w / 2, center.current.y * height - box.h / 2);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at.id]);

  const rememberCenter = () => {
    const el = boxRef.current!;
    if (width > box.w) center.current.x = (el.scrollLeft + box.w / 2) / width;
    if (height > box.h) center.current.y = (el.scrollTop + box.h / 2) / height;
  };

  return (
    <div className="relative w-full h-full bg-[#081424] select-none">
      <div
        ref={boxRef}
        className="w-full h-full flex overflow-auto thin-scroll"
        onScroll={rememberCenter}
        onPointerDown={(e) => {
          const el = boxRef.current!;
          drag.current = e.pointerType === 'mouse' && e.button === 0 ? { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop, moved: false } : null;
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || !(e.buttons & 1)) return;
          if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) d.moved = true;
          if (d.moved) boxRef.current!.scrollTo(d.left - (e.clientX - d.x), d.top - (e.clientY - d.y));
        }}
      >
        <svg viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} width={width || undefined} height={height || undefined} className="m-auto shrink-0 block" role="group" aria-label={`Mapa con ${NODES.length} ciudades`}>
          <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="#081424" />
          <path d={LAND} fill="#13263f" stroke="#24476e" strokeLinejoin="round" />
          <g fill="none" strokeLinecap="round">
            {SHAPES.map((l) => {
              const active = l.ends.includes(at.id);
              return l.paths.map((d, i) => <path key={l.id + i} d={d} stroke={active ? '#67e8f9' : '#64748b'} strokeOpacity={active ? 0.95 : 0.7} strokeWidth={active ? 3 : 1.8} />);
            })}
          </g>
          <g fontSize="12" fill="#a5b4c8" style={OUTLINE} aria-hidden="true">
            <text x="4" y="220">Tokio</text>
            <text x="4" y="324">Sídney</text>
            <text x={MAP_WIDTH - 4} y="324" textAnchor="end">Seattle</text>
            <text x={MAP_WIDTH - 4} y="556" textAnchor="end">L. Ángeles</text>
          </g>

          {NODES.map((n) => {
            const st = game.nodes[n.id];
            const own = st.foci[n.threat];
            const info = THREAT_INFO[n.threat];
            const visitors = THREATS.filter((t) => t !== n.threat && st.foci[t] > 0);
            const free = reachable.has(n.id);
            const label = LABEL[n.side];
            const flashes = game.flashes.filter((f) => f === n.id).length;
            const p = odds?.[n.id] ?? 0;
            return (
              <g
                key={n.id}
                transform={`translate(${n.x},${n.y})`}
                data-node={n.id}
                data-free={free || undefined}
                role="button"
                aria-label={describe(game, n.id)}
                aria-pressed={selected === n.id}
                tabIndex={free ? 0 : -1}
                className="node cursor-pointer"
                onClick={() => {
                  if (!drag.current?.moved) onNodeClick(n.id);
                }}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return;
                  e.preventDefault();
                  drag.current = null;
                  onNodeClick(n.id);
                }}
              >
                <circle r="25" fill="transparent" />
                {flashes > 0 && <circle key={`${game.turn}-${game.infectLeft}-${flashes}`} className="flash" r="27" fill="none" stroke="#fecaca" strokeWidth="5" />}
                {(selected === n.id || free) && <circle r="22.5" fill="none" stroke={selected === n.id ? '#fff' : '#67e8f9'} strokeWidth="2.4" strokeDasharray={free && selected !== n.id ? '5 3' : undefined} />}
                <ThreatShape threat={n.threat} r={R} fill={own > 0 ? info.color : info.soft} stroke={own === 3 ? '#fff' : info.color} strokeWidth={own === 3 ? 3.2 : 1.8} />
                {own > 0 && (
                  <text y="6" textAnchor="middle" fontSize="17" fontWeight="700" fill="#0b1220" className="font-mono">
                    {own}
                  </text>
                )}
                {visitors.map((t, i) => (
                  <g key={t} transform={n.side === 'l' ? `translate(${-14 + i * 17},18)` : `translate(${-22 - i * 17},8)`}>
                    <ThreatShape threat={t} r={8} fill={THREAT_INFO[t].color} stroke="#060c16" strokeWidth={1.5} />
                    <text y="4" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0b1220" className="font-mono">
                      {st.foci[t]}
                    </text>
                  </g>
                ))}
                {st.soc && (
                  <g transform="translate(-19,-15)">
                    <path d="M-9,8V-3L0,-10L9,-3V8Z" fill="#ecfeff" stroke="#060c16" strokeWidth="1.8" strokeLinejoin="round" />
                    <path d="M-3,8V1H3V8" fill="#0e7490" />
                  </g>
                )}
                <text x={label.x} y={label.y} textAnchor={label.anchor} fontSize="14" fontWeight="600" fill="#e2e8f0" style={OUTLINE}>
                  {n.name}
                </text>
                {p > 0 && (
                  <g transform={`translate(0,${n.side === 't' ? 25 : -21})`}>
                    <rect x="-19" y="-10" width="38" height="16" rx="4" fill={p >= 0.3 ? '#dc2626' : p >= 0.12 ? '#b45309' : '#334155'} stroke="#060c16" />
                    <text y="2.5" textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">
                      {Math.max(1, Math.round(p * 100))} %
                    </text>
                  </g>
                )}
              </g>
            );
          })}
          {/* Los peones van encima de todo para que ningún rótulo los tape */}
          <g pointerEvents="none" aria-hidden="true">
            {game.players.map((w) => {
              const i = game.players.filter((p) => p.at === w.at && p.id < w.id).length;
              return (
                <g key={w.id} transform={`translate(${NODE[w.at].x + 17 + (i % 2) * 17},${NODE[w.at].y - 23 - Math.floor(i / 2) * 18})`}>
                  <path d="M0,13L-6,5A9,9 0 1,1 6,5Z" fill={ROLES[w.role].color} stroke={w.id === game.current ? '#fff' : '#060c16'} strokeWidth="2" />
                  <text y="1.5" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0b1220">
                    {w.id + 1}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>
      <div className="absolute bottom-2 left-2 flex gap-0.5 bg-[#0a1322]/95 border border-slate-700 rounded-lg p-0.5">
        {(
          [
            ['Acercar mapa', Plus, () => setZoom((z) => Math.min(3, Math.max(minZoom, z) * 1.3)), zoom >= 3],
            ['Alejar mapa', Minus, () => setZoom((z) => Math.max(minZoom, z / 1.3)), zoom <= minZoom],
            ['Ver el mapa a tamaño normal', Maximize2, () => setZoom(1), zoom === 1],
          ] as const
        ).map(([label, Icon, action, disabled]) => (
          <button key={label} type="button" onClick={action} disabled={disabled} aria-label={label} title={label} className="w-9 h-9 inline-flex items-center justify-center rounded text-slate-200 hover:bg-slate-800 disabled:opacity-35">
            <Icon className="w-4 h-4" />
          </button>
        ))}
      </div>
    </div>
  );
};
