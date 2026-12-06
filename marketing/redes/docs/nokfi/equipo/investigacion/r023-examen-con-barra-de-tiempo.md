# r023 · El examen con barra de tiempo («¿cuántas aciertas?»), sin voz

## Referencias
| Enlace | Cuenta | Visualizaciones (buscador de YouTube, 2026-12-06) | Fecha | Duración |
|---|---|---|---|---|
| https://www.youtube.com/shorts/jQCBixTpbPY | Liberty Quiz | 3,1 M | 2026-09-01 | 57 s |
| https://www.youtube.com/shorts/C2XYmwRlx60 | Liberty Quiz | 1 M | 2026-11-28 | 56 s |

Canal en español («Quiz de cultura general»). Se vio la hoja de imágenes pública (1 fotograma por segundo), sin sonido:
**no se sabe si lleva voz**. Sale una mano con un rotulador que marca las respuestas: nosotros la quitamos.

## Mecánica segundo a segundo (C2XYmwRlx60)
| s | Qué pasa |
|---|---|
| 0-2 | Una hoja de examen blanca, a pantalla casi completa, sobre fondo verde. Título «CULTURA GENERAL». Se ven las preguntas 1-3 con tres opciones cada una y un icono (globo terráqueo, pagoda). |
| 2-4 | La pregunta 1 se subraya en rojo. Debajo aparece una **barra de tiempo roja** que se vacía (unos 5 s). |
| 4-9 | La barra se acaba; la respuesta correcta se marca con un ✓ rojo (Rusia). |
| 9-50 | Se repite con las preguntas 2-5; la hoja se desplaza hacia arriba para enseñar la siguiente. Al final, la hoja entera con todos los ✓. |
| 50-56 | (supuesto) Recuento «¿cuántas has acertado?». |

## Por qué engancha
- **Reto personal con reloj:** el espectador contesta mentalmente antes de que se acabe la barra. Cada pregunta es un
  bucle de 8-10 s con su propio final.
- La hoja entera se ve desde el principio: el espectador sabe cuántas faltan y se queda hasta la última.
- Comentarios gratis: «yo saqué 4/5».

## Voz
**Funciona sin voz:** las preguntas están escritas, la barra marca el ritmo y un «tic-tac» y un «ding» bastan.

## Cómo se aplicaría a Nokfi
**Problema:** reglas del autónomo que casi todo el mundo falla y que nadie se atreve a preguntar.

Hoja de examen dibujada, «EXAMEN DEL AUTÓNOMO · 3 preguntas», sin mano: el ✓ se dibuja solo (trazo de M2). Barra de
tiempo en azul Nokfi.

| Pregunta | Opciones | Correcta | Fuente (en el banco de problemas) |
|---|---|---|---|
| 1. Primer año como profesional: ¿qué retención pones? | 15 % · 7 % · 0 % | **7 %**, el año de alta y los dos siguientes, si se lo comunicas por escrito al cliente | RIRPF art. 95.1 (banco nº 7) |
| 2. Trabajo para una empresa terminado el 20 de marzo: ¿hasta cuándo puedes hacer la factura? | El mismo día · Antes del 16 de abril · Cuando cobres | **Antes del 16 de abril** | RF art. 11.1 (banco nº 11) |
| 3. La factura de anuncios de Meta llega sin IVA: ¿qué haces en tu 303? | Nada · La pago con IVA · Lo pongo como devengado y deducible: se anula | **La tercera** | LIVA arts. 84.Uno.2.º y 97.Uno.4.º (banco nº 9) |

- Cierre (al 80 %): «Las tres, comprobadas en Nokfi»: 2 s de la calculadora de retención con el 7 % elegido
  (`frontend/src/utils/spainRates.js`, opción 7 %). Las preguntas 2 y 3 solo se nombran: Nokfi no avisa del día 16 ni
  trata las facturas de Meta.
- **Llamada social:** «¿Cuántas has acertado? Comenta 0, 1, 2 o 3.»
- Rótulos de alcance fijos: «profesionales» (pregunta 1), «cliente empresa o autónomo» (pregunta 2).

## Riesgos
- Más de 3 preguntas no cabe en 25-30 s con 8 s por pregunta.
- La hoja con preguntas y opciones tiene mucho texto: comprobar que se lee en el móvil (letra de 54 px o más).
