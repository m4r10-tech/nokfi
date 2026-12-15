# Cómo se usa el workflow de la fábrica

La fábrica de vídeos funciona con n8n en este ordenador. Tú rellenas formularios en el navegador; n8n lanza los pasos
(Claude, montajes, control de calidad) y se para cada vez que hace falta tu decisión.

## 1. Arrancar y parar

```bash
marketing/workflow/n8n.sh
```

- Deja esa terminal abierta mientras trabajas; **Ctrl+C** para n8n. Si ya estaba en marcha, lo dice y no hace nada más.
- Al arrancar, n8n avisa del «Python task runner» y de «deprecations» de los task runners. No nos afectan: los flujos
  no usan nodos de código.
- Solo se abre en este ordenador: http://localhost:5678.
- **La primera vez**, abre http://localhost:5678 y crea tu cuenta (el correo y la contraseña que quieras: solo se
  guardan aquí, en `workflow/datos/`). Si n8n enseña avisos o una «Production Checklist», ciérralos con «Ignore for all
  workflows».
- Los tres flujos ya están cargados y publicados: **Fábrica de vídeos**, **Investigar (biblioteca y docs)** y
  **Registrar lo publicado**.
- En un ordenador nuevo: `cd marketing/workflow && npm ci`, luego `./n8n.sh importar` y `./n8n.sh`.

## 2. Los cuatro formularios

Guárdalos en marcadores o ábrelos con el enlace de la nota de cada workflow en n8n. No uses «Ejecutar»: abre la
versión de prueba (`/form-test/…`), que solo funciona mientras el editor espera.

| Para… | Abre |
|---|---|
| Empezar un vídeo | http://localhost:5678/form/fabrica |
| Seguir uno a medias | http://localhost:5678/form/seguir |
| Que Claude investigue y amplíe la biblioteca | http://localhost:5678/form/investigar |
| Apuntar cómo le va a un vídeo publicado | http://localhost:5678/form/registrar |

## 3. Un vídeo de principio a fin

1. **Nuevo vídeo.** Eliges el método y rellenas el formulario:
   - **Prompt:** pegas el prompt del vídeo.
   - **Vídeo:** subes el vídeo que quieres replicar y cuentas qué te gusta de él.
   - **Idea:** cuentas la idea y Claude busca el prompt que mejor encaja en el repositorio de prompts.

   **Estilo:** «Motion» es la animación 2D de siempre; «Cine» monta el vídeo en 3D con Blender (un espacio con luz
   real y una cámara que se mueve, con la app en pantallas) y pone encima los textos, la voz y los efectos.

   El nombre corto da nombre a la carpeta: `videos/1-ideas/<número>-<nombre>/`.
2. Claude escribe el **brief** en `plan.md`. Tarda unos minutos y la pestaña espera sola.
3. **Revisa el brief** (ábrelo en VS Code). Tienes tres opciones:
   - **Aprobar.**
   - **Corregir:** escribes qué cambiar y Claude lo cambia. Sigue la misma conversación, así que recuerda lo que hizo.
   - **Parar.**
4. Al aprobar, el vídeo pasa a `2-preparados`. Claude programa la escena y se monta el **borrador** (sin acabado), que
   se abre en tu reproductor.
   - Si el guion lleva voz y todavía no está, sale «Falta la voz». Deja `voz/voz.wav` y `voz/tiempos.json` en la
     carpeta del vídeo y pulsa «Ya está».
5. **Revisa el borrador**, con sonido y a pantalla completa: **Aprobar**, **Corregir** o **Parar**.
6. Al aprobar, se monta la **versión final** con el acabado «pro» (tarda más que el borrador) y pasa el **control de
   calidad**: sonoridad, pico, medidas y licencia de la música.
   - Si no pasa, se abre en tu reproductor y eliges **Arreglar** (Claude busca la causa y se vuelve a montar),
     **Aceptar** (sigue tal cual) o **Parar**.
7. **Revisa la versión final**, que ya está en `3-montados` y se abre en tu reproductor desde ahí:
   - **Aprobar:** pasa a `4-aprobados` y se guarda en git. El push lo haces tú.
   - **Corregir:** vuelve al borrador, en `2-preparados`.
   - **Parar.**
8. **Vídeo aprobado.** En `videos/4-aprobados/<id>/entrega/` tienes `video.mp4`, `portada.png` y `texto.txt`.

## 4. Mientras esperas

- Los pasos de Claude y los montajes tardan. La pestaña pasa sola a la página siguiente cuando acaban.
- Puedes cerrar la pestaña: cuando termina un paso largo te llega un **aviso al escritorio con el enlace** para seguir
  donde ibas.
- Si pierdes el enlace, para esa ejecución en n8n («Executions», la que está «Waiting», y «Stop») y sigue con
  `/form/seguir`.
- Todo lo que pasa con cada vídeo queda apuntado en su `registro.md`.

## 5. Seguir otro día

En `/form/seguir` pones el número del vídeo (70 para `070-…`) y desde dónde quieres seguir:

- **Brief:** te enseña el brief, sin llamar a Claude.
- **Escena:** Claude vuelve a programar la escena.
- **Borrador:** se monta el borrador y lo revisas.
- **Final:** se monta la versión final.

Los aprobados no se tocan, para que salgan idénticos: de ellos solo puedes ver el brief.

## 6. Si algo falla

- **Ha fallado un paso:** ves el error y eliges entre:
  - **Reintentar:** vuelve a lanzar ese paso.
  - **Arreglar:** Claude busca la causa, lo arregla y se reintenta. Sirve sobre todo para los fallos del montaje.
  - **Parar.**
- **No se ha podido empezar:** falta algo en el formulario (el texto o el vídeo de referencia) o ese número no existe.
  Corrígelo y vuelve a enviarlo.
- **Claude no ha podido arreglarlo**, o no entiendes el error: para y cuéntamelo en el chat.
- Si Claude llega a su límite de uso, el paso falla. Para y sigue otro día con «Seguir».

## 7. Investigar

En `/form/investigar` eliges:

- el **tema**: música, efectos de sonido, referencias, edición, temas o voz;
- **qué buscas**;
- **cuántos resultados buenos** quieres como mínimo.

Claude tarda entre 15 minutos y más de una hora, y te avisa al acabar. Escribe en el archivo de su tema en
`docs/investigacion/`. Lo que tenga licencia libre lo baja a `biblioteca/` con su índice y lo apunta en
`docs/licencias.md`.

En «Revisa la investigación», mira los cambios en VS Code y elige:

- **Guardar:** hace un commit solo de lo que ha tocado esa investigación.
- **No guardar:** los cambios se quedan sin commit.

## 8. Registrar lo publicado

En `/form/registrar` pones:

- el número del vídeo, la red y la fecha;
- las cifras tal como salen en la app (12400, 12.400 o 12,4K), dejando en blanco lo que no sepas;
- qué funcionó y qué falló.

Se guarda en `publicar/registro.json` y rehace la clasificación de `publicar/REGISTRO.md`, con commit. Si apuntas otra
vez el mismo vídeo en la misma red, se actualizan sus cifras. El brief de cada vídeo nuevo lee ese registro para
repetir lo que funciona y no repetir los fallos.

## 9. Qué hace Claude aquí (y qué no)

- Trabaja en `marketing/` con las reglas de `marketing/CLAUDE.md` y el encargo de cada paso (`workflow/encargos/`). No
  pregunta, y acaba con un resumen que ves en la página siguiente.
- **Puede:**
  - leer y editar archivos;
  - montar con `fabrica/montar/`;
  - usar ffmpeg y ffprobe;
  - revisar el audio con `fabrica/voz/revisa_audio.py` y rehacer la voz del vídeo con `workflow/pasos/voz.mjs`;
  - en «Investigar», además, buscar en la web y descargar con curl o wget.
- **No puede:**
  - `git commit`, `push`, `reset`, `checkout`, `restore`, `clean`, `rebase` ni `stash`;
  - `sudo`, `ssh`, `scp`, `rsync` ni `yt-dlp`.
- Los commits los hace el paso «Guardar en git» cuando tú apruebas. El push, siempre tú.

## 10. Cambiar los flujos

Los flujos están en `workflow/flujos/` y van en git. Si cambias algo en el editor de n8n:

1. Guarda y publica en n8n.
2. Ejecuta `marketing/workflow/n8n.sh exportar`, que actualiza `workflow/flujos/`.
3. Haz commit de esos archivos.

Para cargar en n8n lo que hay en git (por ejemplo, en otro ordenador), para n8n y ejecuta `n8n.sh importar`.

## 11. Dónde está cada cosa

```
workflow/
├── n8n.sh          arranca n8n; importa y exporta los flujos
├── COMO-SE-USA.md  esta guía
├── flujos/         fabrica.json · investigar.json · registrar.json
├── pasos/          un script por paso: nuevo, buscar, claude, voz, montar, control, mover, guardar, registrar
├── encargos/       lo que se le pide a Claude en cada paso: brief, escena, corregir, arreglar, investigar
├── datos/          lo de n8n: tu cuenta, las ejecuciones y su clave (fuera de git)
└── node_modules/   n8n (fuera de git; se instala con «npm ci»)
```
