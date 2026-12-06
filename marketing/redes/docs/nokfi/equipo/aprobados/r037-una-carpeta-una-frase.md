# r037 · «Te subo el nivel»: una carpeta de facturas y una sola frase, con voz

## Referencia
| Enlace | Cuenta | Visualizaciones (página del vídeo, 2026-12-06) | Fecha | Duración |
|---|---|---|---|---|
| `youtube.com/shorts/LcrPS1-jacs` «TRUCO CLAUDE EXCEL AUTOMATIZADO» | maxmaxdata | 689.083 | 2026-01-22 | 153 s |

Visto en la hoja de fotogramas (1 cada 2 s), sin sonido. Pantalla partida con presentador: solo la mecánica.

## Mecánica segundo a segundo
| Tiempo | Qué pasa |
|---|---|
| 0-6 s | «TRUCO CLAUDE · AUTOMATIZA EXCEL»; «de manera superprofesional, sin que sepas ni media fórmula, y en tiempo récord» |
| 6-14 s | **El problema:** «abro un archivo Excel como este de ventas… quinientas y pico líneas… y no tengo ni idea de lo que contiene» |
| 14-30 s | «PASO #2/3»: lo instala desde el menú (flechas rojas) |
| 30-50 s | Nivel 1: «crea una columna para sacar el IVA» → la columna aparece «sin tocar ni media celda» |
| 50-80 s | «Pues permíteme que te suba el nivel»: tablas dinámicas con gráficos y mapas de calor |
| 80-130 s | «Espera, que quieres todavía más»: pestaña de **resumen ejecutivo**: «el total de ventas…», «el país que más…», «en septiembre con el lanzamiento…» |
| 130-153 s | «Te recomiendo que lo guardes» y cierre |

## Por qué engancha
- Arranca con una montaña de datos que nadie quiere leer.
- Escalada en tres niveles («te subo el nivel», «espera, que quieres más»): cada uno sorprende más.
- Termina en algo que se puede enseñar a otro (el resumen).

## Problema que resuelve
Tener una carpeta con decenas de facturas, extractos y hojas, y no saber cuánto has gastado con cada proveedor ni qué
queda sin pagar sin abrirlas una a una.

## Aplicación a Nokfi CON VOZ: «Una carpeta con 80 facturas. Una frase.»
Función: **analizar una carpeta entera** con una petición libre. Hasta 200 archivos (PDF, Excel, CSV, ODS, texto) que se
leen en el navegador; abrir la carpeta no gasta; el análisis gasta 1 crédito aunque vaya por partes.
Código: `frontend/src/pages/FolderAnalysis.jsx`, `backend/services/ai/analyze.js` (tareas `folder_map` y `folder`),
`backend/services/ai/prompts.js` (`buildFolderMap`, `buildFolder`); textos en `frontend/src/i18n/es.js` (`folder.*`,
ejemplo literal: «Hazme un resumen de estas facturas: total por proveedor y cuáles están sin pagar»).

Modelo sugerido: M5 (la carpeta como montaña de papeles que se ordena en pilas por proveedor).

| Tiempo | Imagen | Voz (borrador) |
|---|---|---|
| 0-3 s | Carpeta dibujada que revienta y suelta 80 papeles | «Ochenta facturas en una carpeta. ¿Cuánto le has pagado a cada proveedor?» |
| 3-7 s | Contador de papeles abiertos de uno en uno, 1… 2… 3… | «Abrirlas una a una es una tarde perdida.» |
| 7-11 s | «NIVEL 1»: escribe la frase «total por proveedor» → pilas por proveedor con su total | «Nivel uno: pide el total por proveedor.» |
| 11-15 s | «NIVEL 2»: «y cuáles están sin pagar» → algunas hojas se ponen en rojo | «Nivel dos: en la misma frase, cuáles están sin pagar.» |
| 15-19 s | «NIVEL 3»: un informe con prioridades y un plan | «Nivel tres: qué hacer primero.» |
| 19-24 s | Grabación 2-2,5 s: pantalla «Analizar una carpeta» con la frase escrita | «En Nokfi abres la carpeta, escribes eso en una frase, y gasta un solo crédito aunque sean doscientos archivos.» |
| 24-27 s | La carpeta, ordenada | «¿Qué le preguntarías tú a tu carpeta? Comenta.» |

## Riesgos
- No inventar cifras del resultado: grabar en la réplica local con una carpeta de facturas de prueba y enseñar lo que
  salga de verdad.
- Los archivos se leen en el navegador, pero su texto se manda a la IA para el análisis: no decir «no sale de tu
  ordenador».
