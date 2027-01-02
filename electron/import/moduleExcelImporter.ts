import path from 'path';
import { localDb } from '../db/database';
import {
  excelDateToIso,
  excelTimeToStr,
  isLikelyCausa,
  normHeader,
  normStr,
  readWorkbookSheetsExpanded,
} from './excelSheetReader';

export type ImportableModulo =
  | 'causas'
  | 'audiencias'
  | 'medidas_cautelares'
  | 'prision_preventiva'
  | 'suspension_condicional'
  | 'ordenes_aprehension'
  | 'ordenes_comparecencia'
  | 'sobreseimientos'
  | 'sentencias'
  | 'cierres'
  | 'apelaciones'
  | 'proteccion'
  | 'amparos'
  | 'promociones'
  | 'inventario';

export interface ModuleColumnDef {
  key: string;
  label: string;
  width?: string;
}

export interface ModulePreviewRow {
  tempId: string;
  sheetName: string;
  rowNumber: number;
  fromMergedCell: boolean;
  isDuplicate: boolean;
  selected: boolean;
  data: Record<string, string>;
}

export interface ModuleExcelPreviewResult {
  ok: boolean;
  error?: string;
  filePath?: string;
  fileName?: string;
  sheets?: string[];
  selectedSheet?: string;
  headerRowNumber?: number;
  verticalMergeCount?: number;
  sheetStats?: Array<{ name: string; count: number; newCount: number }>;
  columns?: ModuleColumnDef[];
  rows?: ModulePreviewRow[];
}

const ROMANS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV'];

const MODULE_COLUMNS: Record<ImportableModulo, ModuleColumnDef[]> = {
  causas: [
    { key: 'numero_causa', label: 'Causa Penal' },
    { key: 'carpeta_investigacion', label: 'Carpeta Inv.' },
    { key: 'fecha_ingreso', label: 'Fecha Ingreso' },
    { key: 'municipio', label: 'Municipio' },
    { key: 'juez_turno', label: 'Juez' },
    { key: 'delito', label: 'Delito' },
    { key: 'imputado', label: 'Imputado' },
    { key: 'imputado_sexo', label: 'Sexo Imp.' },
    { key: 'victima', label: 'Víctima / Ofendido' },
    { key: 'forma_inicio', label: 'Forma Inicio' },
    { key: 'observaciones', label: 'Observaciones' },
  ],
  audiencias: [
    { key: 'numero_causa', label: 'Causa' },
    { key: 'fecha', label: 'Fecha' },
    { key: 'hora_programada', label: 'Hora' },
    { key: 'tipo_audiencia', label: 'Tipo Audiencia' },
    { key: 'delito', label: 'Delito' },
    { key: 'juez', label: 'Juez' },
    { key: 'imputado_nombre', label: 'Imputado' },
    { key: 'victima_nombre', label: 'Víctima' },
    { key: 'situacion', label: 'Situación' },
    { key: 'agente_mp', label: 'Agente MP' },
    { key: 'municipio', label: 'Municipio' },
  ],
  medidas_cautelares: [
    { key: 'numero_causa', label: 'Causa' },
    { key: 'carpeta_investigacion', label: 'Carpeta' },
    { key: 'fecha', label: 'Fecha' },
    { key: 'imputado', label: 'Imputado' },
    { key: 'juez', label: 'Juez' },
    { key: 'fracciones', label: 'Fracciones' },
    { key: 'tiempo', label: 'Tiempo' },
    { key: 'fecha_inicio', label: 'Inician' },
    { key: 'fecha_fenece', label: 'Fenecen' },
    { key: 'situacion_actual', label: 'Situación' },
  ],
  prision_preventiva: [
    { key: 'numero_causa', label: 'Causa' },
    { key: 'carpeta_investigacion', label: 'Carpeta' },
    { key: 'fecha', label: 'Fecha' },
    { key: 'imputado', label: 'Imputado' },
    { key: 'delito', label: 'Delito' },
    { key: 'tipo_prision', label: 'Tipo Prisión' },
    { key: 'tiempo', label: 'Tiempo' },
    { key: 'fecha_inicio', label: 'Inicia' },
    { key: 'fecha_fenece', label: 'Fenece' },
    { key: 'estatus', label: 'Estatus' },
  ],
  suspension_condicional: [
    { key: 'numero_causa', label: 'Causa' },
    { key: 'carpeta_investigacion', label: 'Carpeta' },
    { key: 'fecha', label: 'Fecha' },
    { key: 'imputado', label: 'Imputado' },
    { key: 'condiciones', label: 'Condiciones' },
    { key: 'tiempo', label: 'Tiempo' },
    { key: 'fecha_inicio', label: 'Inicia' },
    { key: 'fecha_fenece', label: 'Fenece' },
    { key: 'situacion', label: 'Situación' },
  ],
  ordenes_aprehension: [
    { key: 'numero_causa', label: 'Carpeta Procesal' },
    { key: 'fecha', label: 'Fecha' },
    { key: 'nombre', label: 'Imputado / Nombre' },
    { key: 'delito', label: 'Delito' },
    { key: 'juez', label: 'Juez' },
    { key: 'sentido', label: 'Sentido' },
    { key: 'resolucion_cumplimiento', label: 'Resolución' },
  ],
  ordenes_comparecencia: [
    { key: 'numero_causa', label: 'Carpeta Procesal' },
    { key: 'fecha', label: 'Fecha' },
    { key: 'nombre', label: 'Imputado / Nombre' },
    { key: 'delito', label: 'Delito' },
    { key: 'juez', label: 'Juez' },
    { key: 'sentido', label: 'Sentido' },
    { key: 'resolucion_cumplimiento', label: 'Resolución' },
  ],
  sobreseimientos: [
    { key: 'numero_causa', label: 'Causa' },
    { key: 'fecha', label: 'Fecha' },
    { key: 'via', label: 'Vía' },
    { key: 'tipo', label: 'Tipo' },
    { key: 'juez', label: 'Juez' },
    { key: 'motivo', label: 'Motivo' },
  ],
  sentencias: [
    { key: 'numero_causa', label: 'Causa' },
    { key: 'fecha', label: 'Fecha' },
    { key: 'imputado', label: 'Imputado' },
    { key: 'victima', label: 'Víctima' },
    { key: 'delito', label: 'Delito' },
    { key: 'tipo_procedimiento', label: 'Procedimiento' },
    { key: 'juez', label: 'Juez' },
    { key: 'sentido', label: 'Sentido' },
    { key: 'resolucion', label: 'Resolución' },
  ],
  cierres: [
    { key: 'numero_causa', label: 'Causa' },
    { key: 'fecha', label: 'Fecha' },
    { key: 'plazo_texto', label: 'Plazo' },
    { key: 'fecha_inicio', label: 'Inicia' },
    { key: 'fecha_fenece', label: 'Fenece' },
    { key: 'estatus', label: 'Estatus' },
    { key: 'observaciones', label: 'Observaciones' },
  ],
  apelaciones: [
    { key: 'numero_causa', label: 'Causa' },
    { key: 'fecha', label: 'Fecha' },
    { key: 'solicita', label: 'Solicita' },
    { key: 'juez', label: 'Juez' },
    { key: 'motivo', label: 'Motivo' },
    { key: 'estatus', label: 'Estatus' },
  ],
  proteccion: [
    { key: 'numero_causa', label: 'Causa' },
    { key: 'subtipo', label: 'Subtipo' },
    { key: 'fecha', label: 'Fecha' },
    { key: 'imputado', label: 'Imputado' },
    { key: 'victima', label: 'Víctima' },
    { key: 'juez', label: 'Juez' },
    { key: 'situacion', label: 'Situación' },
  ],
  amparos: [
    { key: 'numero_causa', label: 'Causa' },
    { key: 'fecha', label: 'Fecha' },
    { key: 'tipo', label: 'Tipo' },
    { key: 'numero_expediente', label: 'Expediente' },
    { key: 'juez', label: 'Juez' },
    { key: 'motivo', label: 'Motivo' },
    { key: 'estatus', label: 'Estatus' },
  ],
  promociones: [
    { key: 'tipo_expediente', label: 'Tipo Exp.' },
    { key: 'numero_expediente', label: 'Número Exp.' },
    { key: 'fecha', label: 'Fecha' },
    { key: 'hora_recepcion', label: 'Hora' },
    { key: 'promovente', label: 'Promovente' },
    { key: 'observaciones', label: 'Observaciones' },
  ],
  inventario: [
    { key: 'num', label: 'Núm.' },
    { key: 'descripcion', label: 'Descripción' },
    { key: 'codigo', label: 'Código' },
    { key: 'num_serie', label: 'No. Serie' },
    { key: 'marca', label: 'Marca' },
    { key: 'modelo', label: 'Modelo' },
    { key: 'estado_actual', label: 'Estado' },
    { key: 'ubicacion', label: 'Ubicación' },
    { key: 'responsable', label: 'Responsable' },
  ],
};

function colVal(row: unknown[], headerRow: string[], ...candidates: string[]): unknown {
  for (const cand of candidates) {
    const idx = headerRow.findIndex((h) => h === cand || (h && h.includes(cand)));
    if (idx >= 0 && idx < row.length) return row[idx];
  }
  return '';
}

function findHeaderIdx(rows: Array<{ values: unknown[] }>, needles: string[], strict = false): number {
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const headers = rows[i].values.map(normHeader);
    if (needles.every((n) => headers.some((h) => h && h.includes(n)))) {
      return i;
    }
  }
  if (strict) return -1;
  // Fallback: al menos 1 needle
  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    const headers = rows[i].values.map(normHeader);
    if (needles.some((n) => headers.some((h) => h && h.includes(n)))) {
      return i;
    }
  }
  return 0;
}

function pickDefaultSheet(modulo: ImportableModulo, sheets: string[]): string {
  if (sheets.length === 0) return '';
  if (modulo === 'causas') return sheets.find((s) => /LIBRO|202[6-9]|2025/i.test(s)) || sheets[0];
  if (modulo === 'audiencias') return sheets.find((s) => /^202[6-9]$/.test(s.trim())) || sheets.find((s) => /^202\d$/.test(s.trim())) || sheets[0];
  if (modulo === 'cierres') return sheets.find((s) => /CIERRE/i.test(s)) || sheets[0];
  if (modulo === 'apelaciones') return sheets.find((s) => /APELACI/i.test(s)) || sheets[0];
  if (modulo === 'proteccion') return sheets.find((s) => /PROTECC|CATEO/i.test(s)) || sheets[0];
  if (modulo === 'sentencias') return sheets.find((s) => /^SENTENCIAS$/i.test(s.trim())) || sheets[0];
  if (modulo === 'inventario') return sheets.find((s) => /^INVENTARIO$/i.test(s.trim())) || sheets[0];
  return sheets[0];
}

function headerNeedles(modulo: ImportableModulo): string[] {
  switch (modulo) {
    case 'causas':
      return ['CARPETA', 'DELITO'];
    case 'audiencias':
      return ['FECHA', 'CAUSA', 'AUDIENCIA'];
    case 'medidas_cautelares':
    case 'prision_preventiva':
    case 'suspension_condicional':
      return ['CAUSA', 'IMPUTADO'];
    case 'ordenes_aprehension':
    case 'ordenes_comparecencia':
      return ['CARPETA PROCESAL', 'DELITO'];
    case 'sobreseimientos':
      return ['CAUSA', 'FECHA'];
    case 'sentencias':
      return ['CAUSA', 'DELITO'];
    case 'cierres':
      return ['CAUSA', 'FENECE'];
    case 'apelaciones':
    case 'proteccion':
      return ['CAUSA', 'JUEZ'];
    case 'amparos':
      return ['CAUSA', 'FECHA'];
    case 'promociones':
      return ['EXPEDIENTE', 'PROMOVENTE'];
    case 'inventario':
      return ['DESCRIPCION', 'CODIGO'];
  }
}

function appendUniquePerson(existing: string, incoming: string): string {
  const cleanIn = (incoming || '').trim();
  if (!cleanIn || cleanIn === 'Q.Q.R.R.' || cleanIn === '0' || cleanIn === '-') return existing;
  const parts = (existing || '')
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const inKey = normHeader(cleanIn);
  if (parts.some((p) => normHeader(p) === inKey)) return parts.join('; ');
  return [...parts, cleanIn].join('; ');
}

export async function previewModuleExcel(
  modulo: ImportableModulo,
  filePath: string,
  requestedSheet?: string,
  password = '',
  customHeaderRow?: number
): Promise<ModuleExcelPreviewResult> {
  try {
    const isAllSheets = requestedSheet === '__ALL__';
    const firstPass = await readWorkbookSheetsExpanded(filePath, password, () => false);
    const allSheets = firstPass.allSheetNames;
    if (allSheets.length === 0) return { ok: false, error: 'El archivo Excel no contiene hojas.' };

    const selectedSheet = isAllSheets
      ? '__ALL__'
      : requestedSheet && allSheets.includes(requestedSheet)
        ? requestedSheet
        : pickDefaultSheet(modulo, allSheets);

    const sheetFilter = (name: string): boolean => {
      if (!isAllSheets) return name === selectedSheet;
      // En modo "Todas las hojas", evitar pestañas claramente de otro módulo si aplica
      const up = name.trim().toUpperCase();
      if (modulo === 'audiencias') {
        if (up.startsWith('APELACI') || up.startsWith('CIERRE') || up.startsWith('MEDIDAS DE PROTECC')) return false;
      }
      if (modulo === 'cierres') return up.includes('CIERRE') || allSheets.every((s) => !s.toUpperCase().includes('CIERRE'));
      if (modulo === 'apelaciones') return up.includes('APELACI') || allSheets.every((s) => !s.toUpperCase().includes('APELACI'));
      if (modulo === 'proteccion') return /PROTECC|CATEO/i.test(up) || allSheets.every((s) => !/PROTECC|CATEO/i.test(s));
      return true;
    };

    const { sheets } = await readWorkbookSheetsExpanded(filePath, password, sheetFilter);
    if (!sheets.length) {
      return {
        ok: true,
        filePath,
        fileName: path.basename(filePath),
        sheets: allSheets,
        selectedSheet,
        headerRowNumber: 1,
        verticalMergeCount: 0,
        sheetStats: [],
        columns: MODULE_COLUMNS[modulo],
        rows: [],
      };
    }

    const outRows: ModulePreviewRow[] = [];
    const sheetStats: Array<{ name: string; count: number; newCount: number }> = [];
    let totalVerticalMerges = 0;
    let firstHeaderRowNum = 1;

    for (const sh of sheets) {
      if (sh.rows.length === 0) continue;
      let hdrIdx = findHeaderIdx(sh.rows, headerNeedles(modulo), isAllSheets);
      if (isAllSheets && hdrIdx < 0) continue; // Hoja sin estructura de este módulo (ej. portada/gráfica)
      if (!isAllSheets && customHeaderRow && customHeaderRow > 0) {
        const exactIdx = sh.rows.findIndex((r) => r.rowNumber >= customHeaderRow);
        if (exactIdx >= 0) hdrIdx = exactIdx;
      }

      const headerRowObj = sh.rows[hdrIdx];
      if (sheetStats.length === 0) firstHeaderRowNum = headerRowObj.rowNumber;
      totalVerticalMerges += sh.verticalMergeCount;

      const hRow = headerRowObj.values.map(normHeader);
      const prevRow = hdrIdx > 0 ? sh.rows[hdrIdx - 1].values.map(normHeader) : [];
      const combinedH = hRow.map((h, i) => h || prevRow[i] || '');

      const sheetOutRows: ModulePreviewRow[] = [];
      let lastCausa = '';
      let lastCI = '';
      let lastFecha = '';
      let lastDelito = '';
      let lastJuez = '';
      let lastMun = '';
      let lastTipoAud = '';

      for (let i = hdrIdx + 1; i < sh.rows.length; i++) {
        const rObj = sh.rows[i];
        const r = rObj.values;
        const firstCellUpper = normHeader(r[0]);

        // Cortar pie de firmas en inventario o totales finales
        if (
          modulo === 'inventario' &&
          (firstCellUpper.startsWith('IMPORTANTE') ||
            normHeader(colVal(r, hRow, 'DESCRIPCION')).includes('LOS DOCUMENTOS SE ENCUENTRAN') ||
            normHeader(colVal(r, hRow, 'DESCRIPCION')).includes('NOMBRE Y FIRMA'))
        ) {
          break;
        }

        let data: Record<string, string> | null = null;
        let isDuplicate = false;

        if (modulo === 'causas') {
          const idxCausa = hRow.findIndex((h) => h.includes('CARPETA PENAL') || h === 'CAUSA');
          const rawCausa = normStr(r[idxCausa >= 0 ? idxCausa : 0]);
          const idxImp = hRow.findIndex((h) => h.includes('IMPUTADO'));
          const idxVic = hRow.findIndex((h) => h.includes('OFENDIDO') || h.includes('VICTIMA'));
          const imp = idxImp >= 0 ? normStr(r[idxImp]) : '';
          const vic = idxVic >= 0 ? normStr(r[idxVic]) : '';

          let numCausa = isLikelyCausa(rawCausa) ? rawCausa : '';
          if (!numCausa && (imp || vic) && lastCausa) {
            numCausa = lastCausa;
          }
          if (!numCausa) continue;

          const ci = normStr(colVal(r, hRow, 'CARPETA DE INVESTIGACION', 'C.I.')) || (numCausa === lastCausa ? lastCI : '');
          const fechaIng = excelDateToIso(colVal(r, hRow, 'FECHA DE INGRESO')) || (numCausa === lastCausa ? lastFecha : '');
          const mun = normStr(colVal(r, hRow, 'MUNICIPIO')) || (numCausa === lastCausa ? lastMun : '');
          const juez = normStr(colVal(r, hRow, 'JUEZ')) || (numCausa === lastCausa ? lastJuez : '');
          const delito = normStr(colVal(r, hRow, 'DELITO')) || (numCausa === lastCausa ? lastDelito : '');

          lastCausa = numCausa;
          if (ci) lastCI = ci;
          if (fechaIng) lastFecha = fechaIng;
          if (mun) lastMun = mun;
          if (juez) lastJuez = juez;
          if (delito) lastDelito = delito;

          const existingCausa = localDb.queryOne<{ id: number }>(
            'SELECT id FROM causas WHERE UPPER(numero_causa) = ?',
            [numCausa.toUpperCase()]
          );
          if (existingCausa && imp) {
            const existingParte = localDb.queryOne<{ id: number }>(
              "SELECT id FROM partes WHERE causa_id = ? AND rol = 'IMPUTADO' AND UPPER(TRIM(nombre_completo)) = ?",
              [existingCausa.id, imp.toUpperCase()]
            );
            isDuplicate = Boolean(existingParte);
          } else {
            isDuplicate = Boolean(existingCausa && !imp);
          }

          data = {
            numero_causa: numCausa,
            carpeta_investigacion: ci,
            fecha_ingreso: fechaIng,
            municipio: mun,
            juez_turno: juez,
            delito,
            imputado: imp,
            imputado_sexo: idxImp >= 0 ? normStr(r[idxImp + 1]) : '',
            victima: vic,
            forma_inicio: normStr(colVal(r, hRow, 'FORMA DE INICIO')) || 'SIN DETENIDO',
            observaciones: normStr(colVal(r, hRow, 'OBSERVACIONES')),
          };
        } else if (modulo === 'audiencias') {
          const rawCausa = normStr(colVal(r, hRow, 'CAUSA'));
          const imp = normStr(colVal(r, hRow, 'IMPUTADO'));
          const vic = normStr(colVal(r, hRow, 'VICTIMA'));
          const numCausa = isLikelyCausa(rawCausa) ? rawCausa : (imp || vic) && lastCausa ? lastCausa : '';
          const fecha = excelDateToIso(colVal(r, hRow, 'FECHA')) || (numCausa === lastCausa ? lastFecha : '');
          const tipoAud = normStr(colVal(r, hRow, 'AUDIENCIA')) || (numCausa === lastCausa ? lastTipoAud : '');
          if (!numCausa || !fecha || !tipoAud) continue;

          lastCausa = numCausa;
          lastFecha = fecha;
          lastTipoAud = tipoAud;
          const juez = normStr(colVal(r, hRow, 'JUEZ')) || lastJuez;
          if (juez) lastJuez = juez;

          const existingAud = localDb.queryOne<{ id: number; imputado_nombre: string }>(
            'SELECT id, imputado_nombre FROM audiencias WHERE UPPER(numero_causa) = ? AND fecha = ? AND UPPER(tipo_audiencia) = ?',
            [numCausa.toUpperCase(), fecha, tipoAud.toUpperCase()]
          );
          isDuplicate = Boolean(
            existingAud &&
              (!imp || existingAud.imputado_nombre.toUpperCase().includes(imp.toUpperCase()))
          );

          data = {
            numero_causa: numCausa,
            fecha,
            hora_programada: excelTimeToStr(colVal(r, hRow, 'HORA')),
            tipo_audiencia: tipoAud,
            delito: normStr(colVal(r, hRow, 'DELITO')),
            juez,
            imputado_nombre: imp,
            victima_nombre: vic,
            situacion: normStr(colVal(r, hRow, 'SITUACION')),
            agente_mp: normStr(colVal(r, hRow, 'AGENTE DEL MINISTERIO')),
            municipio: normStr(colVal(r, hRow, 'MUNICIPIO')),
          };
        } else if (modulo === 'medidas_cautelares') {
          const rawCausa = normStr(colVal(r, combinedH, 'CAUSA'));
          const imp = normStr(colVal(r, combinedH, 'IMPUTADO'));
          const numCausa = isLikelyCausa(rawCausa) ? rawCausa : imp && lastCausa ? lastCausa : '';
          if (!numCausa || !imp) continue;
          lastCausa = numCausa;
          const fecha = excelDateToIso(colVal(r, combinedH, 'FECHA')) || excelDateToIso(colVal(r, combinedH, 'INICIAN')) || lastFecha;
          if (fecha) lastFecha = fecha;
          const fracs = ROMANS.filter((rm) => {
            const idx = hRow.indexOf(rm);
            return idx >= 0 && normStr(r[idx]) !== '' && normStr(r[idx]) !== '0';
          });
          const exists = localDb.queryOne<{ id: number }>(
            'SELECT id FROM medidas_cautelares WHERE UPPER(numero_causa) = ? AND fecha = ?',
            [numCausa.toUpperCase(), fecha]
          );
          isDuplicate = Boolean(exists);
          data = {
            numero_causa: numCausa,
            carpeta_investigacion: normStr(colVal(r, combinedH, 'CARPETA')),
            fecha,
            imputado: imp,
            juez: normStr(colVal(r, combinedH, 'JUEZ')),
            fracciones: fracs.join(', '),
            tiempo: normStr(colVal(r, combinedH, 'TIEMPO')),
            fecha_inicio: excelDateToIso(colVal(r, combinedH, 'INICIAN')),
            fecha_fenece: excelDateToIso(colVal(r, combinedH, 'FENECEN')),
            situacion_actual: normStr(colVal(r, combinedH, 'SITUACION')) || 'VIGENTE',
          };
        } else if (modulo === 'prision_preventiva') {
          const rawCausa = normStr(colVal(r, combinedH, 'CAUSA'));
          const imp = normStr(colVal(r, combinedH, 'IMPUTADO'));
          const numCausa = isLikelyCausa(rawCausa) ? rawCausa : imp && lastCausa ? lastCausa : '';
          if (!numCausa || !imp) continue;
          lastCausa = numCausa;
          const inicio = excelDateToIso(colVal(r, combinedH, 'INICIA'));
          const fecha = excelDateToIso(colVal(r, combinedH, 'FECHA')) || inicio || lastFecha;
          if (fecha) lastFecha = fecha;
          const exists = localDb.queryOne<{ id: number }>(
            'SELECT id FROM prision_preventiva WHERE UPPER(numero_causa) = ? AND fecha_inicio = ?',
            [numCausa.toUpperCase(), inicio]
          );
          isDuplicate = Boolean(exists);
          data = {
            numero_causa: numCausa,
            carpeta_investigacion: normStr(colVal(r, combinedH, 'CARPETA')),
            fecha,
            imputado: imp,
            delito: normStr(colVal(r, combinedH, 'DELITO')),
            tipo_prision: normStr(colVal(r, combinedH, 'TIPO DE PRISION')) || 'OFICIOSA',
            tiempo: normStr(colVal(r, combinedH, 'TIEMPO')),
            fecha_inicio: inicio,
            fecha_fenece: excelDateToIso(colVal(r, combinedH, 'FENECE')),
            estatus: 'VIGENTE',
          };
        } else if (modulo === 'suspension_condicional') {
          const rawCausa = normStr(colVal(r, combinedH, 'CAUSA'));
          const imp = normStr(colVal(r, combinedH, 'IMPUTADO'));
          const numCausa = isLikelyCausa(rawCausa) ? rawCausa : imp && lastCausa ? lastCausa : '';
          if (!numCausa || !imp) continue;
          lastCausa = numCausa;
          const ci = normStr(colVal(r, combinedH, 'CARPETA')) || lastCI;
          if (ci) lastCI = ci;
          const fecha = excelDateToIso(colVal(r, combinedH, 'FECHA')) || lastFecha;
          if (fecha) lastFecha = fecha;
          const conds = ROMANS.filter((rm) => {
            const idx = hRow.indexOf(rm);
            return idx >= 0 && normStr(r[idx]) !== '' && normStr(r[idx]) !== '0';
          });
          const exists = localDb.queryOne<{ id: number }>(
            'SELECT id FROM suspension_condicional WHERE UPPER(numero_causa) = ? AND fecha = ?',
            [numCausa.toUpperCase(), fecha]
          );
          isDuplicate = Boolean(exists);
          data = {
            numero_causa: numCausa,
            carpeta_investigacion: ci,
            fecha,
            imputado: imp,
            condiciones: conds.join(', '),
            tiempo: normStr(colVal(r, combinedH, 'TIEMPO')),
            fecha_inicio: excelDateToIso(colVal(r, combinedH, 'INICIA')),
            fecha_fenece: excelDateToIso(colVal(r, combinedH, 'FENECE')),
            situacion: normStr(colVal(r, combinedH, 'SITUACION')) || 'VIGENTE',
          };
        } else if (modulo === 'ordenes_aprehension' || modulo === 'ordenes_comparecencia') {
          const rawCausa = normStr(colVal(r, hRow, 'CARPETA PROCESAL', 'CAUSA'));
          const nombre = normStr(colVal(r, hRow, 'NOMBRE', 'IMPUTADO'));
          const numCausa = isLikelyCausa(rawCausa) ? rawCausa : nombre && lastCausa ? lastCausa : '';
          if (!numCausa) continue;
          lastCausa = numCausa;
          const fecha = excelDateToIso(colVal(r, hRow, 'FECHA')) || excelDateToIso(colVal(r, hRow, 'FECHA DE RECEPCION')) || lastFecha;
          if (fecha) lastFecha = fecha;
          const tipoOrden = modulo === 'ordenes_aprehension' ? 'APREHENSION' : 'COMPARECENCIA';
          const exists = localDb.queryOne<{ id: number }>(
            'SELECT id FROM ordenes WHERE tipo_orden = ? AND UPPER(numero_causa) = ? AND fecha = ?',
            [tipoOrden, numCausa.toUpperCase(), fecha]
          );
          isDuplicate = Boolean(exists);
          data = {
            numero_causa: numCausa,
            fecha,
            nombre,
            delito: normStr(colVal(r, hRow, 'TIPO DE DELITO', 'DELITO')),
            juez: normStr(colVal(r, hRow, 'JUEZ')),
            sentido: normStr(colVal(r, hRow, 'OTORGADA', 'SENTIDO')),
            resolucion_cumplimiento: normStr(colVal(r, hRow, 'RESOLUCION')),
          };
        } else if (modulo === 'sobreseimientos') {
          const rawCausa = normStr(colVal(r, hRow, 'CAUSA'));
          const numCausa = isLikelyCausa(rawCausa) ? rawCausa : '';
          const fecha = excelDateToIso(colVal(r, hRow, 'FECHA'));
          if (!numCausa || !fecha) continue;
          const exists = localDb.queryOne<{ id: number }>(
            'SELECT id FROM sobreseimientos WHERE UPPER(numero_causa) = ? AND fecha = ?',
            [numCausa.toUpperCase(), fecha]
          );
          isDuplicate = Boolean(exists);
          const porAcuerdo = normStr(colVal(r, hRow, 'POR ACUERDO')) !== '';
          data = {
            numero_causa: numCausa,
            fecha,
            via: porAcuerdo ? 'POR ACUERDO' : 'EN AUDIENCIA',
            tipo: 'TOTAL',
            juez: normStr(colVal(r, hRow, 'JUEZ')),
            motivo: normStr(colVal(r, hRow, 'MOTIVO')),
          };
        } else if (modulo === 'sentencias') {
          const rawCausa = normStr(colVal(r, hRow, 'CAUSA'));
          const imp = normStr(colVal(r, hRow, 'IMPUTADO'));
          const numCausa = isLikelyCausa(rawCausa) ? rawCausa : imp && lastCausa ? lastCausa : '';
          const fecha = excelDateToIso(colVal(r, hRow, 'FECHA')) || (numCausa === lastCausa ? lastFecha : '');
          if (!numCausa || !fecha) continue;
          lastCausa = numCausa;
          lastFecha = fecha;
          const exists = localDb.queryOne<{ id: number }>(
            'SELECT id FROM sentencias WHERE UPPER(numero_causa) = ? AND fecha = ?',
            [numCausa.toUpperCase(), fecha]
          );
          isDuplicate = Boolean(exists);
          data = {
            numero_causa: numCausa,
            fecha,
            imputado: imp,
            victima: normStr(colVal(r, hRow, 'VICTIMA')),
            delito: normStr(colVal(r, hRow, 'DELITO')),
            tipo_procedimiento: normStr(colVal(r, hRow, 'AUDIENCIA', 'PROCEDIMIENTO')) || 'PROCEDIMIENTO ABREVIADO',
            juez: normStr(colVal(r, hRow, 'JUEZ')),
            sentido: normStr(colVal(r, hRow, 'SITUACION', 'SENTIDO')) || 'CONDENATORIA',
            resolucion: normStr(colVal(r, hRow, 'RESOLUCION')),
          };
        } else if (modulo === 'cierres') {
          const rawCausa = normStr(colVal(r, hRow, 'CAUSA'));
          const numCausa = isLikelyCausa(rawCausa) ? rawCausa : '';
          const fenece = excelDateToIso(colVal(r, hRow, 'FENECE'));
          if (!numCausa || !fenece) continue;
          const inicio = excelDateToIso(colVal(r, hRow, 'INICIA')) || fenece;
          const exists = localDb.queryOne<{ id: number }>(
            'SELECT id FROM cierres_investigacion WHERE UPPER(numero_causa) = ? AND fecha_fenece = ?',
            [numCausa.toUpperCase(), fenece]
          );
          isDuplicate = Boolean(exists);
          data = {
            numero_causa: numCausa,
            fecha: excelDateToIso(colVal(r, hRow, 'FECHA')) || inicio,
            plazo_texto: normStr(colVal(r, hRow, 'TIEMPO', 'PLAZO')),
            fecha_inicio: inicio,
            fecha_fenece: fenece,
            estatus: 'VIGENTE',
            observaciones: normStr(colVal(r, hRow, 'OBSERVACIONES')),
          };
        } else if (modulo === 'apelaciones') {
          const rawCausa = normStr(colVal(r, hRow, 'CAUSA'));
          const numCausa = isLikelyCausa(rawCausa) ? rawCausa : '';
          const fecha = excelDateToIso(colVal(r, hRow, 'FECHA'));
          if (!numCausa || !fecha) continue;
          const motivo = normStr(colVal(r, hRow, 'MOTIVO'));
          const exists = localDb.queryOne<{ id: number }>(
            'SELECT id FROM apelaciones WHERE UPPER(numero_causa) = ? AND fecha = ? AND UPPER(motivo) = ?',
            [numCausa.toUpperCase(), fecha, motivo.toUpperCase()]
          );
          isDuplicate = Boolean(exists);
          data = {
            numero_causa: numCausa,
            fecha,
            solicita: normStr(colVal(r, hRow, 'SOLICITA')),
            juez: normStr(colVal(r, hRow, 'JUEZ')),
            motivo,
            estatus: 'EN TRÁMITE',
          };
        } else if (modulo === 'proteccion') {
          const rawCausa = normStr(colVal(r, hRow, 'CAUSA'));
          const imp = normStr(colVal(r, hRow, 'IMPUTADO'));
          const numCausa = isLikelyCausa(rawCausa) ? rawCausa : imp && lastCausa ? lastCausa : '';
          const fecha = excelDateToIso(colVal(r, hRow, 'FECHA')) || (numCausa === lastCausa ? lastFecha : '');
          if (!numCausa || !fecha) continue;
          lastCausa = numCausa;
          lastFecha = fecha;
          const exists = localDb.queryOne<{ id: number }>(
            'SELECT id FROM medidas_proteccion_cateos WHERE UPPER(numero_causa) = ? AND fecha = ?',
            [numCausa.toUpperCase(), fecha]
          );
          isDuplicate = Boolean(exists);
          data = {
            numero_causa: numCausa,
            subtipo: 'MEDIDA_PROTECCION',
            fecha,
            imputado: imp,
            victima: normStr(colVal(r, hRow, 'VICTIMA')),
            juez: normStr(colVal(r, hRow, 'JUEZ')),
            situacion: normStr(colVal(r, hRow, 'SITUACION')) || 'OTORGADA',
          };
        } else if (modulo === 'amparos') {
          const rawCausa = normStr(colVal(r, hRow, 'CAUSA'));
          const numCausa = isLikelyCausa(rawCausa) ? rawCausa : normStr(colVal(r, hRow, 'EXPEDIENTE'));
          const fecha = excelDateToIso(colVal(r, hRow, 'FECHA'));
          if (!numCausa || !fecha) continue;
          const numExp = normStr(colVal(r, hRow, 'EXPEDIENTE', 'AMPARO'));
          const exists = localDb.queryOne<{ id: number }>(
            'SELECT id FROM amparos WHERE UPPER(numero_causa) = ? AND fecha = ? AND UPPER(numero_expediente) = ?',
            [numCausa.toUpperCase(), fecha, numExp.toUpperCase()]
          );
          isDuplicate = Boolean(exists);
          data = {
            numero_causa: numCausa,
            fecha,
            tipo: normStr(colVal(r, hRow, 'TIPO')) || 'AMPARO INDIRECTO',
            numero_expediente: numExp,
            juez: normStr(colVal(r, hRow, 'JUEZ')),
            motivo: normStr(colVal(r, hRow, 'MOTIVO')),
            estatus: 'EN TRÁMITE',
          };
        } else if (modulo === 'promociones') {
          const numExp = normStr(colVal(r, hRow, 'NUMERO'));
          const fecha = excelDateToIso(colVal(r, hRow, 'DIA', 'FECHA'));
          if (!numExp || !fecha) continue;
          const hora = excelTimeToStr(colVal(r, hRow, 'HORA'));
          const prom = normStr(colVal(r, hRow, 'PROMOVENTE'));
          const exists = localDb.queryOne<{ id: number }>(
            'SELECT id FROM promociones WHERE numero_expediente = ? AND fecha = ? AND hora_recepcion = ? AND promovente = ?',
            [numExp, fecha, hora, prom]
          );
          isDuplicate = Boolean(exists);
          data = {
            tipo_expediente: normStr(colVal(r, hRow, 'EXPEDIENTE')) || 'CAUSA',
            numero_expediente: numExp,
            fecha,
            hora_recepcion: hora,
            promovente: prom,
            observaciones: normStr(colVal(r, hRow, 'OBSERVACIONES')),
          };
        } else if (modulo === 'inventario') {
          const firstCol = normStr(r[0]);
          const desc = normStr(colVal(r, hRow, 'DESCRIPCION'));
          if (!/^\d+$/.test(firstCol) || !desc) continue;
          const codigo = normStr(colVal(r, hRow, 'CODIGO'));
          const exists = localDb.queryOne<{ id: number }>(
            'SELECT id FROM inventario WHERE descripcion = ? AND codigo = ? AND num = ?',
            [desc, codigo, parseInt(firstCol, 10)]
          );
          isDuplicate = Boolean(exists);
          data = {
            num: firstCol,
            descripcion: desc,
            codigo,
            num_serie: normStr(colVal(r, hRow, 'SERIE')),
            marca: normStr(colVal(r, hRow, 'MARCA')),
            modelo: normStr(colVal(r, hRow, 'MODELO')),
            estado_actual: normStr(colVal(r, hRow, 'ESTADO')) || 'BUENO',
            ubicacion: normStr(colVal(r, hRow, 'UBICACION')),
            responsable: normStr(colVal(r, hRow, 'RESPONSABLE')),
          };
        }

        if (data) {
          // Consolidar sub-filas combinadas en UN SOLO REGISTRO (sin separar imputados/víctimas en registros distintos)
          const prevRowOut = sheetOutRows.length > 0 ? sheetOutRows[sheetOutRows.length - 1] : null;
          const canMergeIntoPrev = (() => {
            if (!prevRowOut) return false;
            const sameCausa =
              prevRowOut.data.numero_causa &&
              data.numero_causa &&
              prevRowOut.data.numero_causa.trim().toUpperCase() === data.numero_causa.trim().toUpperCase();
            if (!sameCausa) return false;

            if (modulo === 'causas') return true;
            if (modulo === 'audiencias') {
              return (
                prevRowOut.data.fecha === data.fecha &&
                normHeader(prevRowOut.data.tipo_audiencia) === normHeader(data.tipo_audiencia)
              );
            }
            if (
              modulo === 'medidas_cautelares' ||
              modulo === 'prision_preventiva' ||
              modulo === 'suspension_condicional' ||
              modulo === 'ordenes_aprehension' ||
              modulo === 'ordenes_comparecencia' ||
              modulo === 'sentencias' ||
              modulo === 'proteccion'
            ) {
              return rObj.hasVerticalMerge || prevRowOut.data.fecha === data.fecha;
            }
            return false;
          })();

          if (canMergeIntoPrev && prevRowOut) {
            prevRowOut.fromMergedCell = true;
            if (modulo === 'causas') {
              prevRowOut.data.imputado = appendUniquePerson(prevRowOut.data.imputado || '', data.imputado || '');
              prevRowOut.data.victima = appendUniquePerson(prevRowOut.data.victima || '', data.victima || '');
              if (!prevRowOut.data.imputado_sexo && data.imputado_sexo) prevRowOut.data.imputado_sexo = data.imputado_sexo;
              if (!isDuplicate) {
                prevRowOut.isDuplicate = false;
                prevRowOut.selected = true;
              }
            } else if (modulo === 'audiencias') {
              prevRowOut.data.imputado_nombre = appendUniquePerson(prevRowOut.data.imputado_nombre || '', data.imputado_nombre || '');
              prevRowOut.data.victima_nombre = appendUniquePerson(prevRowOut.data.victima_nombre || '', data.victima_nombre || '');
              if (!isDuplicate) {
                prevRowOut.isDuplicate = false;
                prevRowOut.selected = true;
              }
            } else if (modulo === 'ordenes_aprehension' || modulo === 'ordenes_comparecencia') {
              prevRowOut.data.nombre = appendUniquePerson(prevRowOut.data.nombre || '', data.nombre || '');
            } else {
              prevRowOut.data.imputado = appendUniquePerson(prevRowOut.data.imputado || '', data.imputado || '');
              if ('victima' in prevRowOut.data) {
                prevRowOut.data.victima = appendUniquePerson(prevRowOut.data.victima || '', data.victima || '');
              }
            }
          } else {
            sheetOutRows.push({
              tempId: `r_${sh.name}_${rObj.rowNumber}_${outRows.length + sheetOutRows.length}`,
              sheetName: sh.name,
              rowNumber: rObj.rowNumber,
              fromMergedCell: rObj.hasVerticalMerge,
              isDuplicate,
              selected: !isDuplicate,
              data,
            });
          }
        }
      }

      if (sheetOutRows.length > 0 || !isAllSheets) {
        sheetStats.push({
          name: sh.name,
          count: sheetOutRows.length,
          newCount: sheetOutRows.filter((x) => !x.isDuplicate).length,
        });
        outRows.push(...sheetOutRows);
      }
    }

    return {
      ok: true,
      filePath,
      fileName: path.basename(filePath),
      sheets: allSheets,
      selectedSheet,
      headerRowNumber: firstHeaderRowNum,
      verticalMergeCount: totalVerticalMerges,
      sheetStats,
      columns: MODULE_COLUMNS[modulo],
      rows: outRows,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

function findCausaId(numCausa: string): number | null {
  if (!numCausa) return null;
  const r = localDb.queryOne<{ id: number }>('SELECT id FROM causas WHERE UPPER(numero_causa) = ?', [
    numCausa.trim().toUpperCase(),
  ]);
  return r ? r.id : null;
}

function upsertCatalog(tipo: string, valor: string) {
  const v = (valor || '').trim().toUpperCase();
  if (v && v.length >= 3 && v.length <= 120) {
    localDb.rawRun('INSERT OR IGNORE INTO catalogos (tipo, valor, activo) VALUES (?, ?, 1)', [tipo, v]);
  }
}

export function commitModuleExcelImport(
  modulo: ImportableModulo,
  rows: Array<Record<string, string>>
): { ok: boolean; inserted: number; updated: number; error?: string } {
  if (!Array.isArray(rows) || rows.length === 0) {
    return { ok: false, inserted: 0, updated: 0, error: 'No hay filas seleccionadas para importar.' };
  }

  localDb.createAutoBackup(`antes_importar_${modulo}`);
  let inserted = 0;
  let updated = 0;

  try {
    localDb.runTransaction(() => {
      for (const r of rows) {
        if (modulo === 'causas') {
          const numCausa = (r.numero_causa || '').trim();
          if (!numCausa) continue;
          let causaId = findCausaId(numCausa);
          if (!causaId) {
            const yrM = numCausa.match(/\/(\d{4})$/);
            const anio = yrM ? parseInt(yrM[1], 10) : new Date().getFullYear();
            causaId = localDb.rawRun(
              `INSERT INTO causas (numero_causa, anio, carpeta_investigacion, fecha_ingreso, municipio, juez_turno, delito, forma_inicio, observaciones)
               VALUES (?,?,?,?,?,?,?,?,?)`,
              [
                numCausa,
                anio,
                r.carpeta_investigacion || '',
                r.fecha_ingreso || '',
                r.municipio || '',
                r.juez_turno || '',
                r.delito || '',
                r.forma_inicio || 'SIN DETENIDO',
                r.observaciones || '',
              ]
            );
            inserted++;
            if (r.juez_turno) upsertCatalog('juez', r.juez_turno);
            if (r.municipio) upsertCatalog('municipio', r.municipio);
            if (r.delito) upsertCatalog('delito', r.delito);
          }

          const addParte = (rol: 'IMPUTADO' | 'VICTIMA', rawName: string, sexo = '') => {
            const names = rawName
              .split(/[;\n]+/)
              .map((s) => s.trim())
              .filter((s) => s && s !== 'Q.Q.R.R.' && s !== '0' && s !== '-');
            for (const nm of names) {
              const up = nm.toUpperCase();
              const existing = localDb.queryAll<{ nombre_completo: string }>(
                'SELECT nombre_completo FROM partes WHERE causa_id = ? AND rol = ?',
                [causaId, rol]
              );
              if (existing.some((p) => normHeader(p.nombre_completo) === normHeader(up))) continue;
              localDb.rawRun('INSERT INTO partes (causa_id, rol, nombre_completo, sexo) VALUES (?,?,?,?)', [
                causaId,
                rol,
                up,
                sexo,
              ]);
              updated++;
            }
          };

          if (r.imputado) addParte('IMPUTADO', r.imputado, r.imputado_sexo || '');
          if (r.victima) addParte('VICTIMA', r.victima);
        } else if (modulo === 'audiencias') {
          const numCausa = (r.numero_causa || '').trim();
          const fecha = (r.fecha || '').trim();
          const tipo = (r.tipo_audiencia || '').trim();
          if (!numCausa || !fecha || !tipo) continue;
          const imp = (r.imputado_nombre || '').trim();
          const vic = (r.victima_nombre || '').trim();
          const existing = localDb.queryOne<{ id: number; imputado_nombre: string; victima_nombre: string }>(
            'SELECT id, imputado_nombre, victima_nombre FROM audiencias WHERE UPPER(numero_causa) = ? AND fecha = ? AND UPPER(tipo_audiencia) = ?',
            [numCausa.toUpperCase(), fecha, tipo.toUpperCase()]
          );
          if (existing) {
            let newImp = existing.imputado_nombre || '';
            let newVic = existing.victima_nombre || '';
            let changed = false;
            if (imp && !newImp.toUpperCase().includes(imp.toUpperCase())) {
              newImp = newImp ? `${newImp}; ${imp}` : imp;
              changed = true;
            }
            if (vic && !newVic.toUpperCase().includes(vic.toUpperCase())) {
              newVic = newVic ? `${newVic}; ${vic}` : vic;
              changed = true;
            }
            if (changed) {
              localDb.rawRun('UPDATE audiencias SET imputado_nombre = ?, victima_nombre = ? WHERE id = ?', [
                newImp,
                newVic,
                existing.id,
              ]);
              updated++;
            }
            continue;
          }
          const anio = parseInt(fecha.slice(0, 4), 10) || new Date().getFullYear();
          if (r.juez) upsertCatalog('juez', r.juez);
          if (r.agente_mp) upsertCatalog('mp', r.agente_mp);
          localDb.rawRun(
            `INSERT INTO audiencias (causa_id, numero_causa, anio, fecha, hora_programada, tipo_audiencia, delito, juez, situacion, imputado_nombre, victima_nombre, agente_mp, municipio)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
            [
              findCausaId(numCausa),
              numCausa,
              anio,
              fecha,
              r.hora_programada || '',
              tipo,
              r.delito || '',
              r.juez || '',
              r.situacion || '',
              imp,
              vic,
              r.agente_mp || '',
              r.municipio || '',
            ]
          );
          inserted++;
        } else if (modulo === 'medidas_cautelares') {
          const numCausa = (r.numero_causa || '').trim();
          const imp = (r.imputado || '').trim();
          if (!numCausa || !imp) continue;
          const fracs = (r.fracciones || '')
            .split(/[,;\s]+/)
            .map((s) => s.trim().toUpperCase())
            .filter(Boolean);
          localDb.rawRun(
            `INSERT INTO medidas_cautelares (causa_id, numero_causa, carpeta_investigacion, fecha, imputado, juez, fracciones_json, tiempo, fecha_inicio, fecha_fenece, situacion_actual)
             VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
            [
              findCausaId(numCausa),
              numCausa,
              r.carpeta_investigacion || '',
              r.fecha || '',
              imp,
              r.juez || '',
              JSON.stringify(fracs),
              r.tiempo || '',
              r.fecha_inicio || '',
              r.fecha_fenece || '',
              r.situacion_actual || 'VIGENTE',
            ]
          );
          inserted++;
        } else if (modulo === 'prision_preventiva') {
          const numCausa = (r.numero_causa || '').trim();
          const imp = (r.imputado || '').trim();
          if (!numCausa || !imp) continue;
          localDb.rawRun(
            `INSERT INTO prision_preventiva (causa_id, numero_causa, carpeta_investigacion, fecha, imputado, delito, tipo_prision, tiempo, fecha_inicio, fecha_fenece, estatus)
             VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
            [
              findCausaId(numCausa),
              numCausa,
              r.carpeta_investigacion || '',
              r.fecha || '',
              imp,
              r.delito || '',
              r.tipo_prision || 'OFICIOSA',
              r.tiempo || '',
              r.fecha_inicio || '',
              r.fecha_fenece || '',
              r.estatus || 'VIGENTE',
            ]
          );
          inserted++;
        } else if (modulo === 'suspension_condicional') {
          const numCausa = (r.numero_causa || '').trim();
          const imp = (r.imputado || '').trim();
          if (!numCausa || !imp) continue;
          const conds = (r.condiciones || '')
            .split(/[,;\s]+/)
            .map((s) => s.trim().toUpperCase())
            .filter(Boolean);
          localDb.rawRun(
            `INSERT INTO suspension_condicional (causa_id, numero_causa, carpeta_investigacion, fecha, imputado, condiciones_json, tiempo, fecha_inicio, fecha_fenece, situacion)
             VALUES (?,?,?,?,?,?,?,?,?,?)`,
            [
              findCausaId(numCausa),
              numCausa,
              r.carpeta_investigacion || '',
              r.fecha || '',
              imp,
              JSON.stringify(conds),
              r.tiempo || '',
              r.fecha_inicio || '',
              r.fecha_fenece || '',
              r.situacion || 'VIGENTE',
            ]
          );
          inserted++;
        } else if (modulo === 'ordenes_aprehension' || modulo === 'ordenes_comparecencia') {
          const numCausa = (r.numero_causa || '').trim();
          if (!numCausa) continue;
          const tipoOrden = modulo === 'ordenes_aprehension' ? 'APREHENSION' : 'COMPARECENCIA';
          localDb.rawRun(
            `INSERT INTO ordenes (causa_id, numero_causa, tipo_orden, fecha, nombre, delito, juez, sentido, resolucion_cumplimiento)
             VALUES (?,?,?,?,?,?,?,?,?)`,
            [
              findCausaId(numCausa),
              numCausa,
              tipoOrden,
              r.fecha || '',
              r.nombre || '',
              r.delito || '',
              r.juez || '',
              r.sentido || '',
              r.resolucion_cumplimiento || '',
            ]
          );
          inserted++;
        } else if (modulo === 'sobreseimientos') {
          const numCausa = (r.numero_causa || '').trim();
          if (!numCausa) continue;
          localDb.rawRun(
            `INSERT INTO sobreseimientos (causa_id, numero_causa, fecha, via, tipo, juez, motivo)
             VALUES (?,?,?,?,?,?,?)`,
            [
              findCausaId(numCausa),
              numCausa,
              r.fecha || '',
              r.via || 'EN AUDIENCIA',
              r.tipo || 'TOTAL',
              r.juez || '',
              r.motivo || '',
            ]
          );
          inserted++;
        } else if (modulo === 'sentencias') {
          const numCausa = (r.numero_causa || '').trim();
          if (!numCausa) continue;
          localDb.rawRun(
            `INSERT INTO sentencias (causa_id, numero_causa, fecha, imputado, victima, delito, tipo_procedimiento, juez, sentido, resolucion)
             VALUES (?,?,?,?,?,?,?,?,?,?)`,
            [
              findCausaId(numCausa),
              numCausa,
              r.fecha || '',
              r.imputado || '',
              r.victima || '',
              r.delito || '',
              r.tipo_procedimiento || 'PROCEDIMIENTO ABREVIADO',
              r.juez || '',
              r.sentido || 'CONDENATORIA',
              r.resolucion || '',
            ]
          );
          inserted++;
        } else if (modulo === 'cierres') {
          const numCausa = (r.numero_causa || '').trim();
          if (!numCausa) continue;
          const plazo = r.plazo_texto || '';
          localDb.rawRun(
            `INSERT INTO cierres_investigacion (causa_id, numero_causa, fecha, plazo_meses, plazo_texto, fecha_inicio, fecha_fenece, estatus, observaciones)
             VALUES (?,?,?,?,?,?,?,?,?)`,
            [
              findCausaId(numCausa),
              numCausa,
              r.fecha || r.fecha_inicio || '',
              parseInt(plazo, 10) || 0,
              plazo,
              r.fecha_inicio || '',
              r.fecha_fenece || '',
              r.estatus || 'VIGENTE',
              r.observaciones || '',
            ]
          );
          inserted++;
        } else if (modulo === 'apelaciones') {
          const numCausa = (r.numero_causa || '').trim();
          if (!numCausa) continue;
          localDb.rawRun(
            `INSERT INTO apelaciones (causa_id, numero_causa, fecha, solicita, juez, motivo, estatus)
             VALUES (?,?,?,?,?,?,?)`,
            [
              findCausaId(numCausa),
              numCausa,
              r.fecha || '',
              r.solicita || '',
              r.juez || '',
              r.motivo || '',
              r.estatus || 'EN TRÁMITE',
            ]
          );
          inserted++;
        } else if (modulo === 'proteccion') {
          const numCausa = (r.numero_causa || '').trim();
          if (!numCausa) continue;
          localDb.rawRun(
            `INSERT INTO medidas_proteccion_cateos (causa_id, numero_causa, subtipo, fecha, imputado, victima, juez, situacion)
             VALUES (?,?,?,?,?,?,?,?)`,
            [
              findCausaId(numCausa),
              numCausa,
              r.subtipo || 'MEDIDA_PROTECCION',
              r.fecha || '',
              r.imputado || '',
              r.victima || '',
              r.juez || '',
              r.situacion || 'OTORGADA',
            ]
          );
          inserted++;
        } else if (modulo === 'amparos') {
          const numCausa = (r.numero_causa || '').trim();
          if (!numCausa) continue;
          localDb.rawRun(
            `INSERT INTO amparos (causa_id, numero_causa, fecha, tipo, numero_expediente, juez, motivo, estatus)
             VALUES (?,?,?,?,?,?,?,?)`,
            [
              findCausaId(numCausa),
              numCausa,
              r.fecha || '',
              r.tipo || 'AMPARO INDIRECTO',
              r.numero_expediente || '',
              r.juez || '',
              r.motivo || '',
              r.estatus || 'EN TRÁMITE',
            ]
          );
          inserted++;
        } else if (modulo === 'promociones') {
          const numExp = (r.numero_expediente || '').trim();
          if (!numExp) continue;
          localDb.rawRun(
            `INSERT INTO promociones (causa_id, tipo_expediente, numero_expediente, fecha, hora_recepcion, promovente, observaciones)
             VALUES (?,?,?,?,?,?,?)`,
            [
              findCausaId(numExp),
              r.tipo_expediente || 'CAUSA',
              numExp,
              r.fecha || '',
              r.hora_recepcion || '',
              r.promovente || '',
              r.observaciones || '',
            ]
          );
          inserted++;
        } else if (modulo === 'inventario') {
          const desc = (r.descripcion || '').trim();
          if (!desc) continue;
          localDb.rawRun(
            `INSERT INTO inventario (num, descripcion, codigo, num_serie, marca, modelo, estado_actual, ubicacion, responsable)
             VALUES (?,?,?,?,?,?,?,?,?)`,
            [
              parseInt(r.num || '0', 10) || 0,
              desc,
              r.codigo || '',
              r.num_serie || '',
              r.marca || '',
              r.modelo || '',
              r.estado_actual || 'BUENO',
              r.ubicacion || '',
              r.responsable || '',
            ]
          );
          inserted++;
        }
      }
    });

    return { ok: true, inserted, updated };
  } catch (err) {
    return { ok: false, inserted, updated, error: err instanceof Error ? err.message : String(err) };
  }
}
