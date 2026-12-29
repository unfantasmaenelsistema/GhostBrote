import type { Difficulty, EventId, MapNode, NodeId, RoleId, Threat } from './types';

export const RATES = [2, 2, 3, 3, 4, 4] as const;
export const MAX_OUTBREAKS = 8;
export const MAX_SOCS = 5;
export const MAX_HAND = 7;
/** Si una amenaza supera esta cantidad de focos activos, se pierde */
export const MAX_FOCI = 20;
export const CARDS_FOR_PATCH = 4;
export const START_NODE: NodeId = 'frankfurt';

export const DIFFICULTIES: Record<Difficulty, { label: string; zerodays: number }> = {
  easy: { label: 'Fácil', zerodays: 3 },
  normal: { label: 'Media', zerodays: 4 },
  hard: { label: 'Difícil', zerodays: 5 },
};

export const THREATS: Threat[] = ['botnet', 'ransomware', 'worm', 'spyware'];

export const THREAT_INFO: Record<Threat, { name: string; region: string; color: string; soft: string }> = {
  botnet: { name: 'Botnet', region: 'América', color: '#fb7185', soft: '#881337' },
  ransomware: { name: 'Ransomware', region: 'Europa', color: '#38bdf8', soft: '#075985' },
  worm: { name: 'Gusano', region: 'África y Oriente Medio', color: '#facc15', soft: '#854d0e' },
  spyware: { name: 'Espionaje', region: 'Asia y Pacífico', color: '#c084fc', soft: '#6b21a8' },
};

export const ROLES: Record<RoleId, { name: string; color: string; text: string }> = {
  patcher: { name: 'Parches', color: '#e2e8f0', text: 'Desarrolla un parche con 3 cartas en vez de 4.' },
  responder: { name: 'Respuesta', color: '#fb923c', text: 'Limpia todos los focos de una amenaza con una acción. Si ya tiene parche, los limpia gratis al llegar.' },
  architect: { name: 'Arquitectura', color: '#4ade80', text: 'Abre un SOC sin gastar carta. Una vez por turno, salta de un SOC a cualquier ciudad gastando cualquier carta.' },
  coordinator: { name: 'Coordinación', color: '#f472b6', text: 'Mueve también a los demás, y puede reunir a dos personas del equipo con una acción.' },
  isolator: { name: 'Aislamiento', color: '#2dd4bf', text: 'Impide focos nuevos en su ciudad y en las conectadas con ella.' },
  intel: { name: 'Inteligencia', color: '#fde68a', text: 'Entrega cualquier carta de ciudad a quien esté en su misma ciudad.' },
};
export const ROLE_IDS = Object.keys(ROLES) as RoleId[];

export const EVENTS: Record<EventId, { name: string; text: string }> = {
  maintenance: { name: 'Ventana de mantenimiento', text: 'Se salta la próxima propagación.' },
  remote: { name: 'Acceso remoto', text: 'Lleva a cualquiera del equipo a cualquier ciudad.' },
  express: { name: 'Despliegue exprés', text: 'Abre un SOC en cualquier ciudad.' },
  forecast: { name: 'Análisis predictivo', text: 'Mira las 6 próximas ciudades del mazo de propagación y decide su orden.' },
  blocklist: { name: 'Lista de bloqueo', text: 'Retira para siempre una ciudad que ya ha salido en la propagación.' },
};
export const EVENT_IDS = Object.keys(EVENTS) as EventId[];

export const MAP_WIDTH = 1200;
export const MAP_HEIGHT = 640;

const ROWS: [NodeId, string, Threat, number, number, MapNode['side']][] = [
  ['seattle', 'Seattle', 'botnet', 88, 196, 'b'],
  ['losangeles', 'Los Ángeles', 'botnet', 92, 300, 'b'],
  ['dallas', 'Dallas', 'botnet', 180, 306, 'b'],
  ['ashburn', 'Ashburn', 'botnet', 262, 246, 'r'],
  ['miami', 'Miami', 'botnet', 252, 332, 'r'],
  ['mexico', 'México', 'botnet', 160, 374, 'b'],
  ['panama', 'Panamá', 'botnet', 236, 424, 'b'],
  ['fortaleza', 'Fortaleza', 'botnet', 390, 452, 'b'],
  ['saopaulo', 'São Paulo', 'botnet', 366, 536, 'r'],
  ['valparaiso', 'Valparaíso', 'botnet', 272, 562, 'l'],
  ['dublin', 'Dublín', 'ransomware', 470, 146, 'l'],
  ['londres', 'Londres', 'ransomware', 536, 160, 't'],
  ['paris', 'París', 'ransomware', 562, 216, 'l'],
  ['bilbao', 'Bilbao', 'ransomware', 486, 250, 'l'],
  ['lisboa', 'Lisboa', 'ransomware', 446, 306, 'l'],
  ['amsterdam', 'Ámsterdam', 'ransomware', 606, 128, 't'],
  ['frankfurt', 'Fráncfort', 'ransomware', 644, 188, 'r'],
  ['marsella', 'Marsella', 'ransomware', 612, 266, 'b'],
  ['estocolmo', 'Estocolmo', 'ransomware', 676, 84, 'r'],
  ['varsovia', 'Varsovia', 'ransomware', 740, 156, 'r'],
  ['dakar', 'Dakar', 'worm', 440, 388, 'l'],
  ['lagos', 'Lagos', 'worm', 562, 418, 'b'],
  ['luanda', 'Luanda', 'worm', 636, 476, 'l'],
  ['ciudaddelcabo', 'Ciudad del Cabo', 'worm', 668, 572, 'b'],
  ['mombasa', 'Mombasa', 'worm', 780, 468, 'b'],
  ['estambul', 'Estambul', 'worm', 748, 240, 'r'],
  ['alejandria', 'Alejandría', 'worm', 736, 320, 'l'],
  ['yibuti', 'Yibuti', 'worm', 802, 402, 'l'],
  ['fujairah', 'Fujairah', 'worm', 856, 334, 't'],
  ['bombay', 'Bombay', 'worm', 916, 378, 'b'],
  ['singapur', 'Singapur', 'spyware', 978, 450, 'l'],
  ['yakarta', 'Yakarta', 'spyware', 1010, 512, 'l'],
  ['hongkong', 'Hong Kong', 'spyware', 1002, 346, 'r'],
  ['pekin', 'Pekín', 'spyware', 1012, 246, 'l'],
  ['busan', 'Busan', 'spyware', 1072, 284, 't'],
  ['tokio', 'Tokio', 'spyware', 1140, 298, 't'],
  ['manila', 'Manila', 'spyware', 1056, 398, 'b'],
  ['guam', 'Guam', 'spyware', 1136, 412, 'b'],
  ['perth', 'Perth', 'spyware', 1022, 588, 'l'],
  ['sidney', 'Sídney', 'spyware', 1138, 574, 'b'],
];

/** Conexiones del tablero: una simplificación inspirada en rutas reales, no un mapa de cables */
export const LINKS: [NodeId, NodeId][] = [
  ['seattle', 'losangeles'], ['seattle', 'ashburn'], ['losangeles', 'dallas'], ['dallas', 'ashburn'], ['dallas', 'miami'], ['ashburn', 'miami'],
  ['seattle', 'tokio'], ['losangeles', 'sidney'], ['losangeles', 'valparaiso'], ['ashburn', 'dublin'], ['ashburn', 'bilbao'],
  ['dallas', 'mexico'], ['miami', 'panama'], ['miami', 'fortaleza'], ['mexico', 'panama'], ['panama', 'valparaiso'], ['valparaiso', 'saopaulo'],
  ['saopaulo', 'fortaleza'], ['fortaleza', 'lisboa'], ['fortaleza', 'luanda'],
  ['dublin', 'londres'], ['londres', 'paris'], ['paris', 'bilbao'], ['bilbao', 'lisboa'], ['londres', 'amsterdam'], ['paris', 'frankfurt'],
  ['paris', 'marsella'], ['lisboa', 'dakar'], ['amsterdam', 'frankfurt'], ['amsterdam', 'estocolmo'], ['estocolmo', 'varsovia'],
  ['frankfurt', 'varsovia'], ['frankfurt', 'marsella'], ['marsella', 'alejandria'], ['varsovia', 'estambul'], ['varsovia', 'pekin'],
  ['dakar', 'lagos'], ['lagos', 'luanda'], ['luanda', 'ciudaddelcabo'], ['ciudaddelcabo', 'mombasa'], ['mombasa', 'yibuti'], ['mombasa', 'bombay'],
  ['estambul', 'alejandria'], ['estambul', 'fujairah'], ['alejandria', 'yibuti'], ['yibuti', 'fujairah'], ['fujairah', 'bombay'], ['bombay', 'singapur'],
  ['singapur', 'yakarta'], ['singapur', 'hongkong'], ['singapur', 'manila'], ['hongkong', 'pekin'], ['hongkong', 'manila'], ['hongkong', 'busan'],
  ['pekin', 'busan'], ['busan', 'tokio'], ['manila', 'guam'], ['tokio', 'guam'], ['guam', 'sidney'], ['yakarta', 'perth'], ['perth', 'sidney'],
];

/** Enlaces que salen por un borde del mapa y entran por el otro */
export const wraps = ([a, b]: [NodeId, NodeId]): boolean => (a === 'seattle' && b === 'tokio') || (a === 'losangeles' && b === 'sidney');

export const NODES: MapNode[] = ROWS.map(([id, name, threat, x, y, side]) => ({
  id, name, threat, x, y, side,
  neighbors: LINKS.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : [])),
}));
export const NODE_IDS = NODES.map((n) => n.id);
export const NODE: Record<NodeId, MapNode> = Object.fromEntries(NODES.map((n) => [n.id, n]));

/** Saltos entre cada par de ciudades siguiendo los enlaces */
export const DISTANCE: Record<NodeId, Record<NodeId, number>> = Object.fromEntries(
  NODE_IDS.map((from) => {
    const dist: Record<NodeId, number> = { [from]: 0 };
    const queue = [from];
    for (const at of queue) {
      for (const n of NODE[at].neighbors) {
        if (dist[n] === undefined) {
          dist[n] = dist[at] + 1;
          queue.push(n);
        }
      }
    }
    return [from, dist];
  })
);
