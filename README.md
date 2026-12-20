# El Último Custodio

RPG de acción en 3D para el navegador, hecho con [Three.js](https://threejs.org/) y [Vite](https://vite.dev/).

Este proyecto es la versión separada en ficheros del HTML original (`El Último Custodio.html`).
El juego es exactamente el mismo: se ha comprobado jugando niveles completos con la misma semilla
aleatoria en las dos versiones y el resultado es idéntico.

## Jugar

**[Jugar en el navegador](https://paulita-twentic.github.io/el-ultimo-custodio/)** (ordenador o móvil, gratis).

## Cómo se publica

Cada `git push` a la rama `main` lanza la Action `.github/workflows/deploy.yml`, que ejecuta
`npm ci` y `npm run build` y publica `dist/` en GitHub Pages. En un par de minutos
la web ya tiene la versión nueva (el progreso se ve en la pestaña *Actions* del repositorio).

## Cómo se usa

Necesitas [Node.js](https://nodejs.org/) 20.19 o superior.

```bash
npm install        # solo la primera vez
npm run dev        # abre el juego en http://localhost:5173 y se recarga al guardar cambios
npm run build      # genera dist/index.html: un único HTML con todo dentro, como el original
```

`dist/index.html` se puede abrir con doble clic o subir a cualquier hosting estático.

## Estructura

```
index.html              Estructura de la página (HUD, paneles, joystick)
src/
  main.js               Arranque y bucle principal
  core/                 Motor: utilidades, escena 3D, modelos animados
  data/                 Datos del juego que se pueden ajustar sin tocar lógica
    worlds.js             mundos y niveles (enemigos, dificultad, recompensa)
    layouts.js            mapas dibujados con texto
    themes.js             colores de cada escenario
    enemies.js            tipos de enemigo
    items.js              objetos de la tienda
    abilities.js          habilidades y sus valores por rango
    stats.js              crecimiento del héroe por nivel
  game/                 Lógica: flujo, héroe, enemigos, habilidades, proyectiles,
                        recompensas, controles, progreso y guardado
  world/                Construcción del nivel, colisiones, texturas y navegación
  fx/                   Efectos visuales
  ui/                   Menús, campamento, pantallas y HUD
  i18n/                 Textos en español, inglés y chino
  styles/               CSS separado por zonas (main.css los importa en orden)
  assets/models/        Modelos 3D (GLB): KayKit (CC0) y modelos generados con IA (ver Créditos)
```

## Recetas rápidas

- **Añadir un nivel:** dibuja un mapa en `src/data/layouts.js` y añade el nivel en
  `src/data/worlds.js`. Su nombre e historia van como claves en `src/i18n/es.js`, `en.js` y `zh.js`.
- **Mapas de los mundos 2 y 3:** además de `#`, `o` y `c`, los mapas usan `T` (árbol; su forma depende de `tree` en el tema: redondo, pino, palmera, cactus o seco), `m` (seta gigante),
  `v` (brasero) y `~` (agua o lava dibujada a mano). Se construyen en `src/world/props.js`.
- **Sorpresas** (`src/game/surprises.js`): con `surprises: true` en un nivel pueden salir enemigos de élite
  dorados, un cofre escondido y una emboscada final. Los mundos con `extraSurprises` añaden el duende del
  tesoro (huye y suelta mucho oro) y el santuario rúnico (recarga habilidades y maná).
- **Mundos 4 a 10:** sus mapas se generaron con patrones (dispersión, salas, río, anillo, pasillos, islas,
  simétrico, cruz) y se comprobó que todo el suelo es alcanzable. Se pueden retocar a mano en `layouts.js`.
- **Añadir un objeto a la tienda:** añádelo en `src/data/items.js` y su nombre (`it_<id>`) en los
  tres ficheros de idioma. Las bonificaciones simples (`mods`) se suman en `computeStats`
  (`src/game/progress.js`); un efecto especial necesita además su lógica (por ejemplo, la
  linterna está en `src/game/rewards.js` y la pluma de fénix en `src/game/flow.js`).
- **Equilibrar el juego:** vida y daño de enemigos en `src/data/enemies.js`, habilidades en
  `src/data/abilities.js`, dificultad de cada nivel (`power`) en `src/data/worlds.js`.
- **Cambiar textos:** `src/i18n/`. Si falta una clave en inglés o chino, se usa la española.

## Depuración

En la consola del navegador, `window.__game` da acceso al estado (`__game.h` es el héroe,
`__game.P` el progreso, `__game.Flow.startLevel(3)` salta a un nivel...).
Con `?test` en la URL el bucle no arranca solo y se puede avanzar con `__game.tick(1/30)`.
Con `?touch` se fuerzan los controles táctiles.
`__game.quality` muestra la calidad adaptativa (fps medidos, resolución y si hay sombras).

## Móvil

- **Joystick flotante:** aparece donde se apoya el pulgar en la mitad izquierda de la pantalla.
- **Fijar objetivo:** tocar un enemigo en la mitad derecha lo fija para el ataque y las habilidades.
- **Vibración:** corta al lanzar una habilidad, doble si está en recarga o falta maná.
- **Pausa automática:** al cambiar de app, bloquear la pantalla o girar el móvil en vertical.
- **Calidad adaptativa** (`src/core/scene.js`): si va lento, baja la resolución por pasos y,
  si sigue muy lento, quita las sombras.

## Logros, campo de práctica y modo infinito

- **Logros** (pestaña 🏆 del campamento, `src/data/achievements.js`): 28 logros; cada uno paga oro
  la primera vez. Los contadores están en `P.stats` y se guardan con la partida.
- **Campo de práctica** (pestaña Héroe, `src/game/modes.js`): muñecos que no atacan y se recuperan
  solos, botones para sacar esbirros, tiradores y brutos, y medidor de daño por segundo. Desde
  «Equipo» se puede probar cualquier arma o habilidad alternativa, aunque no la tengas; al salir
  se recupera tu equipo. No da oro ni experiencia.
- **Modo infinito** (pestaña Expedición): oleadas cada vez más fuertes (`wavePower`), un jefe cada 5
  y élites desde la oleada 6. El récord (`P.endlessBest`) cuenta oleadas superadas. Lo ganado se
  conserva aunque caigas.

## Nombres de variables

El HTML original estaba minificado. Los nombres de este código se han reconstruido a mano a partir
de lo que hace cada parte; los nombres públicos de `progress.js` y `flow.js` son los originales.

## Créditos

- **Personajes** (guerrero, mago clásico `mage.glb`, esbirros, esqueleto mago y todas las animaciones):
  [KayKit Character Pack](https://kaylousberg.com/), de Kay Lousberg, con licencia
  [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
- **Maga** (`maga.glb`) y **modelos del escenario** (árbol, arbusto, muro, pilar y losas del suelo,
  en `src/assets/models/env/`): generados con [Tripo AI](https://www.tripo3d.ai/) en el plan gratuito.
  Según sus [condiciones](https://www.tripo3d.ai/terms) (apartado 5.2.1), los resultados del plan
  gratuito son públicos y cualquiera puede usarlos, modificarlos y distribuirlos sin necesidad de
  atribución; se indica igualmente que son modelos **generados con IA**. La maga se ha riggeado con el
  esqueleto de KayKit y los modelos del escenario se han simplificado para el juego.
- **Mago** (`mago.glb`): concepto generado con [Meshy](https://www.meshy.ai/), con licencia
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (plan gratuito), y convertido a 3D con
  [TRELLIS](https://github.com/microsoft/TRELLIS) de Microsoft (licencia MIT) en su espacio de
  [Hugging Face](https://huggingface.co/microsoft). Modelo **generado con IA**, adaptado y riggeado
  con el esqueleto de KayKit.
- **Motor 3D:** [Three.js](https://threejs.org/) (MIT). **Compilación:** [Vite](https://vite.dev/) (MIT)
  y [vite-plugin-singlefile](https://github.com/richardtallent/vite-plugin-singlefile) (MIT).
