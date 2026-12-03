"""Guiones v3 de los cinco modelos (M1-M5): colores de Nokfi y zonas fijas para que nada se superponga.
Zonas (px): subtítulos 290-420 · título 470-700 · escena 700-1300 · pie 1300-1500. La mascota, abajo a la izquierda."""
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

# ── M5 · dinero visualizado ──
IZQ, DER = dict(x=-182, y=182), dict(x=104, y=-104)
guarda('x023-casi-4700-si-acabara-hoy', 'M5', [
  F(0, 'gris', patron='luces'),
  T('¿Cuánto pagaría hoy?', .42, 490, 76, '1/euros', tono='marino', anim='golpe'),
  T('', '1/euros', 480, 120, '1/es', tono='marino', cuenta=[0, 4669], dura=1.0, anim='golpe'),
  T('**≈ 4.669 €**', '1/es', 480, 104, '2', tono='marino', sobre='Si el trimestre acabara hoy'),
  O('1/euros', y=900, color='#1456A2'), P('1/euros', y=900, clase='monedas', n=16),
  dict(tipo='mesa', id='mesa1', ini=0, fin='5', cx=452, cy=1120, zoom=1.3, camaras=[dict(en='2', zoom=1, cx=540, cy=1010)], pilas=[
    dict(x=0, y=0, n=1, cae=0, cambios=[dict(en='1/4', n=47, dura=1.5), dict(en='2', n=24, dura=.7)], mueve=[dict(en='2', **IZQ)], semilla=1),
    dict(x=0, y=0, n=0, cambios=[dict(en='2', n=22, dura=.7)], mueve=[dict(en='2', **DER)], semilla=2)]),
  T('Se reparte en **dos impuestos**', '2', 500, 56, '3', tono='blanca', anim='sube'),
  T('IVA', '2/iva', 1320, 84, '3', x=292, tono='marino'), T('Renta', '2/pago', 1320, 84, '4', x=788, tono='marino'),
  T('Modelo **303**', '3', 500, 84, '4', tono='azul', anim='izq', color2='#fff'), O('3/430', x=292, y=1110, color='#1456A2'),
  T('', '3', 1300, 92, '5', x=292, tono='marino', sobre='IVA', cuenta=[0, 2430], anim='golpe'),
  T('Modelo **130**', '4', 500, 84, '5', tono='azul', anim='der', color2='#fff'),
  T('', '4', 1300, 92, '5', x=788, tono='marino', sobre='Renta', cuenta=[0, 2238], anim='golpe'),
  F('5', 'marino', 'circulo', patron='luces', desde=[540, 1100]),
  dict(tipo='mesa', id='mesa2', ini='5', fin='7', cx=540, cy=1010, zoom=1, pilas=[
    dict(**IZQ, n=0, cambios=[dict(en='5', n=31, dura=1.2)], semilla=3), dict(**DER, n=15.7, fantasma=True, de='6')]),
  T('Ya tiene **apartado**', '5', 490, 78, '6', tono='blanca', anim='izq'), T('', '5', 1300, 92, '7', x=292, tono='blanca', sobre='Apartado', cuenta=[0, 3100]),
  T('Lo que le **falta**', '6', 490, 78, '7', tono='blanca', anim='der'), T('', '6/falta', 1300, 92, '7', x=788, tono='azul', sobre='Falta', cuenta=[0, 1569], anim='golpe'), O('6/casi', x=788, y=1080, color='#8CC5FF'),
  F('7', 'azul', 'barrido', patron='rayos'),
  T('Con tus facturas, **solo**', '7', 470, 70, '8', tono='blanca', anim='sube'),
  *[I('factura', f'7+{.5 + i * .35:.2f}', (-120, 1200, -120, 1200)[i], 700 + i * 220, 190, '8', anim='nada', flota=False, vuela=dict(en=f'7+{.6 + i * .35:.2f}', hasta=[540, 1060], escala=.25, dur=.7, desaparece=True, gira=40)) for i in range(4)],
  dict(tipo='app', clip='imp', ini='7', desde='a', foco=[.5, .62], zoom=1, caja=dict(x=170, y=640, w=740, h=840, r=34, marco='#FFFFFF', giro=0), fin='8'),
  F('8', 'gris', 'circulo', patron='luces'),
  dict(tipo='hojaCal', ini='8', x=540, y=715, w=420, pagina=['ENERO', '31', 'domingo'], despues=['FEBRERO', '1', 'lunes'], arranca='8/febrero-0.5', va=[760, -60], fin='8$+0.4'),
  dict(tipo='mesa', id='mesa3', ini='8', fin='8$+0.4', cx=479, cy=1285, zoom=.9, pilas=[dict(x=0, y=0, n=0, cambios=[dict(en='8', n=47, dura=1.2)], semilla=1)]),
], golpe('1/euros', '2', '3', '4', '6/falta', '8/febrero'), 'Lo que te tocará pagar,\n**antes del plazo**', tema='claro')

# ── M3 · noticia con datos ──
def TI(txt, ini, fin, y=480, tam=112, osc=False, **k): return dict(tipo='titular', txt=txt, ini=ini, fin=fin, y=y, tam=tam, oscuro=osc, color='#FFFFFF' if osc else '#0B1A33', **k)
guarda('x024-el-iva-una-vez-al-año', 'M3', [
  F(0, 'hielo', patron='rejilla'), TI('El IVA,\n**una vez** al año', 0, '2', tam=138, kicker='Autónomos · 2027'),
  *[dict(tipo='hojaCal', ini=.15 + i * .12, x=165 + i * 250, y=1180, w=212, pagina=[m, '303', 'IVA'], fin='2', **(dict(arranca=f'1/una+{i * .18:.2f}') if i else dict(arranca='1/vez+0.3', despues=['2027', '1', 'al año']))) for i, m in enumerate(('ENE', 'ABR', 'JUL', 'OCT'))],
  F('2', 'negro', 'barrido', patron='luces'), T('Boletín Oficial del Estado', '2', 470, 52, '3', tono='blanca', anim='sube'),
  dict(tipo='doc', src='docs/boe-rdl43-cabecera.png', ini='2', caja=dict(x=90, y=620, w=900, h=850, r=10), escala=.857, fin='3', subraya=[dict(x=24, y=48, w=942, h=51, en='2/publico', color='#8CC5FF'), dict(x=24, y=102, w=69, h=51, en='2/publico+0.3', color='#8CC5FF'), dict(x=145, y=787, w=820, h=51, en='2/25', color='#8CC5FF'), dict(x=145, y=859, w=174, h=51, en='2/25+0.3', color='#8CC5FF')]),
  F('3', 'marino', 'barrido', patron='rejilla'), dict(tipo='dato', ini='3', y=500, sobre='Si el año anterior no pasaste de', valor='', cuenta=[0, 85000], dura=1.6, tam=190, etiqueta='de volumen de operaciones', fuente='Real Decreto-ley 43/2026 (BOE)', fin='4'),
  I('check', '3/voluntario', 540, 1120, 270, '4'), T('Es **voluntario**', '3/voluntario', 1300, 84, '4', tono='blanca', anim='sube'), P('3/voluntario', y=1120, fuerza=.45),
  F('4', 'hielo', 'barrido', patron='rejilla'), TI('Hoy:\n**4** declaraciones', '4', '4/cuatro+0.15'), TI('Con el nuevo\nrégimen: **1**', '4/cuatro+0.2', '5'), TI('Pero\n**sigues pagando**', '5', '7'),
  dict(tipo='meses', ini='4', y=1280, fuente='calendario de la AEAT y RDL 43/2026', fin='7', color='#0B1A33', marcas=[dict(mes=m, en='4/declaracion', txt='303', quita='4/cuatro') for m in (1, 4, 7, 10)] + [dict(mes=m, en=f'5/pagando+{i * .12:.2f}', tipo='barra', alto=230) for i, m in enumerate((4, 7, 10))] + [dict(mes=m, en=f'6/{n}', tipo='barra', alto=230, txt=n, tam=50, color='#2F7FE0') for m, n in ((4, 'abril'), (7, 'julio'), (10, 'octubre'))]),
  F('7', 'hielo', 'sube'), TI('Cada pago: **¼**', '7', '8', tam=116),
  dict(tipo='reparto', ini='7', y=820, txt='IVA del año anterior', color='#1456A2', colorTxt='#0B1A33', colores=['#1456A2', '#1456A2', '#1456A2', '#6C7B90'], h=130, parte='7/cuarta', vuelan=[dict(en=f'7/anterior+{i * .12:.2f}', a=[x, 1080]) for i, x in enumerate((230, 540, 850))], fin='8'),
  *[T(n, f'7/anterior+{.35 + i * .12:.2f}', 1250, 54, '8', x=x, tono='marino') for i, (n, x) in enumerate((('abril', 230), ('julio', 540), ('octubre', 850)))],
  F('8', 'negro', 'barrido', patron='luces'), TI('Es un decreto-ley:\nfalta que lo **convalide**\n**el Congreso**', '8', '9', tam=84, osc=True, kicker='Aún no es definitivo'),
  I('reloj', '8/congreso', 540, 1110, 230, '9', color='azul'), T('PENDIENTE', '8/congreso', 1270, 92, '9', tono='azul', anim='golpe'), O('8/congreso', y=1110, color='#8CC5FF', radio=.3),
  F('9', 'hielo', 'barrido', patron='rejilla'), T('Tu IVA de **este trimestre**', '9', 470, 70, '10', tono='marino', anim='sube'),
  dict(tipo='app', clip='imp', ini='9', desde='m303', foco=[.5, .53], zoom=1, id='a303', caja=dict(x=150, y=640, w=780, h=840, r=24, marco='#FFFFFF', giro=0), fin='10'), dict(tipo='marco', sobre='a303', rect=[99, 1112, 882, 80], ini='9/iva', fin='10'),
  F('10', 'azul', 'circulo', patron='rayos'), TI('Para quien sufre\ncada 303', '10', '10$+0.4', tam=122, osc=True, kicker='Compártelo'), I('avion', '10', 540, 1080, 340, '10$+0.4', vuela=dict(en='10/sufre', hasta=[1320, 1010], escala=.6, dur=1.0, arco=0)),
], golpe('3/85', '4/cuatro', '7/cuarta', '8/congreso', '9/iva'), 'Tu IVA del trimestre,\n**siempre a la vista**', tema='claro')

# ── M1 · explicador con mascota ──
R = dict(x=760, w=520)
guarda('x026-facturas-mil-cuanto-es-tuyo', 'M1', [
  F(0, 'azul', patron='rayos'), I('factura', 0, 540, 740, 440, '1/cuanto', anim='cae', color='marca', flota=False), T('1.000 €', '1/1000', 1120, 96, '1/cuanto', tono='blanca', anim='golpe', **R), O('1/1000', y=740), P('1/1000', y=740, clase='monedas', n=18),
  F('1/cuanto', 'marino', 'circulo', patron='luces'), T('¿Cuánto es<br>**tuyo**?', '1/cuanto', 510, 124, '2', tono='blanca', anim='golpe'), O('1/tuyo', y=720, color='#8CC5FF'), 
  F('2', 'hielo', 'barrido', patron='rejilla'), I('factura', '2', 540, 720, 400, '2/tu', color='azul'), T('+ IVA **21 %**', '2/iva', 1130, 84, '2/tu', tono='marino', anim='der', **R),
  T('', '2/tu', 500, 190, '3', tono='azul', sobre='Te paga el cliente', cuenta=[1000, 1210], dura=1.3), P('2/1210', y=900, clase='monedas', n=20), O('2/1210', y=660, color='#1456A2'), I('billete', '2/cliente', 780, 1200, 320, '3', giro=-8),
  F('3', 'gris', 'circulo', desde=[300, 800]), I('maletin', '3', 270, 650, 300, '3/te'), T('Tú', '3', 830, 64, '3/te', x=270, tono='marino'), T('→', '3/facturas', 590, 110, '3/te', tono='marino'), I('empresa', '3/empresa', 810, 650, 300, '3/te', color='azul'), T('Empresa', '3/empresa', 830, 64, '3/te', x=810, tono='marino'),
  F('3/te', 'negro', 'barrido', patron='rayos'), T('−15 %', '3/te', 500, 210, '4', tono='blanca', sobre='Te retiene', anim='golpe'), O('3/15', y=690, color='#8CC5FF'), I('billete', '3/retiene', 780, 1200, 330, '4', giro=-10),
  T('−150 €', '4', 520, 200, '4/al', tono='azul', anim='golpe'), I('moneda', '4', 780, 1180, 270, '4/al', vuela=dict(en='4/150+0.6', hasta=[1300, 900], escala=.5, dur=.5, gira=90)),
  F('4/al', 'azul', 'circulo', patron='rayos'), I('banco', '4/al', 540, 720, 430, '5', color='cielo'), T('', '4/1060', 1120, 110, '5', tono='blanca', sobre='Al banco', cuenta=[0, 1060], dura=.8, **R), P('4/1060', y=740, clase='monedas', n=18),
  F('5', 'marino', 'barrido', patron='luces'), I('hacienda', '5', 800, 640, 360, '6'), T('Hacienda', '5', 850, 60, '6', x=800, tono='blanca'), I('moneda', '5', 270, 640, 240, '6', vuela=dict(en='5/hacienda', hasta=[800, 620], escala=.4, dur=.7, desaparece=True, arco=-70)), T('210 €', '5', 850, 60, '6', x=270, tono='blanca'), T('Modelo **303**', '5/pagas', 1140, 76, '6', tono='azul', color2='#fff', anim='der', **R),
  F('6', 'hielo', 'circulo', patron='rayos'), T('', '6', 490, 230, '7', tono='azul', sobre='Te quedan', cuenta=[1060, 850], dura=.8, anim='golpe'), P('6/850', y=700, n=40, fuerza=1.1), O('6/850', y=660, color='#1456A2'), T('Falta la renta', '6/renta', 1080, 62, '7', tono='marino', anim='der', **R), T('y la cuota', '6/cuota', 1240, 62, '7', tono='marino', anim='der', **R),
  F('7', 'azul', 'barrido', patron='luces'), I('hucha', '7', 790, 640, 360, '8'), T('Tu renta', '7', 850, 60, '8', x=790, tono='blanca'), I('moneda', '7', 270, 640, 240, '8', vuela=dict(en='7/descuentan', hasta=[790, 600], escala=.4, dur=.7, desaparece=True, arco=-70)), T('150 €', '7', 850, 60, '8', x=270, tono='blanca'), T('No se pierden', '7/no', 1140, 62, '8', tono='marino', anim='der', x=800, w=480), P('7/renta', x=790, y=640),
  F('8', 'marino', 'circulo', patron='rejilla'), dict(tipo='app', clip='irpf1000', ini='8', desde='calc', juega=4, foco=[.5, .45], zoom=1, id='calc', caja=dict(x=430, y=480, w=590, h=830, r=30, marco='#FFFFFF', giro=0), camaras=[dict(en='8/calculadora', foco=[.5, .6], zoom=1.08)], fin='9'), T('nokfi.app', '8/nokfi', 1350, 78, '9', tono='blanca', **R),
  F('9', 'azul', 'barrido', patron='rayos'), T('1.000 € facturados', '9', 500, 88, '9$+0.3', tono='blanca', anim='izq'), T('≠', '9/cree', 660, 92, '9$+0.3', tono='marino', anim='golpe'), T('1.000 € tuyos', '9/son', 820, 88, '9$+0.3', tono='blanca', anim='der'), I('avion', '9', 780, 1210, 270, '9$+0.3', vuela=dict(en='9/facturados', hasta=[1300, 1000], escala=.6, dur=.9)),
  dict(tipo='mascota', id='masc', ini=.1, x=275, y=1490, escala=1.0, poses=[dict(en=a, pose=b, **k) for a, b, k in ((.1, 'hola', {}), ('1/1000', 'sorpresa', {}), ('1/cuanto', 'piensa', {}), ('2', 'explica', {}), ('2/1210', 'celebra', {}), ('3', 'explica', {}), ('3/te', 'susto', {}), ('4', 'triste', {}), ('4/al', 'explica', {}), ('4/1060', 'celebra', {}), ('5', 'senala', {}), ('5/hacienda', 'triste', {}), ('5/pagas', 'senala', {}), ('6/850', 'celebra', {}), ('6/antes', 'duda', {}), ('7', 'explica', {}), ('7/renta', 'ok', {}), ('8', 'senala', dict(x=200, escala=.92)), ('8/gratis', 'ok', dict(x=200, escala=.92)), ('9', 'explica', {}), ('9/son', 'duda', {}), ('9/euros#2', 'hola', {}))]),
], golpe('1/1000', '1/tuyo', '2/1210', '4/1060', '6/850', '7/renta', '9/cree') + [dict(en='3/15', tipo='temblor', fuerza=14)], 'Haz la cuenta\ncon **tus cifras**', 'Calculadora gratis', tema='claro')

# ── M4 · la pantalla del móvil ──
ENE, FEB = dict(mes='Enero 2027', primero=4, dias=31, alto=480), dict(mes='Febrero 2027', primero=0, dias=28, alto=410)
CAL = dict(app='Calendario')
guarda('x028-uno-de-febrero', 'M4', [
  F(0, 'negro', patron='luces'), F('2', 'marino', 'circulo', patron='rejilla'), F('3', 'azul', 'barrido', patron='rayos'), F('4', 'marino', 'circulo', patron='luces'), F('5', 'negro', 'barrido', patron='rejilla'), F('7', 'azul', 'circulo', patron='rayos'),
  O('3/lunes', y=1000), P('3/lunes', y=900, n=44, fuerza=1.3),
  dict(tipo='movil', ini=0, x=130, y=440, w=820, h=1640, fin='8$+0.4', fecha='lunes, 1 de febrero', yCal=330, yNotis=830, vibra=[.3, '2/ultimo', '3/lunes', '4/130', '7/avisa'], cal=dict(**FEB, marcas=[dict(dia=1, en=.35)]),
    estados=[dict(en='3', fecha='sábado, 30 de enero', cal=dict(**ENE, marcas=[dict(dia=30, en='3/30'), dict(dia=30, en='3/sabado+0.3', tacha=True)])), dict(en='3/lunes', fecha='lunes, 1 de febrero', cal=dict(**FEB, marcas=[dict(dia=1, en='3/lunes+0.1')])), dict(en='5', fecha='viernes, 4 de diciembre', cal=dict(mes='Diciembre 2026', primero=1, dias=31, alto=480, marcas=[dict(dia=4, en='5')])), dict(en='5/sabe', app=True), dict(en='7', fecha='lunes, 25 de enero', cal=dict(**ENE, marcas=[dict(dia=25, en='7/avisa')]))],
    notis=[dict(en=.35, titulo='Modelo 303: hoy', txt='**Último día** del 4.º trimestre', quita='3', **CAL), dict(en='3/sabado', titulo='30 de enero: sábado', txt='El plazo se mueve', quita='3/lunes', **CAL), dict(en='3/lunes', titulo='Nuevo plazo: lunes 1', txt='Pasa a **febrero**', quita='4/130', **CAL), dict(en='4/130', titulo='130: el mismo día', txt='Pago a cuenta de la renta', quita='5', **CAL), dict(en='7/avisa', app='Correo', titulo='Nokfi te recuerda', txt='303 y 130: **1 de febrero**')]),
  dict(tipo='app', clip='imp', ini='5/sabe', desde='a', foco=[.5, .58], zoom=1, id='imp', caja=dict(x=164, y=648, w=752, h=692, r=0), fin='7'),
  dict(tipo='marco', sobre='imp', rect=[95, 1280, 560, 86], ini='5/4', fin='6'), T('Hoy: **≈ 4.669 €**', '5/4', 1420, 76, '6', tono='blanca', anim='golpe'),
  dict(tipo='marco', sobre='imp', rect=[626, 1478, 356, 56], ini='6/falta', fin='7'), T('Le faltan **1.569 €**', '6/falta', 1420, 76, '7', tono='blanca', anim='golpe'),
], golpe(.4, '2/ultimo', '3/lunes', '5/4', '6/falta', '7/avisa'), 'Cada plazo,\n**con aviso**', tema='oscuro')

# ── M2 · historia dibujada a mano ──
def pal(ini, x, pose, fin, quien, **k): return dict(tipo='palito', ini=ini, x=x, y=1400, alto=560, poses=pose if isinstance(pose, list) else [dict(en=ini, pose=pose)], fin=fin, **(dict(complementos=['gorra'], ropa='#2F7FE0', semilla=1) if quien == 'tu' else dict(complementos=['corbata', 'pelo'], ropa='#8A98AB', semilla=2, mira=-1)), **k)
def N(txt, ini, x, y, tam, fin, **k): return dict(tipo='nota', txt=txt, ini=ini, x=x, y=y, tam=tam, fin=fin, **k)
def B(txt, ini, fin, **k): return dict(tipo='bocadillo', txt=txt, ini=ini, fin=fin, **{**dict(x=650, y=600, w=600, h=200, cola=[770, 815], tam=62), **k})
suelo = 'linear-gradient(#FBFCFE 0px,#F3F6FA 1300px,#DCE4EE 1385px,#B7C4D4 1440px,#8A98AB 1700px,#5C6A7E 1920px)'
guarda('x031-te-la-pago-esta-semana', 'M2', [
  F(0, suelo), N('historia de ficción', 0, 60, 1500, 40, '4', tono='nada', color='#22304A'),
  pal(0, 270, [dict(en=0, pose='espera'), dict(en='1/semana', pose='neutro')], '2', 'tu', entra='izq', mira=1), pal(0, 790, 'cruza', '3', 'cli', entra='der', habla=True, hablaA='2'),
  B('¡Te la pago esta semana,<br>**sin falta**!', .25, '2'), dict(tipo='trazo', forma='circulo', ini='1/sin', centro=[905, 1165], rx=85, ry=80, fin='2'), N('¡dedos cruzados!', '1/falta-0.1', 590, 1418, 52, '2', giro=-2, tono='azul', w=440),
  pal('2', 270, [dict(en='2', pose='neutro'), dict(en='2/oido', pose='triste')], '4', 'tu', mira=1),
  B('«Esta semana, **sin falta**»', '2/facturas', '2/oido', h=150, w=580, tam=54), B('«Esta semana, **sin falta**»', '2/oido', '2/vez', h=150, w=580, tam=54), B('«Esta semana, **sin falta**»', '2/vez', '3', h=150, w=580, tam=54),
  N('1.ª vez', '2/facturas', 60, 600, 68, '2/oido'), N('2.ª vez', '2/oido', 60, 600, 68, '2/vez'), N('3.ª vez', '2/vez', 60, 600, 68, '3', tono='azul'),
  dict(tipo='dibujo', dibujo='bolsa', ini='3', x=830, y=1230, tam=300, anim='cae', fin='4'), N('tu dinero', '3/dinero', 690, 980, 68, '4', giro=3), N('tu cuenta', '3/cuenta', 150, 660, 68, '4', giro=-4), dict(tipo='trazo', forma='flecha', ini='3/dinero', de=[670, 1200], a=[440, 1200], curva=40, fin='4'), dict(tipo='trazo', forma='cruz', ini='3/no', centro=[555, 1180], r=62, color='#0B1A33', fin='4'),
  dict(tipo='app', clip='cobros', ini='4', desde='lista', foco=[.45, .66], zoom=1.35, id='cob', caja=dict(x=56, y=490, w=690, h=900, r=18, marco='#FFFFFF', giro=0), fin='5'),
  N('¿quién?', '4/quien', 776, 660, 66, '5', w=290), dict(tipo='marco', sobre='cob', rect=[85, 1173, 330, 60], ini='4/quien', fin='4/cuanto'), N('¿cuánto?', '4/cuanto', 776, 860, 66, '5', w=290), dict(tipo='marco', sobre='cob', rect=[482, 1310, 246, 62], ini='4/cuanto', fin='4/desde'), N('¿desde<br>cuándo?', '4/desde', 776, 1060, 66, '5', w=290), dict(tipo='marco', sobre='cob', rect=[104, 1318, 348, 48], ini='4/desde', fin='5'),
  pal('5', 260, 'sorpresa', '6', 'tu', entra='izq', mira=1), dict(tipo='dibujo', dibujo='bolsa', ini='5/5', x=770, y=1150, tam=440, anim='cae', fin='6'), N('casi **5.000 €**', '5/5+0.4', 440, 600, 104, '6', giro=-3), N('por cobrar', '5/cobrar', 560, 770, 72, '6', giro=2, tono='azul'),
  dict(tipo='dibujo', dibujo='papel', ini='6', x=290, y=860, tam=430, anim='cae', fin='7'), N('VENCIDA', '6/vencida', 130, 1110, 84, '7', giro=-4, tono='azul'), dict(tipo='dibujo', dibujo='papel', ini='6/otra', x=790, y=860, tam=430, anim='cae', fin='7'), N('vence mañana', '6/vence', 600, 1110, 72, '7', giro=3),
  pal('7', 220, 'telefono', '8', 'tu', mira=1), pal('7', 860, [dict(en='7', pose='neutro'), dict(en='7/amable', pose='contento')], '8', 'cli', entra='der'), dict(tipo='dibujo', dibujo='sobre', ini='7/mandar', x=400, y=1010, tam=170, vuela=dict(en='7/recordatorios', hasta=[640, 1010], dur=.9, arco=-60), fin='8'), B('«Hola, te recordamos<br>la factura **pendiente**»', '7/por', '8', x=560, w=660, cola=[640, 900], tam=58), N('automático', '7/por', 415, 1170, 56, '8', giro=-3, tono='azul', w=300),
  pal('8', 300, 'relax', '9', 'tu', entra='izq'), N('escribir el mensaje', '8/no', 450, 620, 72, '9', id='msg'), dict(tipo='tacha', de='msg', ini='8/escribir', color='#2F7FE0', fin='9', alto=110), N('¡hecho!', '8/mensaje', 620, 790, 80, '9', giro=-5, tono='azul'),
  pal('9', 250, 'senala', '9$+0.5', 'tu', mira=1), pal('9', 800, 'cruza', '9$+0.5', 'cli', habla=True, hablaDe='9/esta'), B('Esta semana,<br>**sin falta**', '9/oye', '9$+0.5', x=690, w=520), N('¿te suena?', '9', 50, 640, 68, '9$+0.5', giro=-5),
], golpe('1/sin', '2/vez', '3/no', '5/5', '6/vencida', '8/escribir'), 'Cobra sin perseguir\n**a nadie**', tema='claro')
print('ok')
