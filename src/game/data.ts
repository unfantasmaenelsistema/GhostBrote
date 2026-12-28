import { CityDef, CityId, Difficulty, EventDef, EventType, RoleDef, RoleId, ThreatColor } from './types';

export const PROPAGATION_RATES = [2, 2, 2, 3, 3, 4, 4] as const;
export const MAX_OUTBREAKS = 8;
export const MAX_SOCS = 6;
export const MAX_HAND_SIZE = 7;
export const INITIAL_CUBES_PER_COLOR = 24;
export const STARTING_SOC_CITY: CityId = 'atlanta';

export const DIFFICULTY_EPIDEMICS: Record<Difficulty, { label: string; epidemics: number; desc: string }> = {
  standard: { label: 'Estándar', epidemics: 4, desc: '4 cartas Zero-Day' },
  veteran: { label: 'Veterano', epidemics: 5, desc: '5 cartas Zero-Day' },
  nightmare: { label: 'Pesadilla', epidemics: 6, desc: '6 cartas Zero-Day' },
};

export const THREAT_COLORS: ThreatColor[] = ['blue', 'yellow', 'black', 'red'];

export const THREAT_META: Record<
  ThreatColor,
  { label: string; shortLabel: string; threatName: string; hex: string; border: string; cubeFill: string; cubeStroke: string; bgSoft: string }
> = {
  blue: {
    label: 'Azul',
    shortLabel: 'AZUL',
    threatName: 'Ransomware',
    hex: '#38bdf8',
    border: '#0284c7',
    cubeFill: '#0ea5e9',
    cubeStroke: '#e0f2fe',
    bgSoft: 'rgba(14, 165, 233, 0.16)',
  },
  yellow: {
    label: 'Amarillo',
    shortLabel: 'AMAR',
    threatName: 'Gusano / Worm',
    hex: '#facc15',
    border: '#ca8a04',
    cubeFill: '#eab308',
    cubeStroke: '#fef9c3',
    bgSoft: 'rgba(234, 179, 8, 0.16)',
  },
  black: {
    label: 'Negro',
    shortLabel: 'NEGRO',
    threatName: 'APT / Spyware',
    hex: '#cbd5e1',
    border: '#64748b',
    cubeFill: '#334155',
    cubeStroke: '#cbd5e1',
    bgSoft: 'rgba(148, 163, 184, 0.16)',
  },
  red: {
    label: 'Rojo',
    shortLabel: 'ROJO',
    threatName: 'Botnet DDoS',
    hex: '#f87171',
    border: '#dc2626',
    cubeFill: '#ef4444',
    cubeStroke: '#fee2e2',
    bgSoft: 'rgba(239, 68, 68, 0.16)',
  },
};

export const ROLES: Record<RoleId, RoleDef> = {
  patch_analyst: {
    id: 'patch_analyst',
    name: 'Analista de Parches',
    classicName: 'Científico',
    color: '#e2e8f0',
    badgeColor: '#94a3b8',
    summary: 'Desarrolla un Parche con solo 4 cartas del mismo color en un SOC (en lugar de 5).',
  },
  csirt: {
    id: 'csirt',
    name: 'Respuesta CSIRT',
    classicName: 'Médico',
    color: '#fb923c',
    badgeColor: '#f97316',
    summary: 'Retira TODOS los cubos de un color con 1 acción. Al entrar en un nodo, elimina gratis las amenazas ya parcheadas.',
  },
  network_architect: {
    id: 'network_architect',
    name: 'Arquitecto de Red',
    classicName: 'Experto en Operaciones',
    color: '#4ade80',
    badgeColor: '#22c55e',
    summary: 'Construye un SOC sin descartar carta. 1 vez por turno puede saltar desde un SOC a cualquier nodo descartando cualquier carta.',
  },
  soc_coordinator: {
    id: 'soc_coordinator',
    name: 'Coordinador SOC',
    classicName: 'Despachador',
    color: '#f472b6',
    badgeColor: '#ec4899',
    summary: 'Mueve peones de otros jugadores como si fueran suyos, o mueve cualquier peón al nodo de otro jugador por 1 acción.',
  },
  quarantine: {
    id: 'quarantine',
    name: 'Especialista en Cuarentena',
    classicName: 'Especialista en Cuarentena',
    color: '#2dd4bf',
    badgeColor: '#14b8a6',
    summary: 'Evita nuevos cubos y brotes tanto en su nodo actual como en todos los nodos conectados directamente.',
  },
  threat_researcher: {
    id: 'threat_researcher',
    name: 'Investigador de Amenazas',
    classicName: 'Investigadora',
    color: '#c084fc',
    badgeColor: '#a855f7',
    summary: 'Puede entregar cualquier carta de su mano a un compañero en el mismo nodo (sin necesitar coincidir con esa ciudad).',
  },
};

export const ROLE_LIST: RoleDef[] = Object.values(ROLES);

export const EVENTS: Record<EventType, EventDef> = {
  maintenance_window: {
    type: 'maintenance_window',
    name: 'Ventana de Mantenimiento',
    classicName: 'Noche Tranquila',
    description: 'Salta la próxima fase de Propagación (Infección) de este turno.',
  },
  remote_access: {
    type: 'remote_access',
    name: 'Acceso Remoto',
    classicName: 'Puente Aéreo',
    description: 'Mueve cualquier peón a cualquier nodo del mapa sin gastar acción.',
  },
  express_deploy: {
    type: 'express_deploy',
    name: 'Despliegue Express',
    classicName: 'Subvención',
    description: 'Coloca un SOC en cualquier nodo del mapa sin gastar carta ni acción.',
  },
  predictive_analysis: {
    type: 'predictive_analysis',
    name: 'Análisis Predictivo',
    classicName: 'Pronóstico',
    description: 'Mira las 6 cartas superiores del mazo de infección y reordénalas.',
  },
  forensic_isolation: {
    type: 'forensic_isolation',
    name: 'Aislamiento Forense',
    classicName: 'Población Resiliente',
    description: 'Retira definitivamente 1 carta del descarte de infección del juego.',
  },
};

export const MAP_WIDTH = 1200;
export const MAP_HEIGHT = 640;

// Transpacific wrap-around edges rendered exiting left/right borders
export const TRANSPACIFIC_PAIRS: Array<[CityId, CityId]> = [
  ['san_francisco', 'tokyo'],
  ['san_francisco', 'manila'],
  ['los_angeles', 'sydney'],
];

const RAW_CITIES: CityDef[] = [
  // ======================== BLUE (12) — Ransomware ========================
  {
    id: 'san_francisco',
    name: 'San Francisco',
    shortName: 'S. Francisco',
    color: 'blue',
    x: 112,
    y: 230,
    labelOffset: { dx: 0, dy: -20, anchor: 'middle' },
    neighbors: ['chicago', 'los_angeles', 'tokyo', 'manila'],
  },
  {
    id: 'chicago',
    name: 'Chicago',
    shortName: 'Chicago',
    color: 'blue',
    x: 205,
    y: 192,
    labelOffset: { dx: 0, dy: -19, anchor: 'middle' },
    neighbors: ['san_francisco', 'los_angeles', 'mexico_city', 'atlanta', 'montreal'],
  },
  {
    id: 'atlanta',
    name: 'Atlanta',
    shortName: 'Atlanta',
    color: 'blue',
    x: 236,
    y: 262,
    labelOffset: { dx: -15, dy: 10, anchor: 'end' },
    neighbors: ['chicago', 'washington', 'miami'],
  },
  {
    id: 'montreal',
    name: 'Montreal',
    shortName: 'Montreal',
    color: 'blue',
    x: 286,
    y: 162,
    labelOffset: { dx: 0, dy: -18, anchor: 'middle' },
    neighbors: ['chicago', 'new_york', 'washington'],
  },
  {
    id: 'new_york',
    name: 'Nueva York',
    shortName: 'Nueva York',
    color: 'blue',
    x: 344,
    y: 208,
    labelOffset: { dx: 14, dy: -14, anchor: 'start' },
    neighbors: ['montreal', 'washington', 'london', 'madrid'],
  },
  {
    id: 'washington',
    name: 'Washington',
    shortName: 'Washington',
    color: 'blue',
    x: 312,
    y: 256,
    labelOffset: { dx: 14, dy: 14, anchor: 'start' },
    neighbors: ['atlanta', 'montreal', 'new_york', 'miami'],
  },
  {
    id: 'london',
    name: 'Londres',
    shortName: 'Londres',
    color: 'blue',
    x: 526,
    y: 164,
    labelOffset: { dx: -10, dy: -17, anchor: 'end' },
    neighbors: ['new_york', 'madrid', 'paris', 'essen'],
  },
  {
    id: 'madrid',
    name: 'Madrid',
    shortName: 'Madrid',
    color: 'blue',
    x: 506,
    y: 244,
    labelOffset: { dx: -15, dy: 4, anchor: 'end' },
    neighbors: ['new_york', 'london', 'paris', 'algiers', 'sao_paulo'],
  },
  {
    id: 'paris',
    name: 'París',
    shortName: 'París',
    color: 'blue',
    x: 580,
    y: 202,
    labelOffset: { dx: 0, dy: -18, anchor: 'middle' },
    neighbors: ['london', 'madrid', 'algiers', 'milan', 'essen'],
  },
  {
    id: 'essen',
    name: 'Essen',
    shortName: 'Essen',
    color: 'blue',
    x: 626,
    y: 146,
    labelOffset: { dx: 0, dy: -18, anchor: 'middle' },
    neighbors: ['london', 'paris', 'milan', 'st_petersburg'],
  },
  {
    id: 'milan',
    name: 'Milán',
    shortName: 'Milán',
    color: 'blue',
    x: 644,
    y: 214,
    labelOffset: { dx: 14, dy: -10, anchor: 'start' },
    neighbors: ['essen', 'paris', 'istanbul'],
  },
  {
    id: 'st_petersburg',
    name: 'San Petersburgo',
    shortName: 'S. Petersburgo',
    color: 'blue',
    x: 720,
    y: 126,
    labelOffset: { dx: 0, dy: -18, anchor: 'middle' },
    neighbors: ['essen', 'istanbul', 'moscow'],
  },

  // ======================== YELLOW (12) — Gusano / Worm ========================
  {
    id: 'los_angeles',
    name: 'Los Ángeles',
    shortName: 'Los Ángeles',
    color: 'yellow',
    x: 132,
    y: 304,
    labelOffset: { dx: -14, dy: 16, anchor: 'end' },
    neighbors: ['san_francisco', 'chicago', 'mexico_city', 'sydney'],
  },
  {
    id: 'mexico_city',
    name: 'Ciudad de México',
    shortName: 'C. de México',
    color: 'yellow',
    x: 208,
    y: 356,
    labelOffset: { dx: -14, dy: 14, anchor: 'end' },
    neighbors: ['los_angeles', 'chicago', 'miami', 'bogota', 'lima'],
  },
  {
    id: 'miami',
    name: 'Miami',
    shortName: 'Miami',
    color: 'yellow',
    x: 294,
    y: 332,
    labelOffset: { dx: 15, dy: 4, anchor: 'start' },
    neighbors: ['atlanta', 'washington', 'mexico_city', 'bogota'],
  },
  {
    id: 'bogota',
    name: 'Bogotá',
    shortName: 'Bogotá',
    color: 'yellow',
    x: 296,
    y: 416,
    labelOffset: { dx: 14, dy: -10, anchor: 'start' },
    neighbors: ['miami', 'mexico_city', 'lima', 'buenos_aires', 'sao_paulo'],
  },
  {
    id: 'lima',
    name: 'Lima',
    shortName: 'Lima',
    color: 'yellow',
    x: 256,
    y: 486,
    labelOffset: { dx: -15, dy: 4, anchor: 'end' },
    neighbors: ['mexico_city', 'bogota', 'santiago'],
  },
  {
    id: 'santiago',
    name: 'Santiago',
    shortName: 'Santiago',
    color: 'yellow',
    x: 274,
    y: 572,
    labelOffset: { dx: -15, dy: 5, anchor: 'end' },
    neighbors: ['lima'],
  },
  {
    id: 'buenos_aires',
    name: 'Buenos Aires',
    shortName: 'Buenos Aires',
    color: 'yellow',
    x: 362,
    y: 554,
    labelOffset: { dx: 15, dy: 8, anchor: 'start' },
    neighbors: ['bogota', 'sao_paulo'],
  },
  {
    id: 'sao_paulo',
    name: 'São Paulo',
    shortName: 'São Paulo',
    color: 'yellow',
    x: 414,
    y: 488,
    labelOffset: { dx: 15, dy: 12, anchor: 'start' },
    neighbors: ['bogota', 'buenos_aires', 'madrid', 'lagos'],
  },
  {
    id: 'lagos',
    name: 'Lagos',
    shortName: 'Lagos',
    color: 'yellow',
    x: 562,
    y: 408,
    labelOffset: { dx: -15, dy: 4, anchor: 'end' },
    neighbors: ['sao_paulo', 'kinshasa', 'khartoum'],
  },
  {
    id: 'kinshasa',
    name: 'Kinsasa',
    shortName: 'Kinsasa',
    color: 'yellow',
    x: 626,
    y: 468,
    labelOffset: { dx: -15, dy: 10, anchor: 'end' },
    neighbors: ['lagos', 'khartoum', 'johannesburg'],
  },
  {
    id: 'johannesburg',
    name: 'Johannesburgo',
    shortName: 'Johannesburgo',
    color: 'yellow',
    x: 676,
    y: 552,
    labelOffset: { dx: 15, dy: 6, anchor: 'start' },
    neighbors: ['kinshasa', 'khartoum'],
  },
  {
    id: 'khartoum',
    name: 'Jartum',
    shortName: 'Jartum',
    color: 'yellow',
    x: 696,
    y: 392,
    labelOffset: { dx: 15, dy: 6, anchor: 'start' },
    neighbors: ['cairo', 'lagos', 'kinshasa', 'johannesburg'],
  },

  // ======================== BLACK (12) — APT / Spyware ========================
  {
    id: 'algiers',
    name: 'Argel',
    shortName: 'Argel',
    color: 'black',
    x: 572,
    y: 292,
    labelOffset: { dx: -15, dy: 10, anchor: 'end' },
    neighbors: ['madrid', 'paris', 'istanbul', 'cairo'],
  },
  {
    id: 'cairo',
    name: 'El Cairo',
    shortName: 'El Cairo',
    color: 'black',
    x: 674,
    y: 312,
    labelOffset: { dx: 0, dy: 24, anchor: 'middle' },
    neighbors: ['algiers', 'istanbul', 'baghdad', 'riyadh', 'khartoum'],
  },
  {
    id: 'istanbul',
    name: 'Estambul',
    shortName: 'Estambul',
    color: 'black',
    x: 702,
    y: 242,
    labelOffset: { dx: -4, dy: -18, anchor: 'middle' },
    neighbors: ['milan', 'st_petersburg', 'moscow', 'baghdad', 'cairo', 'algiers'],
  },
  {
    id: 'moscow',
    name: 'Moscú',
    shortName: 'Moscú',
    color: 'black',
    x: 784,
    y: 172,
    labelOffset: { dx: 14, dy: -12, anchor: 'start' },
    neighbors: ['st_petersburg', 'istanbul', 'tehran'],
  },
  {
    id: 'tehran',
    name: 'Teherán',
    shortName: 'Teherán',
    color: 'black',
    x: 822,
    y: 246,
    labelOffset: { dx: 12, dy: -14, anchor: 'start' },
    neighbors: ['moscow', 'baghdad', 'karachi', 'delhi'],
  },
  {
    id: 'baghdad',
    name: 'Bagdad',
    shortName: 'Bagdad',
    color: 'black',
    x: 758,
    y: 294,
    labelOffset: { dx: 0, dy: -18, anchor: 'middle' },
    neighbors: ['istanbul', 'tehran', 'karachi', 'riyadh', 'cairo'],
  },
  {
    id: 'riyadh',
    name: 'Riad',
    shortName: 'Riad',
    color: 'black',
    x: 768,
    y: 368,
    labelOffset: { dx: 0, dy: 24, anchor: 'middle' },
    neighbors: ['cairo', 'baghdad', 'karachi'],
  },
  {
    id: 'karachi',
    name: 'Karachi',
    shortName: 'Karachi',
    color: 'black',
    x: 846,
    y: 326,
    labelOffset: { dx: 0, dy: 24, anchor: 'middle' },
    neighbors: ['tehran', 'baghdad', 'riyadh', 'mumbai', 'delhi'],
  },
  {
    id: 'delhi',
    name: 'Delhi',
    shortName: 'Delhi',
    color: 'black',
    x: 904,
    y: 288,
    labelOffset: { dx: 0, dy: -18, anchor: 'middle' },
    neighbors: ['tehran', 'karachi', 'mumbai', 'chennai', 'kolkata'],
  },
  {
    id: 'mumbai',
    name: 'Bombay',
    shortName: 'Bombay',
    color: 'black',
    x: 874,
    y: 382,
    labelOffset: { dx: -15, dy: 8, anchor: 'end' },
    neighbors: ['karachi', 'delhi', 'chennai'],
  },
  {
    id: 'chennai',
    name: 'Chennai',
    shortName: 'Chennai',
    color: 'black',
    x: 924,
    y: 424,
    labelOffset: { dx: 0, dy: 24, anchor: 'middle' },
    neighbors: ['mumbai', 'delhi', 'kolkata', 'bangkok', 'jakarta'],
  },
  {
    id: 'kolkata',
    name: 'Calcuta',
    shortName: 'Calcuta',
    color: 'black',
    x: 958,
    y: 326,
    labelOffset: { dx: 0, dy: -18, anchor: 'middle' },
    neighbors: ['delhi', 'chennai', 'bangkok', 'hong_kong'],
  },

  // ======================== RED (12) — Botnet DDoS ========================
  {
    id: 'beijing',
    name: 'Pekín',
    shortName: 'Pekín',
    color: 'red',
    x: 1002,
    y: 196,
    labelOffset: { dx: -12, dy: -14, anchor: 'end' },
    neighbors: ['seoul', 'shanghai'],
  },
  {
    id: 'seoul',
    name: 'Seúl',
    shortName: 'Seúl',
    color: 'red',
    x: 1068,
    y: 196,
    labelOffset: { dx: 0, dy: -18, anchor: 'middle' },
    neighbors: ['beijing', 'shanghai', 'tokyo'],
  },
  {
    id: 'tokyo',
    name: 'Tokio',
    shortName: 'Tokio',
    color: 'red',
    x: 1128,
    y: 230,
    labelOffset: { dx: 0, dy: -20, anchor: 'middle' },
    neighbors: ['seoul', 'shanghai', 'osaka', 'san_francisco'],
  },
  {
    id: 'shanghai',
    name: 'Shanghái',
    shortName: 'Shanghái',
    color: 'red',
    x: 1020,
    y: 268,
    labelOffset: { dx: -14, dy: -8, anchor: 'end' },
    neighbors: ['beijing', 'seoul', 'tokyo', 'taipei', 'hong_kong'],
  },
  {
    id: 'hong_kong',
    name: 'Hong Kong',
    shortName: 'Hong Kong',
    color: 'red',
    x: 1018,
    y: 344,
    labelOffset: { dx: 12, dy: 20, anchor: 'start' },
    neighbors: ['kolkata', 'bangkok', 'ho_chi_minh', 'manila', 'taipei', 'shanghai'],
  },
  {
    id: 'taipei',
    name: 'Taipéi',
    shortName: 'Taipéi',
    color: 'red',
    x: 1084,
    y: 324,
    labelOffset: { dx: -12, dy: 16, anchor: 'end' },
    neighbors: ['shanghai', 'osaka', 'manila', 'hong_kong'],
  },
  {
    id: 'osaka',
    name: 'Osaka',
    shortName: 'Osaka',
    color: 'red',
    x: 1138,
    y: 288,
    labelOffset: { dx: -12, dy: 4, anchor: 'end' },
    neighbors: ['tokyo', 'taipei'],
  },
  {
    id: 'bangkok',
    name: 'Bangkok',
    shortName: 'Bangkok',
    color: 'red',
    x: 984,
    y: 396,
    labelOffset: { dx: -10, dy: 20, anchor: 'end' },
    neighbors: ['kolkata', 'chennai', 'jakarta', 'ho_chi_minh', 'hong_kong'],
  },
  {
    id: 'jakarta',
    name: 'Yakarta',
    shortName: 'Yakarta',
    color: 'red',
    x: 994,
    y: 486,
    labelOffset: { dx: -15, dy: 12, anchor: 'end' },
    neighbors: ['chennai', 'bangkok', 'ho_chi_minh', 'sydney'],
  },
  {
    id: 'ho_chi_minh',
    name: 'Ho Chi Minh',
    shortName: 'Ho Chi Minh',
    color: 'red',
    x: 1044,
    y: 438,
    labelOffset: { dx: 14, dy: 14, anchor: 'start' },
    neighbors: ['jakarta', 'bangkok', 'hong_kong', 'manila'],
  },
  {
    id: 'manila',
    name: 'Manila',
    shortName: 'Manila',
    color: 'red',
    x: 1118,
    y: 404,
    labelOffset: { dx: 0, dy: -19, anchor: 'middle' },
    neighbors: ['ho_chi_minh', 'hong_kong', 'taipei', 'san_francisco', 'sydney'],
  },
  {
    id: 'sydney',
    name: 'Sídney',
    shortName: 'Sídney',
    color: 'red',
    x: 1116,
    y: 548,
    labelOffset: { dx: -14, dy: 20, anchor: 'end' },
    neighbors: ['jakarta', 'manila', 'los_angeles'],
  },
];

// Normalize adjacency to guarantee strict symmetry
const cityLookup: Record<CityId, CityDef> = {};
for (const c of RAW_CITIES) {
  cityLookup[c.id] = { ...c, neighbors: [...new Set(c.neighbors)] };
}
for (const c of RAW_CITIES) {
  for (const n of c.neighbors) {
    if (cityLookup[n] && !cityLookup[n].neighbors.includes(c.id)) {
      cityLookup[n].neighbors.push(c.id);
    }
  }
}

export const CITIES: CityDef[] = Object.values(cityLookup);
export const CITY_MAP: Record<CityId, CityDef> = cityLookup;

// Deduplicated list of regular (non-transpacific) edges for rendering
export const REGULAR_EDGES: Array<[CityId, CityId]> = [];
const seenEdge = new Set<string>();
const transpacificSet = new Set(TRANSPACIFIC_PAIRS.map(([a, b]) => [a, b].sort().join('|')));

for (const c of CITIES) {
  for (const n of c.neighbors) {
    const key = [c.id, n].sort().join('|');
    if (seenEdge.has(key) || transpacificSet.has(key)) continue;
    seenEdge.add(key);
    REGULAR_EDGES.push([c.id, n]);
  }
}

// Subtle stylized world landmass SVG paths calibrated to our 1200x640 city positions
export const WORLD_LANDMASS_PATHS: string[] = [
  // North America + Central America + Greenland
  'M 58 148 L 106 96 L 198 76 L 310 88 L 372 134 L 352 192 L 326 244 L 308 310 L 284 342 L 244 316 L 236 346 L 266 384 L 246 402 L 198 378 L 154 336 L 116 300 L 94 238 L 76 196 Z',
  'M 342 46 L 434 32 L 456 68 L 398 102 L 348 82 Z',
  // South America
  'M 262 396 L 336 392 L 408 430 L 444 484 L 418 544 L 356 604 L 298 616 L 258 584 L 246 498 L 240 434 Z',
  // Europe (incl. UK & Scandinavia)
  'M 498 144 L 538 140 L 542 178 L 502 184 Z',
  'M 488 214 L 566 178 L 620 120 L 664 82 L 732 82 L 766 112 L 806 168 L 738 228 L 686 248 L 628 242 L 562 256 L 494 260 Z',
  // Africa
  'M 526 278 L 614 274 L 688 298 L 728 344 L 748 410 L 720 502 L 684 574 L 642 568 L 604 494 L 568 434 L 522 384 L 516 322 Z',
  // Madagascar
  'M 754 508 L 774 504 L 768 552 L 748 546 Z',
  // Asia (Middle East, Russia, India, SE Asia, China, Korea)
  'M 738 112 L 866 86 L 1034 94 L 1144 138 L 1124 202 L 1084 224 L 1068 298 L 1044 352 L 1060 444 L 1018 464 L 976 436 L 948 394 L 926 446 L 886 436 L 856 382 L 806 392 L 758 400 L 720 330 L 732 250 L 764 188 Z',
  // Japan
  'M 1118 206 L 1142 204 L 1152 260 L 1134 300 L 1116 286 L 1120 242 Z',
  // Taiwan & Philippines
  'M 1076 314 L 1094 316 L 1092 342 L 1076 338 Z',
  'M 1106 376 L 1134 378 L 1142 432 L 1112 434 Z',
  // Indonesia
  'M 962 470 L 1018 476 L 1056 498 L 1018 506 L 958 486 Z',
  // Australia & New Zealand
  'M 1022 522 L 1118 508 L 1146 558 L 1102 598 L 1028 588 L 1004 552 Z',
  'M 1168 576 L 1184 574 L 1180 606 L 1164 602 Z',
];
