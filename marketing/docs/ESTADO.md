# Estado de los vídeos (actualizado 2026-12-17)

> Se escribe a mano al acabar cada paso. La carpeta de cada vídeo (`videos/<paso>/<id>/`) dice en qué paso está; aquí va
> lo que no se ve en la carpeta: qué falta, qué decidió Mario y qué está pendiente de él.
>
> Los vídeos nuevos se hacen con el workflow ([`workflow/COMO-SE-USA.md`](../workflow/COMO-SE-USA.md)), que da el
> siguiente número libre (hoy, el 082).

## 4 · Aprobados por Mario

| Vídeo | Modelo | Voz | Notas |
|---|---|---|---|
| ⭐ 018-mcp-agente | A1 futurista | no | |
| ⭐ 019-mapa-agente | A2 mapa | no | |
| ⭐ 020-ia-lee-nokfi-comprueba | A3 bucle | no | |
| ⭐ 021-pausa-y-elige | A4 reto | no | |
| ⭐ 022-viaje-del-dato | V1 técnico | sí (lote 08, toma 3) | el paquete roza la puerta a 27,8 y 32,0 s; vista final pequeña (sin arreglar, no pedido) |
| ⭐ 023-dos-torres | V2 técnico | sí (lote 08, toma 3) | un bloque baja un instante bajo las etiquetas al caer |
| 024-casi-4700-si-acabara-hoy | M5 dinero visualizado | sí | |
| 025-el-iva-una-vez-al-año | M3 noticia con datos | sí | antes de publicar: ¿se convalidó el RDL 43/2026? |
| 026-facturas-mil-cuanto-es-tuyo | M1 mascota | sí | |
| 027-uno-de-febrero | M4 pantalla del móvil | sí | |
| 028-te-la-pago-esta-semana | M2 dibujado a mano | sí | la entrega es de un render del 3 de diciembre; un remontaje sale distinto hacia el segundo 2 (piezas cambiadas después) |

⭐ = favorito de Mario.

## 3 · Montados, esperan el visto bueno de Mario

| Vídeo | Modelo | Voz | Notas |
|---|---|---|---|
| 034-factura-mal-bien | A5 mal/bien (28 s) | no | |
| 035-examen-del-autonomo | A6 examen (28,8 s) | no | |
| 036-saldo-no-es-gastable | A7 cuadrícula (12 s, bucle) | no | `spendable_now` se pidió el día del montaje |
| 037-antes-de-pagar | A8 inspección (25,6 s) | no | |
| 038-coge-tu-calculadora | A9 calculadora (24 s) | no | |
| 029-que-la-haga-el-pedido | A11 tipográfico (14,4 s, bucle) | no | hermano de un G: una semana entre ambos al publicar |
| 030-cinco-cifras-el-dia-1 | A12 móvil 3D (22 s) | no | hermano de un G |
| 031-el-mismo-cafe-dos-veces | A13 ilustración plana (20 s) | no | tarjeta «Fugas» dibujada con rótulo «Ejemplo» |
| 032-que-te-avise-cuando-pase | A14 mapa de luz (18 s) | no | |
| 039, 040, 041, 042, 043 | M4, M1, M5, M5, M2 (v3 del lote 6) | sí | 042: misma duda del RDL 43/2026 |
| 044-048 | candidatos P1, J1, D1, D3, P2 (lote 7) | sí | no son modelos hasta que Mario apruebe uno |
| 033-un-solo-trabajo | AN1 réplica de anuncio (44,4 s) | aún no: montado con música; la voz va en el lote 13 | réplica del anuncio que pasó Mario el 2026-12-10. Mario: «está bien»; arreglados los recortes del portátil y la jerarquía texto/recuadro (2.º montaje). Versión con `acabado: "pro"` y efectos para comparar en `pruebas/pro/`: Mario elige |

## 2 · Preparados (plan aprobado), esperan algo

| Vídeo | Espera |
|---|---|
| 060-iva-incluido, 066-fecha-de-pago, 062-luz-de-casa, 065-rectificativa | voz |
| 067-sin-nif-400, 064-particular-sin-retencion, 063-pago-en-efectivo, 059-iva-fuera-de-plazo, 061-iva-negativo, 058-cuanto-guardar-facturas | voz |
| 068-tres-formas-de-meter-una-factura, 057-consejos-para-todos, 054-tres-preguntas-antes-de-subir, 053-no-dejes-que-la-ia-sume, 055-una-carpeta-una-frase | voz; en 053, decidir si se graba con IA o solo el Excel (la réplica no tiene IA) |
| 050-ciento-veinte-facturas, 051-dia-uno-otra-vez-el-excel, 052-dos-veces-la-misma-factura | voz con etiquetas de emoción (ElevenLabs v3, dos tomas); G3 necesita cargos duplicados en la réplica o el rótulo «Ejemplo» |
| 070-la-habitacion-de-la-ia (método 3, estilo Cine) y 071, 074, 075, 077, 078, 079, 080 (réplicas de los 10 vídeos de referencia, método 2) | que Mario los vea: ya llevan su voz (`entrega/video-con-voz.mp4`, además de `video.mp4` con música); 077 con el puñetazo en 3D (Blender) en el grito, que a Mario le gustó (2026-12-17) |
| 081-diez-mil-por-automatizar (método 3, idea de Mario: la agencia que cobra 10.000 € por automatizar frente a Nokfi) | que Mario lo vea: ya lleva su voz (`entrega/video-con-voz.mp4`, 33 s, los golpes en la palabra), además de `video.mp4` con música (27 s) |
| 072-preguntale-a-nokfi, 073-reclamadas-de-una-pasada, 076-hecho-para-ir-rapido (réplicas sin voz, como sus referencias) | que Mario los vea |
| 056-del-caos-a-nokfi (método 3, a medida) | que Mario oiga el borrador con la música nueva (Ramp It Up, golpe en 8,0 s, sin ducking) |
| 049-api-en-30-segundos | grabar `webhooks` e `idem`; montar con un estilo no futurista |
| 033-un-solo-trabajo (en 3-montados) | voz para la versión final |

El texto de la voz de cada vídeo está en `textos-voz/<id>/<id>.txt`. Cuando Mario deje el audio en la misma carpeta (`textos-voz/<id>/<id>.mp3`): §5 de [`FABRICA.md`](FABRICA.md).

## 1 · Ideas

| Vídeo | Qué es |
|---|---|
| [069-pregunta-por-un-cliente-que-no-existe](../videos/1-ideas/069-pregunta-por-un-cliente-que-no-existe/plan.md) | pregunta por un cliente que no existe; espera probar el chat en la réplica local |

## Pendiente de Mario

- Comparar 033 normal y «pro» (desenfoque, acabado, efectos): si gusta, el acabado pro pasa a ser el de siempre.
- Efectos de sonido grabados de bancos CC0 (Kenney, Sonniss GDC), como recomienda [`EDICION.md`](investigacion/EDICION.md): ¿se descargan? Hoy son sintetizados.

- La cuenta de TikTok la gestiona Mario (2026-12-10): no se toca ni se pregunta.
- Voz: Mario locuta todos los lotes pendientes (09-13) y los pasa.
- Visto bueno de los montados (§3).
- 068 usa «S2» para otra mecánica distinta del reto: confirmar.
- Música: de las recomendadas en [`MUSICA.md`](investigacion/MUSICA.md) quedan por descargar Business Technology,
  Pizzicato Flow y Time is Ticking (comprobar ese día que no digan «Content ID Registered» y apuntarlas en
  [`licencias.md`](licencias.md)).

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
