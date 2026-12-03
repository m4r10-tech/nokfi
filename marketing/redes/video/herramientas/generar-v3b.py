"""Guiones v3 de los pilotos del lote 6 que faltaban (x025, x027, x029, x030, x032), con los modelos M1, M2, M4 y M5."""
import json, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../guiones'))
def F(ini, color, trans=None, **k): return dict(tipo='fondo', ini=ini, color=color, trans=trans, queda=True, **({'entra': 'nada'} if not trans else {}), **k)
def T(txt, ini, y, tam=80, fin=None, **k): return dict(tipo='ficha', txt=txt, ini=ini, y=y, tam=tam, fin=fin, **k)
def I(icono, ini, x, y, tam, fin, **k): return dict(tipo='icono', icono=icono, ini=ini, x=x, y=y, tam=tam, fin=fin, **k)
def O(ini, x=540, y=760, **k): return dict(tipo='onda', ini=ini, x=x, y=y, **k)
def P(ini, x=540, y=760, **k): return dict(tipo='particulas', ini=ini, x=x, y=y, **k)
def golpe(*a): return [dict(en=x, tipo='golpe', fuerza=.06) for x in a]
def guarda(base, modelo, els, cam, linea, pie='Prueba 14 días gratis', **k):
    g = json.load(open(f'{base}.json')); g.pop('estiloSubs', None)
    g.update(piezas='v3', carpeta=f'{base}-v3', elementos=els, camara=cam, modelo=modelo, subsY=290, volMusica=.1, acento='#2F7FE0', cierre=dict(linea=linea, pie=pie), **k)
    json.dump(g, open(f'{base}-v3.json', 'w'), ensure_ascii=False, indent=1)

def pal(ini, x, pose, fin, quien, **k): return dict(tipo='palito', ini=ini, x=x, y=1400, alto=560, poses=pose if isinstance(pose, list) else [dict(en=ini, pose=pose)], fin=fin, **(dict(complementos=['gorra'], ropa='#2F7FE0', semilla=1) if quien == 'tu' else dict(complementos=['corbata', 'pelo'], ropa='#8A98AB', semilla=2, mira=-1)), **k)
def N(txt, ini, x, y, tam, fin, **k): return dict(tipo='nota', txt=txt, ini=ini, x=x, y=y, tam=tam, fin=fin, **k)
def B(txt, ini, fin, **k): return dict(tipo='bocadillo', txt=txt, ini=ini, fin=fin, **{**dict(x=650, y=600, w=600, h=200, cola=[770, 815], tam=62), **k})
suelo = 'linear-gradient(#FBFCFE 0px,#F3F6FA 1300px,#DCE4EE 1385px,#B7C4D4 1440px,#8A98AB 1700px,#5C6A7E 1920px)'

CAJA = dict(x=150, y=640, w=780, h=840, r=26, marco='#FFFFFF', giro=0)
# ── M4 · la pantalla del móvil ──
CAL = dict(app='Calendario')
DIC = dict(mes='Diciembre 2026', primero=1, dias=31, alto=480)
guarda('x025-cuidado-facturas-sin-cobrar', 'M4', [
  F(0, 'negro', patron='luces'), F('2', 'marino', 'circulo', patron='rejilla'), F('4', 'azul', 'barrido', patron='rayos'), F('6', 'marino', 'circulo', patron='luces'), F('7', 'negro', 'barrido', patron='rejilla'), F('8', 'azul', 'circulo', patron='rayos'),
  O('2/iva', y=1000), O('5/vencida', y=1000),
  dict(tipo='movil', ini=0, x=130, y=440, w=820, h=1640, fin='8', fecha='jueves, 31 de diciembre', yCal=330, yNotis=830, vibra=[.3, '1/facturas', '2/iva', '3/criterio', '5/vencida', '6/cuenta'], cal=dict(**DIC, marcas=[dict(dia=31, en=.35)]),
    estados=[dict(en='4', fecha='viernes, 4 de diciembre', app=True), dict(en='6', fecha='jueves, 31 de diciembre', cal=dict(**DIC, marcas=[dict(dia=31, en='6')]))],
    notis=[dict(en='1/cierras', titulo='Cierre del trimestre', txt='Quedan facturas **sin cobrar**', quita='2', **CAL), dict(en='2/iva', titulo='El IVA: se declara', txt='Aunque **no te hayan pagado**', quita='3/criterio', **CAL), dict(en='3/criterio', titulo='La excepción', txt='El **criterio de caja**', quita='4', **CAL), dict(en='6/iva', titulo='Factura sin cobrar', txt='Su IVA **ya cuenta**', quita='7', **CAL), dict(en='7/avisa', app='Correo', titulo='Nokfi te avisa', txt='Grúas Ramírez: **vencida**', quita='7/recordatorio'), dict(en='7/recordatorio', app='Correo', titulo='Recordatorio', txt='Para el cliente, **por ti**')]),
  dict(tipo='app', clip='cobros', ini='4', desde='lista', foco=[.45, .66], zoom=1.15, id='cob', caja=dict(x=164, y=648, w=752, h=692, r=0), fin='6'),
  T('**4.948,90 €** por cobrar', '4/5', 1400, 60, '5', tono='blanca', anim='golpe'),
  dict(tipo='marco', sobre='cob', rect=[85, 1168, 690, 200], ini='5/gruas', fin='6'), dict(tipo='marco', sobre='cob', rect=[104, 1318, 348, 48], ini='5/vencida', fin='5/gruas'), T('**1.161,60 €** vencidos', '5/vencida', 1400, 72, '6', tono='blanca', anim='golpe'),
  T('¿Cobra a **90 días**?', '8', 490, 92, '8$+0.4', tono='blanca', anim='golpe', w=980), I('avion', '8', 540, 900, 400, '8$+0.4', vuela=dict(en='8/90', hasta=[1320, 700], escala=.6, dur=1.0, arco=0)),
], golpe('2/iva', '4/5', '5/vencida', '6/cuenta'), 'Quién te debe,\n**antes de que venza**', tema='oscuro')

# ── M1 · explicador con mascota ──
R = dict(x=760, w=520)
guarda('x027-la-cuota-no-es-igual-para-todos', 'M1', [
  F(0, 'azul', patron='rayos'), T('«La **misma** cuota<br>para todos»', .15, 490, 96, '2', tono='blanca', anim='golpe', w=980), *[I('maletin', f'1/misma+{i * .12:.2f}', 220 + i * 320, 880, 230, '2', color='cielo') for i in range(3)],
  F('2', 'negro', 'circulo', patron='rayos'), T('DESFASADO', '2', 520, 140, '3', tono='azul', anim='golpe'), I('cruz', '2/desfasado+0.25', 540, 840, 240, '3', flota=False), O('2', y=640, color='#8CC5FF'),
  F('3', 'hielo', 'barrido', patron='rejilla'), T('Desde **2023**', '3', 480, 104, '4', tono='marino', anim='izq'), T('por **tramos**', '3/tramos', 660, 104, '4', tono='azul', color2='#fff', anim='golpe'), *[T(str(i + 1), f'3/paga+{i * .12:.2f}', 1000 - i * 60, 84, '4', x=560 + i * 160, tono='marino', anim='sube') for i in range(3)],
  F('4', 'marino', 'circulo', patron='luces'), T('Lo que ganas de verdad', '4', 470, 72, '5', tono='blanca', anim='sube', w=980), T('Ingresos', '4/ingresos', 680, 72, '5', x=250, tono='blanca', anim='izq'), T('−', '4/menos', 680, 72, '5', tono='azul', anim='golpe'), T('gastos', '4/gastos', 680, 72, '5', x=800, tono='blanca', anim='der'), I('hucha', '4/gastos', 790, 1120, 300, '5'),
  F('5', 'azul', 'barrido', patron='rayos'), T('', '5', 480, 190, '6', tono='blanca', sobre='Hay', cuenta=[1, 15], suf='', dura=.9, anim='golpe'), T('tramos', '5/tramos', 850, 92, '6', tono='marino', anim='sube'), P('5/15', y=640, n=30), T('mínima', '5/minima', 1080, 72, '6', tono='blanca', anim='der', x=810, w=440), T('máxima', '5/maxima', 1250, 84, '6', tono='marino', anim='der', x=850, w=420),
  F('6', 'gris', 'circulo', patron='luces'), dict(tipo='app', clip='cuota1200_200', ini='6', desde='calc', juega=5, foco=[.5, .48], zoom=1, id='q1', caja=dict(x=430, y=470, w=590, h=830, r=30, marco='#FFFFFF', giro=0), camaras=[dict(en='6/tramo', foco=[.5, .75], zoom=1.08)], fin='7'), T('Tramo **3 de 15**', '6/tramo', 1340, 72, '7', x=740, w=560, tono='marino', anim='golpe'),
  F('7', 'marino', 'barrido', patron='luces'), T('', '7', 490, 180, '8', tono='azul', sobre='Cuota al mes, unos', cuenta=[0, 268], dura=1.0, anim='golpe'), O('7/268', y=660, color='#8CC5FF'), P('7/268', y=760, clase='monedas', n=18), T('Ejemplo de la calculadora', '7', 850, 56, '8', tono='blanca', anim='sube'),
  F('8', 'hielo', 'circulo', patron='rejilla'), I('calendario', '8', 280, 680, 320, '9'), T('Al año siguiente', '8', 880, 56, '9', x=280, tono='marino'), T('→', '8/regulariza-0.3', 640, 110, '9', tono='marino'), I('grafico', '8/regulariza', 800, 680, 320, '9', color='azul'), T('se ajusta', '8/regulariza', 880, 56, '9', x=800, tono='marino'),
  F('9', 'azul', 'barrido', patron='rayos'), T('Mira **tu tramo**', '9', 490, 112, '10', tono='blanca', anim='golpe'), I('lupa', '9/tramo', 540, 820, 330, '10', color='cielo'), T('nokfi.app', '9/nokfi', 1180, 84, '10', tono='marino', **R),
  F('10', 'marino', 'circulo', patron='luces'), T('¿Paga sin saber<br>**por qué**?', '10/quien', 490, 96, '10$+0.4', tono='blanca', anim='golpe', w=980), I('avion', '10', 760, 980, 300, '10$+0.4', vuela=dict(en='10/por', hasta=[1320, 800], escala=.6, dur=.9)),
  dict(tipo='mascota', id='masc', ini=.1, x=275, y=1490, escala=1.0, poses=[dict(en=a, pose=b, **k) for a, b, k in ((.1, 'hola', {}), ('1/misma', 'duda', {}), ('2', 'sorpresa', {}), ('3', 'explica', {}), ('3/tramos', 'senala', {}), ('4', 'piensa', {}), ('4/ingresos', 'explica', {}), ('5', 'celebra', {}), ('5/minima', 'senala', {}), ('6', 'senala', dict(x=200, escala=.92)), ('7', 'sorpresa', dict(x=275, escala=1.0)), ('7/268', 'ok', {}), ('8', 'explica', {}), ('9', 'celebra', {}), ('9/nokfi', 'senala', {}), ('10', 'duda', {}), ('10/por', 'hola', {}))]),
], golpe('1/misma', '2', '3/tramos', '5/15', '7/268', '9/tramo') + [dict(en='2', tipo='temblor', fuerza=14)], 'Mira **tu tramo**', 'Calculadora gratis', tema='claro')

# ── M5 · dinero visualizado ──
IZQ, DER = dict(x=-182, y=182), dict(x=104, y=-104)
guarda('x029-el-mismo-trimestre-dos-formas', 'M5', [
  F(0, 'gris', patron='luces'), T('Mismo trimestre,<br>**dos formas**', .1, 450, 92, '2', tono='marino', anim='golpe', w=980),
  dict(tipo='mesa', id='m1', ini=0, fin='2', entra='nada', cx=540, cy=1150, zoom=1, pilas=[dict(**IZQ, n=0, cambios=[dict(en=0, n=30, dura=1.2)], semilla=1), dict(**DER, n=0, cambios=[dict(en='1/dos', n=30, dura=.7)], semilla=2)]),
  F('2', 'hielo', 'barrido', patron='rejilla'), T('Hoja de cálculo', '2', 450, 76, '3', tono='marino', anim='izq'),
  dict(tipo='papel', ini='2', fin='3', x=540, y=640, w=560, datos=dict(num='18 facturas', cli='apuntadas a mano', rotulo='MI HOJA', lineas=[['Transportes', '451,50'], ['Ruedas', '−231,00'], ['Particulares', '831,60']], yLin=230, total='???', yTot=372), pasos=[]),
  *[I('factura', f'2/18+{i * .13:.2f}', (170, 910)[i % 2], 780 + i // 2 * 230, 190, '3', color='azul') for i in range(6)],
  F('3', 'gris', 'circulo', patron='luces'), T('1 · El **IVA**', '3', 450, 84, '4', tono='marino', anim='sube'), T('+ cobrado', '3/cobraste', 1340, 68, '4', x=292, tono='marino', anim='sube'), T('− pagado', '3/pagaste', 1340, 68, '4', x=788, tono='azul', anim='sube'),
  dict(tipo='mesa', id='m2', ini='3', fin='4', cx=540, cy=1040, zoom=1, pilas=[dict(**IZQ, n=0, cambios=[dict(en='3', n=36, dura=1.0), dict(en='3/pagaste', n=24, dura=.7)], semilla=3), dict(**DER, n=0, cambios=[dict(en='3/restas', n=12, dura=.7)], semilla=4)]),
  F('4', 'marino', 'barrido', patron='luces'), T('2 · La **renta**', '4', 450, 84, '5', tono='blanca', anim='sube'), T('Ingresos − gastos', '4/ingresos', 600, 64, '5', tono='azul', anim='izq'), T('y el **20 %**', '4/20', 1390, 76, '5', x=788, tono='blanca', anim='golpe'),
  dict(tipo='mesa', id='m3', ini='4', fin='5', cx=540, cy=1090, zoom=1, pilas=[dict(**IZQ, n=0, cambios=[dict(en='4', n=26, dura=.8), dict(en='4/gastos', n=17, dura=.6)], semilla=5), dict(**DER, n=0, cambios=[dict(en='4/20', n=3.4, dura=.6)], semilla=6)]),
  F('5', 'azul', 'circulo', patron='rayos'), T('Nokfi: **abrir y mirar**', '5', 470, 72, '6', tono='blanca', anim='der', w=980), dict(tipo='app', clip='imp', ini='5', desde='a', foco=[.5, .62], zoom=1, id='n1', caja=CAJA, fin='6'),
  F('6', 'gris', 'barrido', patron='luces'), T('', '6/casi', 450, 120, '7', tono='marino', sobre='El mismo resultado', cuenta=[0, 4669.16], dec=2, dura=1.0, anim='golpe'), T('Hoja', '6', 1340, 72, '7', x=292, tono='marino'), T('Nokfi', '6', 1340, 72, '7', x=788, tono='azul'),
  dict(tipo='mesa', id='m4', ini='6', fin='7', cx=540, cy=1080, zoom=1, pilas=[dict(**IZQ, n=0, cambios=[dict(en='6', n=30, dura=1.0)], semilla=1), dict(**DER, n=0, cambios=[dict(en='6', n=30, dura=1.0)], semilla=2)]),
  F('7', 'azul', 'circulo', patron='rayos'), T('Se actualiza **solo**', '7', 470, 80, '8', tono='blanca', anim='sube'), dict(tipo='app', clip='libro', ini='7', desde='a', foco=[.5, .45], zoom=1, id='n2', caja=CAJA, fin='8'),
  F('8', 'marino', 'barrido', patron='luces'), T('¿Conoces a alguien<br>**con su hoja**?', '8', 470, 84, '8$+0.4', tono='blanca', anim='golpe', w=980), I('avion', '8', 540, 1000, 380, '8$+0.4', vuela=dict(en='8/hoja', hasta=[1320, 800], escala=.6, dur=1.0, arco=0)),
], golpe('1/dos', '3/pagaste', '4/20', '6/4'), 'Tu trimestre,\n**sin fórmulas**', tema='claro')

guarda('x030-como-calcular-el-130', 'M5', [
  F(0, 'gris', patron='luces'), T('Cómo calcular<br>**el 130**', .1, 450, 104, '2', tono='marino', anim='golpe'),
  dict(tipo='mesa', id='a0', ini=0, fin='2', cx=540, cy=1270, zoom=1.15, pilas=[dict(x=0, y=0, n=0, cambios=[dict(en=0, n=34, dura=1.2)], semilla=1)]),
  F('2', 'azul', 'barrido', patron='rayos'), F('3', 'gris', 'circulo', patron='luces'), F('4', 'marino', 'barrido', patron='luces'), F('5', 'gris', 'circulo', patron='luces'),
  T('1 · **Ingresos**', '2', 450, 92, '3', tono='blanca', anim='izq'), T('sin IVA', '2/sin', 1410, 80, '3', tono='marino', anim='golpe'),
  dict(tipo='mesa', id='a1', ini='2', fin='3', cx=540, cy=1130, zoom=1.1, pilas=[dict(x=0, y=0, n=0, cambios=[dict(en='2', n=35, dura=1.4)], semilla=1)]),
  T('2 · Menos **gastos**', '3', 450, 88, '4', tono='marino', anim='der'), T('Beneficio', '3/gastos', 1340, 68, '4', x=292, tono='marino'), T('Gastos', '3/gastos', 1340, 68, '4', x=788, tono='azul'),
  dict(tipo='mesa', id='a2', ini='3', fin='4', cx=540, cy=1050, zoom=1, pilas=[dict(**IZQ, n=35, cambios=[dict(en='3/gastos-0.1', n=22.6, dura=.8)], semilla=1), dict(**DER, n=0, cambios=[dict(en='3/gastos-0.1', n=12.4, dura=.8)], semilla=2)]),
  T('3 · El **20 %**', '4', 450, 96, '5', tono='blanca', anim='golpe'), T('Beneficio', '4', 1340, 68, '5', x=292, tono='blanca'), T('20 %', '4/20', 1340, 84, '5', x=788, tono='azul', anim='golpe'), O('4/20', x=788, y=1130, color='#8CC5FF', radio=.4),
  dict(tipo='mesa', id='a3', ini='4', fin='5', cx=540, cy=1050, zoom=1, pilas=[dict(**IZQ, n=22.6, cambios=[dict(en='4/20', n=18.1, dura=.7)], semilla=1), dict(**DER, n=0, cambios=[dict(en='4/20', n=4.5, dura=.7)], semilla=2)]),
  T('4 · Lo **ya pagado**', '5', 450, 88, '6', tono='marino', anim='izq'), T('− otros trimestres', '5/trimestres', 1310, 60, '6', tono='marino', anim='izq', w=900), T('− retenciones', '5/retenciones', 1430, 60, '6', tono='azul', anim='der', w=900),
  dict(tipo='mesa', id='a4', ini='5', fin='6', cx=540, cy=1000, zoom=1.2, pilas=[dict(x=0, y=0, n=14, cambios=[dict(en='5/trimestres', n=10, dura=.6), dict(en='5/retenciones', n=7, dura=.6)], semilla=2)]),
  F('6', 'marino', 'circulo', patron='luces'), T('', '6/11', 450, 100, '6/unos', tono='blanca', sobre='Beneficio de este taller', cuenta=[0, 11191], dura=1.0, anim='golpe'), T('', '6/unos', 450, 110, '7', tono='azul', sobre='A pagar, unos', cuenta=[0, 2238], dura=.9, anim='golpe'),
  dict(tipo='app', clip='imp', ini='6', desde='m130', foco=[.5, .335], zoom=1, id='m', caja=dict(x=150, y=740, w=780, h=740, r=26, marco='#FFFFFF', giro=0), fin='7'),
  F('7', 'negro', 'barrido', patron='rayos'), T('Desde **2027**', '7', 470, 92, '8', tono='blanca', anim='izq'), T('si facturas menos de<br>**250.000 €**', '7/facturas', 650, 68, '8', tono='marino', anim='sube', w=900), T('19 %', '7/19', 960, 220, '8', tono='azul', anim='golpe'), O('7/19', y=1080, color='#8CC5FF'), T('Pendiente de convalidar', '7/19', 1330, 56, '8', tono='blanca', anim='sube'),
  F('8', 'azul', 'circulo', patron='rayos'), T('Línea **por línea**', '8', 470, 84, '9', tono='blanca', anim='sube'), dict(tipo='app', clip='imp', ini='8', desde='m130', foco=[.5, .45], zoom=1, id='m8', caja=CAJA, fin='9'),
  F('9', 'marino', 'barrido', patron='luces'), T('Guárdalo', '9', 470, 130, '9$+0.4', tono='blanca', anim='golpe'), I('calendario', '9', 540, 960, 420, '9$+0.4', color='azul'), T('para tu próximo 130', '9/proximo', 1250, 72, '9$+0.4', tono='azul', anim='sube'),
], golpe('2/sin', '3/gastos', '4/20', '6/unos', '7/19'), 'Tu 130,\n**línea por línea**', tema='claro')

# ── M2 · historia dibujada a mano ──
guarda('x032-tres-cosas-antes-de-cerrar', 'M2', [
  F(0, suelo), pal(0, 270, [dict(en=0, pose='sorpresa'), dict(en='1/cerrar', pose='espera'), dict(en='1/tercera', pose='senala')], '2', 'tu', entra='izq', mira=1), dict(tipo='dibujo', dibujo='calendario', ini=.2, x=800, y=1220, tam=340, fin='2'), N('**3 cosas**', .1, 120, 540, 130, '2', giro=-3), N('antes de cerrar', '1/antes', 440, 730, 76, '2', giro=2), N('¡la 3.ª se olvida!', '1/tercera', 560, 880, 58, '2', giro=-2, tono='azul', w=480),
  pal('2', 250, [dict(en='2', pose='senala'), dict(en='2/tambien', pose='contento')], '3', 'tu', mira=1), N('1', '2', 80, 540, 130, '3', tono='azul'), N('todos tus gastos', '2/gastos', 230, 580, 88, '3', giro=-2), dict(tipo='dibujo', dibujo='papel', ini='2/apuntados', x=640, y=1010, tam=340, fin='3'), dict(tipo='dibujo', dibujo='cafe', ini='2/tickets', x=900, y=1260, tam=230, fin='3'), N('y los tickets', '2/tickets', 600, 730, 72, '3', giro=3, tono='azul'),
  pal('3', 250, [dict(en='3', pose='espera'), dict(en='3/hacienda', pose='triste')], '5', 'tu', mira=1), N('2', '3', 80, 540, 130, '5', tono='azul'), N('¿cuánto falta?', '3/falta', 230, 580, 92, '5', giro=-2), dict(tipo='dibujo', dibujo='bolsa', ini='3/apartar', x=780, y=1170, tam=400, fin='5'), N('casi **1.600 €**', '4/casi', 430, 760, 104, '5', giro=3), dict(tipo='trazo', forma='circulo', ini='4/euros', centro=[700, 820], rx=310, ry=95, fin='5'),
  pal('5', 250, [dict(en='5', pose='relax'), dict(en='5/cuenta', pose='sorpresa')], '6', 'tu', mira=1), N('3', '5', 80, 540, 130, '6', tono='azul'), N('lo de cada mes', '5/mes', 230, 580, 92, '6', giro=-2), *[dict(tipo='dibujo', dibujo='sobre', ini=f'5/pagas+{i * .3:.2f}', x=590 + i * 165, y=1000 + i * 165, tam=210, fin='6') for i in range(3)], N('sin darte cuenta', '5/sin', 480, 770, 72, '6', giro=3, tono='azul'),
  dict(tipo='app', clip='fugas', ini='6', desde='b', foco=[.5, .56], zoom=1, id='t3', caja=dict(x=110, y=700, w=860, h=600, r=18, marco='#FFFFFF', giro=0), fin='7'), dict(tipo='marco', sobre='t3', rect=[60, 975, 960, 170], ini='6/alquiler', fin='7'), N('el alquiler', '6/alquiler', 110, 520, 84, '7', giro=-2), N('1.149,50 € al mes', '6/mas', 290, 1350, 76, '7', giro=-2, tono='azul', w=700),
  pal('7', 260, 'sorpresa', '8', 'tu', mira=1), dict(tipo='dibujo', dibujo='bolsa', ini='7', x=770, y=1140, tam=470, fin='8'), N('**13.794 €**', '7/14', 330, 560, 128, '8', giro=-3), N('al año', '7/ano', 620, 760, 92, '8', giro=3, tono='azul'),
  pal('8', 280, 'relax', '9', 'tu', entra='izq'), dict(tipo='dibujo', dibujo='movil', ini='8', x=790, y=1140, tam=430, fin='9'), N('Nokfi los encuentra', '8', 130, 560, 84, '9', giro=-2, w=860), N('solo', '8/solo', 650, 730, 100, '9', giro=4, tono='azul'),
  pal('9', 260, [dict(en='9', pose='senala'), dict(en='9/diciembre', pose='contento')], '9$+0.5', 'tu', mira=1), dict(tipo='dibujo', dibujo='calendario', ini='9', x=780, y=1120, tam=420, fin='9$+0.5'), N('¡guárdalo!', '9', 130, 560, 120, '9$+0.5', giro=-3), N('31 de diciembre', '9/31', 470, 760, 76, '9$+0.5', giro=2, tono='azul'),
], golpe('1/tercera', '4/casi', '6/mas', '7/14'), 'Cierra el trimestre\n**sin sustos**', tema='claro')
print('ok')
