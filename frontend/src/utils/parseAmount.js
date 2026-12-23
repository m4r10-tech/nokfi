/** Un importe escrito a mano, con coma o con punto: «900», «1.028,50», «1,028.50», «1.000» → número, o NaN. */
export function parseAmount(s) {
  const x = String(s).trim().replace(/[\s€%]/g, '');
  if (!/^\d[\d.,]*$/.test(x)) return NaN;
  const last = Math.max(x.lastIndexOf(','), x.lastIndexOf('.'));
  if (last < 0) return Number(x);
  const one = !/[.,]/.test(x.slice(0, last)), tail = x.slice(last + 1);
  // Un solo separador con tres cifras detrás son miles (salvo «0,125»).
  if (one && tail.length === 3 && !/^0+$/.test(x.slice(0, last))) return Number(x.replace(/[.,]/g, ''));
  const same = x.split(x[last]).length > 2; // «1.000.000»
  return same ? Number(x.replace(/[.,]/g, '')) : Number(`${x.slice(0, last).replace(/[.,]/g, '')}.${tail || 0}`);
}
