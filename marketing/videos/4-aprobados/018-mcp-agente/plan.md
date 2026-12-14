# 018-mcp-agente · plan

Primer modelo A (sin voz, con música).

## Plan y mejoras

## Mejoras propuestas para el piloto A1 `018-mcp-agente` (revisor, 2026-12-05)

No se ha tocado el piloto. Mirado: `videos/4-aprobados/018-mcp-agente/guion.json`, `fabrica/montar/piezas/sin-voz/pagina.html` y las fotos
de `videos/4-aprobados/018-mcp-agente/entrega/_fotos/` (8.00 y 11.75). Ideas de «Lanzamiento futurista» (lanzamiento futurista, descartada como vídeo
aparte) y dos fallos que hay que arreglar antes de enseñárselo a Mario.

### Arreglar sí o sí

1. **El número de herramientas está desfasado: son 31, no 17.** Desde la S19 el MCP suma las 14 de agentes
   (`backend/routes/mcp.js:256`, `docs/api.md:738` y `:753`). Afecta a la escena `chips` («*17* herramientas») y al
   `texto` de la publicación (`guion` y `videos/4-aprobados/018-mcp-agente/entrega/texto.txt`). MODELOS.md también dice «17
   herramientas» en la ficha del piloto: que Claude principal lo corrija.
2. **Hay solapes en la escena `chips`** (foto `8.00.jpg`): `list_analyses` entra por encima de `validate_tax_id` y
   `get_analysis` por encima de `analyze`, porque cada chip viaja desde `z: -1600` con giro y cruza a los de al lado
   (`piezas/sin-voz/pagina.html:206-212`). Rompe la regla 1 de MODELOS. Que cada chip aparezca **en su sitio** (escala 0,85 → 1 y
   opacidad, sin traslación lateral) o que no empiece a entrar uno hasta que el de su fila ha llegado.
3. Con 31 no caben en dos columnas de 92 px (y 640-1376): ver la idea 5.

### Ideas de «Lanzamiento futurista» para subir el nivel

4. **Gancho con arco de luz (0-3,2 s):** antes del orbe, un arco de luz azul horizontal (semicírculo con brillo
   `#4C9BFF` → blanco, como un horizonte) que se enciende de izquierda a derecha; el orbe sube desde el arco. Da la
   estética de «anuncio caro» que sale en «Lanzamiento futurista» sin cambiar la estructura.
5. **Herramientas en cuadrícula inclinada:** en vez de dos columnas planas, una cuadrícula de 31 baldosas en un plano
   inclinado (`rotateX(50deg)`, perspectiva del `#escena`) que se aleja hacia el horizonte, agrupadas por color de borde
   en las 6 zonas del plan 019 (Facturas, Impuestos, Análisis, Tu negocio, Antes de actuar, Apuntes). Las baldosas se
   encienden por zonas al ritmo (una zona por medio tiempo). Título arriba «*31* herramientas» / «en una conexión».
   Así cabe todo, se lee la estructura y no hay solapes (rejilla fija).
6. **La pregunta flotando, con el borde brillante:** entre `codigo` y la primera `ventana`, un campo de texto suelto en
   3D (sin ventana alrededor, borde que brilla y gira la luz) donde se escribe la pregunta del agente y de él sale la
   llamada a la herramienta. Debe ser una pregunta que **esa herramienta** responde: `calculate_vat` calcula el IVA de
   un importe (ejemplo del Playground `{ amount: 1210, includes_vat: true }`, `frontend/src/utils/devSnippets.js:17`),
   así que «¿Cuánto IVA llevan 1.210 €?», **no** «¿cuánto IVA pago este trimestre?» (el MCP no tiene herramienta de
   trimestre; `GET /tax/quarter` es solo de la API REST, `docs/api.md:693`).
7. **Ventanas que salen de la luz:** en las escenas `ventana`, que la ventana nazca de una línea de luz (se abre en
   altura desde 0 px con el borde brillando) en lugar de entrar volando desde un lado; alternar con la entrada actual
   para no repetir lo mismo tres veces seguidas (IVA, 130 y plazos entran ahora igual).
8. **Cierre con destello del logo:** el nodo con el logo entra desde el arco del gancho (cierra el círculo) con un
   destello radial en el tiempo fuerte; debajo de «Claves reales en Pro y Max» añadir «Pruébalo con `nk_test_` en
   cualquier plan» (cierto: `docs/api.md` §10).

### Detalle técnico

9. **La lupa se ve algo blanda** (foto `11.75.jpg`): las grabaciones son 360×640 a escala 3 (1080 px) y la lupa amplía
   ×1,75-2,2. O grabar los clips de la lupa a escala 4-5 (`deviceScaleFactor`), o bajar `zoom` a ≤ 1,4 y compensar con
   un recorte más estrecho de la `marca`.
