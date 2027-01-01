/**
 * Utilidades de normalización y validación para evitar duplicados
 * (por acentos, mayúsculas, espacios dobles o ceros a la izquierda)
 * y errores comunes de captura (fechas invertidas, campos vacíos).
 */

export function normalizeTextKey(val: unknown): string {
  return String(val ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
}

/**
 * Normaliza números de causa penal para detectar equivalentes:
 * Ej.: "3/2026", "03/2026", " 003 / 2026 " => "3/2026"
 */
export function normalizeCausaKey(val: unknown): string {
  const clean = normalizeTextKey(val).replace(/\s*\/\s*/g, '/');
  const m = clean.match(/^0*(\d+)\/(\d{2,4})(.*)$/);
  if (m) {
    const num = String(parseInt(m[1], 10));
    const yr = m[2].length === 2 ? `20${m[2]}` : m[2];
    return `${num}/${yr}${m[3] || ''}`;
  }
  return clean;
}

/**
 * Valida que una fecha final no sea anterior a una fecha inicial (formato YYYY-MM-DD).
 */
export function validateDateOrder(startDate: unknown, endDate: unknown, startLabel: string, endLabel: string): string | null {
  const s = String(startDate || '').trim();
  const e = String(endDate || '').trim();
  if (!s || !e) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s) && /^\d{4}-\d{2}-\d{2}$/.test(e) && e < s) {
    return `La ${endLabel} (${e}) no puede ser anterior a la ${startLabel} (${s}).`;
  }
  return null;
}

/**
 * Valida que una hora final no sea anterior a una hora inicial (formato HH:MM).
 */
export function validateTimeOrder(startTime: unknown, endTime: unknown, startLabel: string, endLabel: string): string | null {
  const s = String(startTime || '').trim();
  const e = String(endTime || '').trim();
  if (!s || !e) return null;
  if (/^\d{2}:\d{2}/.test(s) && /^\d{2}:\d{2}/.test(e) && e.slice(0, 5) < s.slice(0, 5)) {
    return `La ${endLabel} (${e.slice(0, 5)}) no puede ser anterior a la ${startLabel} (${s.slice(0, 5)}).`;
  }
  return null;
}
