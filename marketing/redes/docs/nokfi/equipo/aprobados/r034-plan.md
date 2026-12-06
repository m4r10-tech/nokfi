# r034 · Plan · M1 «Explicador animado con mascota» (con voz) · id `m1-no-dejes-que-la-ia-sume`

- **Modelo:** M1 · Explicador con mascota (referencia `salida/PILOTOS/x026-facturas-mil-cuanto-es-tuyo-v3/`),
  montador `editor4.mjs` con `"piezas":"v3"`. Mascota abajo a la izquierda; fondos lisos azul Nokfi, marino y claro
  (nada amarillo, rojo, verde ni morado); transición en círculo o barrido.
- **Tema:** IA de Nokfi · análisis de Excel. **Problema:** pasarle un Excel o un extracto a una IA y fiarse del total
  que da. **Regla de una línea:** «Las cuentas, con fórmula. La IA, para explicarlas.» Vale hoy, sin Nokfi.
- **Mecánica tomada de la referencia** (`youtube.com/shorts/maXdopJN5vg`, 2,8 M; solo la mecánica): afirmación que
  lleva la contraria en la primera frase, explicación física y cierre con pregunta.
- **Diferencia con lo aprobado:** A1 («La IA pregunta. Nokfi calcula») y A3 («La IA lee. Nokfi comprueba») son sin voz
  y tratan de agentes y facturas; aquí el tema es **tu Excel** y la regla es para el espectador. r033 se descartó por
  pisarse con este.
- **Duración:** ≈ 24 s. **Nokfi:** 17,5-20 s (≈ 73-83 %), 2,5 s de grabación en tarjeta con marco blanco, giro 2°, la
  mascota delante señalando.
- **Rótulo fijo** abajo (y≈1500-1530, 34 px): «Excel de ejemplo».

## Guion escena a escena (1080×1920)

Zonas: subtítulos y≈330 (80 px, blancos con contorno; palabra que suena en `#8EC2FF`); centro 520-1000; secundario
abajo a la derecha (x 520-1040, y 1050-1450); mascota abajo a la izquierda.

| t (s) | Frase | Centro / escena | Mascota |
|---|---|---|---|
| 0-2,5 | 1 | Hoja de cálculo dibujada (cuadrícula blanca sobre azul) con «NO DEJES QUE LA IA SUME» en texto cinético con contorno; golpe de zoom | `explica` |
| 2,5-6,5 | 2 | Calculadora dibujada con «?»; un total «12.480,50 €» que tiembla y cambia a «12.840,05 €» | `duda` → `susto` (sudor) |
| 6,5-10,5 | 3 | La hoja se alarga hacia abajo (muchas filas); un foco ilumina solo un trozo arriba con la etiqueta «solo mira esto»; el total del trozo, pequeño | `sorpresa` |
| 10,5-14 | 4 | Regla en dos líneas: «Las cuentas → con fórmula» y «La IA → para explicarlas» (azul claro sobre marino) | `senala` |
| 14-17,5 | 5 | Abajo a la derecha, una celda «=SUMA(B2:B2000)» que se escribe y da un total fijo con ✓ azul | `ok` |
| 17,5-20 | 6 | Tarjeta con la grabación `excel-cifras` (2,5 s) | `senala` |
| 20-24 | 7 | Vuelve la hoja del principio con el total fijo y ✓; «¿Le pasas tus Excel a la IA?» | `hola` |

Las cifras de 2,5-6,5 s son de ejemplo (el «total que cambia» es la idea, no una prueba de ningún servicio): sin
marcas ni logos de ninguna IA.

## Grabación de la app (nueva, 2,5 s)

- `excel-cifras`: réplica local, cuenta demo (`backend/scripts/demo-account.js`), `/app/excel/excel-salida-ventas`,
  subir un Excel de ventas inventado (unas 1.000-2.000 filas, productos genéricos) y analizar (1 crédito de la cuenta
  demo). Se ve el informe con «Cifras clave» y la gráfica. Tema claro.
- **Necesita IA en la réplica local.** Si la réplica no tiene proveedor de IA disponible, el montador no lo inventa:
  avisa a la sesión principal y se graba solo la pantalla del módulo con el archivo cargado («n filas»). Comprobar a
  ojo que las cifras clave del informe coinciden con el Excel (suma en la hoja) antes de usar la toma.

## Piezas
Mascota v3 (`explica`, `duda`, `susto`, `sorpresa`, `senala`, `ok`, `hola`), texto cinético, `objeto` `ordenador` o
hoja dibujada, `apunte` para la fórmula, `app` con marco. Todo existe; la hoja de cálculo larga puede hacerse con un
`objeto` alto o un dibujo de cuadrícula: si falta, el montador lo dice antes de crear pieza nueva.

## Comprobaciones
- Nokfi calcula sobre todas las filas (hasta 5.000) y la IA ve una muestra de 80: `backend/services/ai/prompts.js:314-325`
  (`MAX_ROWS_PER_FILE = 80`, `MAX_STATS_ROWS = 5000`); cabecera de `backend/utils/tableStats.js` («interpretan bien pero
  suman y dividen mal, y además solo ven una muestra de filas»).
- La IA copia las cifras: `prompts.js:366` (`FIGURE_RULES`: «No sumes, no multipliques ni calcules porcentajes nuevos
  tú»). Gasta 1 crédito. Rutas en `frontend/src/App.jsx:108-114`; «Cifras clave» en `es.js:853`.
- Sobre otras IA se habla en general y con «a veces», como el propio código. Sin marcas.

## Música
`1-chill-lofi-theme.mp3` (Pixabay) al 11 %.

## Texto de la publicación
«Si quieres que la IA acierte con tus números, no la dejes sumar: las cuentas, con fórmula; la IA, para explicarlas. En
Nokfi el programa suma todas las filas (hasta 5.000) y la IA solo copia esos totales para explicártelos. Excel de
ejemplo. ¿Tú le pasas tus Excel a la IA? 👇 #excel #ia #autonomos #pymes #nokfi»

## Texto para ElevenLabs

```
Si quieres que la IA acierte con tus números, no la dejes sumar.
Lee muy bien. Pero sumar, dividir y sacar porcentajes no es lo suyo. A veces se equivoca.
Y con una tabla larga, a veces solo mira un trozo. Y te da el total de ese trozo.
La regla: las cuentas, con fórmula. La IA, para explicarlas.
Una fórmula suma todas las filas. Siempre igual.
En Nokfi es así: el programa suma todas las filas, hasta cinco mil. Y la IA solo copia esos totales para explicártelos.
¿Tú le pasas tus Excel a la IA? Comenta.
```
