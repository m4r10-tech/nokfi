/**
 * Datos fiscales y de cotización de España para las calculadoras (sesión 10).
 * Todo orientativo: revisar cada enero cuando salga la orden de cotización.
 */

// IVA (península y Baleares).
export const VAT_RATES = [21, 10, 4, 0];

// Retenciones de IRPF habituales en factura.
export const WITHHOLDINGS = [15, 7, 19, 1, 0];

/**
 * Autónomos: cotización por ingresos reales (RDL 13/2022). Bases mínimas por
 * tramo de rendimiento neto mensual: en 2027 siguen las de 2025 (RDL 46/2026,
 * art. 3.4, BOE 16-12-2026). El tipo sube al 31,60 % (28,30 CC + 1,30 AT/EP
 * + 0,90 cese + 0,10 FP + 1,00 MEI): cuota = base × tipo.
 * Revisar cada año cuando salga la orden de cotización.
 * [hasta (rendimiento neto €/mes), base mínima €/mes]
 */
export const AUTONOMO_TABLE_YEAR = 2027;
export const AUTONOMO_RATE = 31.6;
const AUTONOMO_BASES = [
  [670, 653.59], [900, 718.95], [1166.70, 849.67],
  [1300, 950.98], [1500, 960.78], [1700, 960.78], [1850, 1143.79],
  [2030, 1209.15], [2330, 1274.51], [2760, 1356.21], [3190, 1437.91],
  [3620, 1519.61], [4050, 1601.31], [6000, 1732.03], [Infinity, 1928.10]
];
/** [hasta, base mínima, cuota mínima] */
export const AUTONOMO_TABLE = AUTONOMO_BASES.map(([upTo, base]) => [upTo, base, Math.round(base * AUTONOMO_RATE) / 100]);
// Tarifa plana: 80 € de cuota (RDL 46/2026, art. 3.6) + el MEI (1 % en 2027), que se paga aparte → unos 89,60 €/mes.
export const AUTONOMO_FLAT_BASE = 80;
export const AUTONOMO_FLAT_MEI = 9.6;
export const AUTONOMO_FLAT_RATE = AUTONOMO_FLAT_BASE + AUTONOMO_FLAT_MEI;
export const AUTONOMO_GENERIC_EXPENSES = 0.07; // 7 % de gastos genéricos (3 % si es societario)

/**
 * Empresa: cotización a cargo del empleador (régimen general), en %.
 * MEI 2027: 0,83 % empresa. Base máxima 2027: 5.341,20 €/mes, la del proyecto de
 * orden que publica la Seguridad Social (Noticias RED 17/2026, 29-12-2026):
 * confirmarla cuando salga la orden en el BOE (en 2026 salió el 31 de marzo).
 */
export const EMPLOYER_RATES_YEAR = 2027;
export const EMPLOYER_RATES = { cc: 23.6, unemployment_indef: 5.5, unemployment_temp: 6.7, fogasa: 0.2, fp: 0.6, mei: 0.83 };
export const BASE_MAX_MONTHLY = 5341.2;
export const WORK_HOURS_YEAR = 1760;

export function autonomoQuota(netMonthly) {
  const i = AUTONOMO_TABLE.findIndex(([upTo]) => netMonthly <= upTo);
  const [, base, quota] = AUTONOMO_TABLE[i];
  return { bracket: i + 1, base, quota };
}
