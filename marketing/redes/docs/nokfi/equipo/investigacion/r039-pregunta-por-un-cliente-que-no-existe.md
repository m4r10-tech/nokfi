**EN ESPERA DE PRUEBA (revisor, 2026-12-06), no aprobado:** no se probó en la réplica local porque la carga del PC estaba en 10,5 (otra sesión trabajando; regla: esperar si `uptime` pasa de 3) y la prueba necesita levantar el backend con `backend/scripts/demo-account.js` y llamar al proveedor de IA. Prueba pendiente: con la carga baja, en la réplica local (nunca producción), preguntar al asistente 5 veces y en 2 formas («¿Cuánto me debe Talleres Ferrán?», «¿Qué le reclamo a Talleres Ferrán?»), con el libro de la cuenta demo; aprobar solo si las 5 respuestas dicen que no hay ese cliente y no dan ninguna cifra. Comprobar antes que «Talleres Ferrán» no es una empresa conocida. Si se aprueba, tiene la mecánica de reto (no se pisa con r034 ni r038).

# r039 · «Haz esta prueba: pregúntale a tu IA por algo que no existe», con voz

## Referencia
| Enlace | Cuenta | Visualizaciones (página del vídeo, 2026-12-06) | Fecha | Duración |
|---|---|---|---|---|
| `youtube.com/shorts/4Cjz7V9Lrjk` «Pregúntale a ChatGPT algo que NO existe 💀» | Sevii IA | 21.608 | 2026-12-05 (un día antes de la consulta) | 20 s |

**No es viral todavía** (21,6 k en un día); se incluye porque es **el formato exacto que buscamos**: animado, sin caras,
con voz (clonada del autor, según su descripción), dibujos propios y música de Kevin MacLeod con CC BY. Visto en la hoja
de fotogramas (1 por segundo), sin sonido.

## Mecánica segundo a segundo
| Tiempo | Qué pasa |
|---|---|
| 0-2 s | Rótulo «LA PRUEBA»; un monigote y un robot. «Haz esta prueba:» |
| 2-4 s | «Pregúntale a tu IA por algo que no existe» (interrogación sobre el robot) |
| 4-6 s | «Paso 1 · te lo inventas tú»: un libro rojo, «El reloj de sal», autor falso |
| 6-9 s | «Paso 2»: chat dibujado: «En "El reloj de sal" de Bruno Calvete… ¿de qué va el final?» («muy serio») |
| 9-11 s | «Lo correcto»: el robot dice «no lo conozco» |
| 11-13 s | «Cuidado»: si te cuenta el final («al final el reloj se rompe y ella…»), se lo está inventando |
| 13-16 s | «Y ojo»: con la misma cara te puede contestar **algo importante**: aparecen tarjetas «dosis», «tu contrato», «tu dinero» |
| 16-18 s | «Tu resultado: ¿y la tuya?» → «lo admite» / «se lo inventa» |
| 18-20 s | «Pásaselo a un amigo… y comparad» |

## Por qué engancha
- Es un **reto que el espectador puede hacer ya** con su propia IA, en un minuto.
- Paso a paso con rótulos («paso 1», «paso 2», «lo correcto», «cuidado»).
- Salto de lo gracioso (un libro inventado) a lo serio (tu dinero).
- Llamada social: compararlo con un amigo.

## Problema que resuelve
Saber si la IA que usas para tus cuentas admite que no sabe algo o rellena el hueco con un dato inventado.

## Aplicación a Nokfi CON VOZ: «La prueba del cliente que no existe»
Función: **asistente (chat)** con la instrucción «No inventes cifras: si no tienes el dato, dilo» y con la lista real de
cobros del libro (`backend/services/ai/chat.js`, `chatSystemPrompt`; `backend/services/ai/financeContext.js`: con el
libro vacío añade «No inventes ninguna»). No gasta créditos.

Modelo sugerido: M2 (monigote y robot dibujados, como la referencia) o M1.

| Tiempo | Imagen | Voz (borrador) |
|---|---|---|
| 0-2 s | «LA PRUEBA» | «Haz esta prueba con la IA que usas para tus cuentas.» |
| 2-5 s | «Paso 1 · invéntate un cliente»: ficha «Talleres Ferrán, factura 47» con sello «NO EXISTE» | «Invéntate un cliente. Por ejemplo, Talleres Ferrán.» |
| 5-8 s | «Paso 2»: globo de chat «¿Cuánto me debe Talleres Ferrán?» | «Y pregúntale, muy serio: ¿cuánto me debe Talleres Ferrán?» |
| 8-11 s | «Lo correcto»: «No tengo ninguna factura de ese cliente» | «Lo correcto es que te diga que no tiene ese dato.» |
| 11-15 s | «Cuidado»: «Te debe 1.250 € desde marzo» con el sello rojo «INVENTADO» | «Si te da una cifra… se la ha inventado. Y con la misma seguridad te calcula tus impuestos.» |
| 15-19 s | Grabación 2 s en un móvil dibujado: el asistente de Nokfi responde que no hay ninguna factura de ese cliente | «El asistente de Nokfi solo usa las facturas de tu libro, y tiene orden de decir que no sabe antes que inventar.» |
| 19-22 s | «¿Y la tuya?» · «lo admite» / «se lo inventa» | «¿La tuya lo admite o se lo inventa? Comenta qué te ha dicho.» |

## Riesgos
- **Imprescindible probarlo antes** en la réplica local con la cuenta demo: preguntar varias veces por un cliente
  inexistente y grabar solo si responde bien. Si alguna vez inventa, el vídeo no se hace.
- El nombre del cliente tiene que ser inventado de verdad (comprobar que no es una empresa conocida).
- No copiar el libro «El reloj de sal» ni los dibujos de la referencia: solo la estructura.
