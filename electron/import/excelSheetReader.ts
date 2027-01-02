import fs from 'fs';
import path from 'path';
import ExcelJS from 'exceljs';
import { decryptOfficeBuffer, isEncryptedOfficeFile } from './officeDecrypt';

export interface ExpandedRow {
  rowNumber: number;
  values: unknown[]; // 0-indexed (col A = index 0)
  hasVerticalMerge: boolean;
  mergedCols: number[]; // 0-indexed columns propagated from a vertical merge master
}

export interface ExpandedSheet {
  name: string;
  rows: ExpandedRow[];
  verticalMergeCount: number;
}

function colLettersToIndex(letters: string): number {
  let num = 0;
  const up = letters.toUpperCase();
  for (let i = 0; i < up.length; i++) {
    num = num * 26 + (up.charCodeAt(i) - 64);
  }
  return num; // 1-indexed
}

function parseCellRef(ref: string): { col: number; row: number } | null {
  const m = /^([A-Z]+)(\d+)$/i.exec(ref.trim());
  if (!m) return null;
  return { col: colLettersToIndex(m[1]), row: parseInt(m[2], 10) };
}

export function normStr(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if ('result' in obj && obj.result !== undefined && obj.result !== null) return normStr(obj.result);
    if ('text' in obj && typeof obj.text === 'string') return obj.text.replace(/\s+/g, ' ').trim();
    if ('richText' in obj && Array.isArray(obj.richText)) {
      return (obj.richText as Array<{ text?: string }>)
        .map((x) => x.text || '')
        .join('')
        .replace(/\s+/g, ' ')
        .trim();
    }
    if (val instanceof Date && !Number.isNaN(val.getTime())) {
      return val.toISOString().slice(0, 10);
    }
    return '';
  }
  return String(val).replace(/\s+/g, ' ').trim();
}

export function normHeader(val: unknown): string {
  return normStr(val)
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function excelDateToIso(val: unknown): string {
  if (val === null || val === undefined || val === '') return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  if (typeof val === 'object' && val !== null && 'result' in (val as Record<string, unknown>)) {
    return excelDateToIso((val as Record<string, unknown>).result);
  }
  if (typeof val === 'number' && val > 20000 && val < 70000) {
    const d = new Date(Math.round((val - 25569) * 86400 * 1000));
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  const s = normStr(val);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmY = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (dmY) {
    const day = dmY[1].padStart(2, '0');
    const mon = dmY[2].padStart(2, '0');
    const yr = dmY[3].length === 2 ? `20${dmY[3]}` : dmY[3];
    return `${yr}-${mon}-${day}`;
  }
  const num = Number(s);
  if (!Number.isNaN(num) && num > 20000 && num < 70000) {
    const d = new Date(Math.round((num - 25569) * 86400 * 1000));
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  return '';
}

export function excelTimeToStr(val: unknown): string {
  if (val === null || val === undefined || val === '') return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return `${String(val.getUTCHours()).padStart(2, '0')}:${String(val.getUTCMinutes()).padStart(2, '0')}`;
  }
  if (typeof val === 'number' && val >= 0 && val < 1) {
    const totalMin = Math.round(val * 24 * 60);
    const h = Math.floor(totalMin / 60) % 24;
    const m = totalMin % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  const s = normStr(val);
  const num = Number(s);
  if (!Number.isNaN(num) && num > 0 && num < 1) {
    const totalMin = Math.round(num * 24 * 60);
    const h = Math.floor(totalMin / 60) % 24;
    const m = totalMin % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  return s.slice(0, 8);
}

export function isLikelyCausa(s: string): boolean {
  return /\d+\s*\/\s*\d{2,4}/.test(s);
}

export async function loadExcelWorkbook(filePath: string, password = ''): Promise<ExcelJS.Workbook> {
  let buf: Buffer = fs.readFileSync(filePath);
  if (isEncryptedOfficeFile(buf)) {
    const dec = decryptOfficeBuffer(buf, password);
    if (!dec) {
      throw new Error(`El archivo "${path.basename(filePath)}" está protegido con contraseña y la clave no es correcta.`);
    }
    buf = dec;
  }
  const wb = new ExcelJS.Workbook();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await wb.xlsx.load(buf as any);
  return wb;
}

/**
 * Lee un libro Excel EXPANDIENDO TODAS LAS CELDAS COMBINADAS VERTICALES (ws.model.merges).
 * Si una causa (ej. 148/2026) está combinada en 2 o más filas para capturar múltiples imputados,
 * TODAS las sub-filas heredan los valores combinados (causa, carpeta, fecha, delito, juez, etc.)
 * conservando cada sub-fila su propio imputado/víctima/resolución.
 */
export async function readWorkbookSheetsExpanded(
  filePath: string,
  password = '',
  sheetFilter: (sheetName: string) => boolean = () => true
): Promise<{ allSheetNames: string[]; sheets: ExpandedSheet[] }> {
  const wb = await loadExcelWorkbook(filePath, password);
  const allSheetNames = wb.worksheets.map((w) => w.name);
  const sheets: ExpandedSheet[] = [];

  for (const ws of wb.worksheets) {
    if (!sheetFilter(ws.name)) continue;

    // 1. Mapear todos los merges verticales: key = "row:col" (1-indexed) -> master value
    const mergedValueMap = new Map<string, unknown>();
    const verticalMergeRows = new Map<number, Set<number>>(); // rowNumber -> set of 0-indexed merged cols
    let verticalMergeCount = 0;

    const merges = (ws.model?.merges || []) as string[];
    for (const range of merges) {
      const parts = String(range).split(':');
      if (parts.length !== 2) continue;
      const start = parseCellRef(parts[0]);
      const end = parseCellRef(parts[1]);
      if (!start || !end) continue;
      if (end.row > start.row) {
        verticalMergeCount++;
        const masterVal = ws.getRow(start.row).getCell(start.col).value;
        for (let r = start.row + 1; r <= end.row; r++) {
          let colSet = verticalMergeRows.get(r);
          if (!colSet) {
            colSet = new Set<number>();
            verticalMergeRows.set(r, colSet);
          }
          for (let c = start.col; c <= end.col; c++) {
            mergedValueMap.set(`${r}:${c}`, masterVal);
            colSet.add(c - 1);
          }
        }
      }
    }

    // 2. Extraer filas densas con valores combinados propagados
    const maxCols = Math.max(ws.columnCount || 0, 1);
    const rows: ExpandedRow[] = [];

    for (let r = 1; r <= ws.rowCount; r++) {
      const excelRow = ws.getRow(r);
      const rawVals = Array.isArray(excelRow.values) ? (excelRow.values as unknown[]) : [];
      const rowLen = Math.max(rawVals.length - 1, maxCols);
      const mergedColSet = verticalMergeRows.get(r);
      const vals: unknown[] = [];
      let hasAnyContent = false;
      let hasOwnNonMergedContent = false;

      for (let c = 1; c <= rowLen; c++) {
        let v: unknown = rawVals[c];
        const isMergedSub = mergedValueMap.has(`${r}:${c}`);
        if ((v === undefined || v === null || v === '') && isMergedSub) {
          v = mergedValueMap.get(`${r}:${c}`);
        } else if (v !== undefined && v !== null && normStr(v) !== '') {
          hasOwnNonMergedContent = true;
        }
        const finalVal = v ?? '';
        if (normStr(finalVal) !== '') hasAnyContent = true;
        vals.push(finalVal);
      }

      // Omitir filas totalmente vacías o donde SOLO se propagaron merges sin ningún dato propio
      if (!hasAnyContent) continue;
      if (mergedColSet && mergedColSet.size > 0 && !hasOwnNonMergedContent) continue;

      rows.push({
        rowNumber: r,
        values: vals,
        hasVerticalMerge: Boolean(mergedColSet && mergedColSet.size > 0),
        mergedCols: mergedColSet ? Array.from(mergedColSet) : [],
      });
    }

    sheets.push({ name: ws.name, rows, verticalMergeCount });
  }

  return { allSheetNames, sheets };
}
