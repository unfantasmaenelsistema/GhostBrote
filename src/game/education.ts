import { CityId, Difficulty, GameState, RoleId, ThreatColor } from './types';

export type ScenarioId = 'random' | 'wannacry' | 'mirai' | 'notpetya' | 'solarwinds';

export interface MitreIntel {
  color: ThreatColor;
  title: string;
  vector: string;
  mitreTechniques: Array<{ id: string; name: string }>;
  nistPhase: string;
  symptoms: string[];
  mitigations: string[];
  realWorldExample: string;
}

export interface QuizQuestion {
  id: string;
  color: ThreatColor;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface HistoricalScenario {
  id: ScenarioId;
  name: string;
  year: string;
  primaryColor: ThreatColor;
  recommendedDifficulty: Difficulty;
  recommendedRoles: RoleId[];
  shortSummary: string;
  realResponseComparison: string;
  // Exact Pandemic setup: 3x3 cubes, 3x2 cubes, 3x1 cubes (total 18)
  initialInfection: Array<{ cityId: CityId; cubes: 1 | 2 | 3 }>;
}

export interface TutorialStep {
  title: string;
  body: string;
  tip: string;
}

export const THREAT_INTEL: Record<ThreatColor, MitreIntel> = {
  blue: {
    color: 'blue',
    title: 'Ransomware — Cifrado Extorsivo',
    vector: 'Correo de phishing, credenciales RDP comprometidas o exploits sin parchear (p. ej. EternalBlue).',
    mitreTechniques: [
      { id: 'T1486', name: 'Data Encrypted for Impact' },
      { id: 'T1490', name: 'Inhibit System Recovery' },
      { id: 'T1190', name: 'Exploit Public-Facing App' },
    ],
    nistPhase: 'Proteger y Recuperar',
    symptoms: [
      'Picos anómalos de I/O en disco y renombrado masivo de extensiones.',
      'Borrado de instantáneas (Volume Shadow Copies) y desactivación de EDR.',
      'Tráfico lateral SMB/WinRM inusual entre estaciones y servidores.',
    ],
    mitigations: [
      'Copias de seguridad inmutables y offline (regla 3-2-1).',
      'Microsegmentación de red para frenar el movimiento lateral.',
      'Autenticación multifactor (MFA) y parcheo rápido de servicios expuestos.',
    ],
    realWorldExample: 'WannaCry (2017) cifró más de 200.000 equipos en 150 países en pocas horas.',
  },
  yellow: {
    color: 'yellow',
    title: 'Gusano / Worm — Propagación Autónoma',
    vector: 'Explotación automática de vulnerabilidades en red sin intervención del usuario.',
    mitreTechniques: [
      { id: 'T1210', name: 'Exploitation of Remote Services' },
      { id: 'T1046', name: 'Network Service Discovery' },
      { id: 'T1570', name: 'Lateral Tool Transfer' },
    ],
    nistPhase: 'Detectar y Contener',
    symptoms: [
      'Escaneos masivos de puertos internos (445, 1433, 22) desde un host infectado.',
      'Saturación repentina del ancho de banda LAN/WAN entre sedes.',
      'Creación repetitiva de procesos o tareas programadas idénticas.',
    ],
    mitigations: [
      'Cerrar puertos críticos en el perímetro y aplicar ACL internas.',
      'Cuarentena automatizada de endpoints (NAC / EDR) ante escaneos.',
      'Gestión de parches de emergencia y arquitectura Zero Trust.',
    ],
    realWorldExample: 'Conficker y SQL Slammer saturaron enlaces globales en cuestión de minutos.',
  },
  black: {
    color: 'black',
    title: 'APT / Spyware — Amenaza Persistente',
    vector: 'Campañas dirigidas, spear-phishing y compromiso de la cadena de suministro (supply chain).',
    mitreTechniques: [
      { id: 'T1071', name: 'Application Layer Protocol' },
      { id: 'T1055', name: 'Process Injection' },
      { id: 'T1003', name: 'OS Credential Dumping' },
    ],
    nistPhase: 'Identificar y Responder',
    symptoms: [
      'Beaconing periódico y sigiloso hacia dominios recién registrados.',
      'Exfiltración lenta de datos en horarios no laborales.',
      'Uso legítimo de herramientas del sistema (Living off the Land).',
    ],
    mitigations: [
      'Threat Hunting proactivo y análisis de comportamiento (UEBA).',
      'Rotación estricta de credenciales privilegiadas (PAM).',
      'Verificación criptográfica de actualizaciones de terceros (SBOM).',
    ],
    realWorldExample: 'SolarWinds (2020) permaneció oculto meses dentro de una actualización firmada.',
  },
  red: {
    color: 'red',
    title: 'Botnet DDoS — Denegación Distribuida',
    vector: 'Dispositivos IoT con contraseñas por defecto secuestrados para generar tráfico masivo.',
    mitreTechniques: [
      { id: 'T1498', name: 'Network Denial of Service' },
      { id: 'T1583.005', name: 'Botnet Infrastructure' },
      { id: 'T1110', name: 'Brute Force' },
    ],
    nistPhase: 'Proteger y Responder',
    symptoms: [
      'Agotamiento simultáneo de ancho de banda, sockets o CPU en APIs públicas.',
      'Peticiones HTTP/DNS repetitivas desde miles de IP residenciales o IoT.',
      'Aumento brusco de latencia y errores 503/504.',
    ],
    mitigations: [
      'Filtrado Anycast, scrubbing centers y limitación de tasa (rate limiting).',
      'Cambiar credenciales por defecto y aislar redes IoT en VLAN dedicadas.',
      'WAF, cachés CDN y planes de continuidad de servicio.',
    ],
    realWorldExample: 'Mirai (2016) alcanzó más de 1 Tbps usando cámaras y routers domésticos.',
  },
};

export const QUIZ_BANK: QuizQuestion[] = [
  // BLUE — Ransomware
  {
    id: 'q_blue_1',
    color: 'blue',
    question: '¿Qué control técnico garantiza la recuperación tras un ataque de ransomware sin pagar rescate?',
    options: [
      'Copias de seguridad inmutables y aisladas (offline)',
      'Desactivar el registro de eventos del sistema',
      'Duplicar el ancho de banda de salida',
    ],
    correctIndex: 0,
    explanation: 'El ransomware suele borrar backups en línea; las copias inmutables/offline (regla 3-2-1) permiten restaurar sistemas limpios.',
  },
  {
    id: 'q_blue_2',
    color: 'blue',
    question: 'Un equipo empieza a cifrar archivos en una red plana sin VLAN. ¿Qué medida frena antes el contagio lateral?',
    options: [
      'Aislar el host y microsegmentar el acceso SMB',
      'Reiniciar el servidor DNS público',
      'Cambiar únicamente el fondo de escritorio',
    ],
    correctIndex: 0,
    explanation: 'La contención inmediata del host y la microsegmentación cortan el movimiento lateral hacia servidores críticos.',
  },
  // YELLOW — Worm
  {
    id: 'q_yellow_1',
    color: 'yellow',
    question: '¿Qué distingue principalmente a un gusano (worm) frente a un virus clásico?',
    options: [
      'Se propaga de forma autónoma por red sin necesitar que el usuario ejecute un archivo',
      'Solo afecta a dispositivos apagados',
      'Requiere siempre un pago previo en criptomonedas',
    ],
    correctIndex: 0,
    explanation: 'El gusano escanea y explota vulnerabilidades remotas automáticamente, como ocurre con los brotes en cadena del juego.',
  },
  {
    id: 'q_yellow_2',
    color: 'yellow',
    question: 'Si detectas escaneos internos rápidos en el puerto TCP 445 (SMB), ¿cuál es la acción prioritaria de contención?',
    options: [
      'Poner en cuarentena los segmentos afectados y aplicar el parche de emergencia',
      'Abrir el puerto 445 al exterior para depurar',
      'Esperar al mantenimiento mensual estándar',
    ],
    correctIndex: 0,
    explanation: 'La cuarentena inmediata evita que el gusano sature nodos vecinos mientras se despliega el parche.',
  },
  // BLACK — APT
  {
    id: 'q_black_1',
    color: 'black',
    question: '¿Por qué las APT suelen pasar desapercibidas durante meses dentro de una organización?',
    options: [
      'Usan técnicas sigilosas y herramientas legítimas del sistema (Living off the Land)',
      'Generan siempre picos inmediatos del 100% de CPU',
      'Solo operan sin conexión a red',
    ],
    correctIndex: 0,
    explanation: 'Las APT priorizan persistencia y exfiltración discreta camuflándose con procesos legítimos y credenciales válidas.',
  },
  {
    id: 'q_black_2',
    color: 'black',
    question: 'Tras un compromiso de supply chain en una actualización firmada, ¿qué práctica ayuda a reducir el impacto futuro?',
    options: [
      'Verificación de integridad (SBOM), mínimo privilegio y threat hunting continuo',
      'Permitir acceso de administrador global a todos los proveedores',
      'Eliminar la monitorización de DNS saliente',
    ],
    correctIndex: 0,
    explanation: 'Combinar control de cadena de suministro (SBOM), privilegios mínimos y caza de amenazas acelera la detección.',
  },
  // RED — Botnet DDoS
  {
    id: 'q_red_1',
    color: 'red',
    question: '¿Cuál es la causa más frecuente que permite reclutar dispositivos IoT en una botnet como Mirai?',
    options: [
      'Credenciales por defecto y puertos de administración expuestos a Internet',
      'Uso de cables Ethernet cortos',
      'Pantallas con brillo elevado',
    ],
    correctIndex: 0,
    explanation: 'La mayoría de botnets IoT automatizan pruebas de usuarios/contraseñas por defecto sobre Telnet o SSH expuestos.',
  },
  {
    id: 'q_red_2',
    color: 'red',
    question: '¿Qué combinación mitiga con mayor eficacia un ataque DDoS volumétrico contra una API crítica?',
    options: [
      'Red Anycast / scrubbing center, caché CDN y rate limiting',
      'Aumentar el tamaño de las contraseñas en un carácter',
      'Desactivar los certificados TLS',
    ],
    correctIndex: 0,
    explanation: 'La mitigación distribuida absorbe el tráfico anómalo antes de que alcance la infraestructura de origen.',
  },
];

export const HISTORICAL_SCENARIOS: HistoricalScenario[] = [
  {
    id: 'random',
    name: 'Partida Estándar (Aleatoria)',
    year: 'Global',
    primaryColor: 'blue',
    recommendedDifficulty: 'standard',
    recommendedRoles: ['patch_analyst', 'csirt', 'network_architect', 'quarantine'],
    shortSummary: 'Distribución aleatoria oficial de Pandemic con las 4 amenazas activas.',
    realResponseComparison: 'La coordinación temprana de roles, la compartición de inteligencia en SOC y la gestión de brotes determinan el éxito global.',
    initialInfection: [],
  },
  {
    id: 'wannacry',
    name: 'Operación WannaCry',
    year: '2017',
    primaryColor: 'blue',
    recommendedDifficulty: 'veteran',
    recommendedRoles: ['patch_analyst', 'csirt', 'quarantine', 'network_architect'],
    shortSummary: 'Ransomware propagándose por SMB (EternalBlue) en Europa y Norteamérica.',
    realResponseComparison: 'En el incidente real de mayo de 2017, un kill-switch accidental frenó temporalmente el gusano mientras hospitales y empresas desplegaban el parche MS17-010 y restauraban copias offline.',
    initialInfection: [
      { cityId: 'london', cubes: 3 },
      { cityId: 'madrid', cubes: 3 },
      { cityId: 'moscow', cubes: 3 },
      { cityId: 'paris', cubes: 2 },
      { cityId: 'essen', cubes: 2 },
      { cityId: 'washington', cubes: 2 },
      { cityId: 'chicago', cubes: 1 },
      { cityId: 'st_petersburg', cubes: 1 },
      { cityId: 'sao_paulo', cubes: 1 },
    ],
  },
  {
    id: 'mirai',
    name: 'Oleada Mirai',
    year: '2016',
    primaryColor: 'red',
    recommendedDifficulty: 'standard',
    recommendedRoles: ['csirt', 'quarantine', 'soc_coordinator', 'patch_analyst'],
    shortSummary: 'Botnet IoT coordinando ataques DDoS masivos desde Asia-Pacífico y EE. UU.',
    realResponseComparison: 'En 2016, Mirai tumbó grandes servicios DNS en EE. UU. usando cientos de miles de cámaras IoT. La respuesta real combinó mitigación DDoS Anycast, filtrado de ISP y rotación de credenciales.',
    initialInfection: [
      { cityId: 'tokyo', cubes: 3 },
      { cityId: 'shanghai', cubes: 3 },
      { cityId: 'hong_kong', cubes: 3 },
      { cityId: 'seoul', cubes: 2 },
      { cityId: 'manila', cubes: 2 },
      { cityId: 'new_york', cubes: 2 },
      { cityId: 'san_francisco', cubes: 1 },
      { cityId: 'sydney', cubes: 1 },
      { cityId: 'bangkok', cubes: 1 },
    ],
  },
  {
    id: 'notpetya',
    name: 'Crisis NotPetya',
    year: '2017',
    primaryColor: 'yellow',
    recommendedDifficulty: 'nightmare',
    recommendedRoles: ['quarantine', 'network_architect', 'patch_analyst', 'threat_researcher'],
    shortSummary: 'Gusano destructivo propagándose por logística y puertos internacionales.',
    realResponseComparison: 'NotPetya demostró el peligro de no segmentar redes corporativas: empresas multinacionales tuvieron que reconstruir sus dominios desde cero a partir de un controlador aislado.',
    initialInfection: [
      { cityId: 'st_petersburg', cubes: 3 },
      { cityId: 'lagos', cubes: 3 },
      { cityId: 'buenos_aires', cubes: 3 },
      { cityId: 'bogota', cubes: 2 },
      { cityId: 'sao_paulo', cubes: 2 },
      { cityId: 'mumbai', cubes: 2 },
      { cityId: 'miami', cubes: 1 },
      { cityId: 'khartoum', cubes: 1 },
      { cityId: 'jakarta', cubes: 1 },
    ],
  },
  {
    id: 'solarwinds',
    name: 'Sombra SolarWinds',
    year: '2020',
    primaryColor: 'black',
    recommendedDifficulty: 'veteran',
    recommendedRoles: ['threat_researcher', 'patch_analyst', 'soc_coordinator', 'network_architect'],
    shortSummary: 'APT sigilosa filtrada mediante una actualización firmada en Oriente Medio y Europa.',
    realResponseComparison: 'La investigación real requirió caza proactiva de amenazas durante meses, aislamiento de certificados comprometidos y transparencia compartida entre equipos SOC de distintos países.',
    initialInfection: [
      { cityId: 'istanbul', cubes: 3 },
      { cityId: 'tehran', cubes: 3 },
      { cityId: 'baghdad', cubes: 3 },
      { cityId: 'cairo', cubes: 2 },
      { cityId: 'riyadh', cubes: 2 },
      { cityId: 'delhi', cubes: 2 },
      { cityId: 'algiers', cubes: 1 },
      { cityId: 'karachi', cubes: 1 },
      { cityId: 'washington', cubes: 1 },
    ],
  },
];

export const SCENARIO_MAP: Record<ScenarioId, HistoricalScenario> = Object.fromEntries(
  HISTORICAL_SCENARIOS.map((s) => [s.id, s])
) as Record<ScenarioId, HistoricalScenario>;

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    title: '1/5 · Objetivo y tablero SOC',
    body: 'Para ganar debes desarrollar los 4 Parches (Azul, Amarillo, Negro y Rojo). Si los Brotes llegan a 8/8, se agota una reserva de 24 cubos o se acaba el Mazo de Jugador, la red colapsa.',
    tip: 'Haz clic en cualquiera de las 4 tarjetas de amenaza (arriba) para leer su ficha MITRE ATT&CK / NIST.',
  },
  {
    title: '2/5 · Fase 1: 4 Acciones',
    body: 'Haz clic en un nodo iluminado conectado por línea (o por borde transpacífico) para desplazarte. En el panel derecho dispones de acciones para Mitigar, Construir SOC, Enlace SOC y Desarrollar Parche.',
    tip: 'Prioriza las ciudades con 3 cubos: un solo cubo extra ahí desata un brote en cadena.',
  },
  {
    title: '3/5 · Cooperación y Parches',
    body: 'Los Parches se crean en un SOC descartando 5 cartas del mismo color (4 si eres Analista de Parches). Comparte inteligencia estando en el mismo nodo para completar colecciones antes.',
    tip: 'Puedes activar el reto técnico opcional al parchear para ganar +1 acción extra.',
  },
  {
    title: '4/5 · Zero-Day Crítico y Eventos',
    body: 'Al final de tu turno robas 2 cartas. Si aparece un Zero-Day, sube la velocidad, infecta la carta inferior con 3 cubos y baraja el descarte encima del mazo.',
    tip: 'Las cartas doradas de Evento se juegan en cualquier momento sin gastar acción.',
  },
  {
    title: '5/5 · Mapa de calor probabilístico',
    body: 'Activa el botón "Mapa de calor" en la barra superior para ver la probabilidad real de que cada ciudad salga en la próxima propagación tras un Zero-Day.',
    tip: 'Úsalo para decidir dónde situar al Especialista en Cuarentena o qué carta eliminar con Aislamiento Forense.',
  },
];

export function pickQuizForColor(color: ThreatColor, seed: number): QuizQuestion {
  const pool = QUIZ_BANK.filter((q) => q.color === color);
  return pool[Math.abs(seed) % pool.length];
}

export function generatePostMortemTips(state: GameState): string[] {
  const tips: string[] = [];
  if (state.stats.outbreaksTotal >= 4) {
    tips.push('Se produjeron varios brotes en cadena: prioriza limpiar nodos con 3 cubos antes de perseguir ciudades con 1 solo cubo.');
  } else {
    tips.push('Excelente control de contención: mantuviste los brotes bajo control durante la operación.');
  }
  if (state.stats.socsBuilt <= 1) {
    tips.push('Solo se utilizó el SOC inicial de Atlanta. Construir 2–3 SOC adicionales en Europa y Asia acelera los desplazamientos y la creación de parches.');
  }
  if (state.stats.eventsPlayed === 0) {
    tips.push('Recuerda que las cartas de Evento no gastan acción y pueden salvar un turno crítico (p. ej. Aislamiento Forense antes del Paso 3 de un Zero-Day).');
  }
  if (state.stats.quizTotal > 0 && state.stats.quizCorrect === state.stats.quizTotal) {
    tips.push('Dominio técnico sobresaliente: acertaste todos los desafíos de respuesta a incidentes.');
  } else if (state.stats.quizTotal > 0 && state.stats.quizCorrect < state.stats.quizTotal) {
    tips.push('Revisa las fichas tácticas MITRE ATT&CK / NIST de las amenazas para reforzar las contramedidas de cada vector.');
  }
  if (tips.length < 3) {
    tips.push('Combina las habilidades asimétricas del equipo: el Especialista en Cuarentena protege hasta 6 nodos clave a la vez y el Analista solo necesita 4 cartas para parchear.');
  }
  return tips.slice(0, 3);
}
