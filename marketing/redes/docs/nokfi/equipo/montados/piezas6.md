# Piezas 6 · ronda 6 (G1-G3 con voz, A11-A14 sin voz) · montador, 2026-12-08

## 1. editor4 (G1-G3, esperan la voz)
Archivo nuevo `video/herramientas/editor4-piezas6.js`, cargado por `editor4.mjs` detrás de piezas5 con `"piezas": "v3"`.
**Solo cambia algo si el guion usa los tipos o parámetros nuevos**: el palito pasa a la versión nueva solo con
`delantal`, `aplasta`, `tiembla` o una pose nueva; las capas `#flash6`/`#negro6` solo se crean si hay `flash`/`apagon`.
Comprobado: V1 y x031-v3 dan **los mismos píxeles** antes y después (2 / 8,5 / 15 / 22 / 30 / 37 s).
Fotos de prueba: `pruebas/piezas6-*.jpg` (guion `pruebas/prueba-piezas6.json`, generador `pruebas/generar-prueba-piezas6.py`).

### Palito (monigote)
| Pose / opción | Qué hace |
|---|---|
| `pose: 'grita'` | brazos arriba, boca abierta, ojos ×1,6, tiembla. Suena golpe grave. |
| `pose: 'cortocircuito'` | brazos en zigzag, boca en zigzag, ojos grandes, garabato sobre la cabeza con chispas azules y vapor. Suena olla. |
| `pose: 'respira'` | ojos cerrados, hombros bajan, el pecho sube y baja (escala lenta). |
| `pose: 'duerme'` | ojos cerrados, cabeza ladeada, «Zzz» que sube. |
| `delantal: true` | delantal blanco con bolsillo y lazos azules (vale con `gafas`, `gorra`, `pelo`, `casco`, `lleva`). |
| `aplasta: '<id de hincha>'` | se encoge cuando el bocadillo con ese id se hincha. |
| `tiembla: true` | temblor en cualquier pose. |

### Efectos (`efectos: [{tipo, ini, fin, …}]`)
| Tipo | Parámetros (por defecto) | Sonido |
|---|---|---|
| `flash` | `color` 'blanco' \| 'azul' (#3D8BFF; nunca rojo), `fuerza` 1, `cae`; dura 0,35 s si no hay `fin` | platillo |
| `apagon` | `dur` 0,5: negro total **y silencio de todo el audio, música incluida** | (silencio) |
| `acerca` | `ritmo` 0,015/s: acercamiento lento de la cámara entre `ini` y `fin` | — |
| `grano` | `fuerza`, `mezcla` | — |
| `foco` | `x`, `y`, `ancho`, `tope`, `enciende` (ancla), `lampara`, `oscuridad`, `entra`: foco cenital, el resto oscuro | interruptor |
| `cortocircuito` | `x`, `y`, `dura` 1,2, `color`, `variante: 'remolino'` (facturas girando que se cierran hacia el centro), `n`, `radio` 440, `tapa`, `zona`, `semilla` | rotulador + pitido que sube |
| `lluvia` | `n`, `cada`, `x0`, `x1`, `suelo`, `tam`, `forma` 'caja' \| 'factura', `rotulo`, `caida`, `semilla`: caen y se apilan | golpe grave por caída (≥ 0,09 s entre golpes) |
| `reloj` | `x`, `y`, `tam`, `de`, `a`, `dura`, `tamHora`, `ejemplo` (rótulo «Ejemplo») | tic-tac que acelera |
| `bucle` | `x`, `y`, `r`, `iconos` (pedido, factura, pdf, sobre, hoja, chat), `vueltas`, `acelera`, `dura`, `etiquetas`, `centro`, `tamIcono` | vuelo por vuelta |
| `hincha` | `items: [{en, txt, x, y, w, h, tam}]` (anclas valen en `en`), `cola`, `explota` | boing grave; golpe al explotar |
| `diagonal` | `y0`, `y1`, `izq: {fondo, txt, en, color, tam}`, `der: {…}`, `entra`, `dibuja` | rotulador |

Capas: `hincha`/`reloj` z 500+i; `foco`/`grano`/`cortocircuito` z 400+i; `#flash6` z 870 (encima del mundo, debajo de
subtítulos z 900); `#negro6` z 940 (tapa también los subtítulos). Los subtítulos siguen fuera de `#mundo`: se leen
aunque la cámara tiemble.

Sonidos nuevos en `editor4.mjs` (solo suenan con los tipos nuevos): golpe grave (`thud`), platillo, rotulador
(bandpass `width_type=h`), pitido que sube, interruptor, olla, tic-tac, boing grave. El apagón añade al final de la
mezcla `volume='clip((abs(t-c)-h)/0.015,0,1)':eval=frame`.

## 2. a1 (A11-A14, sin voz)
Archivo nuevo `video/herramientas/a1-piezas3.js` (cargado desde `a1-pagina.html` detrás de piezas2). **Solo se activa si
el guion tiene `"estilo"`**: entonces pinta fondo liso (`colorFondo`), quita título/viñeta/flash del futurista y usa sus
propias escenas. Sin `estilo`, nada cambia: A3, A4 y r029 dan los mismos píxeles antes y después (0,5 / 3,3 / 6,1 /
9,7 / 11,5 / 18,2 s).

| Escena | Parámetros | Vídeo |
|---|---|---|
| `blanco` | pantalla en blanco (pausa) | A11 |
| `apila` | `cabecera`, `filas`, `comprime`, `top`, `bajo`, `alto`, `tam` (lo azul a 1,18 em) | A11 |
| `frase` | texto grande centrado, `y` | A11 |
| `pasos3` | `items`, `checks`, `cada`, `pie2`, `w`, `altoCaja`, `tamCaja` | A11 |
| `cierre3` | `nota`, `empalme {txt, y, tam, dur}` (acaba 0,07 s antes del final para que el bucle empalme) | A11 |
| `movil3d` | pasos `cae`, `pantalla` (apagada \| hoja \| blanco \| aviso), `gira` [x,y,z], `a` [x,y,escala], `tira`, `despieza` (capas), `junta`; `reloj`, `etiquetas` (medidas en vivo para no salirse), `xEtiquetas`, `gapCapas`, `tarjeta` | A12 |
| `plano2d` | `modo` tazas \| facturas \| columnas \| final | A13 |
| `encuesta` | `opciones [{txt, llena}]`, `llenaEn`, `y`, `nota` | A13 |
| `fugas2d` | tarjeta dibujada «Fugas» con «Ejemplo», «Posibles cargos duplicados», «mismo importe en menos de 7 días»; `proveedor`, `importe`, `fechas`, `marcaY` | A13 |
| `mapaLuz` | `centro`, `destinos [{icono, txt, en, curva}]`, `eventos [{hacia, en, dur}]`, `late`, `alejar`, `recarga`, `apagaEn`, `tarjeta`, `cierre`, `yLogo` | A14 |

Rótulos por escena (`rotulos`), pie por tiempo (`pies: [{en, txt}]`) o `pie`. En `a1.mjs`: sonidos pop, trazo, zip,
acorde, pulso, tic-tac; con `estilo` no suenan subida/ruido/impacto/glitch/zas; `fx` con tiempos absolutos; `silencios`
([[ini, fin]]) en las dos mezclas; `lufs` (−14 por defecto).

## Avisos
- El `#rotulo` de abajo se fuerza con `!important` en gris (en `body.claro` a1-piezas.js lo pinta en blanco).
- `encuesta`: la barra se llena sin raya vertical (la raya cruzaba el texto).
- `mapaLuz`: el nombre de los destinos de arriba va encima del icono (si no, la línea de luz lo cruza).
