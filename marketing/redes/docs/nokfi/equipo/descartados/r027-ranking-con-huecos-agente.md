> **Descartada (revisor, 2026-12-06):** repite el A4 (permisos y niveles del agente, misma pantalla de Agentes) y el A2 ya enseña set_cash_balance: poca variedad.

# r027 · Ranking con huecos que se van llenando («de menos a más peligroso»), sin voz o con voz

## Referencias
| Enlace | Cuenta | Visualizaciones (buscador de YouTube, 2026-12-06) | Fecha | Duración |
|---|---|---|---|---|
| https://www.youtube.com/shorts/6vj9geF-AJU | RankZenith | **32 M** | 2025-08-18 | 26 s |
| https://www.youtube.com/shorts/jx0kF1RDHSw | (lista de niveles de configuraciones; mismo formato) | 4,2 M | hace 1 año (según el buscador) | no comprobada |

Se vio la hoja de imágenes pública de 6vj9geF-AJU (1 fotograma por segundo), sin sonido. Sale un chico reaccionando en la
mitad de arriba: **eso no se copia**; lo que interesa es la lista.

## Mecánica segundo a segundo (6vj9geF-AJU)
| s | Qué pasa |
|---|---|
| 0-1 | Arriba, titular amarillo «Ranking The Craziest PC Setups Ever» y una **lista vacía 1. 2. 3. 4. 5.** a la izquierda. Abajo, el primer clip (un teclado lleno de hierba). |
| 1-6 | Subtítulo palabra a palabra («GRASS…»). Al terminar el clip, su nombre **cae en un hueco de la lista** (el 4). |
| 6-12 | Segundo clip (escritorio lleno de pantallas); va al 6… luego al 5. |
| 12-20 | Tercero y cuarto: los huecos de arriba se van llenando; algunos se recolocan. |
| 20-26 | El último ocupa el **nº 1**. La lista completa se queda en pantalla. |

## Por qué engancha
- **Bucle abierto:** el hueco nº 1 está vacío desde el principio; hay que llegar al final para verlo.
- El espectador **no está de acuerdo** con el orden y lo dice en comentarios (gratis para el algoritmo).
- Pantalla partida fija: arriba la lista (memoria), abajo el caso de ahora (atención).

## Voz
El original lleva la voz del que reacciona. **Funciona sin voz** si cada caso se cuenta con un rótulo de 4-6 palabras;
es el formato del A1.

## Cómo se aplicaría a Nokfi
**Problema:** quien conecta un agente de IA a sus cuentas no sabe qué dejarle hacer solo y qué no.

**Gancho:** «5 cosas que tu agente de IA puede hacer con tus cuentas. De menos a más peligrosa.»

**Regla de una línea:** «Leer, libre. Lo que mueve dinero, con tu permiso.»

Arriba, la lista 5→1 vacía (5 = menos peligrosa). Abajo, cada caso como tarjeta animada (estilo A1). Todo es real en
`docs/api.md` §13 bis:

| Puesto | Lo que hace el agente | Por qué ahí | Lo que hace Nokfi |
|---|---|---|---|
| 5 | Leer el resumen del día | No cambia nada | `business_briefing`, libre en todos los niveles |
| 4 | Apuntar un gasto | Se puede deshacer | `add_ledger_entries`; el dueño lo deshace (`undo_agent_entry`) |
| 3 | Marcar una factura como cobrada | Te engaña la caja | Área «cobros», nivel elegido por el dueño |
| 2 | Emitir una factura a un cliente | Sale a la calle | Área «facturas»; en nivel 2 pide permiso |
| 1 | **Cambiar el saldo de tu caja** | Un saldo falso estropea todas las cuentas | `set_cash_balance` **pide permiso siempre**, aunque el agente esté en nivel 3 |

- El nº 1 es la sorpresa (todos esperan «pagar»). Encaja con el hueco del final.
- **Nokfi, al 80 %, 2 s:** la pantalla Desarrolladores → Agentes con un permiso pendiente (aprobar/rechazar).
- **Llamada social:** «¿Tú qué pondrías en el 1? Comenta.»

## Riesgos
- Que se parezca al A4 («pausa y elige» nivel y máximo): aquí no se configura nada, se ordena el riesgo; usar otro
  diseño de pantalla (lista arriba, tarjeta abajo).
- «Peligrosa» es opinión: rotular «nuestro orden». No decir que un agente «roba» nada.
- Nokfi no ejecuta pagos: no poner «pagar» en la lista como acción de Nokfi.
