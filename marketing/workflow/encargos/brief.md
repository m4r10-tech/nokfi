# Encargo del workflow: brief del vídeo {{id}}

Estás en el paso **brief** de la fábrica. Carpeta del vídeo: `{{carpeta}}`. Hoy: {{fecha}}.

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
   En `plan.md`: parte 1, el desmontaje plano a plano; parte 2, el plan para Nokfi.
<!-- fin -->
<!-- si metodo=3 -->
3. **Método 3 (idea):** busca el prompt que mejor encaja en el repositorio de prompts
   (`biblioteca/referencias/prompts/data/videos.json`: autor, enlace, categoría, técnica y prompt; antes,
   `git -C biblioteca/referencias/prompts pull`). Prefiere los de estructura completa y `has_remake: true`. Adáptalo,
   no lo copies, y cita en `plan.md` el prompt de origen (autor y enlace).
<!-- fin -->
4. Escribe `{{carpeta}}/plan.md` con el **brief** en la estructura que funciona (ver `REFERENCIAS.md`, «Cómo están
   escritos los prompts que funcionan»):
   - **inputs** con datos reales (y de dónde salen);
   - **dirección:** una idea formal fuerte y la lista de **prohibidos**;
   - **estructura por pulsos** (BPM de la música): qué pasa en cada pulso y el texto en pantalla segundo a segundo;
   - **movimiento:** las reglas (muelles con sobrepaso mínimo, el contenido entra cuando su contenedor ya se mueve…);
   - **sonido:** la pista de `biblioteca/musica/indice.json` (con licencia comercial, sin Content ID y que no se haya
     usado en los tres últimos vídeos: mira el «musica» de los guion.json de `videos/`) con el segundo de su golpe, y
     los efectos de `biblioteca/sfx/indice.json` en cada evento;
   - **cierre** con la marca.
5. Todavía **no** programes la escena: solo el brief. Mario lo revisa antes.

Resumen final para Mario: la idea en una frase, la estructura en 4-6 líneas y la música elegida.
