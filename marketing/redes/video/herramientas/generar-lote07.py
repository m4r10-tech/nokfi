"""Guiones del lote 7 (x033-x037): candidatos P1, J1, D1, D3 y P2 de MODELOS.md. Piezas en editor4-piezas2.js."""
import json, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../guiones'))
def F(ini, color, trans=None, **k): return dict(tipo='fondo', ini=ini, color=color, trans=trans, queda=True, **({'entra': 'nada'} if not trans else {}), **k)
def T(txt, ini, y, tam=80, fin=None, **k): return dict(tipo='ficha', txt=txt, ini=ini, y=y, tam=tam, fin=fin, **k)
def I(icono, ini, x, y, tam, fin, **k): return dict(tipo='icono', icono=icono, ini=ini, x=x, y=y, tam=tam, fin=fin, **k)
def O(ini, x=540, y=760, **k): return dict(tipo='onda', ini=ini, x=x, y=y, **k)
def P(ini, x=540, y=760, **k): return dict(tipo='particulas', ini=ini, x=x, y=y, **k)
def golpe(*a): return [dict(en=x, tipo='golpe', fuerza=.06) for x in a]
def temblor(*a): return [dict(en=x, tipo='temblor', fuerza=14) for x in a]
PIE = '\n\nCuenta de ejemplo con datos ficticios. Cálculos orientativos.'
def guarda(id, modelo, titulo, texto, subs, els, cam, linea, **k):
    json.dump(dict(id=id, carpeta=id, titulo=titulo, texto=texto + PIE, tema='claro', biblio='lote06', musica='2-bit-shift.mp3', acento='#2F7FE0', piezas='v3', modelo=modelo, subsY=290, volMusica=.1, subtitulos={str(a): b for a, b in subs.items()}, cierre=dict(linea=linea, pie='Prueba 14 días gratis'), elementos=els, camara=cam, **k), open(f'{id}.json', 'w'), ensure_ascii=False, indent=1)

# ── P1 · el caso por pistas ──
def S(icono, txt, ini, x, fin, pasos, **k): return dict(tipo='carta', icono=icono, txt=txt, ini=ini, x=x, y=690, w=296, h=520, fin=fin, pasos=pasos, **k)
guarda('x033-quien-se-ha-comido-210', 'P1', '¿Quién se ha comido 210 € de esta factura?',
 'Si el IVA va dentro del total, no es el 21 % del total. Caso inventado con cifras de ejemplo: 1.000 € con IVA incluido son 826,45 € + 173,55 € de IVA. Envíaselo a quien siempre hace esta cuenta al revés 📤\n\n#autonomos #iva #facturas #pymes #nokfi',
 {1: '¿Quién se ha comido 210 € de esta factura?', 2: 'El cliente pagó 1.000 €, y faltan 210.', 7: 'Esos 1.000 € ya llevaban el IVA dentro.', 8: '¿Cuánto era de verdad? 3. 2. 1.', 9: 'Eran casi 174 €. No 210.', 10: 'El culpable era la cuenta: calculó el 21 % del total.'}, [
  F(0, 'marino', patron='luces'),
  dict(tipo='papel', ini=0, fin='3', x=540, y=690, w=520, quieta=True, datos=dict(num='Nº 014', cli='Reforma del baño', lineas=[['Total', '1.000 €'], ['IVA incluido', '']], yLin=256, total='1.000 €'), pasos=[dict(en=.35, muerde=[392, 500, 62]), dict(en=.75, muerde=[392, 400, 58]), dict(en=1.2, muerde=[300, 512, 60]), dict(en='2/faltan', muerde=[388, 300, 56])]),
  T('¿Quién se ha comido **210 €**?', .15, 470, 64, '2', tono='blanca', anim='golpe', w=980),
  T('Cobrado: 1.000 €', '2', 460, 72, '2/faltan', tono='blanca', anim='izq'), T('Faltan 210 €', '2/faltan', 460, 88, '3', tono='azul', anim='golpe'),
  F('3', 'negro', 'circulo', patron='rayos'), T('Tres **sospechosos**', '3', 470, 84, '4', tono='blanca', anim='sube'),
  S('banco', 'El banco', '3/banco', 208, '7', [dict(en='5/descartado', hace='tacha')], giro=-3, color='cielo'),
  S('maletin', 'El cliente', '3/cliente', 540, '7', [dict(en='4/descartado', hace='tacha')], giro=1),
  S('hacienda', 'El IVA', '3/iva', 872, '7', [dict(en='6', hace='marca')], giro=3),
  T('Lo pagó todo', '4', 470, 80, '5', tono='marino', anim='izq'), T('No cobró comisión', '5', 470, 80, '6', tono='marino', anim='der'), T('Queda **el IVA**', '6', 470, 88, '7', tono='blanca', anim='golpe'),
  I('lupa', '6/pista', 540, 1390, 230, '7', color='cielo'),
  F('7', 'hielo', 'barrido', patron='rejilla'), T('La pista', '7', 450, 56, '8', tono='azul', anim='sube'),
  dict(tipo='papel', ini='7', fin='8', x=540, y=580, w=560, datos=dict(num='Nº 014', cli='Reforma del baño', lineas=[['IVA incluido', '✓']], yLin=264, tamLin=44, total='1.000 €', yTot=350, tamTot=52), pasos=[]),
  T('El IVA va **dentro**', '7/dentro-0.4', 1370, 84, '8', tono='marino', anim='golpe'), O('7/dentro-0.4', y=1200, color='#1456A2', radio=.35),
  F('8', 'azul', 'circulo', patron='rayos'), T('¿Cuánto IVA había?', '8', 470, 84, '9', tono='blanca', anim='sube'), dict(tipo='cuenta', ini='8/tres', fin='9', x=540, y=930, r=230, pasos=[dict(en='8/tres', n=3), dict(en='8/dos', n=2), dict(en='8/uno', n=1)]),
  T('1.000 € con IVA dentro', '8', 1260, 62, '9', tono='marino'),
  F('9', 'marino', 'barrido', patron='luces'), T('', '9', 500, 170, '10', tono='azul', sobre='IVA de verdad', cuenta=[0, 173.55], dec=2, dura=1.2, anim='golpe'), P('9/174', y=800, n=34), T('826,45 €', '9/174', 930, 92, '10', tono='blanca', sobre='Base'), T('No eran **210 €**', '9/no', 1230, 84, '10', tono='blanca', anim='der'),
  F('10', 'negro', 'circulo', patron='rayos'), T('La cuenta mal hecha', '10', 470, 72, '10/calculo', tono='azul', anim='golpe'), T('21 % **del total**', '10/calculo', 470, 92, '11', tono='azul', anim='golpe'),
  T('1.000 × 0,21 = 210', '10/calculo', 740, 72, '11', tono='marino', sobre='Mal', anim='izq'), I('cruz', '10/calculo+0.4', 540, 985, 130, '11', flota=False) , T('1.000 ÷ 1,21 = 826,45', '10/total', 1080, 72, '11', tono='blanca', sobre='Bien: la base', anim='der'), I('check', '10/total+0.3', 540, 1345, 150, '11'),
  F('11', 'azul', 'barrido', patron='rayos'), T('Base e IVA, **por separado**', '11', 470, 66, '12', tono='blanca', anim='sube'), dict(tipo='app', clip='irpf1000', ini='11', desde='r', foco=[.5, .6], zoom=1, id='calc', caja=dict(x=170, y=640, w=740, h=830, r=30, marco='#FFFFFF', giro=0), fin='12'),
  F('12', 'marino', 'circulo', patron='rayos'), T('¿Conoces a alguien?', '12', 480, 84, '12$+0.4', tono='blanca', anim='sube'), I('avion', '12', 540, 900, 380, '12$+0.4', vuela=dict(en='12/cuenta', hasta=[1320, 700], escala=.6, dur=1.0, arco=0)),
 ], golpe('2/faltan', '6', '10/calculo') + temblor(.35, .75, 1.2, '2/faltan', '4/descartado', '5/descartado'), 'La base y el IVA,\n**cada uno en su sitio**')

# ── J1 · encuéntrala entre 1.000 ──
bx, by, fx, fy = 8 * 43.2 + 21.6, 27 * 48 + 24, 17 * 43.2 + 21.6, 17 * 48 + 24
guarda('x034-encuentrala-entre-mil', 'J1', 'Encuéntrala: 1.000 facturas y solo una está vencida',
 '¿En qué segundo la has visto? Dímelo en los comentarios 👇 Todas llevan una marca de cobrada… menos una.\n\n#reto #autonomos #facturas #encuentralo #nokfi',
 {1: 'Aquí hay 1.000 facturas, y solo una está vencida.', 3: '5. 4. 3.', 6: '2. 1.', 7: 'Ahí estaba. Más de 1.100 € sin cobrar.'}, [
  dict(tipo='multitud', ini=0, fin='9', buena=[8, 27], entra='nada', pasos=[dict(en=0, z=3.2, cx=540, cy=620, dur=.01), dict(en=.4, z=1, dur=1.5, son='vuelo'), dict(en='4', z=11, cx=fx, cy=fy, dur=.5, son='vuelo'), dict(en='5', z=1, dur=.5, son='vuelo'), dict(en='5/mitad', mitad=1, son='golpe'), dict(en='7', mitad=0), dict(en='7', z=12, cx=bx, cy=by, dur=.6, son='vuelo'), dict(en='7', foco=[bx, by, 330], son='golpe'), dict(en='8', quita=1), dict(en='8', z=1, dur=.5), dict(en='8', caos=1, son='zumbido')]),
  T('1.000 facturas · **1 vencida**', .2, 440, 60, '3', tono='blanca', anim='golpe', w=980), T('¿Dónde está?', '3', 440, 64, '4', tono='blanca'),
  dict(tipo='cuenta', ini='3/5', fin='4', x=540, y=690, r=130, pasos=[dict(en='3/5', n=5), dict(en='3/4', n=4), dict(en='3/3', n=3)]),
  T('Esta no', '4', 450, 92, '5', tono='marino', anim='golpe'), T('Cobrada', '4/cobrada-0.3', 1250, 84, '5', tono='azul', anim='sube'),
  T('Pista: **mitad de abajo**', '5', 440, 64, '6', tono='blanca', anim='izq', w=980),
  dict(tipo='cuenta', ini='6/2', fin='7', x=540, y=690, r=150, pasos=[dict(en='6/2', n=2), dict(en='6/1', n=1)]), T('¿La ves?', '6', 440, 64, '7', tono='blanca'),
  T('¡Ahí estaba!', '7', 450, 96, '8', tono='blanca', anim='golpe'), T('1.161,60 €', '7/mas', 1330, 110, '8', tono='azul', sobre='Vencida y sin cobrar', anim='golpe'),
  T('¿Cada mes **así**?', '8', 450, 88, '9', tono='blanca', anim='golpe'),
  F('9', 'azul', 'circulo', patron='rayos'), T('Quién, cuánto y **desde cuándo**', '9', 470, 60, '10', tono='blanca', anim='sube', w=980), dict(tipo='app', clip='cobros', ini='9', desde='lista', foco=[.45, .66], zoom=1.15, id='cob', caja=dict(x=130, y=620, w=820, h=850, r=26, marco='#FFFFFF', giro=0), fin='10'),
  dict(tipo='marco', sobre='cob', rect=[85, 1173, 330, 60], ini='9/quien', fin='9/cuanto'), dict(tipo='marco', sobre='cob', rect=[482, 1310, 246, 62], ini='9/cuanto', fin='9/desde'), dict(tipo='marco', sobre='cob', rect=[104, 1318, 348, 48], ini='9/desde', fin='10'),
  F('10', 'marino', 'barrido', patron='rayos'), I('reloj', '10', 540, 860, 420, '10$+0.4', color='cielo'), T('¿En qué segundo?', '10', 470, 96, '10$+0.4', tono='blanca', anim='golpe'), T('Dímelo en comentarios', '10/visto', 1200, 70, '10$+0.4', tono='azul', anim='sube'),
 ], golpe(.4, '7/mas') + temblor('4', '8'), 'Lo vencido,\n**a la vista**', portada=2.2)

# ── D1 · la cadena de montaje ──
M = [dict(s=0, txt='PRENSA'), dict(s=1, txt='FECHA'), dict(s=2, txt='DATOS'), dict(s=3, tipo='cajon', txt='Ya te la pago'), dict(s=4, txt='AVISO')]
guarda('x035-asi-muere-una-factura', 'D1', 'Así muere una factura',
 'Sin fecha, con un dato mal y en el cajón de «ya te la pago». Ahora, al revés. Guárdalo para tu próxima factura 📌\n\n#autonomos #facturas #cobros #pymes #nokfi', {}, [
  F(0, 'gris', patron='luces'), F('6', 'azul', 'circulo', patron='rayos'),
  P('10/muchas', y=800, n=44, fuerza=1.3),
  dict(tipo='cinta', ini=0, fin='11', entra='nada', maquinas=M, pasos=[dict(en=.55, golpe=0.001), dict(en='1$', s=1, son='vuelo'), dict(en='2/fecha', golpe=1), dict(en='2/fecha', estado=dict(fecha=True)), dict(en='3-0.25', s=2, son='vuelo'), dict(en='3/dato', golpe=2), dict(en='3/dato', estado=dict(datos=True)), dict(en='4-0.25', s=3, son='vuelo'), dict(en='4/cajon', estado=dict(hunde=True), son='caida'), dict(en='5', estado=dict(polvo=True, gris=True)),
    dict(en='6', estado=dict(polvo=False, gris=False, hunde=False), son='brillo'), dict(en='7-0.25', s=2, dur=.5, son='vuelo'), dict(en='7/datos', golpe=2), dict(en='7/datos', estado=dict(datos=False)), dict(en='8-0.2', s=1, dur=.45, son='vuelo'), dict(en='8/fecha', golpe=1), dict(en='8/fecha', estado=dict(fecha=False)), dict(en='9', s=4, dur=1.1, son='vuelo'), dict(en='9/recordatorio', golpe=4), dict(en='9/recordatorio', estado=dict(sobre=True)), dict(en='10', s=4.9, dur=.8), dict(en='10/muchas', estado=dict(sello=True), son='golpe')]),
  T('Así **muere** una factura', .2, 460, 76, '1$', tono='blanca', anim='golpe', w=980),
  T('Sin fecha de pago', '2', 460, 80, '3', tono='marino', anim='izq'), T('Un dato mal', '3', 460, 88, '4', tono='marino', anim='der'), T('Al cajón', '4', 460, 92, '5', tono='marino', anim='golpe'), T('Y nadie la reclama', '5', 460, 80, '6', tono='marino', anim='sube'),
  T('Ahora, **al revés**', '6', 460, 92, '7', tono='blanca', anim='golpe'), T('Datos bien', '7', 460, 92, '8', tono='blanca', anim='der'), T('Con su fecha', '8', 460, 92, '9', tono='blanca', anim='izq'), T('Con **recordatorio**', '9', 460, 84, '10', tono='blanca', anim='sube'), T('Más opciones de cobrar', '10', 460, 72, '11', tono='blanca', anim='golpe'), 
  F('11', 'marino', 'circulo', patron='rayos'), dict(tipo='papel', ini='11', fin='11$+0.4', x=540, y=640, w=480, datos=dict(num='Nº 015', cli='Tu próxima', fecha='Vence: 30 días', lineas=[['Trabajo', '480 €']], yLin=320, total='480 €', yTot=372), pasos=[]), T('Guárdalo', '11', 460, 96, '11$+0.4', tono='blanca', anim='golpe'),
 ], golpe('6', '10/muchas') + temblor(.55, '2/fecha', '3/dato', '4/cajon', '7/datos', '8/fecha', '9/recordatorio'), 'Facturas completas,\n**cobros a tiempo**')

# ── D3 · encuentra el fallo ──
def C(cab, l, tot, **k): return dict(cab=cab, filas=l, total=tot, **k)
R1 = [C('Luz', [['Cable', '80 €'], ['Horas', '40 €']], '120 €'), C('Baño', [['Grifo', '90 €'], ['Horas', '60 €']], '150 €'), C('Pintura', [['Bote', '100 €'], ['Horas', '50 €']], '160 €'), C('Jardín', [['Tierra', '30 €'], ['Horas', '70 €']], '100 €')]
R2 = [C('Nº 021', [['Bar Sol', '90 €'], ['Envío', '10 €']], '100 €'), C('Nº 014', [['Ferrer', '200 €'], ['Envío', '20 €']], '220 €'), C('Nº 033', [['Ferrer', '150 €'], ['Envío', '20 €']], '170 €'), C('Nº 014', [['Ferrer', '200 €'], ['Envío', '20 €']], '220 €')]
R3 = [C('Web', [['Horas', '3'], ['Precio', '50 €']], '150 €'), C('Fotos', [['Horas', '4'], ['Precio', '30 €']], '120 €'), C('Textos', [['Horas', '5'], ['Precio', '20 €']], '100 €'), C('Diseño', [['Horas', '2'], ['Precio', '80 €']], '80 €')]
def Q(ini, fin, cartas, barra, seg, marca, idx): return dict(tipo='cuatro', ini=ini, fin=fin, cartas=cartas, pasos=[dict(en=barra, barra=seg), dict(en=marca, marca=idx)])
def K(f): return dict(tipo='cuenta', ini=f'{f}/3', fin=f'{f}$', x=955, y=482, r=62, pasos=[dict(en=f'{f}/3', n=3), dict(en=f'{f}/2', n=2), dict(en=f'{f}/1', n=1)])
guarda('x036-una-esta-mal', 'D3', 'Una de estas cuatro facturas está mal. ¿La ves?',
 'Tres rondas, tres segundos cada una. ¿Cuántas has acertado? Dímelo 👇 Facturas inventadas, sin datos reales.\n\n#reto #autonomos #facturas #quiz #nokfi',
 {1: 'Una de estas 4 facturas está mal. Tienes 3 segundos.', 2: '3. 2. 1.', 3: 'Era esta: 100 más 50 no son 160.', 5: '3. 2. 1.', 6: 'Mismo cliente y mismo número. La 2 y la 4.', 8: '3. 2. 1.', 9: '2 horas a 80 € no son 80.'}, [
  F(0, 'marino', patron='luces'), T('Una está **mal**', .1, 445, 64, '3', tono='blanca', anim='golpe'), Q(0, '4', R1, 1.2, 4.9, '3', [2]), T('100 + 50 = 150', '3', 445, 64, '4', tono='azul', anim='golpe'), P('3', x=295, y=1250, n=26),
  F('4', 'azul', 'barrido', patron='rayos'), T('Ronda 2: **la repetida**', '4', 445, 60, '6', tono='blanca', anim='izq'), Q('4', '7', R2, '4/aqui', 4.2, '6', [1, 3]), T('La 2 y la 4', '6', 445, 64, '7', tono='marino', anim='golpe'), P('6', x=790, y=1000, n=26),
  F('7', 'negro', 'circulo', patron='rayos'), T('Ronda 3: **difícil**', '7', 445, 60, '9', tono='blanca', anim='der'), Q('7', '10', R3, '7/la', 4.0, '9', [3]), T('2 × 80 = 160 €', '9', 445, 64, '10', tono='azul', anim='golpe'), P('9', x=790, y=1250, n=26),
  K('2'), K('5'), K('8'),
  F('10', 'hielo', 'barrido', patron='rejilla'), T('¿Ya estaba apuntada?', '10', 460, 76, '11', tono='marino', anim='sube'), dict(tipo='papel', ini='10', fin='11', x=540, y=620, w=450, datos=dict(num='Nº 014', cli='Ferrer', lineas=[['Material', '200 €'], ['Envío', '20 €']], yLin=262, total='220 €', yTot=372), pasos=[]), T('1 factura ya estaba en el libro', '10/libro', 1280, 56, '11', tono='azul', anim='golpe', w=980), O('10/libro', y=1000, color='#1456A2', radio=.5),
  F('11', 'azul', 'circulo', patron='rayos'), T('¿Cuántas?', '11', 480, 130, '11$+0.4', tono='blanca', anim='golpe'), *[T(str(n), f'11+{.15 + n * .12:.2f}', 900, 150, '11$+0.4', x=180 + n * 240, tono='marino') for n in range(4)], T('Dímelo en comentarios', '11/acertado', 1220, 66, '11$+0.4', tono='blanca', anim='sube'),
 ], golpe('3', '6', '9') + temblor('2/1', '5/1', '8/1'), 'Menos despistes,\n**más cuentas claras**')

# ── P2 · el chat con giro ──
def m(en, de, txt, lin=1): return dict(en=en, de=de, txt=txt, lin=lin)
guarda('x037-el-cliente-de-manana', 'P2', '«Te iba a pagar hoy, pero ha pasado algo rarísimo»',
 'Conversación inventada. Lo del viernes, por desgracia, no tanto. Envíaselo a quien tiene un cliente así 📤\n\n#autonomos #cobros #facturas #humor #nokfi', {8: 'La de 480 €.'}, [
  F(0, 'azul', patron='rayos'), dict(tipo='corredor', ini=0, fin='6', entra='nada'),
  dict(tipo='chat2', ini=0, fin='6', sinSubs=True, pasos=[dict(en='4-0.25', limpia=1)], mensajes=[m(.15, 'cli', 'Te iba a pagar hoy, pero ha<br>pasado algo rarísimo', 2), m('2', 'yo', '¿Qué ha pasado?'), m('3', 'cli', 'Que es viernes'), m('4', 'yo', '¿Y el lunes?'), m('5', 'cli', 'El lunes es para<br>organizar el martes', 2)]),
  F('6', 'negro', 'barrido', patron='rayos'), dict(tipo='hojaCal', ini='6', x=540, y=1080, w=420, pagina=['SEMANA', '1', 'te pago'], despues=['SEMANA', '4', 'te pago'], arranca='6/semanas', va=[700, -60], fin='7'), T('Tres semanas **después**', '6', 640, 80, '7', tono='blanca', anim='golpe', w=980),
  F('7', 'marino', 'circulo', patron='luces'), dict(tipo='corredor', ini='7', fin='11'),
  dict(tipo='chat2', ini='7', fin='11', sinSubs=True, pasos=[dict(en='9-0.25', limpia=1)], mensajes=[m('7', 'cli', '¿Qué factura era?'), m('8', 'yo', 'La de 480 €'), m('9', 'cli', 'Ah, esa. ¿Me la<br>mandas otra vez?', 2), m('10', 'yo', 'Es la cuarta vez<br>que te la mando', 2)]),
  F('11', 'hielo', 'barrido', patron='rejilla'), T('Que lo recuerde **Nokfi**', '11', 470, 72, '12', tono='marino', anim='sube'), dict(tipo='app', clip='cobros', ini='11', desde='auto', foco=[.5, .55], zoom=1, id='aut', caja=dict(x=150, y=630, w=780, h=840, r=28, marco='#FFFFFF', giro=0), fin='12'),
  F('12', 'azul', 'circulo', patron='rayos'), dict(tipo='corredor', ini='12', fin='12$+0.5'), dict(tipo='chat2', ini='12', fin='12$+0.5', sinSubs=True, pasos=[dict(en='12$', escribe='cli')], mensajes=[m('12', 'cli', 'Vale, vale'), m('12/manana', 'cli', 'Mañana te pago')]),
 ], golpe('3', '6', '10', '12/manana'), 'Los recordatorios,\n**por ti**', portada=1.2)
print('ok')
