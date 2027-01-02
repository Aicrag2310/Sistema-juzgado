import fs from 'fs';
import path from 'path';
import ExcelJS from 'exceljs';
import { localDb } from '../db/database';
import { decryptOfficeBuffer, isEncryptedOfficeFile } from '../import/officeDecrypt';

export interface PreviewRow {
  rowNumber: number;
  numCol: string;
  concepto: string;
  meses: number[];
  hasFormulaInMonths: boolean;
  suggestedType: 'data' | 'section' | 'total' | 'skip';
  suggestedSectionName: string;
  modoTotal: 'SUM' | 'LAST';
}

export interface TemplatePreviewResult {
  ok: boolean;
  error?: string;
  filePath?: string;
  fileName?: string;
  sheets?: string[];
  selectedSheet?: string;
  detectedStartRow?: number;
  colNum?: number;
  colConcepto?: number;
  colEnero?: number;
  colTotal?: number;
  celdaMes?: string;
  rows?: PreviewRow[];
}

export interface SavePlantillaPayload {
  anio: number;
  nombre: string;
  filePath: string;
  password?: string;
  hojaNombre: string;
  filaInicio: number;
  colNum: number;
  colConcepto: number;
  colEnero: number;
  colTotal: number;
  celdaMes: string;
  mesCorte: string;
  conservarValores: boolean;
  rows: Array<{
    rowNumber: number;
    numCol: string;
    concepto: string;
    type: 'data' | 'section' | 'total' | 'skip';
    sectionName?: string;
    modoTotal?: 'SUM' | 'LAST';
    meses: number[];
  }>;
}

function cellText(cell: ExcelJS.Cell): string {
  const val = cell.value;
  if (val === null || val === undefined) return '';
  if (typeof val === 'object') {
    const o = val as unknown as Record<string, unknown>;
    if ('richText' in o && Array.isArray(o.richText)) {
      return (o.richText as Array<{ text?: string }>).map((x) => x.text || '').join('').replace(/\s+/g, ' ').trim();
    }
    if ('result' in o && o.result !== undefined && o.result !== null) {
      if (typeof o.result === 'object') return '';
      return String(o.result).replace(/\s+/g, ' ').trim();
    }
    if ('text' in o && typeof o.text === 'string') return o.text.replace(/\s+/g, ' ').trim();
    return '';
  }
  return String(val).replace(/\s+/g, ' ').trim();
}

function cellNum(cell: ExcelJS.Cell): number {
  const val = cell.value;
  if (val === null || val === undefined || val === '') return 0;
  if (typeof val === 'number') return Number.isFinite(val) ? Math.round(val) : 0;
  if (typeof val === 'object') {
    const o = val as unknown as Record<string, unknown>;
    if ('result' in o && typeof o.result === 'number' && Number.isFinite(o.result)) {
      return Math.round(o.result);
    }
  }
  const parsed = Number(cellText(cell));
  return Number.isFinite(parsed) ? Math.round(parsed) : 0;
}

function hasFormula(cell: ExcelJS.Cell): boolean {
  const val = cell.value;
  return Boolean(val && typeof val === 'object' && ('formula' in val || 'sharedFormula' in val));
}

async function loadWorkbookSafe(filePath: string, password = ''): Promise<{ wb: ExcelJS.Workbook; rawBuf: Buffer }> {
  let rawBuf: Buffer = fs.readFileSync(filePath);
  if (isEncryptedOfficeFile(rawBuf)) {
    const dec = decryptOfficeBuffer(rawBuf, password);
    if (!dec) {
      throw new Error('El archivo está protegido con contraseña y la clave proporcionada no es correcta.');
    }
    rawBuf = dec;
  }
  const wb = new ExcelJS.Workbook();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await wb.xlsx.load(rawBuf as any);
  return { wb, rawBuf };
}

export async function previewPlantillaExcel(
  filePath: string,
  requestedSheet?: string,
  password = ''
): Promise<TemplatePreviewResult> {
  try {
    const { wb } = await loadWorkbookSafe(filePath, password);
    const sheets = wb.worksheets.map((w) => w.name);
    if (sheets.length === 0) return { ok: false, error: 'El archivo Excel no contiene hojas.' };

    const selectedSheet =
      requestedSheet && sheets.includes(requestedSheet)
        ? requestedSheet
        : sheets.find((s) => /PENAL ORAL-?1/i.test(s)) || sheets[0];
    const ws = wb.getWorksheet(selectedSheet)!;

    // Detectar fila de encabezados de meses (Enero..Diciembre)
    let headerRowNum = 6;
    let colEnero = 4; // D
    let colTotal = 16; // P
    let colNum = 2; // B
    let colConcepto = 3; // C
    let celdaMes = 'O3';

    for (let r = 1; r <= Math.min(ws.rowCount, 20); r++) {
      const row = ws.getRow(r);
      for (let c = 1; c <= Math.min(ws.columnCount, 25); c++) {
        const txt = cellText(row.getCell(c)).toUpperCase();
        if (txt === 'ENERO') {
          headerRowNum = r;
          colEnero = c;
          colConcepto = Math.max(1, c - 1);
          colNum = Math.max(1, c - 2);
          // Buscar TOTAL a la derecha de Diciembre
          for (let tc = c + 12; tc <= c + 15; tc++) {
            if (cellText(row.getCell(tc)).toUpperCase().includes('TOTAL')) {
              colTotal = tc;
              break;
            }
          }
          if (colTotal < colEnero + 12) colTotal = colEnero + 12;
          break;
        }
        if (txt === 'MES' && r <= 8) {
          celdaMes = ws.getColumn(c + 1).letter + r;
        }
      }
    }

    const rows: PreviewRow[] = [];
    let detectedStartRow = headerRowNum + 1;
    let foundFirstData = false;

    for (let r = 1; r <= ws.rowCount; r++) {
      const row = ws.getRow(r);
      const numCol = cellText(row.getCell(colNum));
      const concepto = cellText(row.getCell(colConcepto));
      const eneroText = cellText(row.getCell(colEnero));
      const isMergedTextBanner = Boolean(concepto && eneroText && concepto === eneroText && Number.isNaN(Number(eneroText)));

      const meses: number[] = [];
      let anyNumericVal = false;
      let anyRawMonthVal = false;
      let hasFormulaInMonths = false;

      for (let m = 0; m < 12; m++) {
        const c = row.getCell(colEnero + m);
        if (hasFormula(c)) hasFormulaInMonths = true;
        const raw = c.value;
        if (raw !== null && raw !== undefined && raw !== '') anyRawMonthVal = true;
        const n = cellNum(c);
        if (n !== 0) anyNumericVal = true;
        meses.push(n);
      }

      if (!numCol && !concepto && !anyRawMonthVal) continue;
      if (concepto === '.' && numCol === '.') continue;

      let suggestedType: 'data' | 'section' | 'total' | 'skip' = 'data';
      let suggestedSectionName = '';
      const upperConcepto = concepto.toUpperCase();

      if (r <= headerRowNum || isMergedTextBanner) {
        suggestedType = 'skip';
      } else if (
        hasFormulaInMonths &&
        (upperConcepto === 'TOTAL' || upperConcepto.startsWith('TOTAL DE AUDIENCIAS') || upperConcepto.startsWith('TOTAL '))
      ) {
        suggestedType = 'total';
      } else if (
        !anyRawMonthVal &&
        !anyNumericVal &&
        concepto.length > 3 &&
        (upperConcepto.includes('FAVOR DE ESPECIFICAR') ||
          upperConcepto.endsWith(':') ||
          upperConcepto.startsWith('TOTAL DE DELITOS COMETIDOS POR MUNICIPIO'))
      ) {
        suggestedType = 'section';
        suggestedSectionName = `${numCol ? `${numCol}. ` : ''}${concepto.split('(')[0].trim().replace(/:$/, '').trim()}`;
      } else if (!concepto) {
        suggestedType = 'skip';
      } else {
        suggestedType = 'data';
        if (!foundFirstData) {
          detectedStartRow = r;
          foundFirstData = true;
        }
      }

      const modoTotal: 'SUM' | 'LAST' = /N[ÚU]MERO DE JUECES/i.test(concepto) ? 'LAST' : 'SUM';

      rows.push({
        rowNumber: r,
        numCol,
        concepto,
        meses,
        hasFormulaInMonths,
        suggestedType,
        suggestedSectionName,
        modoTotal,
      });
    }

    return {
      ok: true,
      filePath,
      fileName: path.basename(filePath),
      sheets,
      selectedSheet,
      detectedStartRow,
      colNum,
      colConcepto,
      colEnero,
      colTotal,
      celdaMes,
      rows,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function savePlantillaToDb(payload: SavePlantillaPayload): Promise<{
  ok: boolean;
  plantillaId?: number;
  apartadosCount?: number;
  filasCount?: number;
  error?: string;
}> {
  try {
    const { rawBuf } = await loadWorkbookSafe(payload.filePath, payload.password || '');
    const base64 = rawBuf.toString('base64');

    let plantillaId = 0;
    let apartadosCount = 0;
    let filasCount = 0;

    localDb.createAutoBackup(`antes_plantilla_${payload.anio}`);

    localDb.runTransaction(() => {
      // Si ya existía plantilla para ese año, reemplazarla limpiamente
      const prev = localDb.queryOne<{ id: number }>('SELECT id FROM estadistica_plantillas WHERE anio = ?', [payload.anio]);
      if (prev) {
        localDb.rawRun('DELETE FROM estadistica_filas WHERE plantilla_id = ?', [prev.id]);
        localDb.rawRun('DELETE FROM estadistica_apartados WHERE plantilla_id = ?', [prev.id]);
        localDb.rawRun('DELETE FROM estadistica_plantillas WHERE id = ?', [prev.id]);
      }

      plantillaId = localDb.rawRun(
        `INSERT INTO estadistica_plantillas (
          anio, nombre, archivo_nombre, hoja_nombre, fila_inicio,
          col_num, col_concepto, col_enero, col_total, celda_mes, mes_corte, archivo_base64
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          payload.anio,
          payload.nombre || `6.- PENALES ORALES ${payload.anio}`,
          path.basename(payload.filePath),
          payload.hojaNombre,
          payload.filaInicio,
          payload.colNum,
          payload.colConcepto,
          payload.colEnero,
          payload.colTotal,
          payload.celdaMes || 'O3',
          payload.mesCorte || 'ENERO',
          base64,
        ]
      );

      let currentApartadoId: number | null = null;
      let apartadoOrden = 0;
      let filaOrden = 0;

      const ensureApartado = (nombre: string, filaTitulo = 0): number => {
        apartadoOrden++;
        apartadosCount++;
        filaOrden = 0;
        return localDb.rawRun(
          `INSERT INTO estadistica_apartados (plantilla_id, orden, nombre, fila_excel_titulo, fila_excel_total)
           VALUES (?,?,?,?,0)`,
          [plantillaId, apartadoOrden, nombre.trim() || `Apartado ${apartadoOrden}`, filaTitulo]
        );
      };

      for (const r of payload.rows) {
        if (r.rowNumber < payload.filaInicio) continue;
        if (r.type === 'skip') continue;

        if (r.type === 'section') {
          const secTitle = (r.sectionName || r.concepto || `Apartado ${apartadoOrden + 1}`).trim();
          currentApartadoId = ensureApartado(secTitle, r.rowNumber);
          continue;
        }

        if (r.type === 'total') {
          if (currentApartadoId !== null) {
            localDb.rawRun('UPDATE estadistica_apartados SET fila_excel_total = ? WHERE id = ?', [
              r.rowNumber,
              currentApartadoId,
            ]);
          }
          // Un total suele cerrar el bloque; si siguen indicadores sueltos después (ej. 11..36), se abrirá nuevo apartado automáticamente si el siguiente no tiene section
          currentApartadoId = null;
          continue;
        }

        // Fila de datos
        if (currentApartadoId === null) {
          const autoName = apartadosCount === 0 ? 'Indicadores Generales' : `Indicadores Adicionales (${r.numCol || apartadoOrden + 1})`;
          currentApartadoId = ensureApartado(autoName, 0);
        }

        filaOrden++;
        const m = payload.conservarValores ? r.meses : Array(12).fill(0);
        localDb.rawRun(
          `INSERT INTO estadistica_filas (
            plantilla_id, apartado_id, orden, fila_excel, numero_item, concepto, modo_total,
            m1, m2, m3, m4, m5, m6, m7, m8, m9, m10, m11, m12
          ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [
            plantillaId,
            currentApartadoId,
            filaOrden,
            r.rowNumber,
            r.numCol || '',
            r.concepto,
            r.modoTotal || 'SUM',
            m[0] || 0,
            m[1] || 0,
            m[2] || 0,
            m[3] || 0,
            m[4] || 0,
            m[5] || 0,
            m[6] || 0,
            m[7] || 0,
            m[8] || 0,
            m[9] || 0,
            m[10] || 0,
            m[11] || 0,
          ]
        );
        filasCount++;
      }
    });

    return { ok: true, plantillaId, apartadosCount, filasCount };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function getPlantillasList(): Array<{ id: number; anio: number; nombre: string; archivo_nombre: string; mes_corte: string }> {
  return localDb.queryAll(
    'SELECT id, anio, nombre, archivo_nombre, mes_corte FROM estadistica_plantillas ORDER BY anio DESC'
  );
}

export function getPlantillaByYear(anio: number) {
  const plantilla = localDb.queryOne<Record<string, unknown>>(
    `SELECT id, anio, nombre, archivo_nombre, hoja_nombre, fila_inicio,
            col_num, col_concepto, col_enero, col_total, celda_mes, mes_corte, updated_at
     FROM estadistica_plantillas WHERE anio = ?`,
    [anio]
  );
  if (!plantilla) return null;
  const apartados = localDb.queryAll<Record<string, unknown>>(
    'SELECT * FROM estadistica_apartados WHERE plantilla_id = ? ORDER BY orden ASC, id ASC',
    [plantilla.id]
  );
  const filas = localDb.queryAll<Record<string, unknown>>(
    'SELECT * FROM estadistica_filas WHERE plantilla_id = ? ORDER BY apartado_id ASC, orden ASC, id ASC',
    [plantilla.id]
  );
  return { plantilla, apartados, filas };
}

export function updatePlantillaCell(filaId: number, monthIndex: number, value: number): { ok: boolean } {
  if (monthIndex < 1 || monthIndex > 12) return { ok: false };
  const col = `m${monthIndex}`;
  const clean = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  localDb.run(`UPDATE estadistica_filas SET ${col} = ? WHERE id = ?`, [clean, filaId]);
  return { ok: true };
}

export function updatePlantillaRowMeta(
  filaId: number,
  updates: { concepto?: string; modo_total?: 'SUM' | 'LAST' }
): { ok: boolean } {
  if (updates.concepto !== undefined && updates.modo_total !== undefined) {
    localDb.run('UPDATE estadistica_filas SET concepto = ?, modo_total = ? WHERE id = ?', [
      updates.concepto.trim(),
      updates.modo_total,
      filaId,
    ]);
  } else if (updates.modo_total !== undefined) {
    localDb.run('UPDATE estadistica_filas SET modo_total = ? WHERE id = ?', [updates.modo_total, filaId]);
  } else if (updates.concepto !== undefined) {
    localDb.run('UPDATE estadistica_filas SET concepto = ? WHERE id = ?', [updates.concepto.trim(), filaId]);
  }
  return { ok: true };
}

export function addRowToApartado(plantillaId: number, apartadoId: number, concepto: string, numeroItem = ''): { ok: boolean; id?: number } {
  const maxOrd = localDb.queryOne<{ m: number }>(
    'SELECT COALESCE(MAX(orden), 0) as m FROM estadistica_filas WHERE apartado_id = ?',
    [apartadoId]
  )?.m ?? 0;
  const res = localDb.run(
    `INSERT INTO estadistica_filas (plantilla_id, apartado_id, orden, fila_excel, numero_item, concepto, modo_total)
     VALUES (?,?,?,0,?,?,'SUM')`,
    [plantillaId, apartadoId, maxOrd + 1, numeroItem, concepto.trim().toUpperCase()]
  );
  return { ok: true, id: res.lastInsertRowid };
}

export function updatePlantillaMesCorte(plantillaId: number, mesCorte: string): { ok: boolean } {
  localDb.run("UPDATE estadistica_plantillas SET mes_corte = ?, updated_at = datetime('now','localtime') WHERE id = ?", [
    mesCorte,
    plantillaId,
  ]);
  return { ok: true };
}

export function renameApartado(apartadoId: number, nombre: string): { ok: boolean } {
  localDb.run('UPDATE estadistica_apartados SET nombre = ? WHERE id = ?', [nombre.trim(), apartadoId]);
  return { ok: true };
}

export function deletePlantilla(plantillaId: number): { ok: boolean } {
  localDb.runTransaction(() => {
    localDb.rawRun('DELETE FROM estadistica_filas WHERE plantilla_id = ?', [plantillaId]);
    localDb.rawRun('DELETE FROM estadistica_apartados WHERE plantilla_id = ?', [plantillaId]);
    localDb.rawRun('DELETE FROM estadistica_plantillas WHERE id = ?', [plantillaId]);
  });
  return { ok: true };
}

function calcRowTotal(r: Record<string, unknown>): number {
  const vals = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((i) => Number(r[`m${i}`] || 0));
  if (r.modo_total === 'LAST') {
    for (let i = 11; i >= 0; i--) {
      if (vals[i] > 0) return vals[i];
    }
    return 0;
  }
  return vals.reduce((a, b) => a + b, 0);
}

/**
 * Exporta los valores capturados ESCRIBIÉNDOLOS DIRECTAMENTE sobre la plantilla Excel original
 * (respetando 100% logos, bordes, colores, encabezados, fórmulas y las demás pestañas PENAL ORAL-2..5).
 */
export async function exportPlantillaFilledExcel(
  anio: number,
  mesCorte: string,
  outputPath: string
): Promise<{ ok: boolean; error?: string }> {
  const p = localDb.queryOne<Record<string, unknown>>('SELECT * FROM estadistica_plantillas WHERE anio = ?', [anio]);
  if (!p) return { ok: false, error: `No existe una plantilla guardada para el año ${anio}.` };

  const base64 = String(p.archivo_base64 || '');
  if (!base64) return { ok: false, error: 'La plantilla original no está disponible en la base de datos.' };

  const wb = new ExcelJS.Workbook();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await wb.xlsx.load(Buffer.from(base64, 'base64') as any);
  const ws = wb.getWorksheet(String(p.hoja_nombre));
  if (!ws) return { ok: false, error: `No se encontró la hoja "${p.hoja_nombre}" dentro de la plantilla.` };

  const colEnero = Number(p.col_enero || 4);
  const colTotal = Number(p.col_total || 16);
  const celdaMes = String(p.celda_mes || 'O3').trim();

  // Actualizar celda de MES / AÑO (ej. O3 = "ENERO 2027")
  if (celdaMes && /^[A-Z]+\d+$/i.test(celdaMes)) {
    ws.getCell(celdaMes).value = `${mesCorte} ${anio}`;
  }

  const apartados = localDb.queryAll<Record<string, unknown>>(
    'SELECT * FROM estadistica_apartados WHERE plantilla_id = ? ORDER BY orden ASC',
    [p.id]
  );
  const filas = localDb.queryAll<Record<string, unknown>>(
    'SELECT * FROM estadistica_filas WHERE plantilla_id = ? ORDER BY apartado_id ASC, orden ASC',
    [p.id]
  );

  // 0. Desvincular sharedFormulas en la hoja en colEnero..colTotal para evitar errores de ExcelJS
  //    cuando se sobreescriben celdas maestras (ej. P17, P584, P594, D443, D591)
  const filaInicio = Number(p.fila_inicio || 7);
  const startColLetter = ws.getColumn(colEnero).letter;
  const endColLetter = ws.getColumn(colEnero + 11).letter;

  for (let r = filaInicio; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    for (let c = colEnero; c <= colTotal; c++) {
      const cell = row.getCell(c);
      const val = cell.value;
      if (val && typeof val === 'object' && ('sharedFormula' in val || 'shareType' in val)) {
        const res = 'result' in val && typeof (val as { result?: unknown }).result === 'number'
          ? Number((val as { result?: unknown }).result)
          : 0;
        if (c === colTotal) {
          cell.value = { formula: `SUM(${startColLetter}${r}:${endColLetter}${r})`, result: res };
        } else {
          cell.value = res;
        }
      }
    }
  }

  // 1. Escribir cada fila en su fila_excel exacta
  for (const f of filas) {
    const rowNum = Number(f.fila_excel || 0);
    if (rowNum <= 0) continue;
    const row = ws.getRow(rowNum);
    for (let m = 1; m <= 12; m++) {
      row.getCell(colEnero + m - 1).value = Number(f[`m${m}`] || 0);
    }
    const rowTotal = calcRowTotal(f);
    if (f.modo_total === 'LAST') {
      row.getCell(colTotal).value = rowTotal;
    } else {
      row.getCell(colTotal).value = {
        formula: `SUM(${startColLetter}${rowNum}:${endColLetter}${rowNum})`,
        result: rowTotal,
      };
    }
  }

  // 2. Actualizar las filas TOTAL por columna de cada apartado (conservando fórmula SUM + resultado cacheado)
  for (const ap of apartados) {
    const totalRowNum = Number(ap.fila_excel_total || 0);
    if (totalRowNum <= 0) continue;
    const apFilas = filas.filter((f) => Number(f.apartado_id) === Number(ap.id) && Number(f.fila_excel) > 0);
    if (apFilas.length === 0) continue;
    const minRow = Math.min(...apFilas.map((f) => Number(f.fila_excel)));
    const maxRow = Math.max(...apFilas.map((f) => Number(f.fila_excel)));
    const tRow = ws.getRow(totalRowNum);
    let grandTotal = 0;

    for (let m = 1; m <= 12; m++) {
      const colIdx = colEnero + m - 1;
      const colLet = ws.getColumn(colIdx).letter;
      const colSum = apFilas.reduce((acc, f) => acc + Number(f[`m${m}`] || 0), 0);
      grandTotal += colSum;
      tRow.getCell(colIdx).value = {
        formula: `SUM(${colLet}${minRow}:${colLet}${maxRow})`,
        result: colSum,
      };
    }
    tRow.getCell(colTotal).value = {
      formula: `SUM(${startColLetter}${totalRowNum}:${endColLetter}${totalRowNum})`,
      result: grandTotal,
    };
  }

  // Forzar recálculo completo al abrir en Excel
  wb.calcProperties.fullCalcOnLoad = true;
  await wb.xlsx.writeFile(outputPath);
  return { ok: true };
}

export function deletePlantillaRow(filaId: number): { ok: boolean } {
  localDb.run('DELETE FROM estadistica_filas WHERE id = ?', [filaId]);
  return { ok: true };
}

export function clonePlantillaToYear(sourceAnio: number, targetAnio: number, resetValues = true): {
  ok: boolean;
  error?: string;
} {
  const src = localDb.queryOne<Record<string, unknown>>('SELECT * FROM estadistica_plantillas WHERE anio = ?', [sourceAnio]);
  if (!src) return { ok: false, error: `No existe una plantilla en ${sourceAnio} para copiar.` };

  const srcApartados = localDb.queryAll<Record<string, unknown>>(
    'SELECT * FROM estadistica_apartados WHERE plantilla_id = ? ORDER BY orden ASC, id ASC',
    [src.id]
  );
  const srcFilas = localDb.queryAll<Record<string, unknown>>(
    'SELECT * FROM estadistica_filas WHERE plantilla_id = ? ORDER BY apartado_id ASC, orden ASC, id ASC',
    [src.id]
  );

  localDb.createAutoBackup(`antes_clonar_plantilla_${targetAnio}`);

  localDb.runTransaction(() => {
    const prev = localDb.queryOne<{ id: number }>('SELECT id FROM estadistica_plantillas WHERE anio = ?', [targetAnio]);
    if (prev) {
      localDb.rawRun('DELETE FROM estadistica_filas WHERE plantilla_id = ?', [prev.id]);
      localDb.rawRun('DELETE FROM estadistica_apartados WHERE plantilla_id = ?', [prev.id]);
      localDb.rawRun('DELETE FROM estadistica_plantillas WHERE id = ?', [prev.id]);
    }

    const newPid = localDb.rawRun(
      `INSERT INTO estadistica_plantillas (
        anio, nombre, archivo_nombre, hoja_nombre, fila_inicio,
        col_num, col_concepto, col_enero, col_total, celda_mes, mes_corte, archivo_base64
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        targetAnio,
        `6.- PENALES ORALES ${targetAnio}`,
        src.archivo_nombre,
        src.hoja_nombre,
        src.fila_inicio,
        src.col_num,
        src.col_concepto,
        src.col_enero,
        src.col_total,
        src.celda_mes,
        'ENERO',
        src.archivo_base64,
      ]
    );

    const apMap = new Map<number, number>();
    for (const ap of srcApartados) {
      const newApId = localDb.rawRun(
        `INSERT INTO estadistica_apartados (plantilla_id, orden, nombre, fila_excel_titulo, fila_excel_total)
         VALUES (?,?,?,?,?)`,
        [newPid, ap.orden, ap.nombre, ap.fila_excel_titulo, ap.fila_excel_total]
      );
      apMap.set(Number(ap.id), newApId);
    }

    for (const f of srcFilas) {
      const mappedAp = apMap.get(Number(f.apartado_id));
      if (!mappedAp) continue;
      localDb.rawRun(
        `INSERT INTO estadistica_filas (
          plantilla_id, apartado_id, orden, fila_excel, numero_item, concepto, modo_total,
          m1, m2, m3, m4, m5, m6, m7, m8, m9, m10, m11, m12
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          newPid,
          mappedAp,
          f.orden,
          f.fila_excel,
          f.numero_item,
          f.concepto,
          f.modo_total,
          resetValues ? 0 : f.m1,
          resetValues ? 0 : f.m2,
          resetValues ? 0 : f.m3,
          resetValues ? 0 : f.m4,
          resetValues ? 0 : f.m5,
          resetValues ? 0 : f.m6,
          resetValues ? 0 : f.m7,
          resetValues ? 0 : f.m8,
          resetValues ? 0 : f.m9,
          resetValues ? 0 : f.m10,
          resetValues ? 0 : f.m11,
          resetValues ? 0 : f.m12,
        ]
      );
    }
  });

  return { ok: true };
}
