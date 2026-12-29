<p align="center"><img src="public/logo.png" alt="Un Fantasma en el Sistema" width="110"></p>

# GhostBrote

Juego cooperativo de ciberdefensa: cuatro amenazas se extienden por 40 ciudades y el equipo tiene que desarrollar los cuatro parches antes de que la red caiga. De 2 a 4 participantes en la misma pantalla; cualquiera puede ser la CPU.

**[Jugar en el navegador](https://unfantasmaenelsistema.github.io/GhostBrote/)** · sin instalar nada y sin registro

![Partida con tres especialistas](docs/screenshots/juego.png)

| Riesgo por ciudad | Pregunta al desarrollar un parche | Móvil |
| --- | --- | --- |
| ![Probabilidad de cada ciudad](docs/screenshots/riesgo.png) | ![Pregunta sobre ransomware](docs/screenshots/pregunta.png) | ![Partida en un móvil](docs/screenshots/movil.png) |

## Cómo se juega

Se gana o se pierde en equipo. En cada turno:

1. **Cuatro acciones:** moverse, limpiar focos, abrir un SOC, entregar una carta o desarrollar un parche.
2. **Robar dos cartas.** Puede salir un **día cero**: tres focos de golpe, y las ciudades que ya habían salido vuelven a estar en juego.
3. **Propagación:** varias ciudades reciben un foco. Si una ya tenía tres, **brota** y contagia a todas las conectadas.

Un parche pide estar en un SOC con 4 cartas de la misma amenaza. Se pierde con 8 brotes, con más de 20 focos de una amenaza o si se acaban las cartas.

Cada especialista tiene una habilidad propia: Parches, Respuesta, Arquitectura, Coordinación, Aislamiento e Inteligencia. Hay tres dificultades, y se puede empezar al azar o con los focos inspirados en Mirai, WannaCry, Stuxnet o Cloud Hopper.

Si alguien se atasca, **Consejo** propone una acción y **Deshacer** la revierte. La partida se guarda sola en el navegador.

## Qué se aprende

- **Botnets, ransomware, gusanos y espionaje:** señales, defensa y técnicas de MITRE ATT&CK de cada amenaza.
- **Repaso:** 20 preguntas con explicación. Acertar ahorra la acción de desarrollar el parche.
- **Riesgo:** el mapa enseña qué ciudades pueden salir y ayuda a decidir qué se atiende primero.
- **Trabajo en equipo:** sin compartir información no se llega a tiempo.

## Límites

- Es una simplificación: una amenaza real no se queda en un continente ni se cura con un solo parche.
- Las conexiones se inspiran en rutas reales, pero no son un mapa de cables.
- Se juega en un solo dispositivo; no hay partidas en red.

## Desarrollo

Hace falta [Bun](https://bun.sh/).

```bash
bun install
bun run dev      # http://localhost:3000
bun run lint     # tipos
bun run test     # reglas, CPU y partidas completas
bun run build
```

React, TypeScript, Vite y Tailwind. Sin servidor propio. El contorno del mapa sale de [world-atlas](https://github.com/topojson/world-atlas) (Natural Earth, dominio público).

## Licencia

[MIT](LICENSE).

Proyecto educativo independiente de [Un Fantasma en el Sistema](https://www.unfantasmaenelsistema.com/), sin relación con los fabricantes de otros juegos de mesa.
