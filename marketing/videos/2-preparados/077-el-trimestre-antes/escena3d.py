"""077 · El puñetazo que parte la mesa (Blender, física de cuerpos rígidos).

Plano subjetivo de pie delante de una mesa de madera con el 303, tickets, pósit, calculadora, taza y boli. En PG un
brazo entra desde detrás de la cámara y da un puñetazo en el centro: la mesa se parte en dos mitades por una grieta
dentada, cada mitad cae girando sobre sus patas, saltan astillas y todo lo que había encima sale despedido y cae al
suelo. Todo con la física de Blender (Bullet): lo que está sobre la mesa se suelta en el golpe con la velocidad del
golpe. Después la cámara se acerca despacio a los restos. La escena HTML pone estos fotogramas de fondo (hasta el
rebobinado, que los pasa al revés); a partir de FIN no se usan y salen en negro (rápidos de renderizar).
Excepción a «sin manos»: Mario pidió un brazo de verdad para este vídeo (2026-12-17).
"""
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
PG = 0.45            # instante del puñetazo (el mismo que en escena.html y los efectos del guion)
FIN = 11.5           # a partir de aquí la escena ya no se ve en el vídeo
FG = F(PG)           # fotograma del impacto

# ── Texturas de los papeles (las dibuja Pillow, del entorno de fabrica/voz; se guardan en pruebas/cine/texturas) ──
TEX = os.path.join(C.CARPETA or '/tmp', 'pruebas', 'cine', 'texturas')
FUENTES = os.path.join(C.MARKETING, 'biblioteca', 'fuentes')
PY = os.path.join(C.MARKETING, 'fabrica', 'voz', '.venv', 'bin', 'python')
DIBUJA = r'''
import os, sys, glob
from PIL import Image, ImageDraw, ImageFont
tex, fu = sys.argv[1], sys.argv[2]
os.makedirs(tex, exist_ok=True)
mono = glob.glob(os.path.join(fu, 'jetbrains-mono', '*.ttf'))[0]
def f(p, n): return ImageFont.truetype(p, n)
# el 303
im = Image.new('RGB', (1040, 1440), '#FBFAF6'); d = ImageDraw.Draw(im)
pf = os.path.join(fu, 'PlayfairDisplay-Variable.ttf')
d.text((80, 90), 'MODELO 303', font=f(pf, 118), fill='#23314A')
d.text((84, 235), '4.º trimestre', font=f(pf, 64), fill='#2F7FE0')
d.text((84, 330), 'IVA · Autoliquidación', font=f(os.path.join(fu, 'Jakarta-SemiBold.ttf'), 40), fill='#6B7686')
for i in range(9):
    y = 430 + i * 92
    d.rectangle((84, y, 956, y + 60), outline='#C9CED6', width=3)
    d.text((100, y + 12), ['Base imponible', 'Tipo 21 %', 'Cuota devengada', 'IVA soportado', 'Deducible', 'Resultado', 'Compensaciones', 'A ingresar', 'Firma'][i], font=f(os.path.join(fu, 'Jakarta-SemiBold.ttf'), 32), fill='#8A93A2')
st = Image.new('RGBA', (620, 190), (0, 0, 0, 0)); ds = ImageDraw.Draw(st)
ds.rounded_rectangle((8, 8, 612, 182), 24, outline='#E5484D', width=14)
ds.text((48, 26), 'PLAZO: HOY', font=f(os.path.join(fu, 'Jakarta-ExtraBold.ttf'), 112), fill='#E5484D')
st = st.rotate(8, expand=True, resample=Image.BICUBIC)
im.paste(st, (330, 1140), st)
im.save(os.path.join(tex, '303.png'))
# los tickets
nombres = ['Gasolinera', 'Papelería', 'Café', 'Ferretería', 'Imprenta', 'Parking', 'Taxi']
for i, n in enumerate(nombres):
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
if not os.path.exists(os.path.join(TEX, 'pantalla.png')):
    subprocess.run([PY, '-I', '-c', DIBUJA, TEX, FUENTES], check=True)


# ── Materiales ──
def nodos(nombre):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    return m, m.node_tree, m.node_tree.nodes['Principled BSDF']


def madera(nombre, claro, oscuro, escala=3.0, rug=0.42, estira=30.0):
    """Madera procedural: vetas a lo largo de X (ruido muy estirado) en dos tonos y un relieve suave."""
    m, nt, b = nodos(nombre)
    n = nt.nodes
    co = n.new('ShaderNodeTexCoord')
    mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.2, estira, 1.2)
    w = n.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = escala; w.inputs['Detail'].default_value = 10.0
    w.inputs['Roughness'].default_value = 0.62; w.inputs['Distortion'].default_value = 0.4
    r = n.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].position = 0.3; r.color_ramp.elements[1].position = 0.72
    r.color_ramp.elements[0].color = C.color(oscuro); r.color_ramp.elements[1].color = C.color(claro)
    bu = n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.05
    L = nt.links.new
    L(co.outputs['Object'], mp.inputs['Vector']); L(mp.outputs['Vector'], w.inputs['Vector'])
    L(w.outputs['Fac'], r.inputs['Fac']); L(r.outputs['Color'], b.inputs['Base Color'])
    L(w.outputs['Fac'], bu.inputs['Height']); L(bu.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = rug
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


def papel(nombre, imagen):
    """La imagen por la cara de arriba (normal +Z del objeto) y blanco roto por detrás, como el papel de verdad."""
    m, nt, b = nodos(nombre)
    n = nt.nodes
    tx = n.new('ShaderNodeTexImage'); tx.image = bpy.data.images.load(os.path.join(TEX, imagen))
    co = n.new('ShaderNodeTexCoord')
    sp = n.new('ShaderNodeSeparateXYZ')
    gt = n.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = 0.5
    mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'
    mx.inputs['A'].default_value = C.color('#ECEAE4')
    L = nt.links.new
    L(co.outputs['Normal'], sp.inputs['Vector']); L(sp.outputs['Z'], gt.inputs[0]); L(gt.outputs['Value'], mx.inputs['Factor'])
    L(tx.outputs['Color'], mx.inputs['B']); L(mx.outputs['Result'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.85
    return m


def piel():
    m, nt, b = nodos('piel')
    n = nt.nodes
    b.inputs['Base Color'].default_value = C.color('#C98E6E')
    b.inputs['Roughness'].default_value = 0.5
    b.inputs['Subsurface Weight'].default_value = 0.35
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
    b.inputs['Base Color'].default_value = C.color('#14243F')
    b.inputs['Roughness'].default_value = 0.9
    b.inputs['Sheen Weight'].default_value = 0.6
    no = n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 1400.0
    bu = n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.15
    nt.links.new(no.outputs['Fac'], bu.inputs['Height']); nt.links.new(bu.outputs['Normal'], b.inputs['Normal'])
    return m


M_TABLA = madera('tabla', '#C89A64', '#8E6236')
M_ASTILLA = madera('astilla', '#E8C895', '#B8894F', escala=8.0, rug=0.8, estira=6.0)
M_PATA = liso('pata', '#2B313B', 0.35, 0.8)
M_SUELO = cemento('suelo', '#8E8984', '#A29D97')
M_PARED = liso('pared', '#2E557C', 0.85)


# ── Utilidades ──
def malla(nombre, bm, mats):
    me = bpy.data.meshes.new(nombre)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(nombre, me)
    s.collection.objects.link(o)
    for mt in mats: me.materials.append(mt)
    return o


def prisma(bm, pts, z0, z1, mat_lado=lambda c: 1):
    """Extruye un polígono (x, y) de z0 a z1 en el bmesh; las caras laterales con el material que diga mat_lado(centro)."""
    vs = [bm.verts.new((x, y, z0)) for x, y in pts]
    f = bm.faces.new(vs)
    if f.normal.z > 0: f.normal_flip()
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    nuevos = [e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=nuevos, vec=(0, 0, z1 - z0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for fa in bm.faces:
        fa.material_index = 0 if abs(fa.normal.z) > 0.5 else mat_lado(fa.calc_center_median())


def caja(nombre, pos, tam, mat):
    """C.caja con el origen en su centro (en Blender 5, C.caja lo deja en 0,0,0 y la física lo necesita en el centro)."""
    o = C.caja(nombre, pos, tam, mat)
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.origin_set(type='ORIGIN_GEOMETRY', center='BOUNDS'); o.select_set(False)
    return o


def caja_bm(bm, c, t):
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation(c) @ Matrix.Diagonal((*t, 1)))


def fisica(o, tipo='ACTIVE', masa=1.0, forma='CONVEX_HULL', friccion=0.6, rebote=0.1, margen=0.001, capas=(0,), amort=(0.04, 0.1)):
    bpy.ops.object.select_all(action='DESELECT')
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


def suelta(o, t, vel=(0, 0, 0), giro=(0, 0, 0)):
    """Quieto (cinemático) hasta t; en el fotograma de t se mueve con la velocidad vel (m/s) y el giro (rad/s) y desde
    el siguiente sigue con la física con esa velocidad (Blender la conserva al soltarlo)."""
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
    rb.kinematic = True   # el valor de antes de f0+1 lo dan las claves
    for fc in C._curvas(o.animation_data.action):
        for k in fc.keyframe_points: k.interpolation = 'LINEAR' if fc.data_path in ('location', 'rotation_euler') else 'CONSTANT'


def rnd(i, k=1.0):
    """Pseudoaleatorio fijo en [-1, 1] (todo con semilla: el render sale igual cada vez)."""
    x = math.sin(i * 12.9898 + k * 78.233) * 43758.5453
    return (x - math.floor(x)) * 2 - 1


bpy.ops.rigidbody.world_add()
mundo = s.rigidbody_world
mundo.substeps_per_frame, mundo.solver_iterations = 30, 30
mundo.point_cache.frame_start, mundo.point_cache.frame_end = 1, F(FIN)

# ── La habitación ──
suelo = caja('suelo', (0, 0, -0.05), (8, 8, 0.1), M_SUELO)
fisica(suelo, 'PASSIVE', forma='BOX', friccion=0.8, capas=(0, 1))
C.caja('pared', (0, 1.6, 1.5), (8, 0.1, 3), M_PARED)
C.caja('zocalo', (0, 1.545, 0.05), (8, 0.02, 0.1), liso('zocalo', '#E8EDF2', 0.6))
ventana = C.plano('ventana', (0.75, 1.54, 1.55), 1.1, 1.0, C.brillo('cielo', '#BFE3FF', 3.0))
for nombre, c, t in (('marco-ab', (0.75, 1.53, 1.04), (1.2, 0.05, 0.06)), ('marco-ar', (0.75, 1.53, 2.06), (1.2, 0.05, 0.06)),
                     ('marco-iz', (0.18, 1.53, 1.55), (0.06, 0.05, 1.08)), ('marco-de', (1.32, 1.53, 1.55), (0.06, 0.05, 1.08)),
                     ('marco-me', (0.75, 1.53, 1.55), (0.03, 0.05, 1.0))):
    C.caja(nombre, c, t, liso('marco', '#E8EDF2', 0.5))
sol = bpy.data.lights.new('sol', 'SUN'); sol.energy = 3.2; sol.color = C.color('#FFF1DC')[:3]; sol.angle = math.radians(3)
o = bpy.data.objects.new('sol', sol); s.collection.objects.link(o); o.rotation_euler = (math.radians(50), math.radians(-28), math.radians(200))
C.luz('relleno', (-1.2, -1.6, 2.4), '#DCE9FA', 260, tam=2.5, mira=(0, 0, 0.6))
C.luz('contra', (0.9, 1.3, 2.2), '#FFE2BF', 160, tam=1.5, mira=(0, 0, 0.7))

# ── La mesa: dos mitades separadas por una grieta dentada (al principio quietas; en el golpe se sueltan) ──
W, D, H, GR = 1.2, 0.7, 0.74, 0.034
grieta = [(0.012 + 0.018 * math.sin(i * 1.7) + 0.011 * rnd(i, 3), -D / 2 + D * i / 22) for i in range(23)]
grieta = [(x + (0.006 if i % 2 else -0.006), y) for i, (x, y) in enumerate(grieta)]   # dientes de astilla
mitades = []
for lado in (-1, 1):
    bm = bmesh.new()
    borde = [(x + lado * 0.002, y) for x, y in grieta]
    if lado < 0: pts = [(-W / 2, -D / 2)] + borde + [(-W / 2, D / 2)]
    else: pts = [(W / 2, D / 2)] + borde[::-1] + [(W / 2, -D / 2)]
    if lado > 0: pts = pts[::-1]   # siempre en sentido antihorario
    prisma(bm, pts, H - GR, H, lambda c: 1 if abs(c.x) < 0.06 else 2)
    for py in (-D / 2 + 0.06, D / 2 - 0.06):
        n0 = len(bm.faces)
        caja_bm(bm, (lado * (W / 2 - 0.06), py, (H - GR) / 2), (0.045, 0.045, H - GR))
        for fa in list(bm.faces)[n0:]: fa.material_index = 3
    o = malla(f'mitad{"I" if lado < 0 else "D"}', bm, [M_TABLA, M_ASTILLA, M_TABLA, M_PATA])
    for p in o.data.polygons: p.use_smooth = False
    bv = o.modifiers.new('bisel', 'BEVEL'); bv.width = 0.002; bv.segments = 2; bv.limit_method = 'ANGLE'
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.origin_set(type='ORIGIN_CENTER_OF_MASS', center='MEDIAN'); o.select_set(False)
    fisica(o, masa=7.0, forma='MESH', friccion=0.9, rebote=0.05, margen=0.0005)
    o.rigid_body.kinematic = True   # se mueve con su mecánica (abajo); lo de encima choca con ella
    mitades.append(o)

# Cómo cae cada mitad: el borde roto (E) baja por el centro mientras las patas resbalan hacia fuera por el suelo; cae
# como en caída libre (con el empujón del puño), toca el suelo, rebota dos veces y se queda. Un grado de libertad: el
# giro θ, con la altura de E = (H-GR)·cosθ − ancho·sinθ (pie en el suelo).
ANCHO_PIE = W / 2 - 0.06 + 0.0225


def altura_borde(g, v0, a, r1, r2):
    """Altura del borde roto g segundos después del golpe: caída con v0 y a; luego dos rebotes de altura r1 y r2."""
    h0 = H - GR
    if g <= 0: return h0
    t1 = (-v0 + math.sqrt(v0 * v0 + 2 * a * h0)) / a
    if g < t1: return h0 - v0 * g - a * g * g / 2
    for r in (r1, r2):
        d = 2 * math.sqrt(2 * r / 9.81)
        if g < t1 + d: u = g - t1; return max(0.0, 4 * r * u / d * (1 - u / d))
        t1 += d
    return 0.0


def giro_de(h):
    lo, hi = 0.0, math.atan2(H - GR, ANCHO_PIE)
    for _ in range(40):
        m_ = (lo + hi) / 2
        if (H - GR) * math.cos(m_) - ANCHO_PIE * math.sin(m_) > h: lo = m_
        else: hi = m_
    return (lo + hi) / 2


for o, lado, v0, r1, tor in ((mitades[0], -1, 1.6, 0.045, 0.025), (mitades[1], 1, 1.9, 0.03, -0.03)):
    M0 = o.matrix_world.copy()
    E0 = Vector((lado * 0.002, 0.0, H - GR))
    for f in range(1, F(FIN) + 1):
        g = (f - 1) / C.FPS - PG
        th = giro_de(altura_borde(g, v0, 8.8, r1, r1 * 0.25))
        h = altura_borde(g, v0, 8.8, r1, r1 * 0.25)
        k = th / giro_de(0.0)
        Et = Vector((lado * (0.002 + 0.012 * k), 0.006 * k * lado, h))
        R = Matrix.Rotation(-lado * th, 4, 'Y') @ Matrix.Rotation(tor * k, 4, 'X')
        o.matrix_world = Matrix.Translation(Et) @ R @ Matrix.Translation(-E0) @ M0
        o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_euler', frame=f)
    o.rigid_body.keyframe_insert('kinematic', frame=1)
    for fc in C._curvas(o.animation_data.action):
        for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'

# el tablero entero hasta el golpe (las mitades dejan ver la raya de la grieta): tapa las dos y desaparece en el impacto
entero = caja('tablero-entero', (0, 0, H - GR / 2 + 0.0004), (W + 0.001, D + 0.001, GR + 0.0016), M_TABLA)
entero.hide_render = False; entero.keyframe_insert('hide_render', frame=FG - 1)
entero.hide_render = True; entero.keyframe_insert('hide_render', frame=FG)

# ── Lo que hay encima (se suelta en el golpe con un salto) ──
def hoja(nombre, imagen, w, h, pos, rz, grueso=0.0012):
    bpy.ops.mesh.primitive_plane_add(location=pos, rotation=(0, 0, math.radians(rz)))
    o = bpy.context.object; o.name = nombre
    o.scale = (w / 2, h / 2, 1); bpy.ops.object.transform_apply(scale=True)
    so = o.modifiers.new('grueso', 'SOLIDIFY'); so.thickness = grueso; so.offset = 0
    bpy.ops.object.modifier_apply(modifier='grueso')
    o.data.materials.append(papel(nombre, imagen))
    o.select_set(False)
    return o


arriba = H + 0.0019
objetos = []
p303 = hoja('303', '303.png', 0.27, 0.374, (-0.02, -0.03, arriba), -7)
fisica(p303, masa=0.006, forma='BOX', friccion=0.5, rebote=0.05, margen=0.0004, amort=(0.6, 0.6))
objetos.append((p303, (-0.15, -0.9, 1.5), (1.5, -2.5, 0.8)))
for i in range(7):
    x, y = 0.30 + (i % 3) * 0.04 + rnd(i, 1) * 0.02, -0.16 + i * 0.05
    t = hoja(f'ticket{i}', f'ticket{i}.png', 0.08, 0.17, (x, y, arriba + 0.0014 * (i + 1)), rnd(i, 2) * 35)
    fisica(t, masa=0.002, forma='BOX', friccion=0.5, rebote=0.1, margen=0.0004, amort=(0.75, 0.6))
    objetos.append((t, (rnd(i, 4) * 0.7, -0.9 + rnd(i, 5) * 0.35, 1.6 + rnd(i, 6) * 0.4), (rnd(i, 7) * 9, rnd(i, 8) * 9, rnd(i, 9) * 6)))
posit = hoja('posit', 'posit.png', 0.085, 0.085, (-0.33, 0.2, arriba), 8, 0.0008)
fisica(posit, masa=0.001, forma='BOX', friccion=0.5, margen=0.0003, amort=(0.85, 0.7))
objetos.append((posit, (-0.3, -0.6, 1.5), (4, -6, 3)))

# calculadora: cuerpo, pantalla y teclas en una pieza
bm = bmesh.new()
caja_bm(bm, (0, 0, 0.009), (0.09, 0.15, 0.018))
for fa in bm.faces: fa.material_index = 0
for r_ in range(5):
    for c_ in range(4):
        n0 = len(bm.faces)
        caja_bm(bm, (-0.03 + c_ * 0.02, -0.06 + r_ * 0.02, 0.0195), (0.014, 0.013, 0.004))
        for fa in list(bm.faces)[n0:]: fa.material_index = 1
calc = malla('calculadora', bm, [liso('calc', '#2B313B', 0.45), liso('tecla', '#4A525F', 0.4)])
calc.location, calc.rotation_euler = (-0.36, -0.14, H), (0, 0, math.radians(12))
pant = C.plano('pantalla', (0, 0.048, 0.0185), 0.07, 0.024, None, rot=(0, 0, 0))
pant.data.materials.clear(); pant.data.materials.append(papel('pantalla', 'pantalla.png')); pant.parent = calc
fisica(calc, masa=0.15, friccion=0.6, rebote=0.2)
objetos.append((calc, (-0.35, -0.5, 1.2), (3, 2, 5)))

# taza con café y boli
bpy.ops.mesh.primitive_cylinder_add(radius=0.042, depth=0.095, location=(0.36, 0.2, H + 0.0475), vertices=40)
taza = bpy.context.object; taza.name = 'taza'
taza.data.materials.append(liso('ceramica', '#F4F6F8', 0.15))
bpy.ops.mesh.primitive_torus_add(major_radius=0.026, minor_radius=0.007, location=(0.402, 0.2, H + 0.05), rotation=(math.pi / 2, 0, 0))
asa = bpy.context.object; asa.data.materials.append(taza.data.materials[0])
bpy.ops.mesh.primitive_cylinder_add(radius=0.037, depth=0.002, location=(0.36, 0.2, H + 0.085), vertices=40)
cafe = bpy.context.object; cafe.data.materials.append(liso('cafe', '#2A1A10', 0.08))
for o in (asa, cafe): o.select_set(True)
bpy.context.view_layer.objects.active = taza; taza.select_set(True); bpy.ops.object.join()
bpy.ops.object.origin_set(type='ORIGIN_CENTER_OF_MASS', center='MEDIAN'); taza.select_set(False)
for p in taza.data.polygons: p.use_smooth = True
fisica(taza, masa=0.3, friccion=0.5, rebote=0.25)
objetos.append((taza, (0.3, -0.45, 1.1), (2, -3, 1)))
bpy.ops.mesh.primitive_cylinder_add(radius=0.0055, depth=0.14, location=(-0.17, 0.22, H + 0.0056), rotation=(0, math.pi / 2, math.radians(25)), vertices=16)
boli = bpy.context.object; boli.name = 'boli'; boli.data.materials.append(liso('boli', '#2F7FE0', 0.3))
boli.select_set(False)
fisica(boli, masa=0.01, friccion=0.4, rebote=0.3)
objetos.append((boli, (-0.2, -0.5, 1.3), (6, 14, 2)))
for o, v, g in objetos: suelta(o, PG, v, g)

# astillas: trozos de madera que salen de la grieta (solo chocan con el suelo)
for i in range(46):
    gr = i < 8
    x, y = grieta[min(22, max(0, 10 + int(rnd(i, 10) * 7)))]
    tam = (0.06 + 0.05 * abs(rnd(i, 11)), 0.012 + 0.01 * abs(rnd(i, 12)), 0.01) if gr else (0.018 + 0.03 * abs(rnd(i, 11)), 0.004 + 0.005 * abs(rnd(i, 12)), 0.003)
    a = caja(f'astilla{i}', (x, y, H - 0.012), tam, M_ASTILLA)
    a.rotation_euler = (rnd(i, 13), rnd(i, 14), rnd(i, 15) * 3)
    fisica(a, masa=0.02 if gr else 0.004, forma='BOX', friccion=0.7, rebote=0.2, margen=0.0005, capas=(1,), amort=(0.1, 0.1))
    ang = rnd(i, 16) * math.pi
    v = (1.1 if gr else 1.8) * (0.5 + abs(rnd(i, 17)))
    suelta(a, PG, (math.cos(ang) * v * 0.8, math.sin(ang) * v * 0.5 - 0.2, (1.4 if gr else 2.2) + abs(rnd(i, 18)) * 1.6), (rnd(i, 19) * 25, rnd(i, 20) * 25, rnd(i, 21) * 25))
    a.hide_render = True; a.keyframe_insert('hide_render', frame=FG - 1)
    a.hide_render = False; a.keyframe_insert('hide_render', frame=FG)

# ── El brazo: sudadera marino, muñeca y puño cerrado (nudillos, cuatro dedos doblados y el pulgar por delante) ──
# Ejes locales: -Z, hacia donde pega; +Y, el dorso de la mano; +X, del meñique al índice. El origen, en la cara de los nudillos.
M_PIEL, M_TELA = piel(), tela()
brazo = bpy.data.objects.new('brazo', None); s.collection.objects.link(brazo)


def pieza(o, mat):
    o.data.materials.clear(); o.data.materials.append(mat)
    for p in getattr(o.data, 'polygons', []): p.use_smooth = True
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


# dorso y palma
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
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = manga; manga.select_set(True)
bpy.ops.object.convert(target='MESH'); manga = bpy.context.object; manga.select_set(False)
for p in manga.data.polygons: p.use_smooth = True
dsp = manga.modifiers.new('arrugas', 'DISPLACE')
tx = bpy.data.textures.new('arrugas', 'CLOUDS'); tx.noise_scale = 0.05; dsp.texture = tx; dsp.strength = 0.012; dsp.texture_coords = 'OBJECT'
tubo('puno', [(0, 0.005, 0.145), (0, 0.006, 0.17)], [0.046, 0.046], M_TELA)

# el puñetazo: desde detrás de la cámara (hombro derecho) al centro de la mesa
IMP = Vector((0.0, -0.03, H + 0.004))
HOMBRO = Vector((0.95, -0.45, 1.55))
d = (IMP - HOMBRO).normalized()
z = -d
y = (Vector((0.3, 0.2, 1.0)) - Vector((0.3, 0.2, 1.0)).dot(z) * z).normalized()
x = y.cross(z)
giro = Matrix((x, y, z)).transposed().to_euler()
brazo.rotation_euler = giro
recorrido = [(0.0, -1.6), (0.15, -1.55), (0.3, -0.75), (0.4, -0.24), (PG, 0.0), (PG + 0.06, 0.1), (0.58, 0.15), (0.68, 0.1), (1.0, -1.6), (FIN, -1.6)]
for t, k in recorrido:
    brazo.location = IMP + d * k
    brazo.keyframe_insert('location', frame=F(t))
for fc in C._curvas(brazo.animation_data.action):
    for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
for fc in C._curvas(brazo.animation_data.action):
    for kp in fc.keyframe_points:
        if kp.co.x > F(PG + 0.1): kp.interpolation = 'BEZIER'
# el puño choca: una caja cinemática con la forma del puño, invisible, que empuja la mesa al hundirse
bpy.ops.mesh.primitive_cube_add(location=(0, -0.012, 0.03))
choque = bpy.context.object; choque.name = 'choque-puno'; choque.scale = (0.04, 0.03, 0.032)
bpy.ops.object.transform_apply(scale=True)
choque.parent = brazo; choque.hide_render = True; choque.display_type = 'WIRE'
fisica(choque, masa=5.0, forma='BOX', capas=(0,))
choque.rigid_body.kinematic = True
choque.select_set(False)
s.frame_set(1)

# ── Cámara: de pie delante de la mesa, a mano; en el golpe da un respingo y luego baja despacio hacia los restos ──
cam, foco = C.camara(lente=30, apertura=5.6)
pasos = [(0.0, (0.0, -1.72, 1.72), (0.0, 0.0, 0.58)), (PG, (0.0, -1.66, 1.68), (0.0, 0.0, 0.58)),
         (PG + 0.25, (0.02, -1.76, 1.76), (0.0, -0.05, 0.45)), (2.2, (0.0, -1.75, 1.7), (0.0, -0.15, 0.3)),
         (5.0, (-0.08, -1.55, 1.45), (0.0, -0.3, 0.15)), (8.0, (0.06, -1.5, 1.32), (0.0, -0.35, 0.1)), (FIN, (0.1, -1.45, 1.25), (0.0, -0.4, 0.08))]
C.recorrido(cam, foco, pasos)
# temblor de cámara al hombro y el golpe (se suma con un vacío padre)
apoyo = bpy.data.objects.new('apoyo', None); s.collection.objects.link(apoyo)
cam.parent = apoyo
for f in range(1, F(FIN) + 1):
    t = (f - 1) / C.FPS
    g = t - PG
    sac = math.exp(-g * 6.0) if g > 0 else 0.0
    apoyo.location = (0.004 * math.sin(t * 2.1) + 0.03 * sac * math.sin(t * 83), 0.0, 0.003 * math.cos(t * 1.7) + 0.025 * sac * math.cos(t * 71))
    apoyo.rotation_euler = (0.012 * sac * math.sin(t * 61), 0.02 * sac * math.sin(t * 57), 0.0)
    apoyo.keyframe_insert('location', frame=f); apoyo.keyframe_insert('rotation_euler', frame=f)
# después de FIN no se ve: la cámara no recorta nada (fotogramas en negro y rápidos)
cam.data.clip_end = 100.0; cam.data.keyframe_insert('clip_end', frame=F(FIN))
cam.data.clip_end = 0.0011; cam.data.clip_start = 0.001; cam.data.keyframe_insert('clip_end', frame=F(FIN) + 1)

# la física, calculada ya (así las fotos sueltas de --foto salen bien)
for f in range(1, F(FIN) + 1): s.frame_set(f)
s.frame_set(1)
