"""marketing/fabrica/cine/cine.py — piezas para los vídeos cinematográficos en 3D (Blender, en la GPU).

La escena de cada vídeo es un script de Blender (`videos/<paso>/<id>/escena3d.py`) que importa este módulo y monta la
habitación: suelo, paredes, pantallas con las grabaciones de la app, luces, niebla y la cámara con su recorrido. La
lanza `fabrica/cine/render.py` (desde `fabrica/montar/sin-voz.mjs` cuando el guion lleva "cine"); lo que sale es una
secuencia de fotogramas que la escena HTML del vídeo pone de fondo, con los textos, la voz y los efectos encima.

Reglas de la casa: colores de Nokfi (K), sin caras ni manos ni imágenes generadas; la app, solo con sus grabaciones.
Todo es función del fotograma: claves de animación, nada aleatorio sin semilla.
"""
import math
import os

import bpy
from mathutils import Vector

FPS = 30
ANCHO, ALTO = 1080, 1920
MARKETING = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
GRABACIONES = os.path.join(MARKETING, 'biblioteca', 'grabaciones')
# Los pone render.py antes de ejecutar la escena del vídeo: duración (s), carpeta del vídeo y si es borrador.
TOTAL, CARPETA, BORRADOR = 10.0, None, False

# Colores de Nokfi (los mismos que fabrica/montar/medida.js)
K = dict(noche='#040A16', marino='#0B1A33', azul='#2F7FE0', marca='#1456A2', claro='#3F8FEE', cielo='#8CC5FF',
         hielo='#DCE9FA', gris='#8FA3BF', blanco='#FFFFFF', ok='#2FBF71', alerta='#F0A030', error='#E5484D')


def color(c, a=1.0):
    """'#RRGGBB' (o una clave de K) → RGBA lineal, como lo quiere Blender."""
    c = K.get(c, c).lstrip('#')
    srgb = [int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in srgb) + (a,)


def s2f(t):
    """Segundos → fotograma (el primero es el 1)."""
    return 1 + round(t * FPS)


# ── Escena y render ──────────────────────────────────────────────────────────────────────────────────────────────

def preparar(segundos=None, motor='EEVEE', niebla=0.006, fondo='noche', luz_fondo=0.15):
    """(segundos: por defecto, los del vídeo: TOTAL.) Escena vacía a 1080×1920 y 30 fps, con AgX, desenfoque de movimiento y un mundo oscuro con algo de niebla."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    segundos = TOTAL if segundos is None else segundos
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = ANCHO, ALTO, 100
    s.render.fps = FPS
    s.frame_start, s.frame_end = 1, s2f(segundos) - 1
    s.render.use_motion_blur = True
    s.render.motion_blur_shutter = 0.5
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    if motor == 'CYCLES':
        s.render.engine = 'CYCLES'
        pref = bpy.context.preferences.addons['cycles'].preferences
        pref.compute_device_type = 'OPTIX'
        pref.get_devices()
        for d in pref.devices: d.use = d.type == 'OPTIX'
        s.cycles.device = 'GPU'
        s.cycles.samples = 128
        s.cycles.use_denoising = True
    else:
        s.render.engine = 'BLENDER_EEVEE'
        e = s.eevee
        e.taa_render_samples = 64
        e.use_raytracing = True
        e.use_shadows = True
        e.volumetric_tile_size = '4'
        e.volumetric_end = 40
        e.use_volumetric_shadows = True
    w = bpy.data.worlds.new('mundo')
    s.world = w
    w.use_nodes = True
    n = w.node_tree.nodes
    n['Background'].inputs['Color'].default_value = color(fondo)
    n['Background'].inputs['Strength'].default_value = luz_fondo
    if niebla:
        vol = n.new('ShaderNodeVolumePrincipled')
        vol.inputs['Density'].default_value = niebla
        vol.inputs['Color'].default_value = color('cielo')
        w.node_tree.links.new(vol.outputs['Volume'], n['World Output'].inputs['Volume'])
    return s


def calidad(borrador):
    """Borrador: a la mitad de tamaño y con pocas muestras, para iterar rápido."""
    s = bpy.context.scene
    if borrador:
        s.render.resolution_percentage = 50
        if s.render.engine == 'CYCLES': s.cycles.samples = 24
        else: s.eevee.taa_render_samples = 12


# ── Materiales ──────────────────────────────────────────────────────────────────────────────────────────────────

def material(nombre, c='marino', rugosidad=0.45, metal=0.0, emision=None, fuerza=0.0):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = color(c)
    b.inputs['Roughness'].default_value = rugosidad
    b.inputs['Metallic'].default_value = metal
    if emision:
        b.inputs['Emission Color'].default_value = color(emision)
        b.inputs['Emission Strength'].default_value = fuerza
    return m


def brillo(nombre, c='azul', fuerza=8.0):
    """Material que solo emite luz (líneas, neones, bordes)."""
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    e = nt.nodes.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = color(c)
    e.inputs['Strength'].default_value = fuerza
    o = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(e.outputs['Emission'], o.inputs['Surface'])
    return m


def anima(socket_o_obj, prop, claves, interp='BEZIER'):
    """claves = [(segundo, valor), …] sobre una propiedad (p. ej. inputs['Strength'], 'default_value')."""
    for t, v in claves:
        setattr(socket_o_obj, prop, v)
        socket_o_obj.keyframe_insert(prop, frame=s2f(t))
    _interp(socket_o_obj, interp)


def _interp(dueno, interp):
    ad = getattr(dueno, 'id_data', dueno).animation_data
    if ad and ad.action:
        for fc in _curvas(ad.action):
            for k in fc.keyframe_points: k.interpolation = interp; k.easing = 'AUTO'


def _curvas(accion):
    """Las F-curves de una acción (en Blender 5 viven en sus capas y tiras)."""
    if hasattr(accion, 'fcurves'): return list(accion.fcurves)
    out = []
    for capa in accion.layers:
        for tira in capa.strips:
            for bolsa in tira.channelbags: out += list(bolsa.fcurves)
    return out


# ── Objetos ─────────────────────────────────────────────────────────────────────────────────────────────────────

def _con(obj, mat):
    obj.data.materials.append(mat)
    return obj


def caja(nombre, pos, tam, mat, bisel=0.0):
    bpy.ops.mesh.primitive_cube_add(location=pos)
    o = bpy.context.object
    o.name = nombre
    o.scale = (tam[0] / 2, tam[1] / 2, tam[2] / 2)
    bpy.ops.object.transform_apply(scale=True)
    if bisel:
        b = o.modifiers.new('bisel', 'BEVEL'); b.width = bisel; b.segments = 3
    return _con(o, mat)


def plano(nombre, pos, ancho, alto, mat, rot=(math.pi / 2, 0, 0)):
    bpy.ops.mesh.primitive_plane_add(location=pos, rotation=rot)
    o = bpy.context.object
    o.name = nombre
    o.scale = (ancho / 2, alto / 2, 1)
    bpy.ops.object.transform_apply(scale=True)
    return _con(o, mat)


def tubo(nombre, puntos, grosor, mat):
    """Línea luminosa por unos puntos (los «cables» de datos entre apartados)."""
    cu = bpy.data.curves.new(nombre, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = grosor
    cu.bevel_resolution = 3
    sp = cu.splines.new('POLY')
    sp.points.add(len(puntos) - 1)
    for p, xyz in zip(sp.points, puntos): p.co = (*xyz, 1)
    o = bpy.data.objects.new(nombre, cu)
    bpy.context.collection.objects.link(o)
    cu.materials.append(mat)
    return o


def pulso(nombre, cable, t0, dur, c='ok', radio=0.035, fuerza=30.0):
    """Una bola de luz que recorre un tubo de principio a fin entre t0 y t0+dur (un dato que viaja: la automatización
    trabajando). Desaparece al llegar."""
    bpy.ops.mesh.primitive_uv_sphere_add(radius=radio, location=(0, 0, 0))
    b = bpy.context.object
    b.name = nombre
    b.data.materials.append(brillo(f'pulso-{nombre}', c, fuerza))
    cable.data.use_path = True
    cable.data.path_duration = 100
    f = b.constraints.new('FOLLOW_PATH'); f.target = cable; f.use_fixed_location = True
    f.offset_factor = 0.0; f.keyframe_insert('offset_factor', frame=s2f(t0))
    f.offset_factor = 1.0; f.keyframe_insert('offset_factor', frame=s2f(t0 + dur))
    _interp(b, 'BEZIER')
    for t, v in ((t0 - 0.05, True), (t0, False), (t0 + dur, False), (t0 + dur + 0.05, True)):
        b.hide_render = v; b.keyframe_insert('hide_render', frame=s2f(t))
    return b


def aristas(obj, c='azul', grosor=0.012, fuerza=10.0):
    """Copia de un objeto que solo deja sus aristas, encendidas (aspecto de pieza tecnológica)."""
    o = obj.copy(); o.data = obj.data.copy()
    bpy.context.collection.objects.link(o)
    o.name = f'{obj.name}-aristas'
    o.data.materials.clear()
    o.data.materials.append(brillo(f'aristas-{obj.name}', c, fuerza))
    for m in list(o.modifiers): o.modifiers.remove(m)
    w = o.modifiers.new('aristas', 'WIREFRAME'); w.thickness = grosor; w.use_replace = True
    o.parent = obj
    o.matrix_parent_inverse = obj.matrix_world.inverted()
    return o


def crece(obj, t0, t1):
    """Un tubo que se dibuja de 0 a 1 entre t0 y t1 (bevel_factor_end)."""
    cu = obj.data
    cu.bevel_factor_end = 0.0; cu.keyframe_insert('bevel_factor_end', frame=s2f(t0))
    cu.bevel_factor_end = 1.0; cu.keyframe_insert('bevel_factor_end', frame=s2f(t1))
    _interp(cu, 'BEZIER')


def _pista(ruta, desde, nombre):
    """La grabación lista para Blender: a 30 fps, empezando en el segundo «desde» y en bucle hasta cubrir el vídeo.
    Blender pasa un fotograma de la película por fotograma del vídeo, así que una de 60 fps iría a media velocidad, y
    un desfase animado no siempre lo respeta. «-ss» va después de «-i»: antes, con -stream_loop, se repetiría en cada
    vuelta. Se guarda en pruebas/cine/pantallas/ del vídeo y se reutiliza."""
    import hashlib
    import subprocess
    import tempfile
    huella = hashlib.sha1(f'v2|{ruta}|{os.path.getmtime(ruta)}|{desde:.3f}|{TOTAL:.3f}'.encode()).hexdigest()[:10]
    dir_ = os.path.join(CARPETA, 'pruebas', 'cine', 'pantallas') if CARPETA else tempfile.gettempdir()
    os.makedirs(dir_, exist_ok=True)
    out = os.path.join(dir_, f'{nombre}-{huella}.mp4')
    if not os.path.exists(out):
        dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', ruta],
                                   capture_output=True, text=True, check=True).stdout)
        tmp = out + '.tmp.mp4'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-stream_loop', '-1', '-i', ruta, '-ss', f'{desde % dur:.3f}',
                        '-t', f'{TOTAL + 1:.3f}', '-r', str(FPS), '-an', '-c:v', 'libx264', '-crf', '12', '-g', '1',
                        '-pix_fmt', 'yuv420p', tmp], check=True)
        os.replace(tmp, out)
    return out


def pantalla(nombre, video, pos, rot_z=0.0, alto=1.6, desde=0.0, entra=None, fuerza=1.6, marco='azul'):
    """Pantalla flotante con una grabación de la app (biblioteca/grabaciones/<video>.mp4, 9:16), que emite su luz.
    desde: segundo de la grabación que se ve en el segundo 0 del vídeo (va a su velocidad real y en bucle).
    entra: segundo en que se enciende."""
    ruta = os.path.join(GRABACIONES, video if video.endswith('.mp4') else video + '.mp4')
    if not os.path.exists(ruta): raise FileNotFoundError(f'pantalla {nombre}: no existe {ruta}')
    img = bpy.data.images.load(_pista(ruta, desde, nombre))
    img.source = 'MOVIE'
    ancho = alto * 9 / 16
    m = bpy.data.materials.new(f'pantalla-{nombre}')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    tx = nt.nodes.new('ShaderNodeTexImage')
    tx.image = img
    tx.image_user.frame_duration = img.frame_duration
    tx.image_user.use_auto_refresh = True
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Strength'].default_value = fuerza
    nt.links.new(tx.outputs['Color'], em.inputs['Color'])
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
    o = plano(nombre, pos, ancho, alto, m, rot=(math.pi / 2, 0, rot_z))
    # marco luminoso fino detrás
    borde = plano(f'{nombre}-marco', pos, ancho + 0.05, alto + 0.05, brillo(f'marco-{nombre}', marco, 3.0), rot=(math.pi / 2, 0, rot_z))
    frente = Vector((math.sin(rot_z), -math.cos(rot_z), 0))   # hacia donde mira la pantalla
    borde.location = Vector(pos) - frente * 0.01                 # el marco, 1 cm por detrás
    for mat in (m, borde.data.materials[0]): mat.use_backface_culling = True   # por detrás no se ve nada
    if entra is not None:
        anima(em.inputs['Strength'], 'default_value', [(entra - 0.01, 0.0), (entra + 0.5, fuerza)])
        for ob in (o, borde):
            ob.scale = (0.001, 0.001, 0.001); ob.keyframe_insert('scale', frame=s2f(entra - 0.01))
            ob.scale = (1, 1, 1); ob.keyframe_insert('scale', frame=s2f(entra + 0.6))
            _interp(ob, 'BACK')
    return o


def portatil(nombre, video, pos, rot_z=0.0, ancho=0.7, desde=0.0, abre=None, fuerza=1.8):
    """Portátil con una grabación de escritorio de la app en la pantalla (biblioteca/grabaciones/<video>.mp4, 16:10).
    Mira hacia -Y girado rot_z. abre = (t0, t1): cerrado hasta t0, la tapa se abre hasta t1 y la pantalla se enciende
    al abrir; sin abre, abierto y encendido. Devuelve el objeto raíz (vacío) para moverlo entero."""
    ruta = os.path.join(GRABACIONES, video if video.endswith('.mp4') else video + '.mp4')
    if not os.path.exists(ruta): raise FileNotFoundError(f'portátil {nombre}: no existe {ruta}')
    raiz = bpy.data.objects.new(nombre, None)
    bpy.context.collection.objects.link(raiz)
    raiz.location, raiz.rotation_euler = pos, (0, 0, rot_z)
    fondo, grueso = ancho * 0.68, ancho * 0.022
    alu = material(f'{nombre}-aluminio', 'gris', rugosidad=0.28, metal=0.9)
    base = caja(f'{nombre}-base', (0, 0, grueso / 2), (ancho, fondo, grueso), alu, bisel=grueso * 0.4)
    teclado = caja(f'{nombre}-teclado', (0, -fondo * 0.06, grueso + 0.0005), (ancho * 0.86, fondo * 0.5, 0.001), material(f'{nombre}-teclas', 'noche', rugosidad=0.6))
    bisagra = bpy.data.objects.new(f'{nombre}-bisagra', None)
    bpy.context.collection.objects.link(bisagra)
    bisagra.location = (0, fondo / 2 - grueso * 0.3, grueso)
    alto = ancho * 0.94 / 1.6 + ancho * 0.05
    tapa = caja(f'{nombre}-tapa', (0, 0, alto / 2), (ancho, grueso * 0.7, alto), alu, bisel=grueso * 0.3)
    img = bpy.data.images.load(_pista(ruta, desde, nombre))
    img.source = 'MOVIE'
    m = bpy.data.materials.new(f'pantalla-{nombre}')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    tx = nt.nodes.new('ShaderNodeTexImage')
    tx.image = img
    tx.image_user.frame_duration = img.frame_duration
    tx.image_user.use_auto_refresh = True
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Strength'].default_value = fuerza
    nt.links.new(tx.outputs['Color'], em.inputs['Color'])
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
    pantalla_ = plano(f'{nombre}-pantalla', (0, -grueso * 0.36, alto / 2 + ancho * 0.008), ancho * 0.94, ancho * 0.94 / 1.6, m)
    for o in (base, teclado, bisagra): o.parent = raiz
    for o in (tapa, pantalla_): o.parent = bisagra
    abierta, cerrada = math.radians(-14), math.radians(90)
    if abre:
        anima(bisagra, 'rotation_euler', [(abre[0], (cerrada, 0, 0)), (abre[1], (abierta, 0, 0))])
        anima(em.inputs['Strength'], 'default_value', [(abre[0] + 0.1, 0.0), (abre[1], fuerza * 1.8), (abre[1] + 0.6, fuerza)])
    else:
        bisagra.rotation_euler = (abierta, 0, 0)
    return raiz


def luz(nombre, pos, c='cielo', potencia=300.0, tam=2.0, tipo='AREA', mira=None):
    ld = bpy.data.lights.new(nombre, tipo)
    ld.color = color(c)[:3]
    ld.energy = potencia
    if tipo == 'AREA': ld.size = tam
    o = bpy.data.objects.new(nombre, ld)
    o.location = pos
    bpy.context.collection.objects.link(o)
    if mira is not None: _mira(o, mira)
    return o


def _mira(o, objetivo):
    d = Vector(objetivo) - o.location
    o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


# ── Cámara ──────────────────────────────────────────────────────────────────────────────────────────────────────

def camara(lente=32, apertura=2.8):
    cd = bpy.data.cameras.new('camara')
    cd.lens = lente
    cd.sensor_width = 36
    cd.dof.use_dof = apertura is not None
    if apertura: cd.dof.aperture_fstop = apertura
    c = bpy.data.objects.new('camara', cd)
    bpy.context.collection.objects.link(c)
    bpy.context.scene.camera = c
    foco = bpy.data.objects.new('foco', None)
    bpy.context.collection.objects.link(foco)
    t = c.constraints.new('TRACK_TO'); t.target = foco; t.track_axis = 'TRACK_NEGATIVE_Z'; t.up_axis = 'UP_Y'
    cd.dof.focus_object = foco
    return c, foco


def recorrido(cam, foco, claves):
    """claves = [(segundo, posición de la cámara, punto al que mira), …] con curvas suaves (inercia de cámara real)."""
    for t, pos, mira in claves:
        cam.location = pos; cam.keyframe_insert('location', frame=s2f(t))
        foco.location = mira; foco.keyframe_insert('location', frame=s2f(t))
    for o in (cam, foco): _interp(o, 'BEZIER')
