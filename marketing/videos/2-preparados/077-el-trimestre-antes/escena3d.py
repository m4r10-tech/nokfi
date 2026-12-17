"""077 · El puñetazo que revienta la mesa (Blender, física).

Plano de pie delante de una mesa de madera con el 303, tickets, pósit, calculadora, taza y boli. Primero la cámara
recorre la mesa (el 303 con «PLAZO: HOY», los tickets) y se aleja; en PG (el grito de la voz: la página hace coincidir
este segundo con el comienzo de la frase 3) un brazo sube el puño y lo baja de golpe sobre el 303: el tablero revienta en
unos 30 cachos (celdas de Voronoi alargadas a lo largo de la veta, más pequeñas cerca del golpe), saltan astillas, las
patas caen con su esquina de tablero atornillada y los papeles (tela fina con la rigidez del papel) caen al suelo
doblándose. Física de Blender: Bullet para lo rígido y tela para el papel. Luego la cámara baja hacia los restos. La
página pone estos fotogramas de fondo y en «el trimestre antes» los pasa al revés. Desde FIN no se usan (salen vacíos,
rápidos de renderizar).
Excepción a «sin manos»: Mario pidió un brazo de verdad para este vídeo (2026-12-17).
"""
import hashlib
import math
import os
import subprocess

import bmesh
import bpy
from mathutils import Matrix, Vector

import cine as C

C.preparar(motor='EEVEE', niebla=0.0, fondo='#9EC9E8', luz_fondo=0.35)
s = bpy.context.scene
F = C.s2f
PG = 6.7             # el puñetazo, en segundos de esta escena (la página lo pone en el comienzo del grito)
FIN = 11.2           # a partir de aquí la escena ya no se ve en el vídeo
FG = F(PG)           # fotograma del impacto
W, D, H, GR = 1.2, 0.7, 0.74, 0.034   # tablero: ancho (x), fondo (y), altura de la cara de arriba, grosor
IMP = Vector((0.0, -0.03, H))         # dónde pega el puño (en el 303)

# ── Texturas de los papeles: las dibuja Pillow (entorno de fabrica/voz) en pruebas/cine/texturas/<huella del dibujo> ──
FUENTES = os.path.join(C.MARKETING, 'biblioteca', 'fuentes')
PY = os.path.join(C.MARKETING, 'fabrica', 'voz', '.venv', 'bin', 'python')
DIBUJA = r'''
import os, sys, glob
from PIL import Image, ImageDraw, ImageFont
tex, fu = sys.argv[1], sys.argv[2]
os.makedirs(tex, exist_ok=True)
mono = glob.glob(os.path.join(fu, 'jetbrains-mono', '*.ttf'))[0]
semi, extra = os.path.join(fu, 'Jakarta-SemiBold.ttf'), os.path.join(fu, 'Jakarta-ExtraBold.ttf')
def f(p, n): return ImageFont.truetype(p, n)
# el 303
im = Image.new('RGB', (1040, 1440), '#FBFAF6'); d = ImageDraw.Draw(im)
pf = os.path.join(fu, 'PlayfairDisplay-Variable.ttf')
d.text((80, 90), 'MODELO 303', font=f(pf, 118), fill='#23314A')
d.text((84, 235), '4.º trimestre', font=f(pf, 64), fill='#2F7FE0')
d.text((84, 330), 'IVA · Autoliquidación', font=f(semi, 40), fill='#6B7686')
for i in range(8):
    y = 430 + i * 88
    d.rectangle((84, y, 956, y + 58), outline='#C9CED6', width=3)
    d.text((100, y + 11), ['Base imponible', 'Tipo 21 %', 'Cuota devengada', 'IVA soportado', 'Deducible', 'Resultado', 'Compensaciones', 'A ingresar'][i], font=f(semi, 32), fill='#8A93A2')
# el sello «PLAZO: HOY», medido para que quepa entero
fs = f(extra, 100); bb = fs.getbbox('PLAZO: HOY'); tw, th = bb[2] - bb[0], bb[3] - bb[1]
st = Image.new('RGBA', (tw + 96, th + 76), (0, 0, 0, 0)); ds = ImageDraw.Draw(st)
ds.rounded_rectangle((7, 7, tw + 89, th + 69), 22, outline='#E5484D', width=12)
ds.text((48 - bb[0], 38 - bb[1]), 'PLAZO: HOY', font=fs, fill='#E5484D')
st = st.rotate(7, expand=True, resample=Image.BICUBIC)
im.paste(st, (1040 - st.width - 60, 1440 - st.height - 60), st)
im.save(os.path.join(tex, '303.png'))
# los tickets
for i, n in enumerate(['Gasolinera', 'Papelería', 'Café', 'Ferretería', 'Imprenta', 'Parking', 'Taxi']):
    im = Image.new('RGB', (320, 680), '#FFFFFF'); d = ImageDraw.Draw(im)
    d.text((30, 30), 'TICKET', font=f(mono, 48), fill='#333')
    d.text((30, 100), n, font=f(mono, 34), fill='#444')
    d.text((30, 150), '-' * 16, font=f(mono, 28), fill='#888')
    for k in range(4): d.text((30, 200 + k * 50), f'{["Art.", "Uds.", "IVA", "Base"][k]:<6}{(3 + i * 2.1 + k * 1.7):>8.2f}'.replace('.', ','), font=f(mono, 30), fill='#555')
    d.text((30, 430), '-' * 16, font=f(mono, 28), fill='#888')
    d.text((30, 480), 'TOTAL', font=f(mono, 40), fill='#222')
    d.text((30, 540), f'{12 + i * 7.35:.2f} €'.replace('.', ','), font=f(mono, 48), fill='#222')
    im.save(os.path.join(tex, f'ticket{i}.png'))
# el pósit y la pantalla de la calculadora
im = Image.new('RGB', (400, 400), '#FFE46B'); d = ImageDraw.Draw(im)
d.text((40, 60), '¿IVA?', font=f(os.path.join(fu, 'PatrickHand-Regular.ttf'), 120), fill='#5E4B2F')
d.text((40, 200), '¿130?', font=f(os.path.join(fu, 'PatrickHand-Regular.ttf'), 120), fill='#5E4B2F')
im.save(os.path.join(tex, 'posit.png'))
im = Image.new('RGB', (360, 120), '#B9C7A2'); d = ImageDraw.Draw(im)
d.text((330, 10), '0,00', font=f(mono, 84), fill='#2B313B', anchor='ra')
im.save(os.path.join(tex, 'pantalla.png'))
'''
TEX = os.path.join(C.CARPETA or '/tmp', 'pruebas', 'cine', 'texturas', hashlib.sha1(DIBUJA.encode()).hexdigest()[:10])
if not os.path.exists(os.path.join(TEX, 'pantalla.png')):
    subprocess.run([PY, '-I', '-c', DIBUJA, TEX, FUENTES], check=True)


# ── Materiales ──
def nodos(nombre):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    return m, m.node_tree, m.node_tree.nodes['Principled BSDF']


def madera(nombre, claro, oscuro, escala=3.0, rug=0.42, estira=30.0, atributo=None, fibras=0.0):
    """Madera procedural: vetas a lo largo de X (ruido muy estirado) en dos tonos y un relieve suave. Con «atributo», las
    coordenadas salen de ese atributo de la malla (la posición en reposo: la veta sigue igual cuando el tablero se rompe).
    Con «fibras» (fuerza del relieve), la madera rota: fibras arrancadas a lo largo de la veta, con surcos más oscuros."""
    m, nt, b = nodos(nombre)
    n = nt.nodes
    if atributo:
        co = n.new('ShaderNodeAttribute'); co.attribute_type = 'GEOMETRY'; co.attribute_name = atributo; sale = co.outputs['Vector']
    else:
        co = n.new('ShaderNodeTexCoord'); sale = co.outputs['Object']
    mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.2, estira, 1.2)
    w = n.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = escala; w.inputs['Detail'].default_value = 10.0
    w.inputs['Roughness'].default_value = 0.62; w.inputs['Distortion'].default_value = 0.4
    r = n.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].position = 0.3; r.color_ramp.elements[1].position = 0.72
    r.color_ramp.elements[0].color = C.color(oscuro); r.color_ramp.elements[1].color = C.color(claro)
    bu = n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.05
    L = nt.links.new
    L(sale, mp.inputs['Vector']); L(mp.outputs['Vector'], w.inputs['Vector'])
    L(w.outputs['Fac'], r.inputs['Fac']); L(r.outputs['Color'], b.inputs['Base Color'])
    L(w.outputs['Fac'], bu.inputs['Height']); L(bu.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = rug
    if fibras:
        mf = n.new('ShaderNodeMapping'); mf.inputs['Scale'].default_value = (2.0, 70.0, 70.0)
        nf = n.new('ShaderNodeTexNoise'); nf.inputs['Scale'].default_value = 5.0; nf.inputs['Detail'].default_value = 6.0
        nf.inputs['Roughness'].default_value = 0.7
        L(sale, mf.inputs['Vector']); L(mf.outputs['Vector'], nf.inputs['Vector'])
        L(nf.outputs['Fac'], bu.inputs['Height']); bu.inputs['Strength'].default_value = fibras
        rf = n.new('ShaderNodeValToRGB')
        rf.color_ramp.elements[0].position = 0.35; rf.color_ramp.elements[0].color = (0.5, 0.42, 0.34, 1.0)
        rf.color_ramp.elements[1].position = 0.6; rf.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
        L(nf.outputs['Fac'], rf.inputs['Fac'])
        vm = n.new('ShaderNodeVectorMath'); vm.operation = 'MULTIPLY'
        L(r.outputs['Color'], vm.inputs[0]); L(rf.outputs['Color'], vm.inputs[1]); L(vm.outputs['Vector'], b.inputs['Base Color'])
    return m


def cemento(nombre, c1, c2):
    """Suelo de microcemento: manchas suaves y poco brillo."""
    m, nt, b = nodos(nombre)
    n = nt.nodes
    w = n.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = 2.5; w.inputs['Detail'].default_value = 8.0
    r = n.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].color = C.color(c1); r.color_ramp.elements[1].color = C.color(c2)
    nt.links.new(w.outputs['Fac'], r.inputs['Fac']); nt.links.new(r.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.6
    return m


def liso(nombre, c, rug=0.5, metal=0.0):
    m, nt, b = nodos(nombre)
    b.inputs['Base Color'].default_value = C.color(c)
    b.inputs['Roughness'].default_value = rug
    b.inputs['Metallic'].default_value = metal
    return m


def impreso(nombre, imagen):
    """La cara impresa del papel (la imagen por UV)."""
    m, nt, b = nodos(nombre)
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = bpy.data.images.load(os.path.join(TEX, imagen))
    nt.links.new(tx.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.85
    return m


def piel():
    m, nt, b = nodos('piel')
    n = nt.nodes
    b.inputs['Roughness'].default_value = 0.55
    b.inputs['Subsurface Weight'].default_value = 0.22
    tono = n.new('ShaderNodeTexNoise'); tono.inputs['Scale'].default_value = 45.0; tono.inputs['Detail'].default_value = 3.0
    rt = n.new('ShaderNodeValToRGB')
    rt.color_ramp.elements[0].position = 0.38; rt.color_ramp.elements[0].color = C.color('#B5735A')
    rt.color_ramp.elements[1].position = 0.66; rt.color_ramp.elements[1].color = C.color('#D3A083')
    nt.links.new(tono.outputs['Fac'], rt.inputs['Fac']); nt.links.new(rt.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Subsurface Radius'].default_value = (1.0, 0.35, 0.18)
    b.inputs['Subsurface Scale'].default_value = 0.012
    no = n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 900.0; no.inputs['Detail'].default_value = 4.0
    bu = n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.06
    nt.links.new(no.outputs['Fac'], bu.inputs['Height']); nt.links.new(bu.outputs['Normal'], b.inputs['Normal'])
    return m


def tela():
    """Sudadera marino de Nokfi con trama fina."""
    m, nt, b = nodos('tela')
    n = nt.nodes
    b.inputs['Base Color'].default_value = C.color('#1A2C4A')
    b.inputs['Roughness'].default_value = 0.88
    b.inputs['Sheen Weight'].default_value = 0.25
    b.inputs['Sheen Tint'].default_value = C.color('#5D7398')
    no = n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 1400.0
    bu = n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.15
    nt.links.new(no.outputs['Fac'], bu.inputs['Height']); nt.links.new(bu.outputs['Normal'], b.inputs['Normal'])
    return m


M_TABLA = madera('tabla', '#C89A64', '#8E6236', atributo='reposo')
M_ROTA = madera('rota', '#E8C895', '#B8894F', escala=8.0, rug=0.85, estira=6.0, atributo='reposo', fibras=0.6)   # la madera de dentro, sin barniz
M_ASTILLA = madera('astilla', '#E8C895', '#B8894F', escala=8.0, rug=0.8, estira=6.0, fibras=0.4)
M_PATA = liso('pata', '#2B313B', 0.35, 0.8)
M_SUELO = cemento('suelo', '#8E8984', '#A29D97')
M_PARED = liso('pared', '#2E557C', 0.85)
M_DORSO = liso('dorso', '#F1EFE9', 0.9)   # la cara de atrás del papel


# ── Utilidades ──
def deselecciona():
    for o in bpy.context.selected_objects: o.select_set(False)


def solo_escala(o):
    """Aplica solo la escala (en Blender 5, transform_apply sin más también aplica posición y giro)."""
    deselecciona(); bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.select_set(False)


def caja(nombre, pos, tam, mat):
    """Una caja con el origen en su centro (la física gira cada objeto alrededor de su origen)."""
    bpy.ops.mesh.primitive_cube_add(location=pos)
    o = bpy.context.object; o.name = nombre
    o.scale = (tam[0] / 2, tam[1] / 2, tam[2] / 2)
    solo_escala(o)
    o.data.materials.append(mat)
    return o


def reposo(o, mundo=None):
    """Guarda en la malla la posición en reposo de cada vértice (atributo «reposo», para la veta de la madera)."""
    me = o.data
    a = me.attributes.new('reposo', 'FLOAT_VECTOR', 'POINT')
    mw = mundo if mundo is not None else o.matrix_world
    for i, v in enumerate(me.vertices): a.data[i].vector = mw @ v.co


def fisica(o, tipo='ACTIVE', masa=1.0, forma='CONVEX_HULL', friccion=0.6, rebote=0.1, margen=0.001, capas=(0,), amort=(0.04, 0.1)):
    deselecciona()
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.rigidbody.object_add(type=tipo)
    o.select_set(False)
    rb = o.rigid_body
    rb.mass, rb.collision_shape, rb.friction, rb.restitution = masa, forma, friccion, rebote
    rb.use_margin, rb.collision_margin = True, margen
    rb.linear_damping, rb.angular_damping = amort
    rb.collision_collections = [i in capas for i in range(20)]
    return rb


def choca_papel(o):
    """Que los papeles (tela) choquen con este objeto."""
    o.modifiers.new('choque-papel', 'COLLISION')
    o.collision.thickness_outer = 0.002
    o.collision.cloth_friction = 6.0
    o.collision.damping = 0.4


def suelta(o, t, vel=(0, 0, 0), giro=(0, 0, 0)):
    """Quieto (cinemático) hasta t; en el fotograma siguiente se mueve con la velocidad vel (m/s) y el giro (rad/s) y desde
    ahí sigue con la física con esa velocidad (Blender la conserva al soltarlo)."""
    rb = o.rigid_body
    f0 = F(t)
    rb.kinematic = True
    o.keyframe_insert('location', frame=f0); o.keyframe_insert('rotation_euler', frame=f0)
    p, r = o.location.copy(), o.rotation_euler.copy()
    o.location = p + Vector(vel) / C.FPS
    o.rotation_euler = (r.x + giro[0] / C.FPS, r.y + giro[1] / C.FPS, r.z + giro[2] / C.FPS)
    o.keyframe_insert('location', frame=f0 + 1); o.keyframe_insert('rotation_euler', frame=f0 + 1)
    o.location, o.rotation_euler = p, r
    rb.keyframe_insert('kinematic', frame=f0 + 1)
    rb.kinematic = False
    rb.keyframe_insert('kinematic', frame=f0 + 2)
    rb.kinematic = True
    for fc in C._curvas(o.animation_data.action):
        for k in fc.keyframe_points: k.interpolation = 'LINEAR' if fc.data_path in ('location', 'rotation_euler') else 'CONSTANT'


def rnd(i, k=1.0):
    """Pseudoaleatorio fijo en [-1, 1] (todo con semilla: el render sale igual cada vez)."""
    x = math.sin(i * 12.9898 + k * 78.233) * 43758.5453
    return (x - math.floor(x)) * 2 - 1


def casco(puntos):
    """Casco convexo de unos puntos (bmesh), sin los que quedan dentro."""
    bm = bmesh.new()
    vistos = []
    for p in puntos:
        if all((p - q).length > 1e-6 for q in vistos): vistos.append(p)
    vs = [bm.verts.new(p) for p in vistos]
    r = bmesh.ops.convex_hull(bm, input=vs)
    sobran = list(dict.fromkeys(v for v in r['geom_interior'] + r['geom_unused'] if isinstance(v, bmesh.types.BMVert)))
    if sobran: bmesh.ops.delete(bm, geom=sobran, context='VERTS')
    return bm


def voronoi(semillas, lo, hi, estira):
    """Celdas de Voronoi de la caja lo-hi: [(índice de la semilla, puntos de la celda)], convexas. Las distancias se miden
    con X encogida «estira» veces: las piezas salen alargadas a lo largo de X, como la madera, que rompe siguiendo la veta."""
    esc = lambda p: Vector((p[0] / estira, p[1], p[2]))
    S = [esc(p) for p in semillas]
    a, b = esc(lo), esc(hi)
    celdas = []
    for i, p in enumerate(S):
        pts = [Vector((x, y, z)) for x in (a.x, b.x) for y in (a.y, b.y) for z in (a.z, b.z)]
        for j, q in enumerate(S):
            if i == j: continue
            n, m = (q - p).normalized(), (p + q) / 2
            if all((c - m).dot(n) <= 1e-9 for c in pts): continue
            bm = casco(pts)
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-7, plane_co=m, plane_no=n, clear_outer=True)
            pts = [v.co.copy() for v in bm.verts]
            bm.free()
            if len(pts) < 4: break
        if len(pts) >= 4: celdas.append((i, [Vector((c.x * estira, c.y, c.z)) for c in pts]))
    return celdas


bpy.ops.rigidbody.world_add()
mundo = s.rigidbody_world
mundo.substeps_per_frame, mundo.solver_iterations = 30, 30
mundo.use_split_impulse = True
mundo.effector_weights.force = 0.0   # el empujón del golpe (campo de fuerza) solo mueve los papeles
mundo.point_cache.frame_start, mundo.point_cache.frame_end = 1, F(FIN)

# ── La habitación ──
suelo = caja('suelo', (0, 0, -0.05), (8, 8, 0.1), M_SUELO)
fisica(suelo, 'PASSIVE', forma='BOX', friccion=0.8, capas=(0, 1))
choca_papel(suelo)
caja('pared', (0, 1.6, 1.5), (8, 0.1, 3), M_PARED)
caja('zocalo', (0, 1.545, 0.05), (8, 0.02, 0.1), liso('zocalo', '#E8EDF2', 0.6))
C.plano('ventana', (0.75, 1.54, 1.55), 1.1, 1.0, C.brillo('cielo', '#BFE3FF', 3.0))
M_MARCO = liso('marco', '#E8EDF2', 0.5)
for nombre, c, t in (('marco-ab', (0.75, 1.53, 1.04), (1.2, 0.05, 0.06)), ('marco-ar', (0.75, 1.53, 2.06), (1.2, 0.05, 0.06)),
                     ('marco-iz', (0.18, 1.53, 1.55), (0.06, 0.05, 1.08)), ('marco-de', (1.32, 1.53, 1.55), (0.06, 0.05, 1.08)),
                     ('marco-me', (0.75, 1.53, 1.55), (0.03, 0.05, 1.0))):
    caja(nombre, c, t, M_MARCO)
sol = bpy.data.lights.new('sol', 'SUN'); sol.energy = 3.2; sol.color = C.color('#FFF1DC')[:3]; sol.angle = math.radians(3)
o = bpy.data.objects.new('sol', sol); s.collection.objects.link(o); o.rotation_euler = (math.radians(50), math.radians(-28), math.radians(200))
C.luz('relleno', (-1.2, -1.6, 2.4), '#DCE9FA', 260, tam=2.5, mira=(0, 0, 0.6))
C.luz('contra', (0.9, 1.3, 2.2), '#FFE2BF', 160, tam=1.5, mira=(0, 0, 0.7))

# ── El tablero en cachos (quietos hasta el golpe) ──
semillas = []
for i in range(26):   # muchas cerca del golpe (trozos pequeños) y cada vez menos lejos
    u = (i + 0.5) / 26
    r_, a_ = 0.03 + 0.5 * u ** 1.5, i * 2.39996 + rnd(i, 31) * 0.5
    x, y = IMP.x + r_ * math.cos(a_) * 1.4, IMP.y + r_ * math.sin(a_) * 0.8
    if abs(x) < W / 2 - 0.02 and abs(y) < D / 2 - 0.02: semillas.append((x, y, H - GR / 2 + rnd(i, 32) * GR * 0.3))
for k, (gx, gy) in enumerate([(gx, gy) for gx in (-0.5, -0.2, 0.2, 0.5) for gy in (-0.24, 0.24)]):   # y unas pocas por todo el tablero
    semillas.append((gx + rnd(k, 33) * 0.05, gy + rnd(k, 34) * 0.04, H - GR / 2 + rnd(k, 35) * GR * 0.3))
ESTIRA = 2.2
trozos, de_semilla = [], {}
for k, (isem, pts) in enumerate(voronoi(semillas, (-W / 2, -D / 2, H - GR), (W / 2, D / 2, H), ESTIRA)):
    bm = casco(pts)
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(1.0), verts=bm.verts[:], edges=bm.edges[:])
    vol = bm.calc_volume()
    c = sum((v.co for v in bm.verts), Vector()) / len(bm.verts)
    for fa in bm.faces:   # tablero barnizado por fuera; madera rota en las caras de la rotura
        q, n = fa.calc_center_median(), fa.normal
        fuera = (abs(n.z) > 0.95 and (q.z > H - 1e-4 or q.z < H - GR + 1e-4)) or (abs(n.x) > 0.95 and abs(q.x) > W / 2 - 1e-4) or (abs(n.y) > 0.95 and abs(q.y) > D / 2 - 1e-4)
        fa.material_index = 0 if fuera else 1
    for v in bm.verts: v.co -= c
    me = bpy.data.meshes.new(f'trozo{k}')
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(f'trozo{k}', me); s.collection.objects.link(o)
    o.location = c
    me.materials.append(M_TABLA); me.materials.append(M_ROTA)
    reposo(o, Matrix.Translation(c))
    fisica(o, masa=max(0.05, vol * 650), friccion=0.7, rebote=0.12, margen=0.0006, amort=(0.04, 0.12))
    choca_papel(o)
    trozos.append((o, c)); de_semilla[isem] = o

# las patas, cada una atornillada al cacho de su esquina (el que contiene el punto donde se apoya)
patas = []
for kx in (-1, 1):
    for ky in (-1, 1):
        px, py = kx * (W / 2 - 0.06), ky * (D / 2 - 0.06)
        p = caja(f'pata{len(patas)}', (px, py, (H - GR) / 2), (0.045, 0.045, H - GR), M_PATA)
        fisica(p, masa=1.6, forma='BOX', friccion=0.8, rebote=0.1, margen=0.0006)
        choca_papel(p)
        isem = min(de_semilla, key=lambda i: ((semillas[i][0] - px) / ESTIRA) ** 2 + (semillas[i][1] - py) ** 2)
        esquina = de_semilla[isem]
        tor = bpy.data.objects.new(f'tornillo{len(patas)}', None); s.collection.objects.link(tor)
        tor.location = (px, py, H - GR)
        deselecciona(); bpy.context.view_layer.objects.active = tor; tor.select_set(True)
        bpy.ops.rigidbody.constraint_add(type='FIXED')
        tor.rigid_body_constraint.object1, tor.rigid_body_constraint.object2 = p, esquina
        tor.select_set(False)
        patas.append((p, esquina, Vector((kx, ky * 0.6, 0)).normalized(), Vector((px, py, 0))))

# en el golpe: lo de cerca baja deprisa y se abre hacia fuera girando (el borde de dentro hacia abajo); lo de lejos apenas
de_pata = {e.name for _, e, _, _ in patas}
for k, (o, c) in enumerate(trozos):
    if o.name in de_pata: continue
    v = Vector((c.x - IMP.x, c.y - IMP.y, 0)); r_ = v.length; u = v.normalized() if r_ > 1e-6 else Vector((1, 0, 0))
    f = math.exp(-r_ / 0.22)
    vel = u * (0.1 + 0.8 * f) + Vector((rnd(k, 41) * 0.1, rnd(k, 42) * 0.1, -(0.3 + 3.0 * f) + rnd(k, 43) * 0.2))
    giro = u.cross(Vector((0, 0, 1))) * (1.5 + 7.0 * f) + Vector((rnd(k, 44), rnd(k, 45), rnd(k, 46))) * (0.5 + 3.5 * f)
    suelta(o, PG, vel, giro)
# cada pata con su esquina cae hacia fuera girando sobre el pie (la misma rotación para las dos: van atornilladas)
for k, (p, e, u, pie) in enumerate(patas):
    w = Vector((0, 0, 1)).cross(u) * (1.1 + 0.25 * rnd(k, 47))
    for ob in (p, e):
        suelta(ob, PG, w.cross(ob.location - pie), w)

# el tablero entero hasta el golpe (los cachos dejarían ver sus juntas): los tapa y desaparece cuando se mueven
entero = caja('tablero-entero', (0, 0, H - GR / 2 + 0.0004), (W + 0.001, D + 0.001, GR + 0.0016), M_TABLA)
bpy.context.view_layer.update()
reposo(entero)
entero.hide_render = False; entero.keyframe_insert('hide_render', frame=FG)
entero.hide_render = True; entero.keyframe_insert('hide_render', frame=FG + 1)


# ── Los papeles: tela fina con la rigidez del papel (se doblan al caer); impresos por delante, en blanco por detrás ──
def hoja(nombre, imagen, w, h, pos, rz, nx, ny, dobla=1.0):
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=nx, y_subdivisions=ny, size=1.0, location=pos, rotation=(0, 0, math.radians(rz)))
    o = bpy.context.object; o.name = nombre
    o.scale = (w, h, 1)
    solo_escala(o)
    for pl in o.data.polygons: pl.use_smooth = True
    o.data.materials.append(impreso(nombre, imagen)); o.data.materials.append(M_DORSO)
    o['dobla'] = dobla
    return o


def papel(o):
    """La tela del papel. Se pone después de pasar la física rígida a fotogramas clave: la tela solo choca bien con lo
    que se mueve por claves (con la física rígida en marcha vería los cachos donde estaban en reposo y flotaría)."""
    tl = o.modifiers.new('papel', 'CLOTH')
    st = tl.settings
    st.quality = 10
    st.mass = 0.3
    st.air_damping = 3.0
    st.bending_model = 'ANGULAR'
    st.tension_stiffness = st.compression_stiffness = st.shear_stiffness = 80.0
    st.bending_stiffness = 40.0 * o['dobla']
    st.tension_damping = st.compression_damping = st.shear_damping = 5.0
    st.bending_damping = 0.3
    cs = tl.collision_settings
    cs.use_collision, cs.distance_min, cs.collision_quality = True, 0.0015, 4
    cs.use_self_collision = False
    tl.point_cache.frame_start, tl.point_cache.frame_end = FG - 2, F(FIN)
    so = o.modifiers.new('grosor', 'SOLIDIFY'); so.thickness = 0.0004; so.offset = 0; so.material_offset = 1; so.material_offset_rim = 1


arriba = H + 0.0019
papeles = [hoja('303', '303.png', 0.27, 0.374, (IMP.x - 0.02, IMP.y, arriba), -7, 18, 25, 3.0)]
for i in range(7):
    x, y = 0.30 + (i % 3) * 0.04 + rnd(i, 1) * 0.02, -0.16 + i * 0.05
    papeles.append(hoja(f'ticket{i}', f'ticket{i}.png', 0.08, 0.17, (x, y, arriba + 0.0012 * (i + 1)), rnd(i, 2) * 35, 6, 12, 0.6))
papeles.append(hoja('posit', 'posit.png', 0.085, 0.085, (-0.33, 0.2, arriba), 8, 6, 6, 2.0))

# el empujón del golpe a los papeles: un instante de fuerza desde debajo del impacto (solo a la tela)
bpy.ops.object.effector_add(type='FORCE', location=(IMP.x, IMP.y, H - 0.12))
campo = bpy.context.object; campo.name = 'empujon'
campo.field.use_max_distance, campo.field.distance_max = True, 0.75
campo.field.falloff_type, campo.field.falloff_power = 'SPHERE', 1.0
for f_, v_ in ((FG, 0.0), (FG + 1, 3000.0), (FG + 3, 0.0)):
    campo.field.strength = v_; campo.keyframe_insert('field.strength', frame=f_)
deselecciona()

# calculadora: cuerpo, pantalla y teclas en una pieza
bm = bmesh.new()
bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((0, 0, 0.009)) @ Matrix.Diagonal((0.09, 0.15, 0.018, 1)))
for fa in bm.faces: fa.material_index = 0
for r_ in range(5):
    for c_ in range(4):
        n0 = len(bm.faces)
        bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((-0.03 + c_ * 0.02, -0.06 + r_ * 0.02, 0.0195)) @ Matrix.Diagonal((0.014, 0.013, 0.004, 1)))
        for fa in list(bm.faces)[n0:]: fa.material_index = 1
me = bpy.data.meshes.new('calculadora'); bm.to_mesh(me); bm.free()
calc = bpy.data.objects.new('calculadora', me); s.collection.objects.link(calc)
me.materials.append(liso('calc', '#2B313B', 0.45)); me.materials.append(liso('tecla', '#4A525F', 0.4))
calc.location, calc.rotation_euler = (-0.36, -0.14, H + 0.0004), (0, 0, math.radians(12))
bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0, 0.048, 0.0185))
pant = bpy.context.object; pant.scale = (0.07, 0.024, 1); solo_escala(pant)
pant.data.materials.append(impreso('pantalla', 'pantalla.png')); pant.parent = calc
fisica(calc, masa=0.15, friccion=0.6, rebote=0.2)
choca_papel(calc)

# taza con café y boli
bpy.ops.mesh.primitive_cylinder_add(radius=0.042, depth=0.095, location=(0.36, 0.2, H + 0.048), vertices=40)
taza = bpy.context.object; taza.name = 'taza'
taza.data.materials.append(liso('ceramica', '#F4F6F8', 0.15))
bpy.ops.mesh.primitive_torus_add(major_radius=0.026, minor_radius=0.007, location=(0.402, 0.2, H + 0.05), rotation=(math.pi / 2, 0, 0))
asa = bpy.context.object; asa.data.materials.append(taza.data.materials[0])
bpy.ops.mesh.primitive_cylinder_add(radius=0.037, depth=0.002, location=(0.36, 0.2, H + 0.085), vertices=40)
cafe = bpy.context.object; cafe.data.materials.append(liso('cafe', '#2A1A10', 0.08))
deselecciona()
for o in (asa, cafe, taza): o.select_set(True)
bpy.context.view_layer.objects.active = taza; bpy.ops.object.join()
bpy.ops.object.origin_set(type='ORIGIN_CENTER_OF_MASS', center='MEDIAN'); deselecciona()
for pl in taza.data.polygons: pl.use_smooth = True
fisica(taza, masa=0.3, friccion=0.5, rebote=0.25)
choca_papel(taza)
bpy.ops.mesh.primitive_cylinder_add(radius=0.0055, depth=0.14, location=(-0.17, 0.22, H + 0.006), rotation=(0, math.pi / 2, math.radians(25)), vertices=16)
boli = bpy.context.object; boli.name = 'boli'; boli.data.materials.append(liso('boli', '#2F7FE0', 0.3))
deselecciona()
fisica(boli, masa=0.01, friccion=0.4, rebote=0.3)
# con el golpe todo da un saltito y luego cae con los cachos
for o, v, g in ((calc, (-0.25, -0.15, 0.7), (2, 1.5, 3)), (taza, (0.2, -0.1, 0.6), (1.5, -2, 1)), (boli, (-0.15, -0.1, 0.9), (4, 9, 2))):
    suelta(o, PG, v, g)

# astillas: tiras de madera que salen de la rotura (solo chocan con el suelo)
for i in range(28):
    gr = i < 6
    ang = rnd(i, 16) * math.pi
    rr = 0.02 + 0.06 * abs(rnd(i, 10))
    tam = (0.05 + 0.05 * abs(rnd(i, 11)), 0.01 + 0.008 * abs(rnd(i, 12)), 0.008) if gr else (0.016 + 0.03 * abs(rnd(i, 11)), 0.003 + 0.004 * abs(rnd(i, 12)), 0.0025)
    a = caja(f'astilla{i}', (IMP.x + math.cos(ang) * rr * 1.4, IMP.y + math.sin(ang) * rr * 0.8, H - 0.012), tam, M_ASTILLA)
    a.rotation_euler = (rnd(i, 13) * 0.4, rnd(i, 14) * 0.4, ang)
    fisica(a, masa=0.02 if gr else 0.004, forma='BOX', friccion=0.7, rebote=0.2, margen=0.0005, capas=(1,), amort=(0.1, 0.1))
    v = (0.7 if gr else 1.1) * (0.5 + abs(rnd(i, 17)))
    suelta(a, PG, (math.cos(ang) * v * 0.6, math.sin(ang) * v * 0.4, (0.8 if gr else 1.2) + abs(rnd(i, 18)) * 0.8), (rnd(i, 19) * 25, rnd(i, 20) * 25, rnd(i, 21) * 25))
    a.hide_render = True; a.keyframe_insert('hide_render', frame=FG)
    a.hide_render = False; a.keyframe_insert('hide_render', frame=FG + 1)

# ── El brazo: sudadera marino, muñeca y puño cerrado (nudillos, cuatro dedos doblados y el pulgar por delante) ──
# Ejes locales: -Z, hacia donde pega; +Y, el dorso de la mano; +X, del meñique al índice. El origen, en la cara de los nudillos.
M_PIEL, M_TELA = piel(), tela()
brazo = bpy.data.objects.new('brazo', None); s.collection.objects.link(brazo)


def pieza(o, mat):
    o.data.materials.clear(); o.data.materials.append(mat)
    for pl in getattr(o.data, 'polygons', []): pl.use_smooth = True
    o.parent = brazo
    o.select_set(False)
    return o


def tubo(nombre, puntos, radios, mat):
    cu = bpy.data.curves.new(nombre, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1.0; cu.bevel_resolution = 6
    cu.use_fill_caps = True
    sp = cu.splines.new('NURBS'); sp.points.add(len(puntos) - 1); sp.use_endpoint_u = True; sp.order_u = 3
    for p, xyz, r in zip(sp.points, puntos, radios): p.co = (*xyz, 1); p.radius = r
    o = bpy.data.objects.new(nombre, cu); s.collection.objects.link(o)
    return pieza(o, mat)


def bola(nombre, c, esc, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1.0, location=c, segments=24, ring_count=16)
    o = bpy.context.object; o.name = nombre; o.scale = esc
    return pieza(o, mat)


bpy.ops.mesh.primitive_cube_add(location=(0, 0.002, 0.058))
mano = bpy.context.object; mano.name = 'mano'; mano.scale = (0.044, 0.02, 0.046)
sb = mano.modifiers.new('suave', 'SUBSURF'); sb.levels = sb.render_levels = 3
pieza(mano, M_PIEL)
for k, x in enumerate((0.031, 0.011, -0.009, -0.028)):   # índice, corazón, anular, meñique
    r = (0.0098, 0.0102, 0.0094, 0.0084)[k]; z0 = (0.0, -0.002, 0.0, 0.006)[k]
    bola(f'nudillo{k}', (x, 0.012, 0.012 + z0), (0.012, 0.01, 0.012), M_PIEL)
    tubo(f'dedo{k}', [(x, 0.014, 0.022 + z0), (x, 0.008, -0.004 + z0), (x, -0.012, -0.009 + z0), (x, -0.03, -0.004 + z0),
                      (x, -0.038, 0.016 + z0), (x, -0.035, 0.038 + z0), (x, -0.024, 0.048 + z0)],
         [r, r, r, r * 0.97, r * 0.92, r * 0.86, r * 0.8], M_PIEL)
tubo('pulgar', [(0.044, -0.006, 0.09), (0.05, -0.026, 0.06), (0.04, -0.044, 0.03), (0.02, -0.052, 0.02), (0.002, -0.05, 0.022), (-0.008, -0.046, 0.026)],
     [0.016, 0.014, 0.012, 0.0112, 0.0104, 0.0095], M_PIEL)
tubo('muneca', [(0, 0.0, 0.08), (0, 0.002, 0.13), (0, 0.004, 0.2)], [0.03, 0.027, 0.03], M_PIEL)
manga = tubo('manga', [(0, 0.006, 0.15), (0, 0.01, 0.4), (0, 0.02, 0.8), (0, 0.03, 1.3)], [0.042, 0.05, 0.058, 0.065], M_TELA)
manga.data.resolution_u, manga.data.bevel_resolution = 80, 12   # malla fina para los pliegues
deselecciona(); bpy.context.view_layer.objects.active = manga; manga.select_set(True)
bpy.ops.object.convert(target='MESH'); manga = bpy.context.object; manga.select_set(False)
for v in manga.data.vertices:   # pliegues sueltos y torcidos, a trozos: la tela se amontona en el puño y en el codo
    z = v.co.z; eje = Vector((0.0, 0.006 + (z - 0.15) / 1.15 * 0.024, z)); rad = v.co - eje; rad.z = 0.0
    if rad.length < 1e-6: continue
    th = math.atan2(rad.y, rad.x)
    amp = 0.0008 + 0.005 * math.exp(-((z - 0.2) / 0.07) ** 2) + 0.0035 * math.exp(-((z - 0.55) / 0.07) ** 2)
    cresta = (0.5 + 0.5 * math.sin(z * 150.0 + 8.0 * math.sin(z * 9.0) + 2.0 * th + 1.2 * math.sin(th * 3.0 + z * 11.0))) ** 3
    trozo = 0.5 + 0.5 * math.sin(th + z * 19.0 + 2.0 * math.sin(z * 7.0))   # cada pliegue rodea solo parte del brazo
    v.co += rad.normalized() * amp * cresta * (0.35 + 0.65 * trozo)
for pl in manga.data.polygons: pl.use_smooth = True
tubo('puno', [(0, 0.005, 0.145), (0, 0.006, 0.17)], [0.046, 0.046], M_TELA)

# el golpe: alguien de pie a la derecha de la mesa (el hombro, justo fuera de cuadro, a un brazo del 303) saca el puño
# hacia arriba, lo baja en arco acelerando, atraviesa el tablero roto, rebota un poco, se queda un instante y lo retira.
# El puño está siempre en HOMBRO + dirección × largo (gira desde el hombro), así la manga nunca cruza el plano; fuera de
# ese segundo y medio el brazo no se ve.
HOMBRO = Vector((0.52, -0.38, 1.32))


def desde_hombro(p):
    v = p - HOMBRO
    return v.normalized(), v.length


ARRIBA, GOLPE = desde_hombro(IMP + Vector((0.2, -0.27, 1.0))), desde_hombro(IMP)
PASA, REBOTE = desde_hombro(IMP + Vector((-0.02, 0.01, -0.21))), desde_hombro(IMP + Vector((0.0, 0.0, -0.14)))
FUERA = (ARRIBA[0], 0.0)
TRAMOS = [(PG - 0.6, FUERA, PG - 0.25, ARRIBA, lambda u: 1 - (1 - u) ** 2),   # lo sube (fuera de cuadro) y se frena
          (PG - 0.25, ARRIBA, PG, GOLPE, lambda u: u ** 2.4),                  # baja en arco acelerando
          (PG, GOLPE, PG + 0.08, PASA, lambda u: 1 - (1 - u) ** 2),            # atraviesa y se frena
          (PG + 0.08, PASA, PG + 0.25, REBOTE, lambda u: u * u * (3 - 2 * u)), # rebota un poco
          (PG + 0.32, REBOTE, PG + 0.8, FUERA, lambda u: u * u)]               # y lo retira deprisa


def puno_en(t):
    """(dirección desde el hombro, largo) en el segundo t."""
    if t <= TRAMOS[0][0] or t >= TRAMOS[-1][2]: return FUERA
    for i, (t0, (d0, l0), t1, (d1, l1), e) in enumerate(TRAMOS):
        if t < t0: return TRAMOS[i - 1][3]   # entre dos tramos, quieto donde acabó el anterior
        if t <= t1:
            u = e((t - t0) / (t1 - t0))
            return d0.lerp(d1, u).normalized(), l0 + (l1 - l0) * u
    return FUERA


prev = None
for f in range(F(PG - 0.7), F(PG + 1.1) + 1):
    t = (f - 1) / C.FPS
    d, largo = puno_en(t)
    z = -d
    pista = Vector((0.2, -1.0, 0.5))
    y = (pista - pista.dot(z) * z).normalized()
    giro = Matrix((y.cross(z), y, z)).transposed()
    eul = giro.to_euler('XYZ', prev) if prev else giro.to_euler('XYZ')
    prev = eul
    brazo.location, brazo.rotation_euler = HOMBRO + d * largo, eul
    brazo.keyframe_insert('location', frame=f); brazo.keyframe_insert('rotation_euler', frame=f)
for fc in C._curvas(brazo.animation_data.action):
    for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
for pz in brazo.children:
    for f, oculto in ((F(PG - 0.62), True), (F(PG - 0.6), False), (F(PG + 0.8), False), (F(PG + 0.82), True)):
        pz.hide_render = oculto; pz.keyframe_insert('hide_render', frame=f)
# lo que choca del puño: una caja invisible del tamaño del puño, a ras de los nudillos, que empuja cachos y papeles
bpy.ops.mesh.primitive_cube_add(location=(0, -0.012, 0.032))
choque = bpy.context.object; choque.name = 'choque-puno'; choque.scale = (0.04, 0.03, 0.032)
solo_escala(choque)
choque.parent = brazo; choque.hide_render = True; choque.display_type = 'WIRE'
fisica(choque, masa=5.0, forma='BOX', capas=(0,))
choque.rigid_body.kinematic = True
choca_papel(choque)
# después de atravesar el tablero deja de chocar (se encoge): al retirarse no arrastra papeles ni cachos
for f, k in ((F(PG + 0.12), 1.0), (F(PG + 0.12) + 1, 0.001)):
    choque.scale = (k, k, k); choque.keyframe_insert('scale', frame=f)
deselecciona()

# ── Cámara: recorre la mesa (el 303, los tickets), se aleja antes del grito, el golpe la sacude y baja hacia los restos ──
cam, foco = C.camara(lente=30, apertura=5.6)
pasos = [(0.0, (-0.1, -0.62, 1.2), (-0.02, -0.05, H)), (2.0, (0.1, -0.64, 1.17), (0.12, -0.02, H)),
         (3.6, (0.3, -0.8, 1.24), (0.33, 0.0, H)), (4.5, (0.26, -0.95, 1.3), (0.25, 0.0, H - 0.05)),
         (5.9, (0.0, -1.64, 1.64), (0.0, 0.0, 0.55)), (PG, (0.0, -1.58, 1.6), (0.0, 0.0, 0.55)),
         (PG + 0.3, (0.02, -1.7, 1.7), (0.0, -0.02, 0.48)), (8.2, (0.05, -1.58, 1.4), (0.0, -0.1, 0.22)),
         (9.6, (-0.05, -1.48, 1.26), (0.0, -0.14, 0.14)), (FIN, (-0.1, -1.42, 1.18), (0.0, -0.15, 0.12))]
C.recorrido(cam, foco, pasos)
# temblor de cámara a mano y el del golpe (con un vacío padre, para sumarlos)
apoyo = bpy.data.objects.new('apoyo', None); s.collection.objects.link(apoyo)
cam.parent = apoyo
for f in range(1, F(FIN) + 1):
    t = (f - 1) / C.FPS
    g = t - PG
    sac = math.exp(-g * 6.0) if g > 0 else 0.0
    apoyo.location = (0.004 * math.sin(t * 2.1) + 0.03 * sac * math.sin(t * 83), 0.0, 0.003 * math.cos(t * 1.7) + 0.025 * sac * math.cos(t * 71))
    apoyo.keyframe_insert('location', frame=f)
# después de FIN no se ve: la cámara no recorta nada (fotogramas vacíos y rápidos)
cam.data.clip_start = 0.01
cam.data.clip_end = 100.0; cam.data.keyframe_insert('clip_end', frame=F(FIN))
cam.data.clip_end = 0.011; cam.data.keyframe_insert('clip_end', frame=F(FIN) + 1)

# ── La física: primero lo rígido, pasado a fotogramas clave (el puño, que va colgado del brazo, se queda como está);
# luego la tela de los papeles, que choca con esas claves. Todo calculado ya, así las fotos sueltas de --foto salen bien.
# (el operador de Blender que lo hace, rigidbody.bake_to_keyframes, no funciona sin ventana: se hace aquí a mano)
rigidos = [o for o in s.objects if o.rigid_body and o.rigid_body.type == 'ACTIVE' and o is not choque]
donde = {o: [] for o in rigidos}
for f in range(1, F(FIN) + 1):
    s.frame_set(f)
    for o in rigidos: donde[o].append(o.matrix_world.copy())
mundo.enabled = False
for o in rigidos:
    o.rotation_mode, prev = 'XYZ', None
    for f, m in enumerate(donde[o], start=1):
        loc, rot, _ = m.decompose()
        prev = rot.to_euler('XYZ', prev) if prev else rot.to_euler('XYZ')
        o.location, o.rotation_euler = loc, prev
        o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_euler', frame=f)
    for fc in C._curvas(o.animation_data.action):
        if fc.data_path in ('location', 'rotation_euler'):
            for k in fc.keyframe_points: k.interpolation = 'LINEAR'
for o in papeles: papel(o)
for f in range(1, F(FIN) + 1): s.frame_set(f)
s.frame_set(1)
