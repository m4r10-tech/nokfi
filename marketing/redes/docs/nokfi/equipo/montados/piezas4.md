# Piezas 4 · lotes 09 y 10 (montador, 2026-12-06)

Piezas nuevas para los planes aprobados que esperan la voz: r017, r018, r019, r021, b03, b04, b06, b10, b12, b16.
Archivo nuevo `video/herramientas/editor4-piezas4.js`, cargado por `editor4.mjs` detrás de piezas3 cuando el guion
lleva `"piezas": "v3"`. No hay vídeos montados (faltan las voces): solo fotogramas de prueba.

## Piezas (todos los tiempos de `pasos[].en` admiten anclas de editor4)

| Tipo | Parámetros | Pasos | Planes |
|---|---|---|---|
| `opciones` | `items` («A · texto»: la letra va en un círculo; `\n` = 2.ª línea pequeña), `y0` 700, `alto` 170, `hueco` 30, `w` 860, `x`, `tam` 64, `fila` (cajas en fila), `apagaResto` | `{en, tacha: i\|[i…]}` raya gris `#3A4150` y baja al 40 % · `{en, buena: i}` azul, crece y lleva ✓ | r018, b10 (tarjetas), b12 (1T-4T en fila, `buena: 3`), b10 (casillas Nombre · NIF · Domicilio, en fila) |
| `linea` | `y`, `x0` 110, `x1` 970, `rango` [0, 1], `tam` 54, `tono: "oscuro"` (tinta blanca sobre marino) | `{en, marca: {pos, txt, sub, lado: arriba\|abajo, color: "azul", alinea}}` · `{en, tramo: [de, a], color: "azul"\|"gris", txt}` · `{en, candado: pos}` | r018 (0 · 30 · 60 con candado; usar `tono: "oscuro"`), b04 (20 oct → 20 nov → 20 dic), b16 (dic 2022 → 30 ene 2023 → +4 años → 30 ene 2027) |
| `plano` | `x`, `y` (esquina sup. izq.), `ancho` 620, `alto` 460, `zona` {x, y, ancho, alto} (fracciones; por defecto 0,4 × 0,5 = 20 %), `etiquetas` [arriba, abajo], `muebles` | `{en, zona: 1}` (barrido azul); sin pasos sale a los 0,4 s | r019 |
| `objeto` | `forma`: caja · papelera · cajon · calendario · tique · sobre · factura · maquina · ordenador · estante · bano; `x`, `y` (centro), `tam` (ancho), `txt` (rótulo dentro, `**azul**`, `\n`), `cab` (calendario: cabecera; factura: número), `tamTxt`, `lleno` (caja con papeles), `pdf` (factura), `anim`: cae · pop · nada, `giro` | `{en, mueve: [x, y], dur, arco, gira}` · `{en, tiembla: 1}` · `{en, txt}` (cambia el rótulo) · `{en, oculta: 1}` · `{en, gris: 1}` · `{en, rompe: 1}` · `{en, parte: {txt, hasta: [x, y], w}}` (tique: un trozo azul se va) | r019 (caja GASTOS, tiques que caen y rebotan, «Luz 100 €» que se parte en «6 €»), b16 (caja FACTURAS 2022 que vuela y se para, papelera, estante, calendario ENERO 2027), b04 (cajón, calendario 23 DIC, hoja «303 · 800 €» que entra con `mueve` + `oculta`), b12 (máquina, calendario JULIO), r021 (ordenador, factura que se rompe), b03 (baño, sobres 600 €), b06 y r017 (sobre con cifra que cambia) |
| `apunte` | `x`, `y`, `w` 820, `alto` 420, `tam` 66, `giro` −1, `titulo` | `{en, escribe: "texto", tam, color, centro, dura}` (se escribe a mano; `**azul**`; `[[…]]` marca lo que se tachará) · `{en, tacha: i}` (tacha lo marcado o la línea; `entera: true`) · `{en, rodea: i}` · `{en, limpia: 1}` (hoja nueva) | r017, b03, b04, b06, b10, b12 (cuentas escritas, tachas del error y la cuenta buena) |
| `tacha` + `rect` | `rect` [x, y, w, h] en pantalla, `forma`: raya · cruz, `color`, `grosor` | — | b04 (bocadillo «A ver si cuela…»: la tacha con `de` no sirve en bocadillos), b03 (los dos sobres a la vez) |
| `palito` + complementos | `complementos: ["casco"]`; `lleva`: camara · diccionario · carpeta · sierra · tijeras; `mano`: izq (defecto) · der | — | b03 Sergio (casco), b04 Andrea (cámara), b06 Julia (diccionario), b10 Leo (carpeta), b12 Jorge (sierra), b16 Toni (tijeras) |

Sonidos automáticos (editor4.mjs, solo para estos tipos): opciones (pop al entrar, golpe en la tacha, brillo en la
buena), objeto (caída, vuelo, golpe al romperse o temblar, brillo al partirse), apunte (lápiz al escribir, golpe en la
tacha, barrido al limpiar), linea (subida en los tramos, clic en el candado; las marcas ya suenan con «brillo»), plano.

## Comprobaciones

- Fotogramas de prueba en `3-montados/pruebas/piezas4-*.jpg` (guion `pruebas/prueba-piezas4.json`, generado con
  `pruebas/generar-prueba-piezas4.py`, que también crea un `video/voz/prueba-piezas4.tiempos.json` temporal: borrarlo
  después). Revisados a ojo: nada se pisa en las piezas.
- `--solapes` funciona con las piezas nuevas (el cuerpo de cada una cuenta como objeto; su texto no se avisa contra sí
  mismo). Los avisos que quedaron en la prueba son de su maqueta (objetos en vuelo, caja junto a la papelera).
- **Sin cambios en lo aprobado**: fotogramas de x031-v3 (M2) y V1 con el código anterior y el nuevo, idénticos píxel a
  píxel. El monigote solo cambia si el guion usa `lleva` o `casco`; la tacha, si usa `rect`.

## Notas para montar estos planes

- `piensa`, `ok` y `duda` no son poses del monigote (r017, r018, r019): usar `espera` y `contento`.
- El «`marco` con la grabación» de los planes es un `app` con `caja: { …, marco: "#FFFFFF", giro: 2 }` (como x031-v3);
  el tipo `marco` de v3 es el resaltado azul sobre una app.
- `trazo` no escribe texto: las cuentas a mano van en `apunte` (o `nota` con `tono: "nada"`).
- El `dibujo` de v3 no pinta `txt`: para objetos con rótulo, `objeto`.
- `meses` es la línea de 12 meses de M3; para tramos entre fechas (b04, b16) usar `linea`.
- La factura rota aparta cada mitad ~50-60 px: dejarla a más de 120 px del borde.
- Los objetos con `anim: "cae"` cruzan un instante la zona del título al caer (aviso de un solo instante en `--solapes`).
- El rótulo fijo de abajo a y ≈ 1530 roza el margen del revisor (1560); en la prueba, a 1512 aún dio un aviso «FUERA»
  en un tramo: pasar `--solapes` y subirlo si hace falta.
- No se ha oído el sonido (no hubo montaje completo).
