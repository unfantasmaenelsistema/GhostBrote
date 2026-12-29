import type { NodeId, ScenarioId, Threat } from './types';

export interface Scenario {
  name: string;
  year: string;
  threat: Threat | null;
  summary: string;
  lesson: string;
  /** Nueve ciudades: tres con 3 focos, tres con 2 y tres con 1. Vacío: al azar */
  start: NodeId[];
}

export const SCENARIOS: Record<ScenarioId, Scenario> = {
  random: { name: 'Al azar', year: '', threat: null, summary: 'Nueve ciudades distintas en cada partida.', lesson: '', start: [] },
  mirai: {
    name: 'Mirai', year: '2016', threat: 'botnet',
    summary: 'Cámaras y routers con la clave de fábrica acabaron en una botnet. En octubre, un ataque contra el proveedor de DNS Dyn dejó sin acceso a webs muy conocidas, sobre todo en Estados Unidos.',
    lesson: 'Mirai no necesitó ningún día cero: probaba una lista corta de usuarios y claves de fábrica. Cambiarlas y no exponer la administración a Internet lo habría frenado.',
    start: ['ashburn', 'fortaleza', 'losangeles', 'miami', 'londres', 'bombay', 'saopaulo', 'hongkong', 'lagos'],
  },
  wannacry: {
    name: 'WannaCry', year: '2017', threat: 'ransomware',
    summary: 'Ransomware que se propagaba solo por SMB. Paró hospitales británicos y empresas de unos 150 países en cuestión de días.',
    lesson: 'El parche MS17-010 llevaba casi dos meses publicado. Un investigador frenó la primera oleada al registrar un dominio que el propio malware consultaba.',
    start: ['londres', 'bilbao', 'varsovia', 'frankfurt', 'pekin', 'estambul', 'marsella', 'yakarta', 'saopaulo'],
  },
  stuxnet: {
    name: 'Stuxnet', year: '2010', threat: 'worm',
    summary: 'Gusano que viajaba en memorias USB y buscaba autómatas de Siemens. Se le atribuye haber dañado centrifugadoras de la planta iraní de Natanz.',
    lesson: 'Aprovechaba varios días cero de Windows, pero entró en una red aislada en un USB. Estar desconectado de Internet no basta: hay que controlar los medios extraíbles.',
    start: ['fujairah', 'alejandria', 'mombasa', 'estambul', 'yakarta', 'bombay', 'lagos', 'frankfurt', 'ashburn'],
  },
  cloudhopper: {
    name: 'Cloud Hopper', year: '2017', threat: 'spyware',
    summary: 'Campaña de espionaje atribuida al grupo APT10. Entraba en proveedores de servicios informáticos para llegar desde ellos a sus clientes; Japón fue uno de los objetivos.',
    lesson: 'La puerta era el acceso de confianza del proveedor. Conviene darle solo los permisos que necesita, exigirle doble factor y vigilar sus conexiones.',
    start: ['tokio', 'singapur', 'sidney', 'busan', 'bombay', 'manila', 'perth', 'dublin', 'losangeles'],
  },
};
export const SCENARIO_IDS = Object.keys(SCENARIOS) as ScenarioId[];

export interface ThreatSheet {
  what: string;
  signs: string[];
  defend: string[];
  /** Técnicas de MITRE ATT&CK relacionadas */
  mitre: [string, string][];
}

export const THREAT_SHEETS: Record<Threat, ThreatSheet> = {
  botnet: {
    what: 'Red de equipos infectados que obedecen a un mismo atacante. Se usa para lanzar ataques DDoS, enviar correo basura o probar contraseñas.',
    signs: ['Tráfico de salida alto sin nadie usando el equipo', 'Conexiones periódicas a direcciones desconocidas', 'Cámaras o routers lentos que se reinician solos'],
    defend: ['Cambiar las claves de fábrica', 'Actualizar el firmware', 'Poner los dispositivos IoT en una red aparte', 'Limitar el tráfico de salida'],
    mitre: [['T1584.005', 'Comprometer infraestructura: botnet'], ['T1078.001', 'Cuentas por defecto'], ['T1498', 'Denegación de servicio en red']],
  },
  ransomware: {
    what: 'Cifra los archivos y pide un rescate. A menudo los roba antes y amenaza con publicarlos.',
    signs: ['Muchos archivos cambian de extensión a la vez', 'Se borran las instantáneas del sistema', 'Aparece una nota de rescate'],
    defend: ['Copias 3-2-1, con una desconectada', 'Probar la restauración', 'Quitar permisos de administrador', 'Doble factor en los accesos remotos'],
    mitre: [['T1486', 'Datos cifrados para causar impacto'], ['T1490', 'Impedir la recuperación del sistema'], ['T1566', 'Phishing']],
  },
  worm: {
    what: 'Programa que se copia solo de un equipo a otro, sin que nadie tenga que abrir nada.',
    signs: ['Un equipo que escanea a sus vecinos', 'El mismo fallo en muchos equipos en poco tiempo', 'Red saturada sin causa clara'],
    defend: ['Instalar pronto los parches', 'Separar la red en segmentos', 'Cerrar los servicios que no se usan', 'Controlar las memorias USB'],
    mitre: [['T1210', 'Explotación de servicios remotos'], ['T1021.002', 'SMB y recursos compartidos de administración'], ['T1091', 'Propagación por medios extraíbles']],
  },
  spyware: {
    what: 'Se esconde para robar información durante el mayor tiempo posible: contraseñas, documentos o conversaciones.',
    signs: ['Envíos pequeños y regulares hacia fuera', 'Inicios de sesión a horas raras', 'Tareas programadas que nadie reconoce'],
    defend: ['Registrar y revisar los accesos', 'Dar solo los permisos necesarios', 'Doble factor de autenticación', 'Vigilar los accesos de proveedores'],
    mitre: [['T1056.001', 'Captura de teclado'], ['T1041', 'Exfiltración por el canal de mando y control'], ['T1199', 'Relación de confianza']],
  },
};

export interface Quiz {
  id: string;
  threat: Threat;
  question: string;
  /** La primera es la correcta; se barajan al mostrarlas */
  options: [string, string, string, string];
  why: string;
}

const Q = (id: string, threat: Threat, question: string, options: Quiz['options'], why: string): Quiz => ({ id, threat, question, options, why });

export const QUIZZES: Quiz[] = [
  Q('b1', 'botnet', 'Una cámara IP nueva va a quedar conectada a la red. ¿Qué haces primero?', ['Cambiar la clave de fábrica', 'Ocultar el nombre de la red wifi', 'Abrir su puerto', 'Instalar un antivirus en el portátil'], 'Mirai entraba con listas de claves de fábrica. Ocultar la wifi no protege el dispositivo, y abrir su puerto lo expone.'),
  Q('b2', 'botnet', '¿Por qué cuesta bloquear un DDoS lanzado por una botnet?', ['Llega desde miles de direcciones distintas', 'Siempre viaja cifrado de extremo a extremo', 'Solo usa puertos por encima del 50000', 'Se ejecuta dentro del propio servidor'], 'Con tantos orígenes repartidos, vetar direcciones una a una no basta: se filtra con el operador o con un servicio especializado.'),
  Q('b3', 'botnet', '¿Para qué sirve el servidor de mando y control de una botnet?', ['Para dar órdenes a los equipos infectados', 'Para repartir parches entre los infectados', 'Para guardar copias de seguridad cifradas', 'Para medir la velocidad de cada conexión'], 'Los bots le preguntan qué hacer. Cortar esa comunicación deja la botnet sin dirección.'),
  Q('b4', 'botnet', '¿Dónde conviene conectar bombillas, cámaras y enchufes inteligentes?', ['En una red separada', 'En la misma VLAN que los servidores', 'En la wifi abierta', 'En la red de administración de equipos'], 'Si uno cae, desde una red separada no alcanza los equipos importantes.'),
  Q('b5', 'botnet', '¿Qué registro delata mejor a un equipo que forma parte de una botnet?', ['Las conexiones de salida', 'El historial de impresión', 'La lista de fuentes instaladas', 'Las horas de encendido de la pantalla'], 'El bot tiene que hablar con quien lo dirige: esas conexiones regulares se ven en el cortafuegos o en el DNS.'),
  Q('r1', 'ransomware', '¿Qué copia de seguridad resiste mejor un ransomware?', ['Una desconectada de la red', 'Una en otra carpeta del mismo disco', 'Una en una unidad de red siempre montada', 'Una sincronizada al instante sin versiones'], 'El ransomware cifra todo lo que alcanza. Una copia desconectada queda fuera, y la sincronización puede propagar los archivos ya cifrados.'),
  Q('r2', 'ransomware', 'Un equipo empieza a cifrar archivos. ¿Cuál es el primer paso?', ['Aislarlo de la red', 'Pagar antes de que suba el precio', 'Reinstalar Windows y seguir trabajando', 'Desfragmentarlo'], 'Aislar frena el avance hacia las carpetas compartidas. Reinstalar sin investigar borra pruebas y puede dejar abierta la entrada.'),
  Q('r3', 'ransomware', '¿Qué es la doble extorsión?', ['Robar los datos además de cifrarlos', 'Cifrar dos veces el mismo archivo', 'Pedir el rescate en dos monedas', 'Atacar a la vez Windows y Linux'], 'Aunque restaures las copias, amenazan con publicar lo robado. Por eso también importa detectar la fuga.'),
  Q('r4', 'ransomware', '¿Cómo sabes que tus copias de seguridad sirven?', ['Restaurándolas de prueba', 'Viendo que el programa no avisa', 'Mirando su tamaño', 'Comprobando la fecha del archivo'], 'Una copia que nunca se ha restaurado es una suposición. La prueba también dice cuánto se tarda.'),
  Q('r5', 'ransomware', 'Muchos ataques entran por escritorio remoto. ¿Qué lo protege mejor?', ['VPN con doble factor', 'Cambiar el fondo de escritorio', 'Pasarlo del puerto 3389 al 3390', 'Usar el mismo usuario en todos los equipos'], 'Cambiar el puerto solo lo esconde de los escáneres más simples. La VPN con doble factor evita exponerlo.'),
  Q('w1', 'worm', '¿En qué se diferencia un gusano de un virus clásico?', ['Se propaga por sí mismo', 'Solo afecta a equipos antiguos', 'Necesita que alguien abra un archivo', 'Únicamente roba contraseñas guardadas'], 'El virus se pega a un archivo y espera a que alguien lo ejecute; el gusano salta solo de equipo en equipo.'),
  Q('w2', 'worm', '¿Qué limita más el avance de un gusano dentro de la empresa?', ['Segmentar la red', 'Ampliar la red', 'Poner la misma clave en todos los equipos', 'Apagar los registros para ganar velocidad'], 'Entre segmentos solo pasa lo permitido, así que el gusano se queda donde entró.'),
  Q('w3', 'worm', 'WannaCry aprovechaba un fallo de SMB. ¿Qué lo habría evitado?', ['Instalar un parche ya publicado', 'Usar un navegador distinto', 'Vaciar la papelera cada semana', 'Comprimir las carpetas compartidas'], 'Microsoft había publicado MS17-010 en marzo de 2017; el ataque llegó en mayo.'),
  Q('w4', 'worm', '¿Qué es una vulnerabilidad de día cero?', ['Un fallo explotado antes de haber parche', 'Un fallo que caduca a las 24 horas', 'Un fallo que solo aparece al instalar el sistema', 'Un fallo que ya corrigió el fabricante hace años'], 'Quien defiende ha tenido cero días para corregirlo. Mientras llega el parche se reduce la exposición y se vigila.'),
  Q('w5', 'worm', 'Stuxnet llegó a una red sin conexión a Internet. ¿Cuál fue la vía más probable?', ['Memorias USB', 'Un correo masivo con publicidad', 'Una red wifi abierta para visitas', 'Un anuncio en un buscador'], 'Una red aislada también intercambia archivos. Los medios extraíbles se controlan y se analizan.'),
  Q('s1', 'spyware', '¿Qué hace un keylogger?', ['Registra lo que se teclea', 'Ilumina las teclas', 'Bloquea el teclado tras varios fallos', 'Traduce las contraseñas a otro idioma'], 'Así roba contraseñas y mensajes. El doble factor hace que la contraseña sola no baste.'),
  Q('s2', 'spyware', '¿Qué limita más el daño si roban la contraseña de una persona?', ['El doble factor de autenticación', 'Una contraseña escrita en mayúsculas', 'Tener la sesión siempre abierta', 'Usar esa misma clave en todas partes'], 'Quien tenga la contraseña necesitará además el segundo factor. Reutilizarla multiplica el daño.'),
  Q('s3', 'spyware', 'En Cloud Hopper el ataque llegaba desde un proveedor. ¿Qué medida encaja?', ['Darle solo los permisos que necesita', 'Confiar en él porque tiene contrato', 'Crearle una cuenta de administración general', 'Compartir una sola clave con todo su equipo'], 'Si atacan al proveedor, el intruso hereda sus permisos: cuantos menos, mejor. Y con cuentas personales, para saber quién entró.'),
  Q('s4', 'spyware', '¿Qué señal apunta a una fuga de datos lenta?', ['Envíos regulares a un destino raro', 'La pantalla se apaga al no usarla', 'El ventilador suena al arrancar', 'Una impresora se queda sin papel'], 'El espionaje intenta no llamar la atención: saca poco cada vez. Comparar con el tráfico habitual ayuda a verlo.'),
  Q('s5', 'spyware', '¿Por qué se guardan los registros en otro servidor?', ['El intruso podría borrar los locales', 'Así ocupan la mitad de espacio', 'Porque los equipos no pueden guardarlos', 'Para que cualquiera pueda modificarlos'], 'Borrar huellas es de lo primero que intenta un atacante. Una copia fuera de su alcance permite investigar.'),
];

export function pickQuiz(threat: Threat, asked: readonly string[], rng: () => number = Math.random): Quiz {
  const all = QUIZZES.filter((q) => q.threat === threat);
  const fresh = all.filter((q) => !asked.includes(q.id));
  const pool = fresh.length > 0 ? fresh : all;
  return pool[Math.floor(rng() * pool.length)];
}
