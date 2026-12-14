# Temas: qué contar

> **Para qué lo usa el workflow:** De qué va cada vídeo: problemas reales del autónomo con su regla y fuente, qué hace de verdad Nokfi (no prometer lo que no existe) e ideas descartadas (no repetir).
>
> **Cómo se amplía:** lo nuevo se añade en su sección, con fecha; lo que cambia se corrige en el sitio. No se crean archivos sueltos por ronda o por encargo.

## Índice

- Banco de 20 problemas reales de autónomos y pymes
- Inventario: qué hace de verdad la IA de Nokfi (2026-12-06)
- Ideas descartadas

## Banco de 20 problemas reales de autónomos y pymes

Investigador, 2026-12-05. Encargo: problemas que la gente pregunta de verdad, cada uno con **una regla de una línea
comprobada en fuente oficial**, para vídeos estilo sintaxio.es: escena vivida → regla → Nokfi solo como comprobación
breve al final.

### Cómo se ha hecho y límites

- **Fuentes oficiales.** Cada artículo se leyó el 2026-12-05 en el **texto consolidado del BOE**, a través de su API
  pública de datos abiertos: `boe.es/datosabiertos/api/legislacion-consolidada/id/<BOE-A-…>/texto/bloque/<artículo>`.
  Se tomó siempre la versión vigente y se apuntó su fecha. Para dos casos se usó además la sede de la AEAT. Enlace
  para leerlo una persona: `boe.es/buscar/act.php?id=<BOE-A-…>`.
- **Frecuencia.** Reddit no deja leer sus páginas a esta herramienta: no se pudo usar. En su lugar se usaron:
  - el **foro de autónomos de Rankia** (`rankia.com/foro/autonomos`, hilos reales de 2026, con su número de respuestas);
  - las preguntas frecuentes oficiales de la AEAT. Que la AEAT tenga una página propia para una duda ya indica que se
    repite;
  - los artículos de **pregunta-respuesta** de Infoautónomos, Holded, Quaderno, Declarando, Quipu, Taxfix y Billeo:
    si cinco blogs tienen un artículo dedicado a una pregunta, es que esa pregunta se busca.

  No se vieron ni la sección «La gente también pregunta» de los buscadores ni comentarios de vídeos. No hay cifras de
  búsquedas: la frecuencia se mide por estas señales, no con datos.
- **Excluido a propósito:**
  - lo ya cubierto: IVA incluido ÷1,21, plazo de pago 30/60 días, luz de casa al 30 %, factura rectificativa por error,
    permisos de agentes, IVA de facturas sin cobrar (039), cuota por ingresos reales (040), cálculo del 130 (042),
    IVA anual (025);
  - lo que Mario pidió no tocar: fechas de VERI\*FACTU, tope de 2.000 € y 130 al 19 %. **Ojo:** el art. 109 del RIRPF
    (quién presenta el 130) tiene una **versión nueva que entra en vigor el 01-01-2027** (BOE-A-2026-24701). Por eso se
    descartó el problema «si el 70 % de tus ingresos lleva retención, no presentas el 130».
- **Descartado por inestable:** la baja por enfermedad del autónomo. Los arts. 171 y 173 de la LGSS cambiaron el
  01-12-2026 (BOE-A-2026-21872) y no se pudieron leer enteros con seguridad.
- **Cifras de ejemplo inventadas**, con la cuenta hecha. Los personajes son monigotes con nombre.

Abreviaturas usadas en las fuentes:

| Abreviatura | Norma | Enlace (id del BOE) |
|---|---|---|
| LIVA | Ley 37/1992 del IVA | BOE-A-1992-28740 |
| RF | RD 1619/2012, Reglamento de facturación | BOE-A-2012-14696 |
| RIRPF | RD 439/2007, Reglamento del IRPF | BOE-A-2007-6820 |
| LIRPF | Ley 35/2006 del IRPF | BOE-A-2006-20764 |
| LGT | Ley 58/2003 General Tributaria | BOE-A-2003-23186 |
| LGSS | RDLeg 8/2015, Ley General de la Seguridad Social | BOE-A-2015-11724 |
| LETA | Ley 20/2007 del Estatuto del Trabajo Autónomo | BOE-A-2007-13409 |
| RGAT | RD 1065/2007 | BOE-A-2007-15984 |
| LIS | Ley 27/2014 del Impuesto sobre Sociedades | BOE-A-2014-12328 |
| CCom | Código de Comercio | BOE-A-1885-6627 |
| Ley 7/2012 | Ley 7/2012 (pagos en efectivo) | BOE-A-2012-13416 |

### Tabla resumen

| Nº | Problema | Regla (una línea) | Fuente oficial | Frecuencia / origen | Función de Nokfi |
|---|---|---|---|---|---|
| 1 | ¿Desgrava la comida con un cliente? | Fuera de tu municipio, en un restaurante y pagada con tarjeta: hasta **26,67 € al día** (53,34 € si duermes fuera) | LIRPF art. 30.2.5.ª c); RIRPF art. 9.A.3 | Rankia 6465749; artículos en Holded, Taxfix, Quipu y Billeo | Solo mención |
| 2 | El ticket no me deja deducir el IVA | Para deducir el IVA, pide que el ticket lleve **tu NIF, tu domicilio y el IVA aparte** | LIVA art. 97; RF art. 7.2 | Rankia 7568671; Infoautónomos, Holded, Repsol | Lectura de facturas: avisa si el NIF del receptor está mal |
| 3 | El cliente quiere pagar en efectivo | Si una de las partes es autónomo o empresa, **de 1.000 € para arriba nada en efectivo**, y partir el pago no vale | Ley 7/2012 art. 7 | Noticias de 2025-2026; Infoautónomos, Taxdown | Solo mención |
| 4 | Se me pasó el plazo del 303 | Preséntalo tú antes de que te escriba Hacienda: **1 % más 1 % por mes completo**, sin multa | LGT art. 27.2 y 27.5 | Billeo («me he olvidado de presentar el IVA»), Infoautónomos, Quipu | Calendario fiscal con aviso por email |
| 5 | Me devolvieron la cuota de autónomos | Págala **dentro del mes siguiente**: recargo del 10 %; después, del 20 % | LGSS art. 30.1 | Rankia 7517079 («95 € de recargo…», oct-2026) y 7455241 | Ninguna |
| 6 | ¿Le pongo retención a un particular? | A un particular, **solo IVA, sin retención**; a una empresa o a un autónomo, con retención | RIRPF art. 76.1 | Rankia 7546054; Holded, Sage, Declarando | Calculadora: «A particulares no se les aplica retención» |
| 7 | Acabo de empezar: ¿15 % o 7 %? | **El año de alta y los dos siguientes, retención del 7 %**, si se lo comunicas por escrito al cliente | RIRPF art. 95.1 | Blogs que se contradicen («2 años» o «3»): duda real | Calculadora y factura con opción 7 % |
| 8 | Cliente empresa de otro país de la UE | Factura **sin IVA español** con la mención **«inversión del sujeto pasivo»** | LIVA art. 69.Uno.1.º; RF art. 6.1.m) | Rankia 7431025 (Canadá); Gestoria247 | Factura con causa de IVA 0 % (N2/S2); ver nota |
| 9 | La factura de Meta o Google llega sin IVA | Ese IVA va **dos veces en tu 303**, como devengado y como deducible, y se anula | LIVA arts. 84.Uno.2.º a) y 97.Uno.4.º | Infoautónomos, Taxfix («errores comunes»), consulta de la DGT V2050-21 | Solo mención |
| 10 | Factura sin los datos del cliente | Sin NIF del cliente, **factura simplificada solo hasta 400 € con IVA** | RF art. 4.1 | Holded, Taxdown, Infoautónomos | **Nokfi lo impide**: no deja pasar de 400 € sin NIF |
| 11 | ¿Cuándo tengo que hacer la factura? | Si el cliente es empresa o autónomo, **antes del día 16 del mes siguiente** | RF art. 11.1 | Quipu, Infoautónomos, Declarando, Holded | Campo «Fecha de la operación» |
| 12 | El 303 me sale negativo: ¿me lo devuelven? | En el 1T, 2T y 3T **solo se compensa**; la devolución se pide **en el 4T** | LIVA arts. 99.Cinco y 115.Uno | Legálitas, Quipu, Infoautónomos; instrucciones de la AEAT | Impuestos: «a compensar» o «a devolver» |
| 13 | ¿Qué es eso del 347? | Si con un mismo cliente o proveedor **pasas de 3.005,06 € en el año**, va en el 347 de **febrero** | RGAT arts. 31 y 33.1; preguntas frecuentes de la AEAT | Preguntas frecuentes de la AEAT, Sage («dudas más frecuentes»), Rankia 7546054 | Calendario fiscal (347, «si te aplica») |
| 14 | ¿Cuánto IVA del coche me deduzco? | Del IVA del coche, **cuenta con el 50 %**; más solo si demuestras más uso profesional | LIVA art. 95.Tres.2.ª | Rankia 1962081; Taxdown, Holded; TEAC 4214/2024 | Ninguna |
| 15 | Me compro una tableta: ¿la amortizo? | Si es **nueva y cuesta 300 € o menos sin IVA**, te la deduces **entera** ese año | LIS art. 12.3.e); LIRPF art. 28.1 | Infoautónomos («importe obligatorio amortizar»), Merca2 (jul-2026) | Solo mención |
| 16 | ¿Cuántos años guardo las facturas? | Hacienda puede pedírtelas **4 años** desde que acaba el plazo de la declaración; guárdalas **6** | LGT arts. 66 y 70; CCom art. 30 | Declarando, Legálitas, Taxdown, Infoautónomos | Facturas y libro guardados en la app |
| 17 | Vuelvo a ser autónomo: ¿tengo tarifa plana? | Solo si llevas **2 años sin estar de alta** (**3** si ya la tuviste) | LETA art. 38 ter (inicio y apdo. 4) | Rankia 6669032; Taxfix, Declarando | Calculadora de cuota (casilla de tarifa plana); ver nota |
| 18 | Un cliente no me paga: ¿pierdo el IVA? | Tras 6 meses sin cobrar, **reclámalo por burofax** y haz la rectificativa en los 6 meses siguientes: **recuperas el IVA** | LIVA art. 80.Cuatro; página de la AEAT sobre el IVA impagado | La AEAT tiene página propia; Holded, Quipu, Infoautónomos, Sage | Rectificativa R3 «crédito incobrable» y pantalla de cobros |
| 19 | Se me olvidó meter una factura de gasto | Su IVA lo puedes deducir **en un 303 posterior**, durante **4 años** | LIVA art. 99.Tres | Rankia 3965431; Declarando, Billeo | Libro de gastos (solo mención) |
| 20 | Alquilo un local: ¿qué es el 115? | Si alquilas un local, **tú retienes el 19 %** del alquiler sin IVA y lo ingresas con el 115 | RIRPF arts. 100 y 76.1 b) | Infoautónomos, BBVA, Quipu, Sparkreceipt | Retención «alquiler 19 %» y 115 en el calendario |

---

### 1 · La comida con el cliente

- **Escena:** Lucía, diseñadora de Valencia (monigote con carpeta de bocetos), va a Teruel a ver a un cliente. Come
  allí: 32 €. Paga en efectivo «porque era poco» y guarda el tique para «desgravarlo».
- **Gancho (2 s):** «¿Esta comida desgrava?» y un tique que tiembla.
- **Error típico:** pensar que cualquier comida «de trabajo» desgrava, aunque sea en tu ciudad o se pague en efectivo.
- **Regla:** fuera de tu municipio, en un restaurante y pagada con tarjeta, desgrava hasta 26,67 € al día (53,34 € si
  duermes fuera).
- **Fuente:**
  - LIRPF art. 30.2.5.ª c), vigente desde el 01-01-2018: «se produzcan en establecimientos de restauración y hostelería
    y se abonen utilizando cualquier medio electrónico de pago, con los límites… de las dietas»;
  - RIRPF art. 9.A.3: 26,67 € al día en España sin pernoctar (48,08 € en el extranjero) y 53,34 € al día si se pernocta
    (91,35 € en el extranjero). El requisito de que sea en un municipio distinto del lugar de trabajo habitual y de la
    residencia también sale del art. 9.
- **Ejemplo:** comida de 32 € con tarjeta en Teruel: desgravan 26,67 € y 5,33 € no. En efectivo: 0 €.
- **Frecuencia:**
  - Rankia: hilo `rankia.com/foros/fiscalidad/temas/6465749-deducir-gastos-por-viaje-factura-autonomos`;
  - `holded.com/es/blog/dietas-autonomos`;
  - `taxfix.com/es-es/autonomos/deducir-comidas-y-dietas-de-autonomos/`;
  - `getquipu.com/blog/dietas-deducibles-como-autonomo/`;
  - `billeo.es/blog/deduccion-dietas-comidas-autonomos`.
- **Nokfi:** solo una mención. El libro de gastos no tiene una categoría de dietas
  (`frontend/src/components/finance/EntryForm.jsx:13-16`).
- **Llamada social:** «Envíaselo a quien guarda todos los tiques de la comida.»
- **Nota:** solo se afirma el IRPF. Sobre el IVA de la comida, las fuentes no coinciden: no decirlo.

### 2 · El tique que no deja deducir el IVA

- **Escena:** Pablo, fontanero (monigote con llave inglesa), compra material en la ferretería: 121 €. Le dan un tique y
  lo mete en el 303 con 21 € de IVA «a deducir».
- **Gancho:** «Este tique te cuesta 21 €.»
- **Error típico:** creer que un tique normal sirve para deducir el IVA.
- **Regla:** para deducir el IVA, pide que el tique lleve tu NIF, tu domicilio y el IVA aparte.
- **Fuente:**
  - LIVA art. 97.Uno (vigente desde el 01-01-2011): solo se deduce con «la factura original»;
  - RF art. 7.2 (vigente desde el 07-12-2023): la factura simplificada debe llevar el NIF y el domicilio del destinatario
    y la cuota por separado «cuando el destinatario… sea un empresario o profesional y así lo exija».
- **Ejemplo:** 121 € = 100 € de base + 21 € de IVA. Sin tu NIF en el tique, esos 21 € no se deducen; con él, sí.
- **Frecuencia:**
  - Rankia 7568671: «¿Cómo lleváis de verdad las facturas y los tickets?»;
  - `infoautonomos.com/blog/del-ticket-a-la-factura-simplificada`;
  - `merca2.es/2026/02/27/autonomo-error-tickets-euros-2356091/`;
  - `repsol.es/autonomos-y-empresas/asesoramiento/gastos-deducibles-autonomos/`.
- **Nokfi:** al leer una factura, comprueba el NIF del receptor si aparece y avisa si no es válido
  (`backend/services/invoiceChecks.js:57-58`). **No avisa de que falta** el NIF del receptor, así que no se puede decir
  «Nokfi te avisa si falta tu NIF». Valdría «compruébalo» al subir el tique, solo de palabra.
- **Llamada social:** «Comenta "NIF" si llevas años pidiendo tiques normales.»

### 3 · «¿Te lo pago en efectivo?»

- **Escena:** Sergio, reformista (monigote con casco), termina un baño. El cliente saca un sobre: «1.200 €, en mano y
  sin líos». Sergio propone partirlo en dos pagos de 600 €.
- **Gancho:** «Este sobre puede costarte 300 €.»
- **Error típico:** creer que el límite es para el que paga y que partir el pago lo arregla.
- **Regla:** si una de las partes es autónomo o empresa, de 1.000 € para arriba nada en efectivo, y partir el pago no
  vale.
- **Fuente:** Ley 7/2012 art. 7 (vigente desde el 11-07-2021):
  - Uno.1: prohíbe pagar en efectivo operaciones «con un importe igual o superior a 1.000 euros» cuando una de las
    partes actúa como empresario o profesional;
  - Uno.2: los pagos fraccionados se suman;
  - Dos.2: responden el que paga y el que cobra, de forma solidaria;
  - Dos.4-5: la multa es del 25 % de lo pagado en efectivo.
- **Ejemplo:** 1.200 € en efectivo (o dos pagos de 600 €) dan una multa de 300 €, que se puede reclamar a cualquiera de
  los dos. Con 1.000 € exactos también está prohibido.
- **Frecuencia:**
  - `infoautonomos.com/fiscalidad/limite-pagos-efectivo-2021/`;
  - noticias de `hola.com` del 12-02-2026 y del 06-04-2026;
  - `elespanol.com` del 04-11-2025;
  - `taxdown.es/blog/cuanto-maximo-pagar-efectivo`.

  Es un tema que vuelve a la prensa cada pocos meses.
- **Nokfi:** solo una mención. La factura admite «Efectivo» como forma de pago
  (`backend/services/invoicing/pdf.js:35`), pero no avisa del límite.
- **Llamada social:** «Etiqueta al que siempre dice "te lo pago en mano".»

### 4 · Se te pasó el plazo del 303

- **Escena:** Andrea, fotógrafa (monigote con cámara), está de boda en boda. El 25 de diciembre ve que el 303 del 3T se
  le pasó: el plazo acabó el 20 de octubre. Pánico: «¿multa?».
- **Gancho:** «Se te pasó el IVA. Respira.»
- **Error típico:** esperar a que Hacienda lo note «a ver si cuela», o creer que la multa es enorme.
- **Regla:** preséntalo tú antes de que te escriba Hacienda: 1 % más 1 % por cada mes completo, sin multa.
- **Fuente:** LGT art. 27 (vigente desde el 11-07-2021):
  - apdo. 2: «1 por ciento más otro 1 por ciento adicional por cada mes completo de retraso», sin sanción ni intereses.
    Pasados 12 meses, el recargo es del 15 % más intereses;
  - apdo. 5: el recargo baja un 25 % si se paga a tiempo la deuda y el recargo.
- **Ejemplo:** 303 de 800 € presentado el 25 de diciembre. Han pasado 2 meses completos (del 20 de octubre al 20 de
  diciembre), así que el recargo es del 3 %: 24 €. Pagando a tiempo, se queda en 18 €.
- **Frecuencia:**
  - `billeo.es/blog/me-he-olvidado-de-presentar-el-iva-que-hago`;
  - `infoautonomos.com/blog/presentar-iva-fuera-plazo`;
  - `getquipu.com/blog/presentar-y-pagar-iva-fuera-de-plazo/`;
  - `declarando.es/iva-autonomos/iva-fuera-de-plazo`.
- **Nokfi:** el calendario fiscal manda un aviso por email 7 días y 1 día antes de cada plazo
  (`frontend/src/pages/finance/FiscalCalendar.jsx:12-16`; fechas en `backend/utils/fiscalCalendar.js:48-53`). Encaja
  como «para que no se te pase».
- **Llamada social:** «Guárdalo para el día que se te pase.»
- **Nota:** las fechas de ejemplo son genéricas, para no repetir 027.

### 5 · La cuota de autónomos devuelta

- **Escena:** Rafa, electricista (monigote con bombilla), vuelve de vacaciones. La cuota de agosto se devolvió: la
  cuenta estaba vacía. Deja la carta en la mesa «para después».
- **Gancho:** «Esta carta sube cada mes que la dejas en la mesa.»
- **Error típico:** dejarlo para después y pasar del 10 % al 20 %.
- **Regla:** si te devuelven la cuota, págala dentro del mes siguiente: recargo del 10 %. Después, del 20 %.
- **Fuente:** LGSS art. 30.1 a), vigente desde el 01-01-2018: recargo del 10 % si se paga «dentro del primer mes
  natural siguiente al del vencimiento» y del 20 % a partir del segundo.
- **Ejemplo (inventado):** cuota de 300 € pagada en septiembre: 30 € de recargo. Pagada en octubre o más tarde: 60 €.
- **Caso real** (Rankia 7517079, «95 € de recargo por olvidarme de pagar la cuota de autónomos», 19-10-2026): cuota de
  478,69 €, recargo del 20 % = 95,74 €. Le contestan que en septiembre habría pagado 47,87 €. Las dos cuentas cuadran.
- **Frecuencia:**
  - el hilo anterior (4 respuestas, octubre de 2026);
  - Rankia 7455241, «Pago de recibo autónomo» (5 respuestas).
- **Nokfi:** ninguna. El calendario no incluye la cuota de la Seguridad Social. Solo como cierre de marca, sin enseñar
  la app.
- **Llamada social:** «Envíaselo a quien tiene la cuota en una cuenta que nunca mira.»

### 6 · ¿Retención a un particular?

- **Escena:** Marta, traductora (monigote con diccionario), traduce unos papeles de herencia para un señor. Hace la
  factura «como siempre»: 300 € + IVA − 15 %.
- **Gancho:** «Le has quitado 45 € a tu cliente… y a ti.»
- **Error típico:** poner siempre la retención, también a particulares.
- **Regla:** a un particular, solo IVA, sin retención. A una empresa o a un autónomo, con retención.
- **Fuente:** RIRPF art. 76.1 (vigente desde el 08-10-2026). Solo están obligados a retener las personas jurídicas y
  demás entidades (también las comunidades de propietarios) y los «contribuyentes que ejerzan actividades económicas,
  cuando satisfagan rentas en el ejercicio de sus actividades». Un particular no es ninguno de ellos.
- **Ejemplo:**

  | | Base | IVA | Retención | Total |
  |---|---|---|---|---|
  | **Bien** | 300 € | + 63 € | — | **363 €** |
  | Mal | 300 € | + 63 € | − 45 € | 318 € |

  En la factura mal hecha cobras 45 € menos, y el particular no puede ingresar esa retención en Hacienda.
- **Frecuencia:**
  - Rankia 7546054, «Pagar factura de autónomo con retención IRPF» (8 respuestas, noviembre de 2026);
  - `holded.com/es/blog/quienes-tienen-la-obligacion-de-retener-el-irpf-en-sus-facturas`;
  - `declarando.es/facturas/retencion-irpf`;
  - `sage.com/es-es/blog/retencion-de-irpf-en-tus-facturas/`.
- **Nokfi:** la calculadora de retención, con 0 %, muestra «A particulares no se les aplica retención»
  (`frontend/src/components/calculators.jsx:135-162`; `frontend/src/i18n/es.js:541`). La factura deja elegir la
  retención (`frontend/src/pages/finance/InvoiceEditor.jsx:209-210`). Prueba real de 2 s.
- **Llamada social:** «Ojo: una comunidad de vecinos **sí** retiene. ¿Lo sabías? Comenta.» Es un segundo caso, con la
  respuesta en el texto de la publicación.

### 7 · El 7 % de los nuevos

- **Escena:** Inés, programadora (monigote con portátil), deja la empresa y se hace autónoma. Primera factura a una
  empresa: 2.000 €. Pone el 15 % «porque es lo que pone en internet».
- **Gancho:** «Inés pierde 160 € en cada factura.»
- **Error típico:** no saber que existe el 7 %, o no comunicarlo por escrito al cliente.
- **Regla:** el año de alta y los dos siguientes, retención del 7 %, si se lo comunicas por escrito al cliente.
- **Fuente:** RIRPF art. 95.1 (vigente desde el 26-01-2023): «el tipo de retención será del 7 por ciento en el período
  impositivo de inicio de actividades y en los dos siguientes, siempre y cuando no hubieran ejercido actividad
  profesional alguna en el año anterior», y «deberán comunicar al pagador».
- **Ejemplo:**

  | | Base | IVA | Retención | Cobra |
  |---|---|---|---|---|
  | Con el 15 % | 2.000 € | + 420 € | − 300 € | 2.120 € |
  | **Con el 7 %** | 2.000 € | + 420 € | − 140 € | **2.280 €** |

  Son 160 € más **ahora** en cada factura. Hay que decir en pantalla «es un adelanto: se ajusta en la renta».
- **Frecuencia:** los blogs **se contradicen** sobre la duración: unos dicen «dos años» y otros «tres» (SumUp,
  Legálitas, Taxfix). Es una duda real que la regla aclara.
- **Nokfi:**
  - la calculadora ofrece 15/7/19/1/0 % (`frontend/src/utils/spainRates.js:10`);
  - la herramienta de la API y del MCP tiene `new_professional: 7` (`backend/services/taxTools.js:104`);
  - la factura acepta el 7 % (`backend/services/invoicing/model.js:35`), con la pista «Profesionales: 15 % (7 % los
    primeros años)» (`frontend/src/i18n/es.js:1025`).
- **Llamada social:** «Envíaselo a quien se acaba de dar de alta.»
- **Nota:** solo vale para actividades **profesionales**, no empresariales. Ponerlo como rótulo de alcance.

### 8 · Cliente empresa de otro país de la UE

- **Escena:** Dani, diseñador web (monigote con tableta), consigue su primer cliente en Alemania. Le hace la factura con
  el 21 % «como a todos». El cliente le contesta: «Rehaz la factura, por favor».
- **Gancho:** «Tu cliente alemán no quiere tu IVA.»
- **Error típico:** cobrar IVA español a una empresa de otro país de la UE.
- **Regla:** a una empresa de la UE, factura sin IVA español y con la mención «inversión del sujeto pasivo».
- **Fuente:**
  - LIVA art. 69.Uno.1.º (vigente desde el 01-01-2015): el servicio a un empresario se entiende hecho donde este tiene
    su sede, así que en España no está sujeto;
  - RF art. 6.1.m) (vigente desde el 07-12-2023): la mención «inversión del sujeto pasivo».
- **Ejemplo:** 1.000 € sin IVA, no 1.210 €. Si le cobras 210 € de IVA español, tu cliente no puede usarlo y te pide
  rehacer la factura.
- **Sin confirmar en el BOE** (no se leyó): que hay que estar dado de alta en el ROI, comprobar el número de IVA del
  cliente en VIES y presentar el modelo 349. Ponerlo solo como «comprueba antes…», sin afirmar los detalles.
- **Frecuencia:**
  - Rankia 7431025, «Facturar como autónomo a empresa fuera de la UE (Canadá): ¿redacción correcta del IVA?»;
  - `gestoria247.com/blog/impuestos-marketing-digital-freelance-2026`, con un cuadro de casos UE y fuera de la UE.
- **Nokfi:** la factura exige una causa cuando el IVA es del 0 % (`backend/services/invoicing/model.js:39-40` y
  `:207-210`; selector en `frontend/src/pages/finance/InvoiceEditor.jsx:230-232`). El PDF imprime el texto de la causa
  (`backend/services/invoicing/pdf.js:36`).
- **Posible hueco, para Claude principal (no tocado):**
  - para un cliente de la UE, la causa que encaja es **N2**, que el PDF imprime como «Operación no sujeta por reglas de
    localización»;
  - **S2** imprime «Inversión del sujeto pasivo (art. 84.Uno.2.º LIVA)», que es el caso español;
  - el art. 6.1.m) del RF pide la mención literal «inversión del sujeto pasivo».

  Conviene comprobar si con N2 hay que añadirla en las notas. Hasta aclararlo, **no grabar la app** en este vídeo.
- **Llamada social:** «¿Y si el cliente es de Canadá? Respuesta en la descripción.» La respuesta: tampoco lleva IVA
  español, por el mismo art. 69.Uno.1.º, y no lleva esa mención.

### 9 · La factura de Meta o Google sin IVA

- **Escena:** Clara, tienda online de cerámica (monigote con jarrón), paga 100 € de anuncios en Instagram. Llega una
  factura de Irlanda sin IVA. La deja fuera del 303 «porque no tiene IVA».
- **Gancho:** «Esta factura no tiene IVA… y aun así va en tu 303.»
- **Error típico:** ignorarla, o creer que es un gasto sin IVA y punto.
- **Regla:** ese IVA va dos veces en tu 303, como devengado y como deducible, y se anula.
- **Fuente:**
  - LIVA art. 84.Uno.2.º a) (vigente desde el 01-01-2023): el sujeto pasivo es el empresario destinatario cuando quien
    presta el servicio no está establecido en España;
  - LIVA art. 69.Uno.1.º: el servicio se entiende prestado en España;
  - LIVA art. 97.Uno.4.º: se deduce con esa factura si está «debidamente consignada» en la autoliquidación.
- **Ejemplo:** 100 € de anuncios dan 21 € de IVA devengado y 21 € de IVA deducible: el resultado es 0 €. No cuesta
  nada, pero tiene que aparecer.
- **Frecuencia:**
  - `infoautonomos.com/blog/contabilizar-factura-facebook-ads`;
  - `taxfix.com/es-es/blog/los-9-errores-mas-comunes-al-presentar-los-impuestos-trimestrales-de-autonomos/`;
  - consulta vinculante de la DGT V2050-21 (2021) sobre una plataforma de publicidad irlandesa.
- **Nokfi:** solo una mención. No se encontró en el cálculo del 303 nada sobre autorrepercusión (búsqueda de
  «inversión», «84» y «reverse» en `backend/services`).
- **Llamada social:** «Envíaselo a quien hace anuncios en Instagram.»
- **Nota:** la necesidad de estar en el ROI y el modelo 349 están **sin confirmar** en el BOE: no meterlos en la regla.

### 10 · Factura sin los datos del cliente

- **Escena:** Leo, técnico de electrodomésticos (monigote con destornillador), arregla una lavadora. El cliente: «No me
  pongas mis datos». Leo hace un tique de 450 €.
- **Gancho:** «Sin NIF del cliente, ¿hasta cuánto puedes facturar?»
- **Error típico:** hacer tiques de cualquier importe.
- **Regla:** sin el NIF del cliente, factura simplificada solo hasta 400 € con IVA.
- **Fuente:** RF art. 4.1 a) (vigente desde el 01-07-2021): simplificada «cuando su importe no exceda de 400 euros,
  Impuesto sobre el Valor Añadido incluido». El art. 4.2 sube el límite a 3.000 € en el comercio minorista, la
  hostelería y otros casos: ponerlo en el rótulo de alcance.
- **Ejemplo:** 400 € = 330,58 € + 69,42 € de IVA: vale. 450 €: necesita factura completa con el NIF del cliente.
- **Frecuencia:**
  - `holded.com/es/blog/diferencias-una-factura-completa-una-factura-simplificada`;
  - `taxdown.es/informacion-autonomos/factura-simplificada`;
  - `infoautonomos.com/facturas/factura-simplificada/`.
- **Nokfi: lo comprueba de verdad.**
  - `backend/services/invoicing/model.js:12` y `:42` (`SIMPLIFIED_MAX = 400`);
  - `:201` rechaza una simplificada de más de 400 €;
  - el mensaje: «Sin NIF solo se puede emitir una factura simplificada de hasta 400 € IVA incl.»
    (`backend/services/invoicing/index.js:21`).

  Es una grabación ideal de 2 s: el aviso al pasar de 400.
- **Llamada social:** «¿Y en un bar? Comenta antes de mirar la descripción.» La respuesta: hasta 3.000 €, art. 4.2 e).

### 11 · ¿Cuándo tengo que hacer la factura?

- **Escena:** Bea, community manager (monigote con móvil), termina una campaña el 28 de marzo y deja la factura «para
  cuando me paguen».
- **Gancho:** «La factura no se hace cuando te pagan.»
- **Error típico:** facturar al cobrar, o a final de trimestre.
- **Regla:** si el cliente es empresa o autónomo, antes del día 16 del mes siguiente.
- **Fuente:** RF art. 11.1 (vigente desde el 01-01-2014): en general, al hacer la operación; si el destinatario es
  empresario o profesional, «antes del día 16 del mes siguiente a aquél en que se haya producido el devengo».
- **Ejemplo:** trabajo terminado el 28 de marzo: la factura, como tarde el 15 de abril.
- **Frecuencia:**
  - `getquipu.com/blog/plazo-para-emitir-una-factura/`;
  - `infoautonomos.com/facturas/plazos-expedicion-y-envio-facturas/`;
  - `declarando.es/facturacion/plazo-emitir-factura`;
  - `holded.com/es/blog/fecha-emision-factura`.
- **Nokfi:** la factura tiene un campo «Fecha de la operación» distinto de la fecha de emisión
  (`frontend/src/pages/finance/InvoiceEditor.jsx:58`; `backend/services/invoicing/pdf.js:30`). No avisa del día 16: solo
  una mención.
- **Nota:** el IVA se devenga en marzo aunque la factura sea de abril. Esa sutileza confunde: **no** meterla en el
  vídeo.
- **Llamada social:** «Envíaselo a quien factura cuando le pagan.»

### 12 · El 303 negativo

- **Escena:** Jorge, carpintero (monigote con sierra), compra una máquina en el 2T y el 303 sale −600 €. Espera la
  transferencia de Hacienda en julio. No usar una profesión exenta de IVA, como la fisioterapia: no tendría 303.
- **Gancho:** «Hacienda te debe 600 €… y no te los va a dar ahora.»
- **Error típico:** marcar «devolución» en el 1T, 2T o 3T, o creer que el saldo se pierde.
- **Regla:** en el 1T, 2T y 3T solo se compensa; la devolución se pide en el 4T.
- **Fuente:**
  - LIVA art. 115.Uno (vigente desde el 26-12-2008): la devolución del saldo a 31 de diciembre se pide «en la
    autoliquidación correspondiente al último período de liquidación de dicho año». El art. 116 tiene una excepción, el
    registro de devolución mensual;
  - LIVA art. 99.Cinco: se puede compensar durante 4 años.
- **Ejemplo:** −600 € en el 2T. En el 3T sale +200 €, que se compensa: paga 0 € y le quedan −400 €. En el 4T, si sigue
  en negativo, pide la devolución.
- **Frecuencia:**
  - `legalitas.com/actualidad/iva-a-compensar`;
  - `getquipu.com/blog/iva-a-devolver-o-a-compensar/`;
  - `infoautonomos.com/blog/devolucion-del-iva/`;
  - instrucciones del 303 en la sede de la AEAT.
- **Nokfi:** la pantalla de impuestos dice «a compensar» en el 1T, 2T y 3T, y «a devolver» en el 4T
  (`frontend/src/pages/finance/Taxes.jsx:51-58`). Descuenta lo que queda por compensar de trimestres anteriores
  (`:130-133`; `backend/services/ai/financeContext.js:104-109`). Prueba real.
- **Llamada social:** «Guárdalo para tu primer 303 en negativo.»
- **Nota:** el RDL 43/2026 (025) crea desde 2027 un régimen voluntario de IVA anual. No se ha leído si cambia la
  devolución para quien se acoja: decir «régimen general».

### 13 · El 347

- **Escena:** Nuria, diseñadora gráfica (monigote con rotuladores), paga cada mes a la misma imprenta 300 € + IVA. En
  febrero le llega un email de la imprenta: «¿Nos confirmas los importes del 347?». Nuria: «¿El qué?».
- **Gancho:** «¿Tu proveedor te ha preguntado por el 347?»
- **Error típico:** creer que es «cosa de empresas grandes».
- **Regla:** si con un mismo cliente o proveedor pasas de 3.005,06 € en el año, va en el 347 de febrero.
- **Fuente:**
  - RGAT art. 31.1: obligados, quienes tienen actividades empresariales o profesionales;
  - RGAT art. 33.1: personas con las que se «hayan superado la cifra de 3.005,06 euros durante el año natural»;
  - RGAT art. 32: no presentan, entre otros, quienes están en módulos con régimen simplificado de IVA;
  - RGAT art. 33.2 i): se excluye lo ya declarado en otras declaraciones, como las retenciones del 190;
  - plazo de febrero: preguntas frecuentes del 347 en la sede de la AEAT.
- **Ejemplo:** 363 € al mes × 12 = 4.356 € > 3.005,06 €. Lo declaran Nuria y la imprenta.
- **Sin confirmar en fuente oficial:** que el importe se cuenta **con IVA**. Lo dicen BBVA y Quipu, y la página de la
  AEAT que se consultó no lo dice. No ponerlo en la regla.
- **Frecuencia:**
  - preguntas frecuentes de la AEAT;
  - `sage.com/es-es/blog/solucion-a-las-dudas-mas-frecuentes-en-el-modelo-347/`;
  - en Rankia 7546054 se mezcla con el 190: confusión real.
- **Nokfi:** el calendario fiscal incluye el 347 como «si te aplica» (`backend/utils/fiscalCalendar.js:47`). No calcula
  quién pasa de 3.005,06 €: solo mención o el calendario.
- **Llamada social:** «Envíaselo a quien compra siempre al mismo proveedor.»

### 14 · El IVA del coche

- **Escena:** Alberto, comercial (monigote con maletín), se compra un coche para visitar clientes y pone el 100 % del
  IVA en el 303.
- **Gancho:** «¿El IVA del coche? La mitad.»
- **Error típico:** deducir el 100 % de un turismo que también se usa en lo personal.
- **Regla:** del IVA del coche, cuenta con el 50 %. Más solo si demuestras más uso profesional.
- **Fuente:** LIVA art. 95.Tres.2.ª (vigente desde 1998): los turismos «se presumirán afectados… en la proporción del
  50 por 100». Es una presunción que se puede probar en contra, y la prueba la aporta el autónomo (TEAC RG 4214/2024,
  según fuentes secundarias).
- **Ejemplo:** coche de 20.000 € + 4.200 € de IVA: se deducen 2.100 € en el 303, no 4.200 €.
- **Frecuencia:**
  - Rankia, foro: `rankia.com/foros/empresas/temas/1962081-compra-vehiculo-autonomos`;
  - Rankia, blog: `rankia.com/blog/avalino/361060-vehiculo-autonomo-tratamiento-fiscal`;
  - `taxdown.es/informacion-autonomos/iva-deducible-coche`;
  - `holded.com/es/blog/el-i-v-a-en-los-vehiculos`.
- **Nokfi:** ninguna.
- **Llamada social:** «¿Y una furgoneta de reparto? Comenta.» La respuesta, en la descripción: el art. 95.Tres.2.ª
  presume el 100 % en ciertos vehículos, como los de transporte de mercancías. **Comprobar el texto entero antes de
  publicarlo.**
- **Nota:** solo IVA. En el IRPF, la regla del coche no se ha comprobado: no decir nada.

### 15 · La tableta de menos de 300 €

- **Escena:** Sara, ilustradora (monigote con lápiz), se compra una tableta gráfica nueva de 280 € sin IVA. Lee en un
  foro que «hay que amortizarla en varios años».
- **Gancho:** «Por debajo de 300 €, entera este año.»
- **Error típico:** repartir en varios años algo pequeño, o deducir entero algo de segunda mano.
- **Regla:** si es nueva y cuesta 300 € o menos sin IVA, te la deduces entera el año de la compra.
- **Fuente:**
  - LIS art. 12.3.e) (vigente desde el 17-06-2016): libertad de amortización para elementos del inmovilizado material
    nuevos de valor unitario hasta 300 €, «hasta el límite de 25.000 euros» al año;
  - LIRPF art. 28.1: el rendimiento de las actividades se calcula con las normas del Impuesto sobre Sociedades.
- **Ejemplo:** tableta nueva de 280 € (+ 58,80 € de IVA), deducible entera en el IRPF de este año. Si es de segunda
  mano, no entra.
- **Frecuencia:**
  - `infoautonomos.com/blog/importe-obligatorio-amortizar/`;
  - `infoautonomos.com/blog/dudas-gastos-amortizaciones/`;
  - `merca2.es/2026/07/16/importe-obligatorio-amortizar-autonomos-2418580/`;
  - Rankia 7556395, «Deducir compra de eBay (autónomo)».
- **Nokfi:** solo una mención. No hay amortizaciones en el libro.
- **Llamada social:** «Envíaselo a quien se va a comprar un monitor.»
- **Nota:** que el valor se cuente **sin IVA** lo dicen las fuentes secundarias. Para quien deduce el IVA es lo lógico,
  pero **no está confirmado en el BOE**. Rótulo: «300 € sin IVA, si deduces el IVA».

### 16 · ¿Cuántos años guardo las facturas?

- **Escena:** Toni, peluquero (monigote con tijeras), hace limpieza de año nuevo. Saca una caja de facturas de hace 3
  años: «¿Esto ya se puede tirar?».
- **Gancho:** «No tires esa caja.»
- **Error típico:** tirar a los 3 o 4 años del año de la factura, no del plazo de la declaración.
- **Regla:** Hacienda puede pedírtelas durante 4 años desde que acaba el plazo de la declaración: guárdalas 6.
- **Fuente:**
  - LGT art. 66: el derecho a liquidar prescribe a los 4 años;
  - LGT art. 70.1: las obligaciones formales duran lo mismo que esa prescripción;
  - CCom art. 30.1: los empresarios conservan libros y justificantes «durante seis años, a partir del último asiento».
- **Ejemplo:** una factura de gasto de mayo de 2026 entra en la renta de 2026, cuyo plazo acaba normalmente a finales de
  junio de 2027. Hacienda puede pedirla hasta junio de 2031.
- **Frecuencia:**
  - `declarando.es/facturas/cuanto-tiempo-hay-que-guardar-facturas`;
  - `legalitas.com/actualidad/cuanto-tiempo-guardar-facturas`;
  - `taxdown.es/informacion-autonomos/cuanto-tiempo-guardar-facturas`;
  - `infoautonomos.com/blog/hacienda-pedir-factura-hace-diez-anos/`.
- **Nokfi:** las facturas emitidas y el libro de ingresos y gastos se quedan en la app, con PDF y XML
  (`backend/routes/invoicing.js:97-110`). Solo una mención: «tus facturas, en un sitio».
- **Llamada social:** «Guárdalo y etiqueta al que hace limpieza cada enero.»
- **Nota:** el art. 70.3 de la LGT alarga el plazo si compensas bases o cuotas de años anteriores. Se cita, no se
  desarrolla.

### 17 · La tarifa plana al volver

- **Escena:** Elena, profesora de yoga (monigote en postura), se dio de baja en junio de 2025 y vuelve en enero de 2027
  contando con la tarifa plana.
- **Gancho:** «Vuelves a ser autónoma. ¿Tarifa plana? Depende de una fecha.»
- **Error típico:** creer que cada alta nueva da tarifa plana.
- **Regla:** solo si llevas 2 años sin estar de alta (3 si ya la tuviste).
- **Fuente:** LETA art. 38 ter (vigente desde el 01-01-2023):
  - el inicio pide no haber estado de alta «en los dos años inmediatamente anteriores»;
  - el apdo. 4 lo sube a «tres años» si ya la disfrutó en su anterior periodo de alta.
- **Ejemplo:**

  | Fechas | Tiempo sin alta | ¿Tarifa plana? |
  |---|---|---|
  | Baja el 30-06-2025, alta el 01-01-2027 | 18 meses | No |
  | Alta desde el 01-07-2027 | 2 años | Sí, si nunca la tuvo |
  | Alta desde el 01-07-2028 | 3 años | Sí, si ya la tuvo |

- **Frecuencia:**
  - Rankia 6669032, «tarifa plana autónomas: volver después de la baja de maternidad»;
  - `taxfix.com/es-es/tarifa-plana-autonomos/`;
  - `declarando.es/tarifa-plana-autonomos`.
- **Nokfi:** la calculadora de cuota tiene una casilla de tarifa plana (`frontend/src/components/calculators.jsx:166-190`)
  con 80 € (`frontend/src/utils/spainRates.js:30`). No comprueba los 2 o 3 años: solo una mención.
- **Fallo posible, anotado y no tocado:** la nota del BOE al art. 38 ter dice que los **80 € al mes** son para
  **2023-2025** (RDL 13/2022, disp. trans. 5.ª) y que después la cuantía la fija la Ley de Presupuestos. Hay que
  comprobar si sigue siendo 80 € en 2026. En el vídeo, **no decir la cantidad**.
- **Llamada social:** «Envíaselo a quien está pensando volver.»

### 18 · El cliente que no paga: recupera el IVA

- **Escena:** Óscar, informático (monigote con cables), facturó 1.210 € a una empresa hace 7 meses. No le paga, y él ya
  ingresó los 210 € de IVA en su 303.
- **Gancho:** «No te ha pagado… y encima le pagaste tú el IVA.»
- **Error típico:** dar por perdido el IVA, o dejar pasar los plazos.
- **Regla:** tras 6 meses sin cobrar, reclámalo por burofax y haz la rectificativa en los 6 meses siguientes:
  recuperas el IVA.
- **Fuente:** LIVA art. 80.Cuatro (vigente desde el 01-01-2023):
  - A) 1.ª: un año desde el devengo, o **seis meses** si el volumen de operaciones del año anterior no pasó de
    6.010.121,04 €;
  - A) 3.ª: cliente empresario, o base de más de 50 € si es particular;
  - A) 4.ª: «reclamación judicial… requerimiento notarial… **o por cualquier otro medio que acredite fehacientemente**
    la reclamación»;
  - B): rectificar «en el plazo de los seis meses siguientes».

  La AEAT añade que la modificación se comunica en **un mes** desde la rectificativa
  (`sede.agenciatributaria.gob.es/Sede/iva/necesito-rectificar-iva-repercutido_iva-soportado/puedo-recuperar-iva-impagado-clientes/que-procedimiento-debe-seguirse-modificar-imponible.html`).
- **Ejemplo:** factura de 1.210 € = 1.000 € + 210 € de IVA. Reclamada y rectificada a tiempo, recupera 210 € en el 303.
  La deuda de 1.000 € se sigue pudiendo reclamar.
- **Frecuencia:**
  - la AEAT tiene una página propia, «¿Cómo puedo recuperar el IVA impagado por mis clientes?»;
  - `holded.com/es/blog/recuperar-iva-factura-impagada`;
  - `getquipu.com/blog/como-recuperar-iva-factura-impagada/`;
  - `infoautonomos.com/blog/recuperar-iva-factura-impagada/`;
  - `sage.com/es-es/blog/como-recuperar-iva-morosos/`.
- **Nokfi:**
  - la rectificativa **R3 «Crédito incobrable (art. 80.4)»** existe (`backend/services/invoicing/model.js:13-14` y `:36`;
    `frontend/src/i18n/es.js:1054`);
  - la pantalla de cobros muestra lo vencido y lo que lleva más de 60 días
    (`frontend/src/pages/finance/Receivables.jsx:69-70`).

  Prueba real de 2 s: «lo vencido, a la vista» o el selector R3.
- **Llamada social:** «Envíaselo a quien tiene una factura de hace meses sin cobrar.»
- **Nota:** se parece a los temas de cobros (028, 048), pero el ángulo es otro: el IVA, no el cobro. La
  rectificativa por **error** (065) es otro caso.

### 19 · La factura de gasto olvidada

- **Escena:** Carla, arquitecta (monigote con planos), encuentra en marzo, dentro de la funda del portátil, la factura
  del portátil de noviembre: 1.000 € + 210 € de IVA. El 4T ya está presentado.
- **Gancho:** «¿Esta factura la has perdido para siempre?»
- **Error típico:** creer que el IVA se pierde, o rehacer el 4T sin necesidad.
- **Regla:** su IVA lo puedes deducir en un 303 posterior, durante 4 años.
- **Fuente:** LIVA art. 99.Tres (vigente desde el 31-10-2012): la deducción se ejerce en el periodo en que se soportó
  «o en las de los sucesivos, siempre que no hubiera transcurrido el plazo de cuatro años».
- **Ejemplo:** los 210 € de IVA de noviembre se deducen en el 303 del 1T.
- **Frecuencia:**
  - Rankia 3965431, «proveedor olvidó declarar factura (autónomos)»;
  - `declarando.es/tramites-autonomo/autoliquidacion-rectificativa`;
  - `billeo.es/blog/deducir-gastos-facturas-atrasadas-autonomo-2026`.
- **Nokfi:** el libro de gastos admite meter la factura con su fecha (`frontend/src/components/finance/EntryForm.jsx`).
  No se ha comprobado cómo la imputa la pantalla de impuestos (por fecha de factura o de registro): **solo mención**
  hasta comprobarlo.
- **Llamada social:** «Comenta "funda" si tú también guardas facturas en sitios raros.»
- **Nota:** solo IVA. En el IRPF, un gasto de otro año se trata de otra forma. Rótulo: «solo el IVA».

### 20 · Alquilo un local: el 115

- **Escena:** Mónica, abre un estudio de tatuajes (monigote con aguja dibujada, sin piel ni manos). Alquila un local a
  un casero particular: 600 € + IVA al mes. Le paga 726 € y nadie le habla del 115.
- **Gancho:** «Tu casero no te lo ha dicho: la retención la haces tú.»
- **Error típico:** pagar el alquiler entero sin retener y no presentar el 115.
- **Regla:** si alquilas un local para tu negocio, tú retienes el 19 % del alquiler sin IVA y lo ingresas con el 115.
- **Fuente:**
  - RIRPF art. 100 (vigente desde el 23-12-2018): «19 por ciento sobre todos los conceptos que se satisfagan al
    arrendador, excluido el Impuesto sobre el Valor Añadido»;
  - RIRPF art. 76.1 b): retienen los contribuyentes con actividades económicas.
- **Ejemplo:**

  | Alquiler | IVA | Retención | Pago al casero | A Hacienda |
  |---|---|---|---|---|
  | 600 € | + 126 € | − 114 € | **612 € al mes** | **114 € al mes** (342 € cada trimestre en el 115) |

- **Sin confirmar en el BOE** (no se leyeron): las excepciones, como alquileres de menos de 900 € al año o un casero con
  certificado de exoneración. Rótulo: «caso general».
- **Frecuencia:**
  - `infoautonomos.com/fiscalidad/modelo-115-irpf-alquileres/`;
  - `bbva.es/finanzas-vistazo/ae/cuentas/que-es-el-modelo-115.html`;
  - `getquipu.com/blog/modelo-115`;
  - `sparkreceipt.com/es-es/blog/modelo-115/`.
- **Nokfi:**
  - la calculadora y la herramienta de la API tienen «alquiler 19 %» (`frontend/src/utils/spainRates.js:10`;
    `backend/services/taxTools.js:104`);
  - el calendario incluye el 115 cada trimestre (`backend/utils/fiscalCalendar.js:43-53`).
- **Aviso por el «19 %»:** Mario pidió no tocar «el 130 al 19 %». Este 19 % es otra cosa (alquileres), pero puede
  confundir. Que el revisor decida si se aparca por ahora.
- **Llamada social:** «Envíaselo a quien está a punto de firmar un local.»

---

### Mis 6 preferidos para vídeo

1. **Nº 10, sin NIF, solo hasta 400 €.**
   - Escena cotidiana, el «no me pongas mis datos».
   - Regla con una cifra redonda.
   - Segundo caso perfecto para los comentarios: «¿y en un bar?», con 3.000 €.
   - Es el único en el que **Nokfi lo comprueba de verdad** y se puede grabar: el aviso al pasar de 400 €.
2. **Nº 6, retención a un particular.** Fallo muy común, cuenta clara (363 € frente a 318 €). La calculadora de Nokfi
   dice literalmente la regla. Además trae el giro de la comunidad de vecinos, que sí retiene, para comentarios.
3. **Nº 18, recuperar el IVA de quien no paga.** La escena con más emoción («encima le pagaste tú el IVA»). La regla
   da esperanza y tiene plazo, la AEAT tiene página propia (frecuencia alta) y Nokfi tiene la rectificativa R3 y la
   pantalla de cobros.
4. **Nº 7, el 7 % de los nuevos.** «160 € más en cada factura» es un gancho de dinero inmediato. Hay confusión real en
   los blogs (2 o 3 años) y la regla la resuelve. Nokfi lo tiene en la calculadora y en la factura.
5. **Nº 3, el sobre de 1.200 € en efectivo.** Tema que sale en prensa cada pocos meses y escena muy visual: el sobre,
   partirlo en dos. Cifras limpias (25 % = 300 €) y una llamada a etiquetar muy compartible. Nokfi solo como mención:
   el problema se resuelve sin la app, como pide el estilo sintaxio.
6. **Nº 4, se te pasó el 303.** Miedo universal y regla tranquilizadora («1 % más 1 % por mes»). La cuenta cabe en
   pantalla (24 € y 18 €), y Nokfi entra natural con el aviso por email del calendario.

**En reserva:**

- **Nº 5, la cuota devuelta.** Tiene un caso real de Rankia con las cuentas exactas, pero Nokfi no aporta nada.
- **Nº 1, la comida.** Muy buscado, pero con muchos requisitos para una sola línea.
- **Nº 9, Meta o Google.** Muy bueno para el público de tiendas online; Nokfi no lo cubre.

### Cosas para Claude principal (anotadas, no tocadas)

- **Nº 8.** La causa N2 imprime «Operación no sujeta por reglas de localización». Hay que comprobar si las facturas a
  empresas de la UE deben llevar además la mención literal «inversión del sujeto pasivo» (RF art. 6.1.m).
- **Nº 17.** La calculadora de cuota usa 80 € de tarifa plana (`frontend/src/utils/spainRates.js:30`); el BOE solo
  garantiza esa cifra para 2023-2025. Comprobar la de 2026.
- **Nº 19.** Comprobar en `Taxes` si una factura de gasto metida tarde entra en el trimestre de su fecha o en el actual.

---

### Decisión del revisor (2026-12-05)

Seis elegidos; planes en el `plan.md` de cada vídeo. Cifras recomprobadas en el BOE (API de datos abiertos).

- **1** · no elegido: la regla necesita tres requisitos (fuera del municipio, restaurante, tarjeta) más dos topes; no cabe en una línea.
- **2** · no elegido: se parece al nº 10 (NIF y simplificada) y Nokfi no avisa de que falta el NIF del receptor.
- **3** · **elegido** (063): sin grabación; Nokfi solo de palabra (la factura lleva forma de pago e IBAN).
- **4** · **elegido** (059): plazo del 3T comprobado en el Reglamento del IVA, art. 71.4; aviso por email del calendario.
- **5** · no elegido: Nokfi no aporta nada (el calendario no incluye la cuota) y el tema de la cuota ya salió en 040.
- **6** · **elegido** (064): calculadora de retención con «Sin retención»; el art. 76.1 del RIRPF es la versión del 08-10-2026.
- **7** · no elegido por variedad: también es de retenciones, como el nº 6; queda como el siguiente de la lista.
- **8** · descartado por encargo: la mención literal «inversión del sujeto pasivo» con la causa N2 está sin resolver.
- **9** · no elegido: bueno, pero repite IVA (ya van el nº 12 y 060) y Nokfi no lo cubre; reserva.
- **10** · **elegido** (067): **escena cambiada**: los servicios a domicilio tienen tope de 3.000 € (RF art. 4.2 c), así que la lavadora en casa del cliente daba un ejemplo falso; ahora es un logo.
- **11** · no elegido: Nokfi no avisa del día 16 y la sutileza del devengo confunde; reserva.
- **12** · **elegido** (061): pantalla de impuestos («a compensar» / «a devolver o compensar»).
- **13** · no elegido: poco frecuente entre los autónomos pequeños y el cálculo con o sin IVA sigue sin confirmar.
- **14** · no elegido: Nokfi no lo cubre y la respuesta de la llamada (furgoneta) está por comprobar.
- **15** · no elegido: que los 300 € sean sin IVA está sin confirmar en el BOE.
- **16** · **elegido** (058): **ejemplo cambiado** al IVA del 4T de 2022 (plazo en el Reglamento del IVA); la fecha de la renta no está en una norma fija. Nokfi solo de palabra: no guarda el archivo de los tiques de gasto.
- **17** · no elegido: la cuantía de la tarifa plana para 2026 está por comprobar.
- **18** · no elegido: lleva rectificativa (065 ya la cuenta) y toca cobros; reserva fuerte para otra ronda.
- **19** · no elegido: falta comprobar cómo imputa Nokfi un gasto metido tarde.
- **20** · descartado por encargo: el 19 % se confunde con el 130 al 19 % que Mario no quiere tocar.


---

## Inventario: qué hace de verdad la IA de Nokfi (2026-12-06)

Comprobado leyendo el código y los docs el 2026-12-06 (sin abrir ningún `.env`). Solo se apunta lo que existe, con el
archivo donde se ha visto. Lo que es de la API/MCP para agentes ya está contado en A1-A10, V1 y V2: aquí va sobre todo
lo que usa la persona en la web.

### Principio que lo atraviesa todo: «la IA lee e interpreta; Nokfi calcula»

- Las cifras del libro (impuestos 303/130, cobros, caja, fugas, plazos) salen de cálculos deterministas y se le pasan
  a la IA ya formateadas para que las **copie**, no para que las calcule: `backend/services/ai/financeContext.js`
  (comentario de cabecera: «la IA no calcula nada, solo copia las cifras»).
- En los Excel, Nokfi calcula sobre **todas** las filas (hasta 5.000) totales, agrupaciones, evolución mensual y
  margen; la IA solo ve una **muestra de 80 filas** y está obligada a copiar las «CIFRAS EXACTAS»:
  `backend/utils/tableStats.js` (cabecera: «los modelos abiertos… interpretan bien pero suman y dividen mal») y
  `backend/services/ai/prompts.js` (`MAX_ROWS_PER_FILE = 80`, `MAX_STATS_ROWS = 5000`, `FIGURE_RULES`: «No sumes, no
  multipliques ni calcules porcentajes nuevos tú»).
- La nota de salud del diagnóstico la calcula Nokfi con reglas fijas, no la IA: `backend/utils/healthScore.js`
  (`computeHealth`) y `prompts.js` («Nota de salud calculada por Nokfi con reglas fijas»).
- El resumen mensual por correo no usa IA: `backend/services/monthlySummary.js` («la IA no interviene»).

### Funciones de IA para el usuario de la web

| # | Función | Qué hace | Coste | Dónde |
|---|---|---|---|---|
| 1 | **Lectura de facturas** (libro) | Fotos JPG/PNG/WebP o PDF, sueltos o una carpeta, hasta 60 por lectura en lotes de 5. Extrae emisor, NIF, cliente, número, fechas, concepto, categoría, base, IVA, retención y total. El archivo **no se guarda**: solo los datos que el usuario revisa y confirma, con vista previa del documento | 1 crédito por lectura | `frontend/src/components/finance/InvoiceImport.jsx`; `backend/services/ai/analyze.js` (tarea `invoices`); `prompts.js` (`INVOICE_SCHEMA`, `buildInvoices`: «Si un dato no aparece… NO lo inventes») |
| 1b | **Comprobación de lo leído** (sin IA) | Marca **solo los campos dudosos**: base + IVA − retención ≠ total, cuota que no cuadra con el tipo, tipo de IVA raro, NIF con dígito de control mal o ausente, sin nombre, fecha inválida o futura, vencimiento antes de la fecha, sin número. Badge «Todo cuadra» o «N campos por revisar». Avisa de **duplicadas** ya en el libro | — | `frontend/src/utils/invoiceDoubts.js`; `backend/services/invoiceChecks.js`; textos en `frontend/src/i18n/es.js` (`finance.import.doubts`, `dupesFound`, `allGood`) |
| 1c | **Facturas electrónicas sin IA** | XML Facturae/UBL/CII y PDF Factur-X/ZUGFeRD se leen «al instante, de forma exacta y sin gastar créditos» | gratis | `InvoiceImport.jsx` (`XML_EXT`, `parseEInvoiceXml`, `parseEmbeddedPdfInvoice`); `es.js` `finance.import.xmlFree` |
| 2 | **Asistente (chat)** | Responde sobre las finanzas del negocio con las **cifras reales del libro** (impuestos del trimestre, quién debe y desde cuándo, caja a 30/90 días, próximo plazo) y termina con la **ruta de la pantalla** que lo resuelve. Puede preguntar sobre un informe concreto («Preguntar al asistente»). Responde en el idioma de la pregunta. Instrucción: «No inventes cifras: si no tienes el dato, dilo». Si el libro está vacío se le dice que no invente ninguna | **no gasta créditos**; 10 mensajes/min | `backend/routes/chat.js`; `backend/services/ai/chat.js` (`chatSystemPrompt`); `financeContext.js` |
| 2b | **Sugerencias del chat según tus datos** | Preguntas propuestas que cambian con el libro: «¿Cómo le reclamo a {cliente} los {importe} que me debe?», «¿Cuánto tengo que apartar para Hacienda este trimestre?», «¿Qué tengo que presentar antes del {fecha}?», «¿Por qué baja mi caja el {fecha}…?», «Me sale el IVA a compensar…» | — | `frontend/src/context/ChatContext.jsx` (líneas ~110-125); `es.js` `chat.sug*` |
| 3 | **Email de reclamación de una factura** | Redacta el correo para un cliente que no paga, en 3 tonos: **Amable, Firme, Formal** (el formal: «de no recibir el pago en 7 días, se valorarán otras medidas», sin amenazas ni lenguaje legal inventado). Sabe si es el primer aviso. Listo para copiar o abrir en el correo | no gasta créditos | `backend/routes/finance.js` (`/collection-email`, `TONES`); `frontend/src/pages/finance/Receivables.jsx` |
| 3b | Recordatorios automáticos (sin IA) | Con el email del cliente, a los 7, 30 y 60 días del vencimiento (amable → firme → formal), plantillas fijas | — | `backend/services/collections.js` |
| 4 | **Diagnóstico (cuestionario)** | 30 preguntas Sí/No en 5 bloques → nota de salud por reglas fijas + informe de IA con las cifras del libro. El prompt **prohíbe frases genéricas** («puede llevar a…», «es fundamental…», «problemas de liquidez» sin cifra): debe citar cliente, importe o plazo. Plan de acción de 30 días **marcable** | 1 crédito | `frontend/src/pages/Cuestionario.jsx`; `prompts.js` (`buildQuestionnaire`, líneas ~277-300); `backend/db/actions.js`, `GET/PATCH /api/actions` en `backend/routes/ai.js` |
| 5 | **Análisis de Excel/PDF** | 6 apartados (stock, ventas, servicios, entrada de productos, caja, profit total): informe con resumen, cifras clave, prioridades con gravedad, plan de acción y glosario; gráficas; exporta a PDF, Excel, Word, PowerPoint | 1 crédito | `prompts.js` (`EXCEL_MODULES`, `buildExcel`); `docs/proyecto.md` §10 y §18 |
| 5b | **Comparar dos periodos** | Periodo A frente a B: qué ha cambiado, con las variaciones calculadas | 1 crédito | `analyze.js` (tarea `compare`); `prompts.js` (`buildCompare`) |
| 6 | **Analizar una carpeta entera** | Hasta 200 archivos (PDF, Excel, CSV, ODS, texto) leídos en el navegador + una petición libre («Hazme un resumen de estas facturas: total por proveedor y cuáles están sin pagar»). Abrir la carpeta no gasta | 1 crédito aunque vaya por partes | `frontend/src/pages/FolderAnalysis.jsx`; `analyze.js` (`folder_map` + `folder`); `es.js` `folder.*` |
| 7 | **Filtro de cifras de la IA de respaldo** | Si responde la IA local, se comparan las cifras del informe (3+ dígitos) con las de los datos y **se quitan las frases con cifras que no estaban**; el informe lleva el aviso «IA de respaldo» | — | `prompts.js` (`guardFigures`, `numberKeys`); `analyze.js` línea ~219 (`ai_backup`); `frontend/src/components/ReportView.jsx` |
| 7b | Aviso de respaldo en chat y reclamación | «Respuesta de la IA de respaldo de Nokfi… Es más sencilla: contrasta las cifras con tus pantallas» | — | `ChatContext.jsx` (`backupAi`), `Receivables.jsx` |
| 8 | **Proveedores y privacidad** | Orden Groq → Cloudflare Workers AI → IA local en el propio servidor; se eligieron porque sus condiciones **no permiten entrenar** con los datos (decisión 2026-09-26). La conversación del chat **no se guarda**; los archivos de facturas no se guardan. Aviso fijo en el chat: «tus mensajes no se usan para entrenar modelos ni se guardan · no incluyas datos personales de terceros» | — | `chat.js` (cabecera), `es.js` `chat.privacyNote` y textos de privacidad (líneas ~838-839) |
| 9 | Cancelar sin pagar | Si el usuario cancela un análisis, no se descuenta el crédito | — | `analyze.js` (`ai_cancelled`) |

Créditos de IA al día: Mini 10, Pro 50, Max 130 (`docs/proyecto.md` §2). Packs de créditos aparte.

### Lo que NO hace (para no prometerlo en un vídeo)

- No calcula el Impuesto sobre Sociedades, el 202, el 111 ni el 115 (`financeContext.js`).
- El chat no guarda historial ni «aprende» del usuario: lo que sabe sale del perfil del onboarding y del libro en cada
  pregunta.
- La IA no detecta por sí sola errores de la factura: lo hacen las reglas fijas de `invoiceDoubts.js`/`invoiceChecks.js`.
- Que el chat diga «no lo sé» ante un cliente inexistente es una **instrucción** del prompt, no una garantía: probarlo
  en la réplica local con la cuenta demo antes de grabar.
- Los recordatorios automáticos de cobro no usan IA (plantillas fijas).

### Ángulos ya usados (no repetir)

A1 (MCP 31 herramientas), A2 (mapa), A3 (la IA lee, Nokfi comprueba: tres facturas «Leyendo…» con comprobaciones),
V1 (viaje del dato por la API), V2 (agente con/sin Nokfi, permisos), A4 (configura tu agente), A7-A10 (saldo gastable,
inspección antes de pagar, calculadora × 1,06, serie API). Ojo con A3: las fichas «No copies la factura a mano» y 068 tocan la lectura de
facturas, pero desde el problema del espectador (copiar a mano / qué formato pedir), no desde «la IA lee, Nokfi comprueba».


---

## Ideas descartadas

> Una línea por idea investigada y descartada, con el motivo. Antes de proponer una idea, buscarla aquí: no se repite
> ni el truco ni el enlace.

| Nombre | Idea | Motivo |
|---|---|---|
| «Carrera de algoritmos» | Carrera de algoritmos (puntos que se ordenan con sonido) | lo que engancha es el algoritmo y el arpegio, no el tema; en Nokfi «facturas que se ordenan solas» no es una función que se pueda enseñar en la app, y la carrera «A mano» contra «Nokfi» obliga a inventar tiempos. Queda en reserva si aparece una función real de ordenar o clasificar en lote. |
| «Lanzamiento futurista» | Lanzamiento futurista de producto (interfaz oscura que brilla) | como vídeo aparte repite el piloto 018-mcp-agente (mismo tema y mismo modelo); lo útil (arco de luz, cristal, cuadrícula inclinada) va como mejora del piloto 018. |
| «Fábula de la moneda inventada» | La fábula con moneda inventada («explicado por patos») | demasiado cerca de M1 (fondo liso, mascota, IVA contado con monedas: ya está en 026 «facturas mil, cuánto es tuyo»); Mario pide variar de verdad respecto a M1-M5 y temas que no sean solo impuestos. |
| «Bucle perfecto 3D» | Bucle perfecto en 3D de 5 segundos | no cuenta nada de Nokfi en 5 s (ni función ni marca) y depende de un 3D realista que no tenemos; el bucle exacto se aprovecha en el A3 (020). |
| «Si las cifras sonaran» | Si las cifras sonaran (gráficos que se dibujan con sonido) | no resuelve ningún problema del espectador (enseña curvas, no deja una regla usable) y el sonido generado por código es un riesgo sin referencia oída; se parece a M3. |
| «Infografía con rotulador» | Infografía que se va subrayando mientras se explica | repasa el calendario fiscal ya contado en M3/025 y M4/027; es una chuleta, no una escena con un problema concreto ni un truco de una línea. |
| «Edificio en corte» | El edificio en corte: el dinero sube por tuberías y a ti te queda poco | presenta el IVA como dinero que «te quitan» (engañoso: no es del autónomo) y la cuota de autónomos varía; en 10 s no cabe una regla útil. |
| «Misma tarea, contador de días» | La misma tarea, 100 días: dos caminos con contador | solapa con P3 y D2, sin regla que el espectador pueda usar; el mensaje queda en «apúntalo al momento». |
| «No todos pueden leer esto» | «No todo el mundo puede leer esto» (texto desordenado de 6 segundos) | 6 s no dejan sitio a una regla comprobable y el gancho se basa en el falso efecto «Cambridge»; legibilidad del texto desordenado dudosa en móvil. |
| «Dibujar con código, no con IA» | «Dibujar es difícil, así que uso código (no IA)» | es estética, no resuelve un problema; dibujar una ficha del 303 a trazos es poco atractivo y la serie «Part N» exige constancia que no hay. |
| «Acertijo del euro que falta» | El acertijo del euro que falta | el acertijo mezclando con y sin IVA no tiene una trampa limpia que se pueda comprobar; su mejor idea (el IVA dentro de un precio con IVA incluido) pasa a 060 como truco de una línea. |
| «El que nunca se agobia» | «¿Por qué X nunca…?»: se descartan explicaciones absurdas y se revela el secreto | el secreto («aparta el IVA y un 20 %», fechas) repite 026 (M1) y 027 (M4); el formato «¿por qué X nunca…?» es el que más se desliza a anuncio; el gancho se reutiliza en guiones futuros. |
| «Editorial mínimo del MCP» | Explicador editorial mínimo: titular con serifa, tarjeta de interfaz y diagrama (MCP), con voz | > **Descartada (revisor, 2026-12-06):** repite el mensaje de A1, A3 y V1 («La IA pregunta. Nokfi calcula», reglas fijas sin IA), lleva voz y el estilo editorial se acerca a M3, el que menos gusta. |
| «Crees que no puedes, pero sí» | «Crees que no se puede… y sí se puede», con voz | > **Descartada (revisor, 2026-12-06):** lleva voz; el caso 1 (gasto olvidado) no se puede usar mientras otra sesión cambia cómo trata Nokfi los gastos metidos tarde, y el caso 2 (IVA de impagados) necesita dos plazos y requisitos que no caben en una línea y roza 065; reserva: los 40 € de la Ley 3/2004 como tema suelto. |
| «Ranking con huecos» | Ranking con huecos que se van llenando («de menos a más peligroso»), sin voz o con voz | > **Descartada (revisor, 2026-12-06):** repite el A4 (permisos y niveles del agente, misma pantalla de Agentes) y el A2 ya enseña set_cash_balance: poca variedad. |
| «Lista ancla que se rellena» | La lista ancla que se va rellenando («la rutina del día 1»), con voz | > **Descartada (revisor, 2026-12-06):** lleva voz y repite el «cuánto apartar» de 024 y el calendario de 027; la rutina mensual no deja una regla nueva. |
| «No copies la factura a mano» | «No copies los datos de la factura así»: lo mal y el truco, con voz | se pisa con A3 (leer la factura y comprobar base + IVA − retención = total, con «campos por revisar») y con 068, aprobado, que trata la lectura de facturas desde otro ángulo (qué formato pedir). |
| «Por qué la IA se inventa cifras» | «Por qué la IA se inventa cifras»: el examen tipo test, con voz | su solución («las cifras las calcula el programa, la IA las copia») es la misma que 053, aprobado, y la de A1/A3; el tema «la IA se inventa cosas» queda para 069 si pasa la prueba. La fuente sí es correcta: OpenAI, «Why language models hallucinate», 5 de septiembre de 2025 (openai.com/index/why-language-models-hallucinate/, comprobado el 2026-12-06; usa la analogía del examen tipo test). El filtro de cifras… |
| «Pregunta quién te debe» | «Haz que la IA conozca tu negocio» en tres pasos: tu asistente ya sabe quién te debe, con voz | misma tesis que 057, aprobado («sin tus datos, la IA solo da consejos de manual»); el chat queda para 069 (en espera de prueba) y su ejemplo de reclamar a un cliente vuelve al tema de cobros de 028/048. |
| «Tres correos para cobrar» | «Paso 1/3, 2/3, 3/3»: los tres correos para cobrar una factura, con voz | repite 028 (cobro): su texto ya cuenta la escalera amable 7 días → firme 30 → formal 60; y los cobros ya tienen 039, 028, 046 y 048. |
| «Queja que escala a gritos» | La queja que escala a gritos (rant a cámara), con voz · encargo A | persona real grabándose (solo mecánica): su escalada (calma falsa → grito con zoom → corte seco) ya está dentro de los planes 050 y 052 del «dueño al límite»; no da un vídeo aparte. |
| «Lista de cifras que escala» | La lista de cifras que escala hasta la pregunta («¿cuánto tengo que cobrar yo?»), con voz · encargo A | estructura de lista de cifras que se restan absorbida en 051 (contador de horas, rotulado «ejemplo»); la referencia no es viral (23 k) y su estilo (subtítulo en franja negra, plano fijo) no aporta nada nuevo. |
| «Escalada y cortocircuito» | Escalada y cortocircuito: el personaje que se adelanta, grita y se rompe en garabatos · encargo A | mecánica del cortocircuito (línea que se enreda hasta tapar todo) absorbida en 050-052 como efecto T10; como vídeo aparte repetiría el mismo «dueño al límite». |
| «Mascota al límite bajo el foco» | La mascota al límite bajo un foco: tensión con luz, acercamiento lento y negro · encargo A | referencia violenta (solo luz y ritmo): el foco cenital, el acercamiento lento y el encendido de luces pasan a 051 (efectos T5, T6, T18); no da un vídeo aparte. |
| «Suspense B2B con desenlace» | Suspense de empresa: pistas, cartelas a negro y un desenlace con la solución · encargo A | las cartelas a negro y los planos que se acortan pasan al catálogo de tensión (T12, T13) y a 050; como vídeo aparte, el «thriller de empresa» repite la estructura de 050-052 sin personaje y con fondo negro casi todo el tiempo. |
| «¿Todavía a mano?» | «¿Todavía metes los datos a mano?»: queja tipográfica → la IA extrae → aprobado → «ahorra tiempo» (motion de interfaz, sin voz) · encargo B | mismo tema y regla que 050 y 029 (n8n: una factura por pedido pagado), y su estilo (motion de interfaz oscuro con tarjetas 3D) es el más cercano al futurista/hacker; 029 cuenta lo mismo en un estilo más distinto. |
| «Dibujo a mano contra la IA» | Dibujo a mano contra la IA: el monigote le pide a la IA y la IA se pasa de rosca · encargo B | roza «Por qué la IA se inventa cifras»/053 («no dejes que la IA haga X») y A1/A3; la referencia es mitad imagen generada y el monigote a mano se confunde con M2. |
| «Pizarra con bocadillos» | Pizarra blanca con bocadillos de pensamiento y pantalla partida en diagonal · encargo B | la pizarra con trazo que se dibuja se confunde con M2 (historia dibujada a mano) y su aplicación es el mismo tema que 051 y 030 (cierre de mes / resumen mensual); los bocadillos que aplastan y la diagonal pasan a 051 (T15, T19). |
| «Escríbelo y aparece» | «Escríbelo y aparece»: una frase escrita que se convierte en el resultado (anuncio de IA de un SaaS) · encargo B | roza «Por qué la IA se inventa cifras»/053/057/069 (lo que hace la IA) y la referencia es un anuncio pagado de 18 M basado en imagen generada (estudio que se materializa): no se puede replicar sin generar imágenes. |
