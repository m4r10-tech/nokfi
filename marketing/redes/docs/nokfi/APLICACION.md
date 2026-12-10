# Nokfi · cómo aplicamos el método

> **Desde diciembre de 2026, para producir un vídeo se sigue [`GUIA-PRODUCCION.md`](GUIA-PRODUCCION.md)**; el estado,
> en [`ESTADO.md`](ESTADO.md). Este documento conserva las decisiones fijas, las carpetas y el histórico de la etapa 2
> (§4-§7 y §10-§11 describen esa etapa).
>
> El método general está en [`../metodo/`](../metodo/00-INDICE.md). Aquí solo va lo propio de
> Nokfi: decisiones de Mario, herramientas, carpetas, voz y estado. Última revisión: 2026-12-08.
>
> **Vídeo de referencia**: `x001` («Todo lo que ofrece Nokfi en 60 segundos»), aprobado por
> Mario el 2026-10-12. A partir de él se varían ganchos, movimientos y velocidad
> ([`REGISTRO-VARIANTES.md`](REGISTRO-VARIANTES.md)).

## 1. Decisiones fijas de Mario

1. **Solo TikTok** (@nokfi4). Sin publicidad de pago.
2. **El vídeo resuelve un problema del espectador** (Mario, 2026-12-05); la app real (cuenta de
   ejemplo, datos ficticios) aparece como prueba breve al 70-85 %. Sin caras, manos ni imágenes
   generadas. Solo lo que Nokfi ya hace. (Hasta diciembre: «se enseña la app real».)
3. **Todo vídeo lleva voz**, salvo los modelos A (sin voz, con música y efectos).
4. **Voz**: ElevenLabs, voz «Martin Osborne – Deep and Passionate», con el plan de Mario para
   uso publicitario. La genera él. Publicaciones marcadas como contenido con IA.
5. **Gratis por defecto**: la voz es la única herramienta de pago.
6. **Imagen**: aire a los lados, letra contenida, edición realista y muy animada.
7. **Mario sube a mano** desde `salida/PARA-SUBIR/`. Buffer automático solo como «modo viaje».
8. **Nunca en ráfaga**: TikTok penalizó la cuenta el 11-12 de octubre por publicar muchos
   vídeos seguidos (los siguientes se quedaron en 0-10 visualizaciones). Mínimo 4-5 horas
   entre vídeos.
9. **Lotes con visto bueno**: nada se fabrica en masa sin que Mario apruebe el lote anterior.

## 2. Quién hace qué

| Tarea | Quién |
|---|---|
| Guiones, grabaciones, montaje, control de calidad | Claude |
| Leer y aprobar los textos de voz; locutarlos en ElevenLabs | Mario |
| Visto bueno de cada vídeo (puerta 3 del control de calidad) | Mario |
| Subir a TikTok y apuntar las cifras | Mario |
| Modo viaje, solo cuando Mario lo pide | Claude |

## 3. Carpetas

Ningún archivo suelto: solo `README.md` vive en la raíz de `marketing/redes/`.

```
marketing/redes/
├── README.md
├── docs/
│   ├── metodo/        el método general (00-12)
│   └── nokfi/         esta aplicación, banco de ganchos, registro de variantes, estilo, música, estado
├── video/
│   ├── guiones/       un JSON por vídeo (x001…) + _biblio.json (índice de grabaciones)
│   ├── herramientas/  editor4.mjs y a1.mjs (montadores actuales), grabar-clips-hd.js, grabar-agentes.js,
│   │                  partir_audio.py, revisa_audio.py, generar-*.py, estado.py (escribe docs/nokfi/TABLERO.md);
│   │                  histórico: editor.mjs, editor3.mjs y, de la etapa 1, montar.mjs, tarjetas.mjs y serie.py
│   ├── recursos/      fuentes/ y musica/
│   └── voz/           audio cortado por vídeo (no versionado)
├── plantillas/        tarjetas de imagen de la etapa 1
├── buffer/            viaje.mjs, .env (claves) y publicaciones/ (historial de la etapa 1)
└── salida/            no versionado
    ├── PILOTOS/       todo lo montado, aprobado o no (una carpeta por vídeo)
    ├── VIDEOS-TOP/    copias de los favoritos de Mario
    ├── _equipo/       bandeja de los subagentes (ver EQUIPO.md)
    ├── PARA-SUBIR/    un vídeo aprobado por carpeta, en orden (solo Mario)
    ├── SUBIDOS/       lo ya publicado
    ├── lotes-voz/     una carpeta por lote (texto.txt + el audio) y _indice/ (lotes.json, VOZ.txt)
    ├── video/_biblio/ grabaciones de la app (etapa 2)
    ├── video/_biblio-hd/ grabaciones HD actuales (a1, agentes, ia, lote06, piloto)
    ├── _control/      estado del modo viaje
    ├── _registro/     versiones anteriores y hojas de revisión
    └── _PAPELERA/     etapa 1 y motores de voz retirados; se puede borrar entera
```

Carpeta de entrega: `PARA-SUBIR/NNN-tema/` con `video.mp4`, `portada.png`, `texto.txt`,
`titulo.txt` y `portada-ms.txt`.

## 4. Existencias (etapa 2, histórico)

> Inventario de octubre. Las grabaciones actuales van a `salida/video/_biblio-hd/` y los lotes de voz llegan ya al 11
> ([`ESTADO.md`](ESTADO.md)).

**Grabaciones** (`salida/video/_biblio/clips/`, índice en `video/guiones/_biblio.json`): 66
planos a 1080×2340 y 30 fps, unos 28 minutos.

| Zona | Grabado | Falta o flojo |
|---|---|---|
| Negocio | Inicio · Finanzas · impuestos · cobros · previsión de caja · gastos fijos · libro · factura nueva (vacía y rellenándose) · calendario · diagnóstico e informe · cuestionario · calculadoras · Excel (4 pantallas) · sector · historial · configuración · ayuda | **Lectura de una factura por foto** (el entorno local no tiene IA) · facturas emitidas (sale vacía) · escenarios de caja en detalle |
| Web pública | portada · precios · documentación de la API · guías · entrada · calculadoras (IVA, retención, cuota, coste de empleado, precio por hora) · validador de NIF · calendario | — |
| Desarrolladores | portada · claves · Playground (NIF, IVA, retención, 130, trimestre, calendario, uso) · webhooks · plantillas de n8n | registro de llamadas y clientes (salen vacíos) · servidor MCP (no hay pantalla: va en tarjeta) |

Avisos sobre planos concretos: `facturanueva` enseña un aviso amarillo de datos pendientes
(usar `factura` o `facturarellena`); el texto del `informe` dice «0 €» (usar solo la nota);
en `ayuda` sale el nombre de Mario.

**Voz** (`salida/lotes-voz/`, una carpeta por lote con `texto.txt` y el audio dentro): locutados
y montados, `explicativo-60s/`, `lote-01/` (x002-x006), `lote-02/` (x007-x009) `lote-03/`
(x010-x014) y `lote-04/` (x015-x017). Escrito y pendiente de leer y locutar: `lote-05/` (x018-x022). El audio se guarda **dentro de la carpeta de su lote**, con
cualquier nombre. `_indice/lotes.json` dice qué vídeos y frases lleva cada lote.

## 5. Órdenes (etapa 2)

> Las órdenes actuales (`grabar-clips-hd.js`, `editor4.mjs`, `a1.mjs`): [`GUIA-PRODUCCION.md`](GUIA-PRODUCCION.md) §3.

Desde la raíz del repositorio. **Un solo proceso pesado a la vez.**

```bash
# Grabar planos (añadirlos después a video/guiones/_biblio.json)
cd backend && PLAYWRIGHT_CORE=$(realpath ../../n8n-nodes-nokfi/node_modules/playwright-core) \
  taskset -c 0,1 nice -n 19 node scripts/redes-clips.js <archivo-de-clips.json>

# Cortar la voz de un lote (primero en prueba)
marketing/redes/video/.asr/bin/python marketing/redes/video/herramientas/partir_audio.py lote-01 --tempo 1 --prueba

# Fotogramas de prueba y montaje completo
PLAYWRIGHT_CORE=$(realpath ../n8n-nodes-nokfi/node_modules/playwright-core) nice -n 19 \
  node marketing/redes/video/herramientas/editor.mjs marketing/redes/video/guiones/<id>.json --foto 0.5 8 20
PLAYWRIGHT_CORE=… taskset -c 0,1 nice -n 19 ionice -c 3 \
  node marketing/redes/video/herramientas/editor.mjs marketing/redes/video/guiones/<id>.json

# Ver los vídeos en el navegador
cd marketing/redes/salida && python3 -m http.server 8765 --bind 127.0.0.1

# Modo viaje (solo si Mario lo pide)
node marketing/redes/buffer/viaje.mjs estado | lanzar --simular | lanzar [--al-dia N] | parar
```

## 6. El montador (`editor.mjs`)

Dibuja cada fotograma en `editor-pagina.html` según el tiempo y lo une con ffmpeg. El guion
(`video/guiones/<id>.json`) dice, por escena: tipo (`titulo`, `seccion`, `app`, `cierre`),
frases que cubre, etiqueta de serie, título, planos (`clip`, `desde`, `foco`, `zoom`, `peso`)
y rótulos (`texto`, `en`, `y`, `lado`, `plano`). `subtitulos` permite que se lea algo distinto
de lo que se dice («nokfi punto app» → «nokfi.app»).

- Una pasada completa de 56 s tarda **unos 30 minutos** en este portátil: primero `--foto`,
  y los cambios, todos juntos.
- Qué opciones de variación están construidas: tabla al final de `REGISTRO-VARIANTES.md`.
- `--rehacer-cierre` redibuja solo la última escena; `--rehacer-sonido` vuelve a mezclar el
  sonido sin dibujar nada (segundos).
- `montar.mjs`, `tarjetas.mjs` y `serie.py` son de la etapa 1 (pantalla completa, letra
  grande). Se conservan porque `tarjetas.mjs` tiene recursos aprovechables (terminal, chat,
  gráfico, calendario) que hay que pasar al montador nuevo.

## 6 bis. El montador de la etapa 3 (`editor3.mjs`, diciembre de 2026)

Para los pilotos del lote 6 (x023-x032). Cambia la composición: **la app a pantalla completa** (la grabación
HD de `salida/video/_biblio-hd/<lote>/<tema>/`, 1080×1920, llena el lienzo) o en una caja ampliada, fondos lisos,
letra clave ≥ 47 px y nada por debajo de 30 px. Cortes secos con un golpe de zoom; acercar solo a una tarjeta de
media anchura (con toda la anchura de la app, zoom ≤ 1,12 o se corta por los lados).

- Guion: `elementos` con tiempos «ancla» (`"3"`, `"3$"`, `"4/palabra"`, `"2+0.4"`). La palabra se busca tal como
  la escribió Whisper (los números van en cifras: `"2/25"`, no `"2/veinticinco"`).
- Tipos: `app` (también `caja`, `camaras`, `juega`, `libre` + `corte`), `fondo`, `texto`, `cifra`, `sello`, `tacha`,
  `cascada`, `chat`, `busca`, `hoja`, `barra`, `doc` (recorte de un documento con subrayado), `resalta` (marco sobre
  la app que oscurece el resto) y `pasos`.
- Subtítulos: `subsY` por plano (arriba 330, abajo 1290-1440) para no tapar el dato.
- Salida: `salida/PILOTOS/<id>/` (no `PARA-SUBIR` hasta que Mario los apruebe). Exporta H.264 High CRF 16.
- Uso: igual que `editor.mjs` (`--foto t1 t2 …`, `--rehacer-sonido`).

## 6 ter. El montador del modelo M1 (`editor4.mjs`)

Modelo «explicador animado con mascota», aprobado el 2026-12-02: receta completa en [`MODELOS.md`](MODELOS.md).
Añade a `editor3.mjs` los tipos `mascota` (poses por ancla), `icono` (biblioteca SVG, `anim`, `vuela`), `particulas`,
la cámara global del guion (`camara`: golpe y temblor), fondos con `trans` (círculo, barrido, sube) y `patron`, y
subtítulos arriba con contorno. Mismo uso que `editor3.mjs`; sale a `salida/PILOTOS/<carpeta>/`.

## 7. Series (etapa 2, histórico)

> Desde el 2026-12-02 los colores siguen la regla 3 de [`MODELOS.md`](MODELOS.md): blanco, azules, gris y negro; nada
> verde ni morado.

| Serie | Etiqueta | Color |
|---|---|---|
| Autónomos y negocios | `AUTÓNOMOS` | azul `#2F7FE0` |
| Calculadoras gratis | `CALCULADORA` | verde `#22B07D` |
| Desarrolladores (API, MCP, n8n) | `API` | violeta `#8B5CF6` |
| Qué es Nokfi / recorridos | `NOKFI` | azul claro `#38BDF8` |

Marca: azul Nokfi `#1456A2`, Plus Jakarta Sans (ExtraBold y SemiBold), fondo `#070D18`.
Música: las tres pistas de [`musica-licencias.md`](musica-licencias.md).

## 8. Publicación

- **A mano**, desde `PARA-SUBIR/`; lo subido pasa a `SUBIDOS/`.
- Huecos: **13:30 y 22:30** (dos al día como mucho); si se quiere más, 09:00 y 18:00.
- La cuenta viene de una penalización: empezar con **uno al día**.
- **Modo viaje** (`buffer/viaje.mjs`): toma `PARA-SUBIR` en orden desde el último publicado,
  llena Buffer hasta 10 (tope del plan gratuito), respeta 4 horas mínimas y se frena a las 200
  peticiones al día (la API admite 250). Probado solo en simulación: **la primera vez de
  verdad, con Mario delante**. Buffer está a cero desde el 2026-10-12.

## 9. El equipo

Desde el 2026-12-10, PC nuevo: 12 núcleos, 14 GB. Ya no hay límites de rendimiento en los montadores actuales
(`editor4.mjs`, `a1.mjs`), los grabadores HD ni Whisper. El portátil anterior (4 núcleos, 8 GB, se apagaba por calor)
obligaba a `taskset -c 0,1`, `-threads 2` y pausas por encima de 72 °C; los montadores históricos (`editor.mjs`,
`editor3.mjs`, `serie.py`) aún las llevan. Nada de modelos de voz en local.

## 10. Historia y lecciones

- **Etapa 1 (10-12 oct.)**: 15 vídeos publicados y 49 montados con voz sintética local, a
  pantalla completa. Se paró: la voz seseaba, los vídeos eran de molde, y publicar en ráfaga
  hundió el alcance. Está en `salida/_PAPELERA/etapa-1/`.
- Automatizar la cola contra Buffer cada 10 minutos agotó el cupo diario de su API.
- TikTok sirve los vídeos a 576×1024 aunque se suba más calidad.
- **Etapa 2 (desde el 12 oct.)**: voz de ElevenLabs por lotes, montador nuevo, entrega manual.
  `x001` es la base aprobada.

## 11. Dónde estamos

**Estado actual (diciembre de 2026) y cómo seguir: [`ESTADO.md`](ESTADO.md).** Lo de abajo es el histórico de octubre-diciembre.

- **x001** aprobado (F1 Recorrido). Tiene dos mejoras preparadas sin remontar.
- **x002-x009** (lotes 1 y 2): montados, cada uno en un formato distinto; pendientes del visto
  bueno de Mario. x002 ya lleva la frase 3 nueva («Finanzas e Impuestos»).
- **x010-x014** (lote 3): voz recibida el 13 de octubre, cortada y revisada; montados en F3, F2,
  F6, F4 y F8. Pendientes del visto bueno de Mario.
- **x015-x017** (lote 4): voz recibida el 13 de octubre; montados en F7, F5 y F9. Pendientes
  del visto bueno de Mario. 
- **Lote 5** (x018-x022): texto escrito en `salida/lotes-voz/lote-05/`, sin locutar.
- **Lote 6** (x023-x032, etapa 3): diez pilotos, uno por formato nuevo (`salida/lotes-voz/lote-06/PILOTOS.md`);
  voz recibida el 1 de diciembre (se usa la segunda toma), montados con `editor3.mjs` en `salida/PILOTOS/`.
  Rechazados por aburridos (lección I9). El prototipo **x026 v2** (modelo M1, `editor4.mjs`) se aprobó el
  2026-12-02: es el modelo de referencia ([`MODELOS.md`](MODELOS.md)).
- **Lote 7** (x033-x037, candidatos P1, J1, D1, D3 y P2 de [`MODELOS.md`](MODELOS.md)): voz recibida el 3 de diciembre (primera toma; x036, segunda); montados con
  `editor4.mjs` y `editor4-piezas2.js` desde `generar-lote07.py`. Pendientes del visto bueno de Mario.
- **Lote 6, resto en v3** (x025 con M4, x027 con M1, x029 y x030 con M5, x032 con M2; sin voz nueva): guiones generados con `video/herramientas/generar-v3b.py`. Antes de publicar x030, comprobar si el RDL 43/2026 se ha convalidado.
- Estado por vídeo: `REGISTRO-VARIANTES.md`.

Sustituir una frase: `…/partir_audio.py --retoque <id> <nº de frase> <audio> ["texto nuevo"]`.
