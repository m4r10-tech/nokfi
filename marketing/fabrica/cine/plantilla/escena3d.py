"""Plantilla de escena 3D (vídeo cinematográfico): copiar a videos/<paso>/<id>/escena3d.py y reescribirla.

Una habitación de noche con el «núcleo» de la IA de Nokfi en la mesa y una pantalla por apartado del negocio, cada una
con su grabación real de la app; los cables se dibujan del núcleo a cada pantalla y por ellos viajan los datos (pulsos
verdes): las automatizaciones trabajando. La cámara entra despacio y acaba cerca del núcleo.
La renderiza fabrica/cine/render.py (desde fabrica/montar/sin-voz.mjs): aquí solo se monta la escena, sin render.
Tiempos en segundos del vídeo; C.TOTAL es la duración del vídeo (la del guion o la de la voz).
"""
import math

import cine as C

C.preparar()   # 1080×1920, 30 fps, AgX, desenfoque de movimiento, niebla suave
T = C.TOTAL

# ── La habitación: suelo oscuro que refleja, pared del fondo, techo y una tira de luz ──
C.caja('suelo', (0, 0, -0.05), (16, 16, 0.1), C.material('suelo', 'noche', rugosidad=0.18, metal=0.2))
C.caja('fondo', (0, 6, 2.5), (16, 0.2, 6), C.material('pared', 'marino', rugosidad=0.7))
C.caja('techo', (0, 0, 4.4), (16, 16, 0.1), C.material('techo', 'noche', rugosidad=0.9))
C.caja('tira', (0, 2, 4.33), (6, 0.06, 0.04), C.brillo('tira', 'cielo', 20))

# ── La mesa y el núcleo de la IA: cubo oscuro con las aristas encendidas, girando despacio ──
C.caja('mesa', (0, 0, 0.72), (2.2, 1.0, 0.06), C.material('mesa', 'marino', rugosidad=0.3, metal=0.6), bisel=0.02)
C.caja('pata', (0, 0, 0.36), (0.12, 0.6, 0.72), C.material('pata', 'noche', metal=0.8, rugosidad=0.3))
nucleo = C.caja('nucleo', (0, 0, 1.05), (0.42, 0.42, 0.42), C.material('nucleo', 'noche', rugosidad=0.15, metal=0.9), bisel=0.01)
C.aristas(nucleo, 'cielo', 0.008, 14)
C.anima(nucleo, 'rotation_euler', [(0, (0, 0, 0)), (T, (0, 0, math.pi * T / 14))], interp='LINEAR')
C.luz('luz-nucleo', (0, 0, 1.6), 'azul', 60, tipo='POINT')

# ── Los apartados en semicírculo: (nombre, grabación de biblioteca/grabaciones/, segundo en que se enciende) ──
apartados = [('cobros', 'app-general/oscuro/cobros', 1.0), ('calendario', 'app-general/oscuro/cal', 1.9),
             ('agentes', 'agentes/oscuro/agentes', 2.8), ('impuestos', 'desarrolladores/iva', 3.7),
             ('webhooks', 'automatizaciones/eventos-webhook', 4.6)]
R = 3.4
for i, (n, video, entra) in enumerate(apartados):
    ang = math.radians(-60 + i * 30)
    x, y = R * math.sin(ang), R * math.cos(ang)
    C.pantalla(n, video, (x, y, 1.9), rot_z=-ang, alto=1.9, entra=entra, fuerza=3.0)
    cable = C.tubo(f'cable-{n}', [(0, 0, 1.05), (x * 0.5, y * 0.5, 0.25), (x * 0.93, y * 0.93, 0.25), (x * 0.97, y * 0.97, 0.95)],
                   0.012, C.brillo(f'cable-{n}', 'claro', 12))
    C.crece(cable, entra - 0.4, entra + 0.4)
    t = entra + 1.0
    while t < T - 1:   # un dato cada 2,7 s por cada cable
        C.pulso(f'p-{n}-{t:.1f}', cable, t, 0.9)
        t += 2.7

# ── Luces: cenital fría y contraluz azul ──
C.luz('cenital', (0, 0, 4.2), 'cielo', 260, tam=4, mira=(0, 0, 0))
C.luz('contra', (0, 5.5, 3.5), 'azul', 400, tam=3, mira=(0, 0, 1))

# ── Cámara: entra desde la puerta, gira hacia las pantallas y acaba junto al núcleo (inercia de cámara real) ──
cam, foco = C.camara(lente=28, apertura=2.2)
C.recorrido(cam, foco, [(0, (0, -6.5, 1.1), (0, 0, 1.0)),
                        (T * 0.35, (1.2, -4.2, 1.5), (0, 1, 1.4)),
                        (T * 0.7, (-1.8, -2.6, 1.7), (0.5, 2.5, 1.8)),
                        (T, (-0.4, -1.6, 1.3), (0, 0, 1.05))])
