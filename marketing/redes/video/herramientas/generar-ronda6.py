#!/usr/bin/env python3
"""Guiones de los A11-A14 (ronda 6, sin voz, estilos no futuristas) para a1.mjs + a1-piezas3.js. 2026-12-08.
Planes: salida/_equipo/2-aprobados/r051-plan.md (A11), r050 (A12), r048 (A13), r054 (A14).
Uso: python3 generar-ronda6.py → escribe video/guiones/<id>.json"""
import json, pathlib
GUIONES = pathlib.Path(__file__).resolve().parent.parent / 'guiones'

def guarda(g):
    (GUIONES / f"{g['id']}.json").write_text(json.dumps(g, ensure_ascii=False, indent=1))
    print('✓', g['id'])

# ── A11 · tipográfico que se apila (r051): 14,4 s en bucle, blanco liso ──
filas_txt = ['Copiar **el nombre.**', 'Copiar **el importe.**', 'Copiar **el IVA.**', 'Sacar **el PDF.**', 'Mandar **el correo.**']
filas = [{'en': round(0.8 + 0.8 * k, 3), 'txt': x} for k, x in enumerate(filas_txt)]
filas += [{'en': round(4.8 + 0.26 * k, 3), 'txt': x} for k, x in enumerate(filas_txt)]
filas += [{'en': round(6.1 + 0.1 * k, 3), 'txt': x} for k, x in enumerate(filas_txt)]
fx = [['golpe', 0.0]] + [['tic', f['en']] for f in filas] + [['golpe', 7.6], ['pop', 10.45], ['pop', 10.8], ['pop', 11.15],
      ['ding', 11.3], ['ding', 11.8], ['ding', 12.3], ['pop', 12.4], ['suave', 13.2]]
guarda({
  'id': 'a11-que-la-haga-el-pedido', 'modelo': 'A11', 'estilo': 'tipografico', 'tema': 'claro', 'fondo': 'liso', 'colorFondo': '#FFFFFF',
  'titulo': 'Que la factura la haga el pedido', 'biblio': 'ronda6', 'bucle': True, 'pulso': 0.8, 'primerTiempo': 0, 'total': 14.4, 'portada': 4.4,
  'musica': '5-technology-synthpop.mp3', 'musicaDesde': 10.0, 'silencios': [[7.2, 7.6]], 'rotulo': '',
  'texto': 'Copiar el nombre. El importe. El IVA. El PDF. El correo. Y otra vez. O que la factura la haga el pedido: n8n + Nokfi.\n\n#autonomos #tiendaonline #automatizacion #n8n #facturas',
  'fx': fx,
  'escenas': [
    {'tipo': 'apila', 'ini': 0, 'fin': 7.2, 'sale': 'nada', 'top': 470, 'bajo': 1420, 'alto': 150, 'tam': 94,
     'cabecera': [{'en': 0, 'txt': 'Pedido n.º 37'}, {'en': 4.8, 'txt': 'Pedido n.º 38'}, {'en': 6.1, 'txt': 'Pedido n.º 39'}, {'en': 6.35, 'txt': 'Pedido n.º 40'}],
     'comprime': [{'en': 4.8, 'alto': 118, 'tam': 78}, {'en': 6.1, 'alto': 92, 'tam': 62}], 'filas': filas},
    {'tipo': 'blanco', 'ini': 7.2, 'fin': 7.6, 'sale': 'nada'},
    {'tipo': 'frase', 'ini': 7.6, 'fin': 10.4, 'y': 780, 'tam': 116, 'lineas': ['O que la factura', '**la haga el pedido.**']},
    {'tipo': 'pasos3', 'ini': 10.4, 'fin': 13.2, 'y': 560, 'w': 840, 'altoCaja': 150, 'tamCaja': 66, 'cada': 0.35, 'items': ['Pedido pagado', 'Factura emitida', 'PDF enviado'], 'checks': [0.9, 1.4, 1.9], 'pie2': '**n8n** + Nokfi', 'pie2en': 2.0},
    {'tipo': 'cierre3', 'ini': 13.2, 'fin': 14.4, 'yLogo': 820, 'nota': 'Claves reales en Pro y Max · prueba con clave de prueba', 'empalme': {'txt': 'Pedido n.º 37', 'y': 352, 'tam': 60, 'dur': 0.35}},
  ]})

# ── A12 · maqueta 3D del móvil que se despieza (r050): 22 s, fondo claro liso ──
desp = [7.6, 9.1, 10.6, 12.1, 13.6]
guarda({
  'id': 'a12-cinco-cifras-el-dia-1', 'modelo': 'A12', 'estilo': 'maqueta', 'tema': 'claro', 'fondo': 'liso', 'colorFondo': '#EEF2F8',
  'titulo': 'Cierra el mes el día 1 con cinco cifras', 'biblio': 'ronda6', 'pulso': 0.8, 'primerTiempo': 0, 'total': 22.0, 'portada': 11.0,
  'musica': '4-tokyo-sunset.mp3', 'musicaDesde': 14.0, 'rotulo': '',
  'texto': 'Día 1: ¿cómo cerraste el mes? Cinco cifras, siempre las mismas: resultado, impuestos del trimestre, lo que te deben, gastos fijos y próximo plazo. Nokfi te las manda por correo el día 1, sin IA.\n\n#autonomos #finanzas #pymes #cierredemes',
  'fx': [['suave', 0.62], ['golpe', 0.62]] + [['tic', round(2.6 + 0.5 * k, 2)] for k in range(5)] + [['zas', 5.0], ['zas', 7.0]] + [['clic', d + 0.15] for d in desp] + [['zip', 15.0], ['ding', 16.35], ['acorde', 19.0], ['pop', 19.05]],
  'escenas': [
    {'tipo': 'movil3d', 'ini': 0, 'fin': 22.0, 'sale': 'nada',
     'rotulos': [{'en': 0, 'txt': 'Día 1.\n**¿Cómo cerraste el mes?**'}, {'en': 2.5, 'txt': '¿Dos horas de\nhoja de cálculo?'}, {'en': 5.0, 'txt': 'Mejor: **cinco cifras.**\nSiempre las mismas.'},
                 {'en': 16.0, 'txt': 'Nokfi te las manda\n**el día 1 por correo**'}, {'en': 19.0, 'txt': '**Sin IA** · en todos los planes'}],
     'pies': [{'en': 0, 'txt': ''}, {'en': 16.0, 'txt': 'Sin cifras: el correo trae las tuyas'}, {'en': 19.0, 'txt': 'Ajustes → Resumen mensual por email'}],
     'reloj': {'en': 2.6, 'hasta': 5.2, 'x': 800, 'y': 700, 'txt': '2 h'},
     'etiquetas': ['Resultado del mes', 'Impuestos del trimestre', 'Lo que te deben', 'Gastos fijos', 'Próximo plazo'], 'xEtiquetas': 560, 'gapCapas': 118,
     'fechaAviso': 'día 1 del mes',
     'pasos': [{'en': 0.1, 'cae': 1}, {'en': 2.5, 'pantalla': 'hoja'}, {'en': 2.7, 'tira': 1, 'dur': 2.0}, {'en': 5.0, 'tira': 0, 'dur': 0.7}, {'en': 5.6, 'pantalla': 'blanco'},
               {'en': 7.0, 'gira': [58, 0, -24], 'dur': 0.9}, {'en': 7.0, 'a': [300, 1140, 0.6], 'dur': 0.9}, {'en': 7.6, 'despieza': desp},
               {'en': 15.0, 'junta': 1}, {'en': 15.3, 'gira': [14, -20, 0], 'dur': 0.8}, {'en': 15.3, 'a': [540, 1040, 1], 'dur': 0.8}, {'en': 16.0, 'pantalla': 'aviso'},
               {'en': 19.0, 'a': [250, 1060, 0.66], 'dur': 0.7}],
     'tarjeta': {'en': 19.2, 'clip': 'ajuste-resumen', 'desde': 'a-1.2', 'espera': 0.1, 'crop': {'y': 640, 'h': 520}, 'x': 470, 'y': 900, 'w': 580, 'giro': 2}},
  ]})

# ── A13 · metáfora plana + encuesta (r048): 20 s, blanco liso, ilustración plana 2D ──
guarda({
  'id': 'a13-el-mismo-cafe-dos-veces', 'modelo': 'A13', 'estilo': 'plano', 'tema': 'claro', 'fondo': 'liso', 'colorFondo': '#FFFFFF',
  'titulo': '¿Pagarías dos veces el mismo café?', 'biblio': 'ronda6', 'pulso': 0.8, 'primerTiempo': 0, 'total': 20.0, 'portada': 1.5,
  'musica': '1-chill-lofi-theme.mp3', 'musicaDesde': 40.0, 'rotulo': '',
  'texto': '¿Pagarías dos veces el mismo café? ¿Y la misma factura de un proveedor? Una vez al mes, compara cada proveedor con los meses anteriores: mismo importe dos veces en una semana o una subida sin avisar, pregunta. ¿Lo haces?\n\n#autonomos #proveedores #ahorro #facturas\n\nImportes de ejemplo.',
  'fx': [['pop', 0.05], ['pop', 0.95], ['trazo', 3.2], ['zas', 5.5], ['pop', 5.85], ['pop', 6.0], ['pop', 9.15], ['pop', 9.35], ['pop', 9.55], ['ding', 10.3], ['ding', 11.0],
         ['pop', 12.65], ['pop', 12.8], ['tic', 13.3], ['tic', 13.7], ['tic', 14.1], ['pop', 15.0], ['clic', 16.2], ['acorde', 18.0], ['trazo', 18.15]],
  'escenas': [
    {'tipo': 'plano2d', 'modo': 'tazas', 'ini': 0, 'fin': 5.5, 'mesa': 1130, 'y': 980, 't1': 0, 't2': 0.9, 'tacha': 3.2,
     'rotulos': [{'en': 0, 'txt': '¿Pagarías **dos veces**\nel mismo café?', 'quieto': True}, {'en': 3.0, 'txt': 'Claro que no.'}]},
    {'tipo': 'plano2d', 'modo': 'facturas', 'ini': 5.5, 'fin': 9.0, 'y': 960, 'importe': '49,90 €', 'fechas': ['3 nov', '6 nov'], 'ejemplo': 'Ejemplo · mismo importe, a 3 días', 'igual': 1.4,
     'rotulos': [{'en': 5.5, 'txt': '¿Y la misma factura\nde un **proveedor**?'}]},
    {'tipo': 'plano2d', 'modo': 'columnas', 'ini': 9.0, 'fin': 12.5, 'yBase': 980, 'ySenales': 1110,
     'meses': [{'mes': 'Sep', 'alto': 170, 'txt': '49,90'}, {'mes': 'Oct', 'alto': 170, 'txt': '49,90'}, {'mes': 'Nov', 'alto': 340, 'doble': 1, 'txt': '49,90 × 2'}],
     'senales': ['Mismo importe 2 veces en una semana', 'Sube sin avisar'], 'senalesEn': [1.3, 2.0], 'pie': 'Importes de ejemplo',
     'rotulos': [{'en': 9.0, 'txt': 'Una vez al mes:\n**compara cada proveedor**'}]},
    {'tipo': 'encuesta', 'ini': 12.5, 'fin': 15.0, 'y': 860, 'llenaEn': 0.8, 'opciones': [{'txt': 'Sí'}, {'txt': 'Aún no', 'llena': 0.7}],
     'rotulos': [{'en': 12.5, 'txt': '¿Lo haces?', 'tam': 96}]},
    {'tipo': 'fugas2d', 'ini': 15.0, 'fin': 18.0, 'y': 640, 'proveedor': 'Proveedor de ejemplo', 'importe': '49,90 €', 'fechas': ['3 nov', '6 nov'], 'marcaY': 256,
     'pie': 'Tarjeta dibujada con los textos de la app · ejemplo', 'rotulos': [{'en': 15.0, 'txt': '**Nokfi** lo marca'}]},
    {'tipo': 'plano2d', 'modo': 'final', 'ini': 18.0, 'fin': 20.0, 'y': 1000, 'yLogo': 1330, 'sale': 'nada',
     'rotulos': [{'en': 18.0, 'txt': 'Envíaselo a quien\n**paga sin mirar**'}]},
  ]})

# ── A14 · mapa de luz (r054): 18 s, marino liso, sin rejilla ──
guarda({
  'id': 'a14-que-te-avise-cuando-pase', 'modelo': 'A14', 'estilo': 'luz', 'tema': 'oscuro', 'fondo': 'liso', 'colorFondo': '#0B1A33',
  'titulo': 'No mires si ha pasado: que te avise cuando pase', 'biblio': 'ronda6', 'pulso': 0.8, 'primerTiempo': 0, 'total': 18.0, 'portada': 11.5,
  'musica': '3-music-promotion.mp3', 'musicaDesde': 18.0, 'rotulo': '',
  'texto': 'No mires si ya te han pagado: que te avise cuando pase. Con el Nokfi Trigger de n8n (o los webhooks de Nokfi), una factura cobrada, una emitida o un plazo a 7 días encienden tu hoja, tu correo o el chat del equipo. Webhooks reales en Pro y Max; de prueba, en todos los planes.\n\n#automatizacion #n8n #autonomos #webhooks',
  'fx': [['pulso', 0.0], ['pulso', 2.5], ['zas', 4.6], ['ping', 5.5], ['zas', 7.1], ['ping', 8.0], ['zas', 9.6], ['ping', 10.5], ['acorde', 12.0], ['pop', 13.0], ['acorde', 16.0], ['clic', 16.3], ['clic', 16.8], ['clic', 17.3]],
  'escenas': [
    {'tipo': 'mapaLuz', 'ini': 0, 'fin': 18.0, 'sale': 'nada', 'centro': [540, 1000], 'recarga': 4.5, 'late': 12.0, 'alejar': 12.0, 'cierre': 16.0, 'yLogo': 1540,
     'destinos': [{'icono': 'hoja', 'txt': 'Hoja de cálculo', 'en': [230, 730], 'curva': 0.45}, {'icono': 'correo', 'txt': 'Correo', 'en': [850, 730], 'curva': -0.45}, {'icono': 'chat', 'txt': 'Chat del equipo', 'en': [540, 1330], 'curva': 0.5}],
     'eventos': [{'en': 4.6, 'hacia': 0}, {'en': 7.1, 'hacia': 1}, {'en': 9.6, 'hacia': 2}], 'apagaEn': [16.3, 16.8, 17.3],
     'rotulos': [{'en': 0, 'txt': '¿Cuántas veces miras\nsi **ya te han pagado**?', 'quieto': True}, {'en': 2.5, 'txt': '**Que te avise**\ncuando pase.'},
                 {'en': 4.5, 'txt': 'Factura cobrada', 'sub': 'invoice.paid'}, {'en': 7.0, 'txt': 'Factura emitida', 'sub': 'invoice.issued'},
                 {'en': 9.5, 'txt': 'Plazo fiscal en 7 días', 'sub': 'fiscal.deadline · p. ej. el 303'}, {'en': 12.0, 'txt': '**No mires** si ha pasado:\nque te avise cuando pase.', 'tam': 62},
                 {'en': 13.0, 'txt': 'Tú eliges los eventos', 'sub': 'Nokfi Trigger en n8n · o Webhooks en Nokfi'}, {'en': 16.0, 'txt': 'Webhooks reales en **Pro y Max**', 'sub': 'de prueba, en todos los planes', 'tam': 60}],
     'pies': [{'en': 0, 'txt': ''}, {'en': 13.0, 'txt': 'Desarrolladores → Webhooks · modo prueba'}, {'en': 16.0, 'txt': ''}],
     'tarjeta': {'en': 13.0, 'hasta': 16.0, 'clip': 'eventos-webhook', 'desde': 'ev-2.6', 'espera': 0.1, 'crop': {'y': 140, 'h': 1060}, 'x': 150, 'y': 600, 'w': 780}},
  ]})
