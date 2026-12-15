# 070 · La habitación de la IA

Método 3 (idea → prompt → a medida), estilo **Cine** (3D con Blender), voz de ElevenLabs en español (la locuta Mario),
29 s sin voz; con la voz, lo que dure la voz.

## Parte 1 · De dónde sale

- **Idea de Mario (2026-12-15):** «un vídeo cinematográfico explicando la IA de Nokfi (agentes y automatizaciones) como si
  estuviésemos en una habitación, con todos los apartados del negocio automatizados».
- **Prompt de origen:** `daniel-haida-636937` (película de producto de Taxtello, app de contabilidad; `has_remake`). Se
  toman sus reglas, no su formato 16:9:
  - un plano = una idea;
  - la app es la protagonista;
  - transiciones con objetos y con la cámara, nada de cortes;
  - contención: nada de partículas por todas partes ni efectos porque sí.
- **Referencias que dejó Mario** (`biblioteca/referencias/videos/ref-*`):
  - `ref-chatgpt-tareas-flotantes`: la IA trabajando como píldoras de estado → la píldora de cada frase.
  - `ref-recepcionista-ia-llamadas` y `ref-officely-quien-esta-hoy`: la IA como un orbe de luz que tiene presencia → el núcleo.
  - `ref-wise-get-paid`: la luz que recorre y deja cada cosa hecha → los datos que viajan por los cables.
  - `ref-orbit-terminal-naranja`: una sola luz y foco corto sobre la interfaz.
  - `ref-quadralo-*`: lo de la competencia, para **no** parecernos (ellos: móvil y portátil planos sobre noche).

## Parte 2 · Brief

**Inputs (datos reales, cuenta de demo):**
- Grabaciones de `biblioteca/grabaciones/`: Libro, Cobros (casilla «Reclamar automáticamente las facturas vencidas»),
  Impuestos (≈ 4.669,16 € del 4T), Calendario (próximo plazo en 47 días), Agentes de IA (permiso pendiente →
  Aprobar) y Webhooks (eventos).
- Funciones que existen:
  - lectura de facturas con IA;
  - recordatorios automáticos de cobro;
  - 303 y 130 estimados;
  - calendario con avisos;
  - agentes con normas del dueño y permisos (`docs/api.md` §13 bis);
  - webhooks (n8n).

**Dirección.** Idea formal: **la sala de máquinas**. Una sala redonda a oscuras con el núcleo de la IA en el centro
(una esfera de luz con dos aros) encima del negocio, un portátil sobre una mesa redonda; cada apartado sale disparado
del portátil a su sitio alrededor (idea de Mario tras ver la primera versión). La cámara está de pie dentro de la sala:
- el núcleo se enciende;
- la cámara gira de pantalla en pantalla; cada una se enciende al llegar, su cable se dibuja desde el núcleo y empiezan a
  viajar los datos (verdes; ámbar mientras el agente espera permiso);
- de Automatizaciones sale un cable que atraviesa la pared (los avisos a tus otras apps);
- cierre: la cámara sube y se aleja, la sala entera trabajando, y la marca.

**Prohibidos:**
- caras, manos e imágenes generadas;
- funciones que no existen o cifras sin fuente;
- cortes duros;
- más de un titular a la vez;
- texto en la mitad de abajo.

**Pulsos** (una frase de voz por pulso; sin voz, los tiempos de `"marcas"` del guion):

| s | Voz | En pantalla | Qué pasa |
|---|---|---|---|
| 0 | Esta es la sala de máquinas de tu negocio. | el titular, ya legible en el fotograma 0 | sala a oscuras, la esfera late dormida, la cámara entra |
| 2,9 | Tu negocio, en el centro. Y encima, la IA de Nokfi. | + «Encendida» | el portátil (el negocio) se abre y, encima, la esfera y los aros se encienden de golpe; la cámara se acerca |
| 5,4 | Lee tus facturas y las apunta en el libro. | LIBRO | giro a la pantalla del libro, se enciende, su cable crece |
| 8,2 | Reclama sola las facturas vencidas. | COBROS · «Recordatorio enviado al cliente» | la casilla de reclamar se marca en la grabación |
| 10,8 | Calcula lo que te toca pagar este trimestre. | IMPUESTOS · ≈ 4.669,16 € | |
| 13,7 | Te avisa antes de cada plazo. | CALENDARIO · 47 días | |
| 16,3 | Tu agente trabaja con tus normas: si algo no cuadra, te pide permiso. | AGENTES · «Esperando tu permiso» → «Aprobado por ti» | marco y datos en ámbar; al aprobar, verde |
| 20,7 | Y todo lo que pasa, se lo cuenta a tus automatizaciones. | AUTOMATIZACIONES · «Aviso enviado a n8n» | cable que sale por la pared |
| 23,8 | Tú pones las normas. Nokfi hace el resto. | | plano general que sube; todo late; la marca a 26,6 s |

**Movimiento:**
- cámara con inercia (curvas Bézier entre claves);
- llega a cada pantalla y sigue acercándose despacio;
- el giro entre pantallas dura unos 0,8 s, con desenfoque de movimiento;
- muelles con sobrepaso mínimo en los textos.

**Sonido:**
- de fondo, zumbido de sala;
- encendido y golpe vibrante al encenderse la IA;
- en cada pantalla, un whoosh tecno y un interruptor;
- el efecto propio de cada apartado (análisis, notificación, cálculo, aviso, confirmación al aprobar, pitidos de datos);
- golpe épico en la marca;
- música `masking-the-masters.mp3` bajita (mezcla «efectos»).

**Cierre:** marca Nokfi + nokfi.app.

## Voz

Texto en `textos-voz/070-la-habitacion-de-la-ia.txt`.

Cuando Mario deje el audio:
1. Partirlo con `fabrica/voz/partir_audio.py 070`.
2. En el guion, poner `"voz": true` y quitar `"total"`.
3. Volver a montar. La escena 3D y los textos se colocan solos con los tiempos de cada frase.
4. Revisar que los `"sfx"`, que van a segundos fijos, cuadren con la voz.
