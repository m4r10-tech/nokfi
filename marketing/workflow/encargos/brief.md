# Encargo del workflow: brief del vídeo {{id}}

Estás en el paso **brief** de la fábrica. Carpeta del vídeo: `{{carpeta}}`. Hoy: {{fecha}}.

**Opciones que ha elegido Mario:** {{opciones}}.

1. Lee `CLAUDE.md` (reglas, los tres métodos, el listón de calidad), `docs/ESTADO.md` y `{{carpeta}}/entrada.md`
   (lo que ha pasado Mario, tal cual).
2. Lee lo que te sirva de la investigación: `docs/investigacion/EDICION.md` (listón y métodos),
   `docs/investigacion/REFERENCIAS.md`, `docs/investigacion/TEMAS.md` (qué hace de verdad Nokfi: no prometas nada que
   no exista) y `publicar/REGISTRO.md` (qué ha funcionado y qué no en lo publicado), si existe.
<!-- si metodo=1 -->
3. **Método 1 (prompt):** el texto de `entrada.md` es el prompt. Conviértelo en brief sin perder nada de lo que pide;
   adáptalo a 9:16, la zona segura de TikTok, los colores y la fuente de Nokfi y nuestras reglas.
<!-- fin -->
<!-- si metodo=2 -->
3. **Método 2 (réplica):** el vídeo está en `{{carpeta}}/referencia/`. Desmóntalo con ffmpeg: fotogramas cada 0,5 s
   (`ffmpeg -i … -vf fps=2,scale=270:-1,tile=8x… hoja.jpg`), cortes (`select='gt(scene,0.3)'`), duración de cada
   plano, tipografía, transiciones y sonido (`fabrica/voz/.venv/bin/python fabrica/voz/revisa_audio.py --transcribe <audio>` si tiene voz).
   Crea su ficha en `biblioteca/referencias/videos/<plataforma>-<tema>/ficha.md` con el formato de las demás fichas
   (copia el vídeo allí como `video.mp4`, fuera de git) y añádela al índice `biblioteca/referencias/videos/README.md`.
   En `plan.md`: parte 1, el desmontaje plano a plano; parte 2, el plan para Nokfi. Se replica la **edición** (ritmo,
   planos, transiciones, sonido), no el producto: el vídeo es de Nokfi.
<!-- fin -->
<!-- si metodo=3 -->
3. **Método 3 (idea):** busca el prompt que mejor encaja en el repositorio de prompts
   (`biblioteca/referencias/prompts/data/videos.json`: autor, enlace, categoría, técnica y prompt; antes,
   `git -C biblioteca/referencias/prompts pull`). Prefiere los de estructura completa y `has_remake: true`. Adáptalo,
   no lo copies, y cita en `plan.md` el prompt de origen (autor y enlace).
<!-- fin -->
4. **Siempre Nokfi y en {{lengua}}.** Los prompts del repositorio y los vídeos de referencia son de otras apps y
   productos, a menudo en otros idiomas: de ellos se toma la estructura, el ritmo y la técnica, nunca su producto. En el
   vídeo no sale ninguna otra app, marca, logo, pantalla ni nombre; solo Nokfi y sus funciones reales. Todo el texto
   (en pantalla, voz, subtítulos y `texto` de la publicación) va en {{lengua}}.
<!-- si idioma=en -->
   Las grabaciones de `biblioteca/grabaciones/` están en español: en un vídeo en inglés, no enseñes texto legible de
   la app (planos lejanos, desenfocados o recortes sin texto) o apunta en el resumen que hay que grabarla en inglés.
<!-- fin -->
5. Escribe `{{carpeta}}/plan.md` con el **brief** en la estructura que funciona (ver `REFERENCIAS.md`, «Cómo están
   escritos los prompts que funcionan»), para un vídeo de **{{segundos}} s**:
   - **inputs** con datos reales (y de dónde salen);
   - **dirección:** una idea formal fuerte y la lista de **prohibidos**;
   - **estructura por pulsos** (BPM de la música, o un pulso fijo si no hay música): qué pasa en cada pulso y el texto
     en pantalla segundo a segundo;
   - **movimiento:** las reglas (muelles con sobrepaso mínimo, el contenido entra cuando su contenedor ya se mueve…);
   - **sonido:** los **efectos mandan**: uno en cada evento (entradas, cortes, clics, cifras, cierre), de
     `biblioteca/sfx/indice.json`, con el instante de cada uno.
<!-- si musica=si -->
     La música va **de fondo y bajita** (la mezcla «efectos» la deja por debajo de efectos y voz): una pista de
     `biblioteca/musica/indice.json` con licencia comercial, sin Content ID y que no se haya usado en los tres últimos
     vídeos (mira el «musica» de los guion.json de `videos/`), con el segundo de su golpe.
<!-- fin -->
<!-- si musica=no -->
     **Sin música** (lo ha elegido Mario): solo efectos y, si la hay, voz. Cuida los silencios: también cuentan.
<!-- fin -->
<!-- si app=si -->
   - **la app:** qué grabaciones de `biblioteca/grabaciones/` salen y qué cajas se recortan (siempre con hueco).
<!-- fin -->
<!-- si app=no -->
   - **sin grabaciones de la app** (lo ha elegido Mario): todo con gráficos, tipografía y los colores de Nokfi.
<!-- fin -->
   - **cierre** con la marca.
<!-- si estilo=cine -->
   - **cinematográfico (3D con Blender):** describe el espacio (dónde estamos, qué objetos y pantallas hay y con qué
     grabación de la app), la luz y el **recorrido de cámara plano a plano** (desde dónde, hacia qué, cuánto dura);
     los textos van encima en 2D. Sin personas, caras ni manos ni imágenes generadas: el protagonista es el espacio y
     la app. Mira `fabrica/cine/plantilla/escena3d.py` para saber lo que se puede hacer.
<!-- fin -->
<!-- si voz=local|elevenlabs -->
6. **La voz.** Escribe su texto en `textos-voz/{{id}}/{{id}}.txt` con las reglas de `docs/FABRICA.md` §5 y `docs/OFICIO.md`
   («Cómo se escribe para la voz»): una idea por línea (cada línea será un subtítulo y un tramo de la escena) que acaba
   en punto; los números, escritos como se dicen (la cifra exacta va en pantalla); en {{lengua}}. Frases cortas (4-12
   palabras), naturales, en segunda persona y sin leer lo que ya se ve. Que dure {{segundos}} s (unas 2,5 palabras por
   segundo). En el brief, di qué se ve mientras suena cada frase.
<!-- fin -->
<!-- si voz=local -->
   La genera este ordenador: nada de etiquetas entre corchetes.
<!-- fin -->
<!-- si voz=elevenlabs -->
   La locuta Mario en ElevenLabs (v3): una línea puede empezar con una etiqueta de tono entre corchetes, como `[calm]`,
   que no se dice ni sale en los subtítulos.
<!-- fin -->
<!-- si subtitulos=si -->
   Con subtítulos: van en la mitad de arriba y son el texto en pantalla mientras habla la voz (un solo texto a la vez).
<!-- fin -->
Todavía **no** programes la escena: solo el brief (y el texto de la voz, si la lleva). Mario lo revisa antes.

Resumen final para Mario: la idea en una frase, la estructura en 4-6 líneas y el sonido (efectos y, si la hay,
la música elegida).
