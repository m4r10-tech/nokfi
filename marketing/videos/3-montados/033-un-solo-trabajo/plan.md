# 033-un-solo-trabajo · plan

Réplica del anuncio que pasó Mario el 2026-12-10 (`referencia/referencia.mp4`, fuera de git), con funciones reales de
Nokfi. Primer vídeo del modelo **AN · réplica de anuncio** (`sin-voz.mjs`, `"estilo": "anuncio"`, piezas en `piezas/sin-voz/v4.js`).
Mario lo pidió así: aquí la app es la protagonista (excepción a «el vídeo resuelve un problema»).

## 1 · Investigación

### La referencia, desmontada

Anuncio de un programa de gestión para autónomos (otra marca; no se copia nada suyo: ni nombre, ni textos, ni
titulares de prensa). 70,2 s, 576×1024, 30 fps, voz en off y música, −14,0 LUFS.

| Tramo | Qué se ve | Cómo se edita |
|---|---|---|
| 0-7 s | collage de recortes de prensa con cifras de horas y euros perdidos en trámites | recortes que entran y se apilan, desenfoque de movimiento, sonido de caos |
| 7-10 s | «Ser autónomo no debería sonar **ASÍ.**» | titular palabra a palabra; «ASÍ.» gigante con degradado azul-violeta, entra desenfocado |
| 10-12 s | la marca | logo que se enfoca, la música se abre |
| 12-62 s | una función por frase: titular arriba con una palabra en color y, debajo, portátil o móvil con la app real; de la pantalla salen tarjetas en 3D (cifras, facturas, modelos) | plano cada ≈ 4 s, cámara que se acerca despacio, tarjetas con brillo y estela, transiciones con desenfoque, alguna sección con fondo de color entero |
| 62-66 s | «Ser autónomo son ~~DOS~~ trabajos» → «vuelve a ser **UN SOLO** trabajo» | tachón y cambio de palabra |
| 66-70 s | logo + botón «Prueba … gratis» + web | botón con brillo que pasa |

Por qué engancha: cifra que duele en el primer segundo, un contraste sonoro («así» / «así»), ritmo constante de una idea
por plano y la app real como prueba de cada promesa.

### Pasado a Nokfi (comprobado)

| Promesa | En Nokfi | Comprobación |
|---|---|---|
| 10 declaraciones al año | 303 ×4, 130 ×4, 390 y renta (100): las que salen en el calendario fiscal de la app para un autónomo en estimación directa | pantalla Calendario de la réplica (plazos de 2026: 30 ene, 20 abr, 30 jun, 20 jul, 20 oct) |
| IVA e IRPF a la vista | Finanzas › Impuestos: lo que toca pagar este trimestre, 303 y 130 | `docs/proyecto.md` §0; grabación `pc-impuestos` |
| Cuánto apartar | barra «Llevas apartado / Te faltan» | grabación `mv-impuestos` |
| Facturas al momento, con VERI*FACTU | emisión de facturas con registro VERI*FACTU (el envío a la AEAT está apagado: el registro sale «Pendiente»; no se dice que se envíe) | `docs/proyecto.md` §0; grabación `pc-factura` |
| Quién te debe y se lo recuerda | Cobros: vencido, y «Reclamar automáticamente las facturas vencidas» (recordatorio a los 7, 30 y 60 días) | pantalla Cobros |
| Libro al día | Finanzas › Libro | grabación `pc-libro` |
| Calendario con avisos | Calendario: próximo plazo y «Avisarme por email» 7 días y 1 día antes | grabación `mv-calendario` |
| 14 días gratis | prueba de 14 días del plan Mini (con tarjeta) | `docs/proyecto.md` §2 |

Fuera, porque Nokfi no lo hace o la réplica no lo puede enseñar: conectar el banco, que una gestoría presente los
modelos, el chat que responde (la réplica local no tiene IA) y los gastos «deducibles» señalados.

## 2 · Preparación (plan de edición)

- **Modelo:** AN1 réplica de anuncio · `sin-voz.mjs` con `"estilo": "anuncio"` · 44,4 s sin voz (con voz, lo que dure la voz + 3 s).
- **Música:** `music-promotion.mp3` (Pixabay; 117,45 BPM). Suena apagada (paso bajo, 50 %) durante el gancho y se abre
  de golpe con la marca (7,6 s); desde ahí, un plano cada 8 tiempos (4,09 s).
- **Zonas:** titular desde 250 · 72 px de aire · objeto (dispositivo y tarjetas) hasta 1410, x de 120 a 960 · rótulo 1436.
- **Rótulos fijos:** «Calendario fiscal 2026 · autónomo en estimación directa» (gancho), «Cuenta de ejemplo · datos
  inventados» (app) y «Plan Mini · 14 días de prueba» (cierre).

| s | Escena | Titular | Pieza | Sonido |
|---|---|---|---|---|
| 0-5,0 | papeles | Un autónomo presenta / **10 declaraciones** al año (el 10 cuenta con las tarjetas) | 10 tarjetas de plazos caen en un montón; luego Facturas, Gastos, Cobros, Plazos | un clic por tarjeta, timbres, pop |
| 5,0-7,6 | palabra | Ser autónomo / no debería ser | **ASÍ.** gigante (6,2 s) sobre el montón borroso | barrido, golpe |
| 7,6-9,6 | marca | Con Nokfi, es así. | logo nokfi que se enfoca y destello | acorde; entra la música |
| 9,6-13,7 | portátil | Tu **IVA** y tu **IRPF**, / siempre a la vista. | Impuestos; saltan «≈ 4.710,57 €» y los cuadros 303 y 130 | pop |
| 13,7-17,8 | móvil | Sabes en todo momento / cuánto **apartar**. | Impuestos en el móvil; salta la tarjeta con la barra de apartado | pop |
| 17,8-21,9 | portátil | Tus facturas, **al momento**, / con **VERI*FACTU**. | factura F2026-0001; saltan el total 1.210,00 € y el registro VERI*FACTU | pop |
| 21,9-26,0 | portátil | Ves **quién te debe**, / y Nokfi se lo **recuerda**. | Cobros; saltan «Vencido 3.448,50 €» y la casilla de reclamar | pop |
| 26,0-30,1 | portátil, fondo azul | Tu libro de facturas, / siempre **al día**. | Libro; saltan Ingresos e IVA a pagar | pop |
| 30,1-34,2 | móvil | Y un calendario que te / **avisa** de cada plazo. | Calendario; saltan «Próximo plazo · 41 días» y «Avisarme por email» | pop |
| 34,2-40,3 | dos | Ser autónomo son **DOS** trabajos → Con Nokfi, vuelve a ser **UN SOLO** trabajo. | tachón a 35,8 s, cambio a 37,1 s | golpe, barrido, acorde |
| 40,3-44,4 | cta | — | logo, botón «Pruébalo 14 días gratis», nokfi.app | acorde, ding |

**Texto para ElevenLabs** (lote 13; una frase por línea; cada escena del guion lleva su `frase`):

```
Un autónomo presenta diez declaraciones al año.
Y entre medias, facturas, gastos y cobros.
Ser autónomo no debería ser así.
Con Nokfi, es así.
Tu IVA y tu IRPF, siempre a la vista.
Sabes en todo momento cuánto apartar.
Tus facturas, al momento, y con verifactu.
Ves quién te debe, y Nokfi se lo recuerda.
Tu libro de facturas, siempre al día.
Y un calendario que te avisa de cada plazo.
Ser autónomo son dos trabajos.
Con Nokfi, vuelve a ser uno solo.
Pruébalo catorce días gratis.
```

**Publicación:** el `texto.txt` de la entrega (qué se ve, «cuenta de ejemplo con datos inventados» y 5 etiquetas).

## 3 · Montaje (2026-12-10)

- Grabaciones nuevas en la biblioteca `anuncio` (`biblioteca/grabaciones/anuncio/grabacion.json`): réplica
  local, cuenta de ejemplo, tema oscuro, `SHOTS_DATE=2026-12-10`; escritorio 1280×800 a escala 1,5 y móvil 390×844 a
  escala 2. La factura se emite en la réplica antes de grabar (`preparar`).
- Montado **sin voz** (versión de música) a la espera del lote 13: `entrega/video.mp4` (44,4 s, 1080×1920, 30 fps),
  `video-sin-musica.mp4`, `portada.png` (1,9 s) y `texto.txt`. Montaje entero: 2,4 min.
- Medidas: con música −14,0 LUFS, pico −4,8 dB; sin música −16,1 LUFS, pico −1,5 dB; sin negros. El gancho (0-7,5 s)
  queda a −23 LUFS a propósito: la música entra de golpe con la marca.
- Probado también el camino **con voz** (con la voz de V1 en una copia, solo para comprobar): las escenas se colocan
  solas por `frase`, el vídeo dura lo que la voz + 3 s, −14,2 LUFS, pico −1,2 dB.
- Cuando llegue la voz: cortarla con `partir_audio.py 33` (texto en `textos-voz/033-un-solo-trabajo.txt`), poner `"voz": true` en el guion, `--foto` en
  los cambios de escena y montar. Revisar el tramo «dos»: su tachón (1,6 s) y su cambio (2,9 s) van fijos dentro de la
  escena y quizá haya que moverlos a la frase 12.

**Visto por Mario (2026-12-10): «está bien», con un arreglo pedido (hecho: ver «Segunda pasada»).**
- **Recortes del portátil:** algunos recuadros que saltan del portátil (`saltos`) quedan mal cortados: el corte parte
  textos o deja trozos de otros elementos. Revisar cada `desde` para que el recorte siga los bordes de un elemento
  entero de la app, con margen.
- **Jerarquía texto/recuadro:** el titular y el recuadro recortado no deben pisarse ni competir: separación clara (zona,
  tamaño y fondo distintos) para que se lea primero el texto y después el recuadro.

**Defectos que se vieron en el primer montaje:**
1. En los planos de portátil la app se ve pequeña (solo se lee lo que salta). Es como en la referencia, pero se puede
   agrandar el portátil o acercar la cámara.
2. Detrás de «ASÍ.» queda una mancha borrosa del montón de tarjetas (se ve como textura, no como texto).
3. Sin voz, el gancho se entiende solo leyendo; con voz ganará mucho (la referencia lleva voz).

### Segunda pasada: composición y recortes (2026-12-10)

Mario: «Los recortes que se hacen cuando se sacan del "portátil" hay algunos que quedan mal cortados; que haya una
jerarquía para que haya una separación de lo que sería el texto y el recuadro.»

- **Recortes de elementos reales.** El grabador mide las cajas que pide `grabacion.json` (`cajas`) y cada tarjeta del
  guion pide `crop: { caja, margen }`. Recorte a recorte:

  | Escena | Antes | Ahora |
  |---|---|---|
  | IVA e IRPF · «te tocará pagar» | rectángulo a mano | `pagar`: importe, plazo y barra, sin el campo de «Guardar» |
  | IVA e IRPF · 303 y 130 | cortadas por abajo (se sacaban antes de bajar la página) y el botón del chat dentro | `m303` y `m130` tras bajar: del título al «Resultado», sin la nota larga ni el botón del chat |
  | Cuánto apartar (móvil) | toda la tarjeta, con el campo y «Guardar» | `apartar`: importe, plazo y barra |
  | Factura · totales | «Base» cortado por la izquierda | `totales`: Base, IVA y Total completos |
  | Factura · VERI*FACTU | metía «Huella C0…» cortado | `verifactu`: icono, «Registro VERI*FACTU · Alta» y «Pendiente» |
  | Cobros · vencido | con un trozo vacío y bordes de otras tarjetas | `vencido`: la tarjeta entera |
  | Cobros · reclamar | tira de lado a lado, pegada a los bordes del lienzo | `reclamar`: casilla y título (margen [4, 14] para no coger la línea de debajo) |
  | Libro · ingresos e IVA | bien | `ingresos` e `iva`, misma fila |
  | Calendario · plazo y avisar | bien | `plazo` y `avisar` |
- **Jerarquía.** Zonas fijas (titular desde 250, 72 px de aire, objeto hasta 1410, rótulo a 1436, nada a la derecha de
  960). Las tarjetas se colocan solas en la zona del objeto y en su propio plano (borde, sombra, radio, leve inclinación
  que flota); el portátil o el móvil se oscurece y se desenfoca detrás. Primero entra el titular, luego el dispositivo, y
  la tarjeta salta a 1,35-1,4 s, con el titular ya leído. Reglas en `docs/OFICIO.md` (04 · Composición) y medidas en
  `docs/FABRICA.md` (estilo anuncio).
- **App pequeña (defecto 1): arreglado.** Escritorio regrabado a 1024×640 a escala 2 (antes 1280×800 a 1,5: la app sale
  un 25 % más grande) y la cámara se acerca (×1,6) a la caja que va a saltar.
- **Mancha detrás de «ASÍ.» (defecto 2): arreglado.** El montón se desenfoca y desaparece del todo antes del golpe.
- Al subir el rótulo a 1436 (zona segura de TikTok), los chips «Cobros» y «Plazos» del gancho suben a 1310 y 1240.
- Grabaciones nuevas en la biblioteca `anuncio` (las seis; `pc-impuestos` espera 2 s y baja en 0,7 s para que los
  modelos salgan ya enteros).

**Queda:** la voz (defecto 3); el tramo «dos» con voz; `video-sin-musica.mp4` da −16,1 LUFS (igual que antes, toca al
sonido). Las tarjetas de 303 y 130 van una al lado de otra y su letra pequeña se lee justa.
