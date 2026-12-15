"""070 · La habitación de la IA: la sala de máquinas del negocio, con la IA de Nokfi en el centro.

Idea formal: estamos de pie en una sala redonda a oscuras. En el centro, el núcleo de la IA; alrededor, una pantalla
apagada por cada apartado del negocio. El núcleo se enciende y la cámara gira de pantalla en pantalla: cada una se
enciende cuando le toca (con su grabación real de la app), su cable se dibuja desde el núcleo y empiezan a viajar los
datos. Al final la cámara sube y se aleja: toda la sala encendida y trabajando a la vez.

Los tiempos son los de cada frase: los de la voz (voz/tiempos.json) si ya está, o "marcas" del guion si no.
"""
import json
import math
import os

import bpy

import cine as C

C.preparar(niebla=0.004, luz_fondo=0.05)
T = C.TOTAL


def marcas():
    """Inicio de cada frase en segundos del vídeo (9 frases)."""
    g = json.load(open(os.path.join(C.CARPETA, 'guion.json')))
    voz = os.path.join(C.CARPETA, 'voz', 'tiempos.json')
    if g.get('voz') and os.path.exists(voz):
        off = g.get('vozDesde', 0.3)
        return [a + off for a, _ in json.load(open(voz))['tiempos']]
    return g['marcas']


E = marcas()
FIN = E[8]   # «Tú pones las normas…»: plano general

# ── La sala: suelo que refleja, pared redonda con tiras de luz y aros en el suelo ──
C.caja('suelo', (0, 0, -0.05), (20, 20, 0.1), C.material('suelo', 'noche', rugosidad=0.12, metal=0.3))
bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=7.0, depth=6.0, location=(0, 0, 3.0))
pared = bpy.context.object
pared.name = 'pared'
pared.data.materials.append(C.material('pared', 'marino', rugosidad=0.8))
for i in range(24):   # tiras verticales de luz en la pared, como costillas de la sala
    a = math.radians(i * 15 + 7.5)
    C.caja(f'tira-{i}', (6.9 * math.sin(a), 6.9 * math.cos(a), 2.4), (0.03, 0.03, 4.0), C.brillo(f'tira-{i}', 'marca', 3.0))


def aro(nombre, radio, c, fuerza, z=0.003):
    bpy.ops.mesh.primitive_torus_add(major_radius=radio, minor_radius=0.008, major_segments=160, minor_segments=6, location=(0, 0, z))
    o = bpy.context.object
    o.name = nombre
    o.data.materials.append(C.brillo(nombre, c, fuerza))
    return o


aro('aro-1', 1.6, 'marca', 2.0)
aro('aro-2', 3.0, 'marca', 1.2)

# ── En el centro, el negocio: un portátil sobre una mesa redonda, cerrado al empezar. Con la frase 2 se abre y, encima,
#    se enciende la IA: una esfera de luz con dos aros que giran. Cada apartado sale disparado del portátil ──
bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=0.56, depth=0.78, location=(0, 0, 0.39))
ped = bpy.context.object
ped.name = 'mesa'
ped.data.materials.append(C.material('mesa', 'marino', rugosidad=0.25, metal=0.85))
aro('aro-mesa', 0.565, 'cielo', 6.0, z=0.78)
MESA = 0.78
pc = C.portatil('portatil', 'anuncio/pc-libro', (0, 0.04, MESA), ancho=0.92, desde=0.0, abre=(E[1] - 0.25, E[1] + 0.55))
OZ = 1.82   # altura del centro de la esfera, encima del portátil
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.1, segments=48, ring_count=24, location=(0, 0.1, OZ))
esfera = bpy.context.object
esfera.name = 'esfera'
mat_e = C.brillo('esfera', 'cielo', 2.0)
esfera.data.materials.append(mat_e)
fe = mat_e.node_tree.nodes['Emission'].inputs['Strength']
dormida = [(x * 0.5, 1.2 + 0.8 * (x % 2)) for x in range(int(E[1] / 0.5))]   # late cada segundo
C.anima(fe, 'default_value', dormida + [(E[1] - 0.05, 1.2), (E[1] + 0.2, 30), (E[1] + 1.2, 9), (FIN, 9), (FIN + 0.4, 18), (T, 12)])
aros = []
for k, (r, c, inc) in enumerate([(0.19, 'cielo', 70), (0.27, 'azul', -55)]):
    a = aro(f'aro-ia-{k}', r, c, 1.0, z=OZ)
    a.location.y = 0.1
    a.rotation_euler = (math.radians(inc), 0, 0)
    C.anima(a, 'rotation_euler', [(0, (math.radians(inc), 0, 0)), (T, (math.radians(inc), math.radians(40 * (k + 1)), math.pi * T / (6 + 3 * k)))], interp='LINEAR')
    fa = a.data.materials[0].node_tree.nodes['Emission'].inputs['Strength']
    C.anima(fa, 'default_value', [(E[1] - 0.05, 0.8), (E[1] + 0.3, 20), (E[1] + 1.2, 7), (T, 7)])
# el haz que une la IA con el portátil
haz = C.tubo('haz', [(0, 0.1, OZ - 0.11), (0, 0.1, MESA + 0.66)], 0.006, C.brillo('haz', 'cielo', 14))
C.crece(haz, E[1] + 0.1, E[1] + 0.6)
luz_n = C.luz('luz-nucleo', (0, 0.1, OZ), 'azul', 0, tipo='POINT')
luz_n.data.shadow_soft_size = 0.2
C.anima(luz_n.data, 'energy', [(0, 6), (E[1] - 0.05, 6), (E[1] + 0.3, 260), (E[1] + 1.2, 110), (FIN, 110), (FIN + 0.4, 180), (T, 140)])

# ── Los apartados: (nombre, grabación, frase en que se enciende, segundo de la grabación que se ve al encenderse) ──
apartados = [('libro', 'app-general/oscuro/libro', 2, 1.0), ('cobros', 'app-general/oscuro/cobros', 3, 8.2),
             ('impuestos', 'app-general/oscuro/imp', 4, 0.6), ('calendario', 'app-general/oscuro/cal', 5, 0.6),
             ('agentes', 'agentes/oscuro/agentes', 6, 0.4), ('automatizaciones', 'automatizaciones/eventos-webhook', 7, 4.5)]
R, ALTO_P, ZP = 4.2, 1.9, 1.75
pos = {}
for i, (n, video, f, r) in enumerate(apartados):
    ang = math.radians(-90 + i * 36)
    x, y = R * math.sin(ang), R * math.cos(ang)
    pos[n] = (ang, x, y)
    enc = E[f] + 0.35   # se enciende cuando la cámara llega
    img = bpy.data.images.load(os.path.join(C.GRABACIONES, video + '.mp4'), check_existing=True)
    img.source = 'MOVIE'
    dur = img.frame_duration / json.load(open(os.path.join(C.GRABACIONES, video + '.json')))['fps']   # segundos
    claro = n == 'automatizaciones'   # la grabación de webhooks es de tema claro: menos luz
    p = C.pantalla(n, video, (x, y, ZP), rot_z=-ang, alto=ALTO_P, desde=(r - enc) % dur, fuerza=0.55 if claro else 2.4)
    # sale disparada del portátil: pequeña y encendida, sube en arco y se coloca en su sitio
    vuelo = bpy.data.objects.new(f'vuelo-{n}', None)
    bpy.context.collection.objects.link(vuelo)
    vuelo.location = (x, y, ZP)
    for ob in (p, bpy.data.objects[f'{n}-marco']):
        ob.parent = vuelo
        ob.location = (ob.location[0] - x, ob.location[1] - y, ob.location[2] - ZP)
    sale, llega = enc - 0.95, enc - 0.05
    C.anima(vuelo, 'location', [(sale, (0, 0.05, MESA + 0.4)), (sale + 0.45, (x * 0.55, y * 0.55, ZP + 1.1)), (llega, (x, y, ZP))])
    C.anima(vuelo, 'scale', [(sale - 0.01, (0, 0, 0)), (sale + 0.02, (0.08, 0.08, 0.08)), (llega, (1, 1, 1))])
    # apagada (negra, con el marco apenas visible) hasta su frase
    s = p.data.materials[0].node_tree.nodes['Emission'].inputs['Strength']
    C.anima(s, 'default_value', [(sale, 0.0), (sale + 0.1, 1.6 if not claro else 0.5), (enc - 0.01, 1.6 if not claro else 0.5), (enc + 0.08, 3.2 if not claro else 1.2), (enc + 0.5, 0.55 if claro else 2.4)])
    mc = bpy.data.objects[f'{n}-marco'].data.materials[0].node_tree.nodes['Emission'].inputs
    C.anima(mc['Strength'], 'default_value', [(0, 0.9), (enc - 0.01, 0.9), (enc + 0.15, 9.0), (enc + 0.7, 3.0)])
    if n == 'agentes':   # pide permiso (ámbar) y, aprobado, se queda en verde
        C.anima(mc['Color'], 'default_value', [(enc - 0.01, C.color('azul')), (enc + 0.4, C.color('alerta')),
                                               (enc + 2.2, C.color('alerta')), (enc + 2.45, C.color('ok')), (T, C.color('ok'))])
    # el cable del núcleo a la pantalla, por el suelo
    cable = C.tubo(f'cable-{n}', [(x * 0.134, y * 0.134, 0.6), (x * 0.16, y * 0.16, 0.03), (x * 0.9, y * 0.9, 0.03), (x * 0.97, y * 0.97, ZP - ALTO_P / 2)],
                   0.014, C.brillo(f'cable-{n}', 'claro', 10))
    C.crece(cable, enc - 0.5, enc + 0.25)
    t = enc + 0.5
    while t < T - 0.8:   # un dato cada 1,6 s; en el plano general, el doble
        C.pulso(f'p-{n}-{t:.2f}', cable, t, 0.85, c='alerta' if (n == 'agentes' and t < enc + 2.2) else 'ok')
        t += 0.8 if t >= FIN else 1.6

# ── Automatizaciones: de su pantalla sale un cable que cruza la pared hacia fuera (los avisos a tus otras apps) ──
ang, x, y = pos['automatizaciones']
salida = C.tubo('cable-salida', [(x * 0.97, y * 0.97, 0.03), (x * 1.25, y * 1.25, 0.03), (x * 1.62, y * 1.62, 1.2), (x * 1.75, y * 1.75, 2.6)],
                0.014, C.brillo('cable-salida', 'cielo', 12))
C.crece(salida, E[7] + 0.6, E[7] + 1.4)
t = E[7] + 1.2
while t < T - 0.6:
    C.pulso(f'p-salida-{t:.2f}', salida, t, 0.7, c='cielo')
    t += 0.55

# ── Luces: cenital muy suave y contraluz azul; el resto lo ponen las pantallas y el núcleo ──
C.luz('cenital', (0, 0, 5.5), 'cielo', 120, tam=5, mira=(0, 0, 0))
C.luz('contra', (0, -6.0, 4.0), 'azul', 260, tam=4, mira=(0, 0, 1))

# ── Cámara: entra desde la puerta, se acerca al núcleo, gira de pantalla en pantalla y al final sube y se aleja ──
cam, foco = C.camara(lente=26, apertura=2.0)


def frente_a(n, d, lado):
    """Cámara a «d» m de la pantalla n, algo de lado (perspectiva) y un poco más baja; mira por encima del centro para
    que la pantalla quede en la mitad de abajo y arriba haya sitio para el titular."""
    ang, x, y = pos[n]
    a = ang + lado * 0.10
    r = R - d
    return (r * math.sin(a), r * math.cos(a), 1.55), (x, y, ZP + 0.55)


claves = [(0, (0.0, -5.0, 1.2), (0, 0, 1.3)),
          (E[1] - 0.2, (0.1, -3.9, 1.35), (0, 0, 1.15)),
          (E[2] - 0.4, (0.35, -1.85, 1.5), (0, 0.05, OZ - 0.35))]
for k, (n, _, f, _) in enumerate(apartados):
    lado = -1 if k % 2 else 1
    llega, sigue = frente_a(n, 2.75, lado), frente_a(n, 2.5, lado)
    claves.append((E[f] + 0.45, *llega))
    claves.append((E[f + 1] - 0.35, *sigue))
claves += [(FIN + 1.6, (0.0, -3.6, 3.2), (0, 1.4, 1.1)),
           (T, (0.0, -4.8, 3.9), (0, 1.5, 1.2))]
C.recorrido(cam, foco, claves)
