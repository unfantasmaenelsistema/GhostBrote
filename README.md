# ZERO-DAY OUTBREAK

Juego cooperativo de estrategia basado en las reglas oficiales de **Pandemic**, ambientado en un **Centro Global de Ciberdefensa (SOC Mundial)**. Funciona 100% en el cliente (sin backend ni API keys), guarda la partida automáticamente en `localStorage` y está listo para desplegar en **GitHub Pages** (`base: './'` en `vite.config.ts`).

---

## Características principales

- **Mapa mundial SVG interactivo de 48 nodos** con silueta cartográfica táctica y las 3 conexiones transpacíficas oficiales (`San Francisco ↔ Tokio`, `San Francisco ↔ Manila`, `Los Ángeles ↔ Sídney`).
- **4 familias de amenazas** con reserva de **24 cubos** cada una e iconos diferenciados por forma para facilitar la accesibilidad visual:
  - **Azul (círculo) — Ransomware**: San Francisco, Chicago, Atlanta, Montreal, Nueva York, Washington, Londres, Madrid, París, Essen, Milán, San Petersburgo.
  - **Amarillo (triángulo) — Gusano / Worm**: Los Ángeles, Ciudad de México, Miami, Bogotá, Lima, Santiago, Buenos Aires, São Paulo, Lagos, Kinsasa, Johannesburgo, Jartum.
  - **Negro (rombo) — APT / Spyware**: Argel, El Cairo, Estambul, Moscú, Teherán, Bagdad, Riad, Karachi, Delhi, Bombay, Chennai, Calcuta.
  - **Rojo (cuadrado) — Botnet DDoS**: Pekín, Seúl, Tokio, Shanghái, Hong Kong, Taipéi, Osaka, Bangkok, Yakarta, Ho Chi Minh, Manila, Sídney.
- **Marcadores oficiales de tablero**: indicador de **Brotes (0–8)**, **Velocidad de Propagación (`2, 2, 2, 3, 3, 4, 4`)**, estado de los **4 Parches** (*Sin parche / Parcheado / Erradicado*), reservas de cubos restantes y contador de SOC (`máx. 6`).
- **6 roles asimétricos de ciberseguridad** con sus habilidades pasivas reales.
- **5 cartas de Evento** jugables en cualquier momento sin gastar acción.
- **Modo flexible (2 a 4 especialistas)**: juega en solitario controlando al equipo completo, en grupo local por turnos o añade compañeros controlados por **CPU**.
- **Audio sintetizado con Web Audio API** (alertas de Zero-Day, brotes en cadena, mitigación, parches, victoria y colapso) con botón de silencio.
- **Guardado automático en `localStorage`** con botón **Continuar partida** en la pantalla inicial.

### Módulos educativos y de análisis táctico
- **Fichas tácticas MITRE ATT&CK / NIST CSF**: haz clic en cualquiera de los 4 paneles de Parche/Reserva en la barra superior para consultar vector, técnicas MITRE, fase NIST, síntomas y mitigaciones reales de esa familia de amenaza.
- **Reto técnico opcional al parchear**: cada vez que desarrollas un Parche puedes responder una pregunta breve de ciberseguridad; acertar otorga **+1 acción bonus** (coste neto 0) y fallar nunca bloquea el parche.
- **Escenarios históricos**: además de la partida aleatoria oficial, puedes iniciar **Operación WannaCry (2017)**, **Mirai (2016)**, **NotPetya (2017)** o **SolarWinds (2020)** con distribución inicial equilibrada (`3×3`, `3×2`, `3×1`).
- **Informe Post-Mortem**: al terminar la partida se muestra el turno pico de brotes, la cadena más larga, eficiencia por rol, precisión en los retos técnicos, consejos dinámicos y comparativa histórica.
- **Mapa de calor probabilístico**: botón **Mapa de calor** en la barra superior que resalta el riesgo de la próxima fase de Propagación usando únicamente información pública (mazo superior re-barajado tras Zero-Day, descarte de infección y cartas retiradas).
- **Modo Tutorial guiado**: franja interactiva opcional de 5 pasos activable desde la configuración o desde la barra superior.

---

## Objetivo: Victoria y Derrota

- **Victoria**: desarrollar los **4 Parches** (Azul, Amarillo, Negro y Rojo). No es obligatorio erradicar todos los cubos del tablero.
- **Derrota** (si ocurre cualquiera de estas tres condiciones):
  1. El indicador de **Brotes** llega a **8/8**.
  2. Se agota la reserva de **24 cubos** de cualquiera de los 4 colores al intentar colocar un cubo.
  3. Se agota el **Mazo de Jugador** cuando toca robar una carta.

---

## Configuración inicial

En la pantalla inicial puedes elegir:
1. **Número de especialistas**: 2, 3 o 4.
   - 2 especialistas: 4 cartas iniciales cada uno.
   - 3 especialistas: 3 cartas iniciales cada uno.
   - 4 especialistas: 2 cartas iniciales cada uno.
2. **Nombre, control (Local / CPU) y rol** para cada especialista.
3. **Dificultad** (número de cartas *Zero-Day Crítico* mezcladas en el mazo de jugador):
   - **Estándar**: 4 cartas Zero-Day.
   - **Veterano**: 5 cartas Zero-Day.
   - **Pesadilla**: 6 cartas Zero-Day.

Al iniciar se ejecuta la preparación oficial exacta:
- **Atlanta** comienza con el primer **SOC** y todos los especialistas parten desde allí.
- **Infección inicial**: 3 ciudades reciben 3 cubos, 3 ciudades reciben 2 cubos y 3 ciudades reciben 1 cubo.
- El resto del Mazo de Jugador se divide en 4, 5 o 6 pilas iguales, se baraja 1 carta de **Zero-Day Crítico** en cada pila y se apilan.

---

## Estructura de cada turno (3 fases)

### Fase 1 — 4 Acciones
El panel lateral muestra el contador `4/4` y solo habilita las acciones legales en cada momento:

| Acción | Descripción |
| --- | --- |
| **Mover a nodo adyacente** | Haz clic directamente en un nodo iluminado conectado por línea (o por borde transpacífico). |
| **Salto Directo (`Ir`)** | Desde una carta de ciudad en tu mano, descártala para viajar directamente a esa ciudad. |
| **Salto Chárter (`Chárter`)** | Si tienes la carta de tu ciudad actual, descártala para viajar a cualquier nodo del mapa. |
| **Enlace SOC** | Si estás en un nodo con SOC, viaja a cualquier otro nodo que también tenga SOC. |
| **Construir SOC** | Descarta la carta de tu ciudad actual para instalar un SOC (máx. 6 en todo el tablero; si ya hay 6 puedes reubicar uno existente). |
| **Mitigar Amenaza** | Retira **1 cubo** del color elegido en tu nodo actual (o **todos** los cubos de ese color si esa amenaza ya está parcheada). |
| **Compartir Inteligencia** | Entrega o recibe la carta de la ciudad en la que se encuentran ambos especialistas. |
| **Desarrollar Parche** | Estando en un SOC, descarta **5 cartas** del mismo color (**4** para el Analista de Parches). Si no quedan cubos de ese color en el tablero, la amenaza queda **Erradicada**. |

### Fase 2 — Robar 2 cartas de jugador
- El límite de mano es de **7 cartas**. Si un especialista supera las 7 cartas, deberá descartar el exceso o jugar una carta de Evento antes de continuar.
- Si aparece una carta de **Zero-Day Crítico (Epidemia)**, se abre el modal guiado en **3 pasos oficiales**:
  1. **Acelerar**: sube 1 paso el marcador de Velocidad de Propagación.
  2. **Infección profunda**: roba la carta **inferior** del mazo de infección y coloca 3 cubos (provocando brote si ya había cubos suficientes).
  3. **Intensificar**: baraja todo el descarte de infección y colócalo **encima** del mazo de infección. *(Si alguien tiene "Aislamiento Forense", puede jugarla antes de este paso.)*

### Fase 3 — Propagación (Infección)
- Revela tantas cartas del mazo de infección como indique el marcador de Velocidad (`2`, `3` o `4`) y coloca 1 cubo en cada ciudad (sin efecto si la amenaza está *Erradicada* o protegida por *Cuarentena*).
- **Brotes en cadena**: si una ciudad ya tiene 3 cubos de un color y debe recibir otro, no se añade un 4.º cubo; sube `+1` el marcador de Brotes y se propaga 1 cubo de ese color a cada nodo adyacente. Cada ciudad solo puede sufrir **1 brote por cadena**.

---

## Los 6 roles asimétricos

| Rol | Equivalente clásico | Habilidad pasiva |
| --- | --- | --- |
| **Analista de Parches** | Científico | Necesita solo **4 cartas** del mismo color en un SOC para desarrollar un Parche (en lugar de 5). |
| **Respuesta CSIRT** | Médico | Al mitigar, retira **todos** los cubos de un color con 1 acción. Si la amenaza ya está parcheada, elimina sus cubos automáticamente al entrar en el nodo sin gastar acción. |
| **Arquitecto de Red** | Experto en Operaciones | Construye un SOC **sin descartar carta**. Una vez por turno puede saltar desde un SOC a cualquier nodo descartando cualquier carta de ciudad. |
| **Coordinador SOC** | Despachador | Puede mover peones de otros especialistas como si fueran propios, o mover cualquier peón a un nodo ocupado por otro jugador por 1 acción. |
| **Especialista en Cuarentena** | Especialista en Cuarentena | Impide nuevos cubos y evita brotes tanto en su nodo actual como en todos los nodos conectados directamente. |
| **Investigador de Amenazas** | Investigadora | Puede entregar **cualquier** carta de ciudad de su mano a otro compañero en el mismo nodo (no hace falta estar en la ciudad de la carta). |

---

## Las 5 cartas de Evento

Jugables en cualquier momento (incluso en el turno de otro jugador o durante el descarte por límite de mano), sin gastar acción:

1. **Ventana de Mantenimiento** (*Noche Tranquila*): salta la próxima fase de Propagación.
2. **Acceso Remoto** (*Puente Aéreo*): mueve cualquier peón a cualquier nodo del mapa.
3. **Despliegue Express** (*Subvención*): instala un SOC en cualquier nodo sin gastar carta.
4. **Análisis Predictivo** (*Pronóstico*): inspecciona y reordena las **6 cartas superiores** del mazo de infección.
5. **Aislamiento Forense** (*Población Resiliente*): retira definitivamente **1 carta** del descarte de infección durante el resto de la partida.

---

## Controles y atajos de teclado

- **Clic en nodo iluminado**: mover peón / elegir destino en saltos o eventos.
- **Hover sobre cualquier nodo**: muestra un resumen de cubos por color, si tiene SOC y si está en cuarentena.
- **`M`**: silenciar / activar efectos de sonido.
- **`?`**: abrir el resumen rápido de reglas.
- **`Esc`**: cancelar la acción/evento de selección actual o cerrar/abrir las reglas.
- **`Enter` / `Espacio`**: iniciar operación desde la pantalla inicial (cuando no estás escribiendo en un campo de texto).
- **Botón `Ampliar` / `Infección`**: abre el visor completo del descarte de infección agrupado por color y las cartas retiradas por *Aislamiento Forense*.

---

## Desarrollo local y pruebas

Requisitos: Node.js 18+ y npm.

```bash
# Instalar dependencias
npm install

# Servidor de desarrollo
npm run dev

# Comprobación de tipos (TypeScript)
npm run lint

# Pruebas unitarias del motor de reglas (48 nodos, roles, eventos, epidemias y brotes)
npx --yes tsx --test src/game/engine.test.ts

# Compilación de producción (genera /dist con rutas relativas './')
npm run build
```

---

## Despliegue en GitHub Pages

El proyecto ya tiene configurado `base: './'` en `vite.config.ts`. Para publicarlo en GitHub Pages:

1. Ejecuta `npm run build` para generar la carpeta `dist/`.
2. Publica el contenido de `dist/` mediante la rama `gh-pages` o un workflow de GitHub Actions (`actions/deploy-pages`).
3. Como no requiere backend ni variables de entorno, el juego funciona directamente como sitio estático.

---

## Estructura del proyecto

```text
src/
├── game/
│   ├── types.ts        # Tipos de estado, roles, cartas, eventos y modos de UI
│   ├── data.ts         # Los 48 nodos oficiales, coordenadas SVG, silueta mundial, roles y eventos
│   ├── engine.ts       # Motor puro e inmutable con todas las reglas oficiales e IA CPU
│   └── engine.test.ts  # Pruebas unitarias (node:test)
├── components/
│   ├── WorldMapSvg.tsx        # Mapa mundial SVG interactivo con cubos, peones y SOC
│   ├── BoardPerimeterBar.tsx  # Marcadores de Brotes, Propagación, 4 Parches, reservas y mazos
│   ├── SideHud.tsx            # Panel lateral: acciones contextuales, manos abiertas, registro y descarte
│   ├── SetupModal.tsx         # Pantalla inicial y configuración de equipo / dificultad
│   └── GameModals.tsx         # Modales de Zero-Day, Pronóstico, Aislamiento Forense, Parches y final
├── utils/
│   ├── audio.ts        # Sintetizador de efectos con Web Audio API
│   └── storage.ts      # Persistencia automática en localStorage
└── App.tsx             # Orquestador principal, atajos de teclado y bucle de turnos CPU
```
