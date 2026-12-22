import { FileReadError } from './fileErrors.js';

/**
 * S21 — extracto del banco, leído en el navegador: Excel, CSV, ODS o Norma 43.
 * Cada banco exporta a su manera (cabecera a media hoja, cargo y abono en columnas
 * distintas, el más nuevo arriba o abajo…): se busca la fila de títulos y se reconocen
 * las columnas por su nombre. Del archivo solo salen fecha, importe y concepto.
 */
export const BANK_EXT = ['.xlsx', '.xls', '.ods', '.csv', '.txt', '.n43', '.q43', '.c43', '.aeb', '.43'];

const fold = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const pad = (n) => String(n).padStart(2, '0');
const real = (y, m, d) => { const x = new Date(Date.UTC(y, m - 1, d)); return x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? `${y}-${pad(m)}-${pad(d)}` : null; };

export function bankDate(v) {
  if (v instanceof Date) { if (Number.isNaN(v.getTime())) return null; const r = new Date(v.getTime() + 60000); return `${r.getFullYear()}-${pad(r.getMonth() + 1)}-${pad(r.getDate())}`; }
  const s = String(v ?? '').trim();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/.exec(s);
  if (m) return real(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?!\d)/.exec(s);
  return m ? real(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[2], +m[1]) : null;
}

/** «-1.234,56 €», «1,234.56», «12,50-», «(12,50)» → número (o null). */
export function bankAmount(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v ?? '').replace(/[−–]/g, '-').replace(/eur(os)?|€|\s|'/gi, '');
  if (!/^[-+(]?[\d.,]+[-+)]?$/.test(s) || !/\d/.test(s)) return null;
  const neg = /^-|-$|^\(.*\)$/.test(s);
  s = s.replace(/[-+()]/g, '');
  const dec = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
  const sep = s[dec], other = sep === ',' ? '.' : ',';
  // Un solo separador con 3 cifras detrás («1.100») es de miles; repetido, también.
  const thousands = dec >= 0 && !s.includes(other) && (s.split(sep).length > 2 || s.length - dec - 1 === 3);
  s = dec < 0 || thousands ? s.replace(/[.,]/g, '') : `${s.slice(0, dec).replace(/[.,]/g, '')}.${s.slice(dec + 1)}`;
  const n = Number(s);
  return Number.isFinite(n) ? (neg ? -n : n) : null;
}

/** CSV → filas de texto. El separador es el que más se repite fuera de comillas. */
export function csvRows(text) {
  const count = {};
  let quoted = false;
  for (const ch of text.slice(0, 20000)) { if (ch === '"') quoted = !quoted; else if (!quoted && ';\t|,'.includes(ch)) count[ch] = (count[ch] || 0) + 1; }
  // La coma decimal de «-12,50» no es un separador: con puntos y comas (o tabuladores), mandan ellos.
  const sep = [';', '\t', '|'].find(c => count[c] >= Math.max(1, (count[','] || 0) / 4)) || ',';
  const rows = []; let row = [], cell = ''; quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += ch; }
    else if (ch === '"') quoted = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

/* ── Columnas por su título (los 6 idiomas de Nokfi) ── */
const H = {
  date: /fecha|^f\.? ?(valor|oper|contab)|\bdate\b|datum|buchungstag|^data\b|^giorno/,
  valueDate: /valor|value|valuta|wert|waluty|valeur/,
  balance: /saldo|balance|solde|kontostand|disponible/,
  amount: /importe|amount|betrag|importo|montant|kwota|cantidad|^euros?$|umsatz/,
  in: /abono|haber|ingreso|entrada|credit|paid in|money in|entrate|accredit|gutschrift|uznani|haben|avere/,
  out: /cargo|\bdebe\b|gasto|salida|adeudo|debit|paid out|money out|uscite|addebit|lastschrift|obciaz|\bsoll\b|\bdare\b/,
  currency: /divisa|moneda|currency|wahrung|devise|waluta/,
  state: /^(state|status|estado)$/,
  fee: /^(fee|comision)$/,
  text: /concep|descrip|movim|detall|mas datos|observ|benefic|ordenante|partner|payee|name|referenc|remit|coment|verwendung|empfanger|libell|causale|descriz|opis|tytul|nadawca|operacion|informac|motivo/
};
const BAD_STATE = /pend|revert|declin|anulad|cancel|rechaz|fail/;

function findColumns(row) {
  const h = row.map(fold), used = new Set();
  const take = (re, not) => { const i = h.findIndex((x, k) => x && !used.has(k) && re.test(x) && !(not && not.test(x))); if (i >= 0) used.add(i); return i; };
  const c = {};
  c.date = take(H.date, H.valueDate);
  c.date2 = take(H.date);
  if (c.date < 0) { c.date = c.date2; c.date2 = -1; }
  if (c.date < 0) return null;
  c.balance = take(H.balance, /disponible/); if (c.balance < 0) c.balance = take(H.balance);
  // Dos columnas (abonos y cargos) o una sola con signo.
  c.amount = -1; c.in = take(H.in, H.out); c.out = take(H.out, H.in);
  const single = h.some((x, i) => i !== c.in && i !== c.out && !used.has(i) && H.amount.test(x));
  if (c.in < 0 || c.out < 0 || single) {
    [c.in, c.out].forEach(i => used.delete(i));
    c.in = c.out = -1;
    c.amount = take(H.amount);
    if (c.amount < 0) return null;
  }
  c.currency = take(H.currency); c.state = take(H.state); c.fee = take(H.fee);
  c.text = h.map((x, i) => (!used.has(i) && H.text.test(x) && !/iban|\bbic\b|cuenta|account/.test(x) ? i : -1)).filter(i => i >= 0);
  if (!c.text.length) c.text = h.map((_, i) => i).filter(i => !used.has(i));
  return c;
}

/** Sin títulos: la columna de fechas, la primera de importes y los textos. */
function guessColumns(rows) {
  const width = Math.max(0, ...rows.map(r => r.length)), share = (i, f) => { const v = rows.map(r => r[i]).filter(x => x !== '' && x != null); return v.length >= rows.length / 2 ? v.filter(f).length / v.length : 0; };
  const cols = Array.from({ length: width }, (_, i) => i);
  const dates = cols.filter(i => share(i, x => bankDate(x)) > 0.8), nums = cols.filter(i => !dates.includes(i) && share(i, x => bankAmount(x) !== null) > 0.8);
  if (!dates.length || !nums.length) return null;
  return { date: dates[0], date2: -1, amount: nums[0], in: -1, out: -1, balance: -1, currency: -1, state: -1, fee: -1, text: cols.filter(i => !dates.includes(i) && !nums.includes(i)) };
}

/** Filas de la hoja → { movements, balance, skipped } o null si no parece un extracto. */
export function parseBankRows(matrix, today) {
  const rows = matrix.filter(r => r.some(x => x !== '' && x != null));
  let cols = null, from = 0;
  for (let i = 0; i < Math.min(rows.length, 60) && !cols; i++) {
    const c = findColumns(rows[i]);
    if (c && rows.slice(i + 1, i + 6).some(r => bankDate(r[c.date]) || (c.date2 >= 0 && bankDate(r[c.date2])))) { cols = c; from = i + 1; }
  }
  cols ||= guessColumns(rows);
  if (!cols) return null;
  const at = (r, i) => (i >= 0 ? r[i] : '');
  const movements = [], balances = [];
  let skipped = 0;
  for (const r of rows.slice(from)) {
    const date = bankDate(at(r, cols.date)) || bankDate(at(r, cols.date2));
    let amount = cols.amount >= 0 ? bankAmount(at(r, cols.amount)) : null;
    if (cols.amount < 0) { const i = bankAmount(at(r, cols.in)), o = bankAmount(at(r, cols.out)); if (i !== null || o !== null) amount = Math.abs(i || 0) - Math.abs(o || 0); }
    if (!date && amount === null) continue;
    amount = amount === null ? null : Math.round((amount - Math.abs(bankAmount(at(r, cols.fee)) || 0)) * 100) / 100;
    const cur = fold(at(r, cols.currency));
    if (!date || date > today || !amount || (cur && !/^(eur|euros?|€|978)$/.test(cur)) || BAD_STATE.test(fold(at(r, cols.state)))) { if (date || amount) skipped++; continue; }
    const concept = [...new Set(cols.text.map(i => (r[i] instanceof Date ? '' : String(r[i] ?? '').replace(/\s+/g, ' ').trim())).filter(Boolean))].join(' · ');
    movements.push({ date, amount, concept });
    balances.push(bankAmount(at(r, cols.balance)));
  }
  return movements.length ? { movements, balance: lastBalance(movements, balances), skipped } : null;
}

/** El saldo final, esté el movimiento más nuevo arriba o abajo. */
function lastBalance(mv, bal) {
  const n = mv.length;
  if (!n || bal.some(b => b === null)) return null;
  let up = 0, down = 0;
  for (let i = 1; i < n; i++) {
    if (Math.abs(bal[i - 1] + mv[i].amount - bal[i]) < 0.015) up++;
    if (Math.abs(bal[i] + mv[i - 1].amount - bal[i - 1]) < 0.015) down++;
  }
  const newestFirst = up !== down ? down > up : mv[0].date > mv[n - 1].date;
  const i = newestFirst ? 0 : n - 1;
  return { amount: bal[i], date: mv[i].date };
}

/** Norma 43 (cuaderno 43 de la AEB): líneas de 80 caracteres que empiezan por 11, 22, 23, 33 y 88. */
export function parseNorma43(text, today) {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (!/^11\d{18}\d{12}/.test(lines[0] || '')) return null;
  const day = (s) => (/^\d{6}$/.test(s) ? real(2000 + +s.slice(0, 2), +s.slice(2, 4), +s.slice(4, 6)) : null);
  const cents = (s) => (/^\d+$/.test(s) ? Number(s) / 100 : null);
  const movements = []; let skipped = 0, end = null, balance = 0, eur = true, cur = null, ok = true;
  for (const l of lines) {
    const code = l.slice(0, 2);
    if (code === '11') { eur = [' ', '', '978'].includes(l.slice(47, 50).trim() || ' '); const d = day(l.slice(26, 32)); if (d && (!end || d > end)) end = d; cur = null; }
    else if (code === '22') {
      const date = day(l.slice(10, 16)), a = cents(l.slice(28, 42));
      cur = { date, amount: l[27] === '1' ? -a : a, concept: '', ref: l.slice(52, 80).replace(/\s+/g, ' ').trim() };
      if (!eur || !date || !a || date > today) { skipped++; cur = null; } else movements.push(cur);
    } else if (code === '23' && cur) cur.concept = `${cur.concept} ${l.slice(4, 42).trim()} ${l.slice(42, 80).trim()}`.replace(/\s+/g, ' ').trim();
    else if (code === '33' && eur) { const b = cents(l.slice(59, 73)); if (b === null) ok = false; else balance += l[58] === '1' ? -b : b; }
  }
  if (!movements.length) return null;
  const list = movements.map(({ ref, ...m }) => ({ ...m, concept: m.concept || ref.replace(/^0+$/, '') }));
  const last = list.reduce((d, m) => (m.date > d ? m.date : d), '');
  return { movements: list, balance: ok && lines.some(l => l.startsWith('33')) ? { amount: Math.round(balance * 100) / 100, date: end && end >= last && end <= today ? end : last } : null, skipped };
}

export async function readBankFile(file, today) {
  const { extOf, decodeCsv } = await import('./fileReaders.js');
  const ext = extOf(file.name);
  if (!BANK_EXT.includes(ext)) throw new FileReadError('ERR_FILE_TYPE', file.name);
  if (file.size > 5 * 1024 * 1024) throw new FileReadError('ERR_FILE_TOO_BIG', file.name);
  let out = null;
  try {
    const buffer = await file.arrayBuffer();
    if (['.xlsx', '.xls', '.ods'].includes(ext)) {
      const XLSX = await import('xlsx');
      // raw: hay bancos cuyo «.xls» es en realidad una página HTML; así sus importes llegan como texto.
      const wb = XLSX.read(buffer, { type: 'array', cellDates: true, raw: true });
      for (const name of wb.SheetNames) { out = parseBankRows(XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '', raw: true }), today); if (out) break; }
    } else {
      const text = decodeCsv(buffer);
      out = parseNorma43(text, today) || parseBankRows(csvRows(text), today);
    }
  } catch { throw new FileReadError('ERR_XLSX_READ', file.name); }
  return out;
}

/** Tandas para el servidor (máx. 3000), sin partir un día: así no se confunden dos movimientos iguales. */
export function chunksByDay(movements, max = 2500) {
  const list = movements.map((m, i) => ({ m, i })).sort((a, b) => a.m.date.localeCompare(b.m.date) || a.i - b.i).map(x => x.m);
  const out = [[]];
  for (const m of list) {
    const cur = out[out.length - 1];
    if (cur.length >= max && cur[cur.length - 1].date !== m.date) out.push([m]); else cur.push(m);
  }
  return out;
}
