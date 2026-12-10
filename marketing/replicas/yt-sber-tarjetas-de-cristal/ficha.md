# Sber: la app del banco despiezada en tarjetas de cristal (fintech)

| Dato | Valor |
|---|---|
| Enlace | https://www.youtube.com/shorts/kaGP7tuTmeE |
| Autor | iCreator (estudio de animación), pieza para la app de banca Sber (Сбер) |
| Publicado | 2025-12-01 |
| Cifras (vistas el 2026-12-10) | 143.858 visualizaciones · 1.597 me gusta · 13 s · 1080×1920 |
| Cómo se ha visto | portada y tres fotogramas automáticos de YouTube (≈ 25, 50 y 75 %); la hoja de fotogramas de este vídeo solo existe en miniatura; sin sonido; nada descargado |

## Por qué funciona

No graba la pantalla: **separa la app en sus piezas** (cuentas, monedero, cambio de divisas, perfil) y las coloca como
**tarjetas de cristal en 3D**, en abanico y a distinta profundidad, sobre un fondo de color de marca que se mueve
despacio. Cada tarjeta lleva una sola información grande y legible (USD/EUR/CNY con compra y venta). El resultado es
«la app, pero más bonita que la app». Es un anuncio real de un banco: abajo lleva el texto legal en letra pequeña.

## Desmontaje (con lo que se ve)

| Momento | Plano | Cómo se edita |
|---|---|---|
| inicio | icono de la app en grande, en cristal esmerilado, con brillo que barre | icono a ~70 % del ancho; fondo verde de marca desenfocado |
| medio | tarjetas «Кошелёк» (monedero), «Курсы валют» (divisas), «Вклады и счета» (depósitos) en abanico | **UI despiezada**: cada tarjeta en su capa, giradas ~20-30°, con sombra y reflejo; la cámara pasa entre ellas (parallax) |
| detalle | primer plano de la tarjeta de divisas | la cámara se acerca hasta que la tarjeta llena el plano; las de detrás se desenfocan (**rack focus**) |
| final | logo Сбер arriba, todas las tarjetas juntas | el abanico se cierra |

Texto legal fijo abajo durante todo el anuncio, en blanco al 60 %.

## Métodos del catálogo

- Usa: **C4 UI despiezada**, **C3 parallax 2.5D**, C5 rack focus, C1 cámara con inercia, A4 brillo que barre, U1 UI
  reconstruida.
- Nos falta: C4 y C3 tal cual. Es la forma limpia de hacer los «saltos» de an1: capas enteras con borde y margen, en
  vez de recortes de la grabación.

## Cómo pasarlo a Nokfi

Tarjetas de Nokfi rehechas en HTML (Impuestos del trimestre, Cobros, Próximo plazo, Libro), en cristal azul sobre
azul noche, con cifras de la cuenta de ejemplo y el rótulo «Cuenta de ejemplo · datos inventados». El verde de Sber se
cambia por azules (§1). Sin caras ni manos.
