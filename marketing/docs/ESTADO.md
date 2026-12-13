# Estado de los vídeos (actualizado 2026-12-10)

> Se escribe a mano al acabar cada paso. La carpeta de cada vídeo (`videos/<paso>/<id>/`) dice en qué paso está; aquí va
> lo que no se ve en la carpeta: qué falta, qué decidió Mario y qué está pendiente de él.

## 4 · Aprobados por Mario

| Vídeo | Modelo | Voz | Notas |
|---|---|---|---|
| ⭐ a1-mcp-agente | A1 futurista | no | |
| ⭐ a2-mapa-agente | A2 mapa | no | |
| ⭐ a3-ia-lee-nokfi-comprueba | A3 bucle | no | |
| ⭐ a4-pausa-y-elige | A4 reto | no | |
| ⭐ v1-viaje-del-dato | V1 técnico | sí (lote 08, toma 3) | el paquete roza la puerta a 27,8 y 32,0 s; vista final pequeña (sin arreglar, no pedido) |
| ⭐ v2-dos-torres | V2 técnico | sí (lote 08, toma 3) | un bloque baja un instante bajo las etiquetas al caer |
| x023-casi-4700-si-acabara-hoy | M5 dinero visualizado | sí | |
| x024-el-iva-una-vez-al-año | M3 noticia con datos | sí | antes de publicar: ¿se convalidó el RDL 43/2026? |
| x026-facturas-mil-cuanto-es-tuyo | M1 mascota | sí | |
| x028-uno-de-febrero | M4 pantalla del móvil | sí | |
| x031-te-la-pago-esta-semana | M2 dibujado a mano | sí | la entrega es de un render del 3 de diciembre; un remontaje sale distinto hacia el segundo 2 (piezas cambiadas después) |

⭐ = favorito de Mario (antes `VIDEOS-TOP/`).

## 3 · Montados, esperan el visto bueno de Mario

| Vídeo | Modelo | Voz | Notas |
|---|---|---|---|
| r022-factura-mal-bien | A5 mal/bien (28 s) | no | |
| r023-examen-del-autonomo | A6 examen (28,8 s) | no | |
| r026-saldo-no-es-gastable | A7 cuadrícula (12 s, bucle) | no | `spendable_now` se pidió el día del montaje |
| r028-antes-de-pagar | A8 inspección (25,6 s) | no | |
| r029-coge-tu-calculadora | A9 calculadora (24 s) | no | |
| a11-que-la-haga-el-pedido | A11 tipográfico (14,4 s, bucle) | no | hermano de un G: una semana entre ambos al publicar |
| a12-cinco-cifras-el-dia-1 | A12 móvil 3D (22 s) | no | hermano de un G |
| a13-el-mismo-cafe-dos-veces | A13 ilustración plana (20 s) | no | tarjeta «Fugas» dibujada con rótulo «Ejemplo» |
| a14-que-te-avise-cuando-pase | A14 mapa de luz (18 s) | no | |
| x025, x027, x029, x030, x032 | M4, M1, M5, M5, M2 (v3 del lote 6) | sí | x030: misma duda del RDL 43/2026 |
| x033-x037 | candidatos P1, J1, D1, D3, P2 (lote 7) | sí | no son modelos hasta que Mario apruebe uno |
| an1-un-solo-trabajo | AN1 réplica de anuncio (44,4 s) | aún no: montado con música; la voz va en el lote 13 | réplica del anuncio que pasó Mario el 2026-12-10. Mario: «está bien»; arreglados los recortes del portátil y la jerarquía texto/recuadro (2.º montaje). Versión con `acabado: "pro"` y efectos para comparar en `pruebas/pro/`: Mario elige |

## 2 · Preparados (plan aprobado), esperan algo

| Vídeo | Espera | Lote |
|---|---|---|
| s1-iva-incluido, s2-fecha-de-pago, s1-luz-de-casa, s1-rectificativa | voz | lote-09 |
| s2-sin-nif-400, s1-particular-sin-retencion, s1-pago-en-efectivo, s1-iva-fuera-de-plazo, s1-iva-negativo, s1-cuanto-guardar-facturas | voz | lote-10 |
| s2-tres-formas-de-meter-una-factura, s1-consejos-para-todos, m4-tres-preguntas-antes-de-subir, m1-no-dejes-que-la-ia-sume, m5-una-carpeta-una-frase | voz; en m1, decidir si se graba con IA o solo el Excel (la réplica no tiene IA) | lote-11 |
| g1-ciento-veinte-facturas, g2-dia-uno-otra-vez-el-excel, g3-dos-veces-la-misma-factura | voz con etiquetas de emoción (ElevenLabs v3, dos tomas); G3 necesita cargos duplicados en la réplica o el rótulo «Ejemplo» | lote-12 |
| p1-del-caos-a-nokfi (método 3, a medida) | la música (pista de tráiler sin Content ID: Mario la descarga) y saber qué es «Muse»; borrador montado | — |
| a10-api-en-30-segundos | grabar `webhooks` e `idem`; montar con un estilo no futurista | — |
| an1-un-solo-trabajo (en 3-montados) | voz para la versión final | lote-13 |

Los textos para ElevenLabs están en `lotes-voz/lote-NN/texto.txt`. Cuando Mario deje el audio: §5 de [`FABRICA.md`](FABRICA.md).

## 1 · Ideas

| Vídeo | Qué es |
|---|---|
| r039 (en [`investigacion/`](../videos/1-ideas/r039-pregunta-por-un-cliente-que-no-existe/plan.md)) | pregunta por un cliente que no existe; espera probar el chat en la réplica local |

## Pendiente de Mario

- Comparar an1 normal y «pro» (desenfoque, acabado, efectos): si gusta, el acabado pro pasa a ser el de siempre.
- Efectos de sonido grabados de bancos CC0 (Kenney, Sonniss GDC), como recomienda [`EDICION.md`](investigacion/EDICION.md): ¿se descargan? Hoy son sintetizados.

- La cuenta de TikTok la gestiona Mario (2026-12-10): no se toca ni se pregunta.
- Voz: Mario locuta todos los lotes pendientes (09-13) y los pasa.
- Visto bueno de los montados (§3).
- r041 usa «S2» para otra mecánica distinta del reto: confirmar.
- Música: de las recomendadas en [`MUSICA.md`](investigacion/MUSICA.md) quedan por descargar Business Technology,
  Pizzicato Flow y Time is Ticking (comprobar ese día que no digan «Content ID Registered» y apuntarlas en
  [`musica-licencias.md`](musica-licencias.md)).

## Fallos vistos fuera de marketing (anotados, no tocados)

- Cuenta de demo: las «Cifras clave» del diagnóstico de ejemplo salen como 3,45 €, 4,65 € y 2,91 € (miles mal
  formateados en `sampleReport` de `backend/scripts/demo-account.js`).

## Avisos de la app (vistos por el equipo de vídeos, sin arreglar: decide Mario)

2026-12-05, investigador del banco de problemas (sin comprobar a fondo):
1. Factura a empresa de la UE con IVA 0 % (opción N2): imprime «Operación no sujeta por reglas de localización»; el
   Reglamento de facturación (art. 6.1.m) pide la mención «inversión del sujeto pasivo» cuando corresponde.
2. Tarifa plana en la calculadora de cuota: 80 € en `frontend/src/utils/spainRates.js:30`; el BOE fija esa cifra para
   2023-2025. Falta comprobar la de 2026.
3. Facturas de gasto metidas tarde: sin comprobar si Impuestos las cuenta en el trimestre de su fecha o en el actual.
