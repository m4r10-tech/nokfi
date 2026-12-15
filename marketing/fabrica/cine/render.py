"""marketing/fabrica/cine/render.py — renderiza con Blender el fondo 3D de un vídeo cinematográfico.

Lo lanza fabrica/montar/sin-voz.mjs cuando el guion lleva "cine": "escena3d.py" (no hace falta lanzarlo a mano):
  blender -b --factory-startup -P fabrica/cine/render.py -- <carpeta del vídeo> <escena3d.py> <salida> <total s> <borrador|final> [fotogramas]

La escena del vídeo (escena3d.py) monta la habitación con fabrica/cine/cine.py usando cine.TOTAL (segundos) y no
renderiza: eso lo hace este script. Sale un JPG por fotograma en <salida>/00001.jpg… (el 1 es el segundo 0), a
1080×1920 o, en borrador, a la mitad y con pocas muestras. Con «fotogramas» (1,15,90) solo esos, para las fotos.
"""
import os
import runpy
import sys

import bpy

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import cine  # noqa: E402

carpeta, escena, salida, total, calidad, *resto = sys.argv[sys.argv.index('--') + 1:]
cine.TOTAL = float(total)
cine.CARPETA = carpeta
cine.BORRADOR = calidad == 'borrador'
runpy.run_path(os.path.join(carpeta, escena), run_name='__main__')

s = bpy.context.scene
if s.camera is None: sys.exit(f'{escena}: la escena no tiene cámara (cine.camara)')
cine.calidad(cine.BORRADOR)
s.frame_start, s.frame_end = 1, round(cine.TOTAL * cine.FPS)
s.render.image_settings.file_format = 'JPEG'
s.render.image_settings.quality = 95
os.makedirs(salida, exist_ok=True)
if resto:
    for f in sorted({int(x) for x in resto[0].split(',') if x}):
        s.frame_set(f)
        s.render.filepath = os.path.join(salida, f'{f:05d}.jpg')
        bpy.ops.render.render(write_still=True)
else:
    s.render.filepath = os.path.join(salida, '#####')
    bpy.ops.render.render(animation=True)
print(f'cine: {s.frame_end} fotogramas en {salida}', flush=True)
