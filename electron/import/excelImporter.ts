import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import ExcelJS from 'exceljs';
import { decryptOfficeBuffer, isEncryptedOfficeFile } from './officeDecrypt';
import { localDb } from '../db/database';

export interface ImportSummary {
  ok: boolean;
  error?: string;
  counts: Record<string, number>;
  warnings: string[];
}

function normStr(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if ('result' in obj && obj.result !== undefined && obj.result !== null) return normStr(obj.result);
    if ('text' in obj && typeof obj.text === 'string') return obj.text.trim();
    if ('richText' in obj && Array.isArray(obj.richText)) {
      return (obj.richText as Array<{ text?: string }>).map((x) => x.text || '').join('').trim();
    }
    if (val instanceof Date && !Number.isNaN(val.getTime())) {
      return val.toISOString().slice(0, 10);
    }
    return '';
  }
  return String(val).replace(/\s+/g, ' ').trim();
}

function normHeader(val: unknown): string {
  return normStr(val)
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function excelDateToIso(val: unknown): string {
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

function excelTimeToStr(val: unknown): string {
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

function isLikelyCausa(s: string): boolean {
  return /\d+\s*\/\s*\d{2,4}/.test(s);
}

async function readWorkbookSheets(
  filePath: string,
  password: string,
  sheetFilter: (sheetName: string) => boolean
): Promise<Array<{ name: string; rows: unknown[][] }>> {
  const raw = fs.readFileSync(filePath);
  let buf: Buffer = raw;
  if (isEncryptedOfficeFile(raw)) {
    const dec = decryptOfficeBuffer(raw, password);
    if (!dec) {
      throw new Error(`Contraseña incorrecta para ${path.basename(filePath)}`);
    }
    buf = dec;
  }

  const stream = Readable.from(buf);
  const reader = new ExcelJS.stream.xlsx.WorkbookReader(stream, {
    sharedStrings: 'cache',
    hyperlinks: 'ignore',
    styles: 'ignore',
    worksheets: 'emit',
  });

  const sheets: Array<{ name: string; rows: unknown[][] }> = [];
  for await (const ws of reader) {
    const name = (ws as unknown as { name: string }).name || '';
    if (!sheetFilter(name)) {
      for await (const _r of ws) {
        // skip
      }
      continue;
    }
    const rows: unknown[][] = [];
    for await (const row of ws) {
      const rawVals = Array.isArray(row.values) ? (row.values as unknown[]) : [];
      const vals: unknown[] = [];
      for (let ci = 1; ci < rawVals.length; ci++) {
        vals.push(rawVals[ci] ?? '');
      }
      if (vals.some((v) => v !== '' && String(v).trim() !== '')) {
        rows.push(vals);
      }
    }
    sheets.push({ name, rows });
  }
  return sheets;
}

function findHeaderRow(rows: unknown[][], mustInclude: string[]): { idx: number; map: Record<string, number> } | null {
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const headers = Array.from(rows[i], (cell) => normHeader(cell));
    const matches = mustInclude.every((needle) => headers.some((h) => h && h.includes(needle)));
    if (matches) {
      const map: Record<string, number> = {};
      headers.forEach((h, colIdx) => {
        if (h && !(h in map)) map[h] = colIdx;
      });
      return { idx: i, map };
    }
  }
  return null;
}

function colVal(row: unknown[], headerRow: string[], ...candidates: string[]): unknown {
  for (const cand of candidates) {
    const idx = headerRow.findIndex((h) => h === cand || h.includes(cand));
    if (idx >= 0 && idx < row.length) return row[idx];
  }
  return '';
}

function resolveCausaId(numCausa: string, cache: Map<string, number>): number | null {
  if (!numCausa) return null;
  const key = numCausa.trim().toUpperCase();
  if (cache.has(key)) return cache.get(key)!;
  const r = localDb.queryOne<{ id: number }>('SELECT id FROM causas WHERE UPPER(numero_causa) = ?', [key]);
  if (r) {
    cache.set(key, r.id);
    return r.id;
  }
  return null;
}

const ROMANS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV'];

export async function importExcelsFromFolder(folderPath: string, password: string): Promise<ImportSummary> {
  const counts: Record<string, number> = {
    causas: 0,
    partes: 0,
    audiencias: 0,
    cierres: 0,
    apelaciones: 0,
    proteccion: 0,
    medidas: 0,
    prision: 0,
    suspension: 0,
    ordenes: 0,
    sobreseimientos: 0,
    sentencias: 0,
    promociones: 0,
    inventario: 0,
  };
  const warnings: string[] = [];

  if (!fs.existsSync(folderPath)) {
    return { ok: false, error: 'La carpeta seleccionada no existe.', counts, warnings };
  }

  localDb.createAutoBackup('antes_importar_excels');

  const files = fs.readdirSync(folderPath);
  const findFile = (needle: string): string | null => {
    const f = files.find((x) => !x.startsWith('~$') && x.toUpperCase().includes(needle.toUpperCase()) && /\.xls[xm]$/i.test(x));
    return f ? path.join(folderPath, f) : null;
  };

  const causaCache = new Map<string, number>();

  // Pre-cargar causas existentes
  for (const row of localDb.queryAll<{ id: number; numero_causa: string }>('SELECT id, numero_causa FROM causas')) {
    causaCache.set(row.numero_causa.trim().toUpperCase(), row.id);
  }

  const upsertCatalog = (tipo: string, valor: string) => {
    const v = valor.trim().toUpperCase();
    if (v && v.length >= 3 && v.length <= 120) {
      localDb.rawRun('INSERT OR IGNORE INTO catalogos (tipo, valor, activo) VALUES (?, ?, 1)', [tipo, v]);
    }
  };

  // 1. LIBRO DE GOBIERNO
  const libroFile = findFile('LIBRO DE GOBIERNO');
  if (libroFile) {
    try {
      const sheets = await readWorkbookSheets(libroFile, password, (n) => /LIBRO|20\d{2}/i.test(n));
      localDb.runTransaction(() => {
        for (const sh of sheets) {
          const hdr = findHeaderRow(sh.rows, ['CARPETA', 'DELITO']);
          if (!hdr) continue;
          const hRow = sh.rows[hdr.idx].map(normHeader);
          const anioMatch = sh.name.match(/(20\d{2})/);
          const sheetYear = anioMatch ? parseInt(anioMatch[1], 10) : new Date().getFullYear();

          const idxCausa = hRow.findIndex((h) => h.includes('CARPETA PENAL') || h === 'CAUSA');
          const idxCI = hRow.findIndex((h) => h.includes('CARPETA DE INVESTIGACION') || h === 'C.I.');
          const idxIngreso = hRow.findIndex((h) => h.includes('FECHA DE INGRESO'));
          const idxTurno = hRow.findIndex((h) => h.includes('FECHA DE TURNO'));
          const idxMun = hRow.findIndex((h) => h.includes('MUNICIPIO'));
          const idxJuez = hRow.findIndex((h) => h.includes('JUEZ'));
          const idxDelito = hRow.findIndex((h) => h === 'DELITO');
          const idxFund = hRow.findIndex((h) => h.includes('FUNDAMENTO'));
          const idxNumDel = hRow.findIndex((h) => h.includes('NO DE DELITOS'));
          const idxImp = hRow.findIndex((h) => h.includes('IMPUTADO'));
          const idxVic = hRow.findIndex((h) => h.includes('OFENDIDO') || h.includes('VICTIMA'));
          const idxForma = hRow.findIndex((h) => h.includes('FORMA DE INICIO'));
          const idxObs = hRow.findIndex((h) => h.includes('OBSERVACIONES'));

          let currentCausaId: number | null = null;
          const insertParteIfMissing = (
            causaId: number,
            rol: 'IMPUTADO' | 'VICTIMA',
            baseIdx: number,
            row: unknown[]
          ) => {
            if (baseIdx < 0) return;
            const nameRaw = normStr(row[baseIdx]);
            if (!nameRaw || nameRaw === 'Q.Q.R.R.' || nameRaw === '0' || nameRaw === '-') return;
            const upperName = nameRaw.toUpperCase();
            const existingPartes = localDb.queryAll<{ nombre_completo: string }>(
              'SELECT nombre_completo FROM partes WHERE causa_id = ? AND rol = ?',
              [causaId, rol]
            );
            const normTarget = normHeader(upperName);
            if (existingPartes.some((p) => normHeader(p.nombre_completo) === normTarget)) return;

            localDb.rawRun(
              `INSERT INTO partes (causa_id, rol, nombre_completo, sexo, grupo_indigena, edad, menor_edad, estado_civil, fecha_nacimiento, lugar_nacimiento, ocupacion, escolaridad)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
              [
                causaId,
                rol,
                upperName,
                normStr(row[baseIdx + 1]),
                normStr(row[baseIdx + 2]),
                normStr(row[baseIdx + 3]),
                normStr(row[baseIdx + 4]) || 'NO',
                normStr(row[baseIdx + 5]),
                excelDateToIso(row[baseIdx + 6]),
                normStr(row[baseIdx + 7]),
                normStr(row[baseIdx + 8]),
                normStr(row[baseIdx + 9]),
              ]
            );
            counts.partes++;
          };

          for (let i = hdr.idx + 1; i < sh.rows.length; i++) {
            const r = sh.rows[i];
            const numCausa = normStr(r[idxCausa >= 0 ? idxCausa : 0]);

            if (isLikelyCausa(numCausa)) {
              const key = numCausa.toUpperCase();
              if (causaCache.has(key)) {
                currentCausaId = causaCache.get(key)!;
              } else {
                const yrM = numCausa.match(/\/(\d{4})$/);
                const anio = yrM ? parseInt(yrM[1], 10) : sheetYear;
                const mun = idxMun >= 0 ? normStr(r[idxMun]) : '';
                const juez = idxJuez >= 0 ? normStr(r[idxJuez]) : '';
                const delito = idxDelito >= 0 ? normStr(r[idxDelito]) : '';

                const causaId = localDb.rawRun(
                  `INSERT INTO causas (numero_causa, anio, carpeta_investigacion, fecha_ingreso, fecha_turno, municipio, juez_turno, delito, fundamento_legal, num_delitos, forma_inicio, observaciones)
                   VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
                  [
                    numCausa,
                    anio,
                    idxCI >= 0 ? normStr(r[idxCI]) : '',
                    idxIngreso >= 0 ? excelDateToIso(r[idxIngreso]) : '',
                    idxTurno >= 0 ? excelDateToIso(r[idxTurno]) : '',
                    mun,
                    juez,
                    delito,
                    idxFund >= 0 ? normStr(r[idxFund]) : '',
                    idxNumDel >= 0 ? parseInt(normStr(r[idxNumDel]), 10) || 1 : 1,
                    idxForma >= 0 ? normStr(r[idxForma]) || 'SIN DETENIDO' : 'SIN DETENIDO',
                    idxObs >= 0 ? normStr(r[idxObs]) : '',
                  ]
                );
                causaCache.set(key, causaId);
                currentCausaId = causaId;
                counts.causas++;
                if (juez) upsertCatalog('juez', juez);
                if (mun) upsertCatalog('municipio', mun);
                if (delito) upsertCatalog('delito', delito);
              }
              insertParteIfMissing(currentCausaId, 'IMPUTADO', idxImp, r);
              insertParteIfMissing(currentCausaId, 'VICTIMA', idxVic, r);
            } else if (!numCausa && currentCausaId !== null) {
              // Sub-fila de la misma causa (celdas combinadas en Excel para múltiples imputados o víctimas)
              insertParteIfMissing(currentCausaId, 'IMPUTADO', idxImp, r);
              insertParteIfMissing(currentCausaId, 'VICTIMA', idxVic, r);
            }
          }
        }
      });
    } catch (e) {
      warnings.push(`Libro de Gobierno: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // 2. AUDIENCIAS (y pestañas APELACIONES, CIERRE DE INVESTIGACIÓN, MEDIDAS DE PROTECCIÓN)
  const audFile = files
    .filter((f) => !f.startsWith('~$') && /^AUDIENCIAS\.xlsm$/i.test(f))
    .map((f) => path.join(folderPath, f))[0];
  if (audFile) {
    try {
      const sheets = await readWorkbookSheets(audFile, password, (n) =>
        /^(202[2-9]|APELACIONES|CIERRE DE INVESTIGACI|MEDIDAS DE PROTECCI)/i.test(n.trim())
      );
      localDb.runTransaction(() => {
        for (const sh of sheets) {
          const sName = sh.name.trim().toUpperCase();
          if (/^202\d$/.test(sName)) {
            const hdr = findHeaderRow(sh.rows, ['FECHA', 'CAUSA', 'AUDIENCIA']);
            if (!hdr) continue;
            const hRow = sh.rows[hdr.idx].map(normHeader);
            const anio = parseInt(sName, 10);
            for (let i = hdr.idx + 1; i < sh.rows.length; i++) {
              const r = sh.rows[i];
              const numCausa = normStr(colVal(r, hRow, 'CAUSA'));
              const fecha = excelDateToIso(colVal(r, hRow, 'FECHA'));
              const tipoAud = normStr(colVal(r, hRow, 'AUDIENCIA'));
              if (!isLikelyCausa(numCausa) || !fecha || !tipoAud) continue;

              const exists = localDb.queryOne<{ id: number }>(
                'SELECT id FROM audiencias WHERE numero_causa = ? AND fecha = ? AND tipo_audiencia = ?',
                [numCausa, fecha, tipoAud]
              );
              if (exists) continue;

              const juez = normStr(colVal(r, hRow, 'JUEZ'));
              const mp = normStr(colVal(r, hRow, 'AGENTE DEL MINISTERIO'));
              if (juez) upsertCatalog('juez', juez);
              if (mp) upsertCatalog('mp', mp);

              localDb.rawRun(
                `INSERT INTO audiencias (
                  causa_id, numero_causa, carpeta_investigacion, anio, fecha, hora_programada,
                  tipo_audiencia, delito, fundamento_legal, juez, situacion, hora_inicio, hora_fin,
                  imputado_nombre, victima_nombre, asesor_juridico, defensor_privado, defensor_publico,
                  agente_mp, municipio, observaciones
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
                [
                  resolveCausaId(numCausa, causaCache),
                  numCausa,
                  normStr(colVal(r, hRow, 'CARPETA DE INVESTIGACION')),
                  anio,
                  fecha,
                  excelTimeToStr(colVal(r, hRow, 'HORA')),
                  tipoAud,
                  normStr(colVal(r, hRow, 'DELITO')),
                  normStr(colVal(r, hRow, 'FUNDAMENTO')),
                  juez,
                  normStr(colVal(r, hRow, 'SITUACION')),
                  excelTimeToStr(colVal(r, hRow, 'INICIO AUDIENCIA')),
                  excelTimeToStr(colVal(r, hRow, 'FINAL AUDIENCIA')),
                  normStr(colVal(r, hRow, 'IMPUTADO')),
                  normStr(colVal(r, hRow, 'VICTIMA')),
                  normStr(colVal(r, hRow, 'ASESOR')),
                  normStr(colVal(r, hRow, 'DEFENSOR PRIVADO')),
                  normStr(colVal(r, hRow, 'DEFENSOR PUBLICO')),
                  mp,
                  normStr(colVal(r, hRow, 'MUNICIPIO')),
                  normStr(colVal(r, hRow, 'OBSERVACIONES')),
                ]
              );
              counts.audiencias++;
            }
          } else if (sName.startsWith('CIERRE')) {
            const hdr = findHeaderRow(sh.rows, ['CAUSA', 'FENECE']);
            if (!hdr) continue;
            const hRow = sh.rows[hdr.idx].map(normHeader);
            for (let i = hdr.idx + 1; i < sh.rows.length; i++) {
              const r = sh.rows[i];
              const numCausa = normStr(colVal(r, hRow, 'CAUSA'));
              const inicio = excelDateToIso(colVal(r, hRow, 'INICIA'));
              const fenece = excelDateToIso(colVal(r, hRow, 'FENECE'));
              if (!isLikelyCausa(numCausa) || !fenece) continue;
              const exists = localDb.queryOne<{ id: number }>(
                'SELECT id FROM cierres_investigacion WHERE numero_causa = ? AND fecha_fenece = ?',
                [numCausa, fenece]
              );
              if (exists) continue;
              const plazo = normStr(colVal(r, hRow, 'TIEMPO'));
              const plazoNum = parseInt(plazo, 10) || 0;
              localDb.rawRun(
                `INSERT INTO cierres_investigacion (causa_id, numero_causa, fecha, plazo_meses, plazo_texto, fecha_inicio, fecha_fenece, estatus, observaciones)
                 VALUES (?,?,?,?,?,?,?,?,?)`,
                [
                  resolveCausaId(numCausa, causaCache),
                  numCausa,
                  excelDateToIso(colVal(r, hRow, 'FECHA')) || inicio || fenece,
                  plazoNum,
                  plazo,
                  inicio || fenece,
                  fenece,
                  'VIGENTE',
                  normStr(colVal(r, hRow, 'OBSERVACIONES')),
                ]
              );
              counts.cierres++;
            }
          } else if (sName.startsWith('APELACIONES')) {
            const hdr = findHeaderRow(sh.rows, ['CAUSA', 'JUEZ']);
            if (!hdr) continue;
            const hRow = sh.rows[hdr.idx].map(normHeader);
            for (let i = hdr.idx + 1; i < sh.rows.length; i++) {
              const r = sh.rows[i];
              const numCausa = normStr(colVal(r, hRow, 'CAUSA'));
              const fecha = excelDateToIso(colVal(r, hRow, 'FECHA'));
              if (!isLikelyCausa(numCausa) || !fecha) continue;
              const motivo = normStr(colVal(r, hRow, 'MOTIVO'));
              const exists = localDb.queryOne<{ id: number }>(
                'SELECT id FROM apelaciones WHERE numero_causa = ? AND fecha = ? AND motivo = ?',
                [numCausa, fecha, motivo]
              );
              if (exists) continue;
              localDb.rawRun(
                `INSERT INTO apelaciones (causa_id, numero_causa, fecha, solicita, juez, motivo, estatus) VALUES (?,?,?,?,?,?,?)`,
                [
                  resolveCausaId(numCausa, causaCache),
                  numCausa,
                  fecha,
                  normStr(colVal(r, hRow, 'SOLICITA')),
                  normStr(colVal(r, hRow, 'JUEZ')),
                  motivo,
                  'EN TRÁMITE',
                ]
              );
              counts.apelaciones++;
            }
          } else if (sName.startsWith('MEDIDAS DE PROTECC')) {
            const hdr = findHeaderRow(sh.rows, ['CAUSA', 'JUEZ']);
            if (!hdr) continue;
            const hRow = sh.rows[hdr.idx].map(normHeader);
            const isCateo = sh.rows.slice(0, hdr.idx).some((row) => row.some((c) => normHeader(c).includes('CATEO')));
            for (let i = hdr.idx + 1; i < sh.rows.length; i++) {
              const r = sh.rows[i];
              const numCausa = normStr(colVal(r, hRow, 'CAUSA'));
              const fecha = excelDateToIso(colVal(r, hRow, 'FECHA'));
              if (!isLikelyCausa(numCausa) || !fecha) continue;
              const exists = localDb.queryOne<{ id: number }>(
                'SELECT id FROM medidas_proteccion_cateos WHERE numero_causa = ? AND fecha = ?',
                [numCausa, fecha]
              );
              if (exists) continue;
              localDb.rawRun(
                `INSERT INTO medidas_proteccion_cateos (causa_id, numero_causa, subtipo, fecha, articulo, imputado, victima, juez, situacion)
                 VALUES (?,?,?,?,?,?,?,?,?)`,
                [
                  resolveCausaId(numCausa, causaCache),
                  numCausa,
                  isCateo ? 'ORDEN_CATEO' : 'MEDIDA_PROTECCION',
                  fecha,
                  normStr(colVal(r, hRow, 'ARTICULO')),
                  normStr(colVal(r, hRow, 'IMPUTADO')),
                  normStr(colVal(r, hRow, 'VICTIMA')),
                  normStr(colVal(r, hRow, 'JUEZ')),
                  normStr(colVal(r, hRow, 'SITUACION')) || 'OTORGADA',
                ]
              );
              counts.proteccion++;
            }
          }
        }
      });
    } catch (e) {
      warnings.push(`Audiencias: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // 3. MEDIDAS CAUTELARES
  const medFile = findFile('MEDIDAS CAUTELARES');
  if (medFile) {
    try {
      const sheets = await readWorkbookSheets(medFile, password, () => true);
      localDb.runTransaction(() => {
        for (const sh of sheets) {
          const hdr = findHeaderRow(sh.rows, ['CAUSA', 'IMPUTADO']);
          if (!hdr) continue;
          const hRow = sh.rows[hdr.idx].map(normHeader);
          for (let i = hdr.idx + 1; i < sh.rows.length; i++) {
            const r = sh.rows[i];
            const numCausa = normStr(colVal(r, hRow, 'CAUSA'));
            const imp = normStr(colVal(r, hRow, 'IMPUTADO'));
            if (!isLikelyCausa(numCausa) && !imp) continue;
            if (!isLikelyCausa(numCausa)) continue;
            const fecha = excelDateToIso(colVal(r, hRow, 'FECHA')) || excelDateToIso(colVal(r, hRow, 'INICIAN'));
            const fracs = ROMANS.filter((rm) => {
              const idx = hRow.indexOf(rm);
              return idx >= 0 && normStr(r[idx]) !== '' && normStr(r[idx]) !== '0';
            });
            const exists = localDb.queryOne<{ id: number }>(
              'SELECT id FROM medidas_cautelares WHERE numero_causa = ? AND imputado = ? AND fecha = ?',
              [numCausa, imp, fecha]
            );
            if (exists) continue;
            localDb.rawRun(
              `INSERT INTO medidas_cautelares (causa_id, numero_causa, carpeta_investigacion, fecha, imputado, juez, fracciones_json, tiempo, fecha_inicio, fecha_fenece, situacion_actual)
               VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
              [
                resolveCausaId(numCausa, causaCache),
                numCausa,
                normStr(colVal(r, hRow, 'CARPETA')),
                fecha,
                imp,
                normStr(colVal(r, hRow, 'JUEZ')),
                JSON.stringify(fracs),
                normStr(colVal(r, hRow, 'TIEMPO')),
                excelDateToIso(colVal(r, hRow, 'INICIAN')),
                excelDateToIso(colVal(r, hRow, 'FENECEN')),
                normStr(colVal(r, hRow, 'SITUACION')) || 'VIGENTE',
              ]
            );
            counts.medidas++;
          }
        }
      });
    } catch (e) {
      warnings.push(`Medidas Cautelares: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // 4. PRISIÓN PREVENTIVA
  const prisFile = findFile('PRISION PREVENTIVA');
  if (prisFile) {
    try {
      const sheets = await readWorkbookSheets(prisFile, password, () => true);
      localDb.runTransaction(() => {
        for (const sh of sheets) {
          const hdr = findHeaderRow(sh.rows, ['CAUSA', 'IMPUTADO']);
          if (!hdr) continue;
          const hRow = sh.rows[hdr.idx].map(normHeader);
          for (let i = hdr.idx + 1; i < sh.rows.length; i++) {
            const r = sh.rows[i];
            const numCausa = normStr(colVal(r, hRow, 'CAUSA'));
            const imp = normStr(colVal(r, hRow, 'IMPUTADO'));
            if (!isLikelyCausa(numCausa)) continue;
            const fecha = excelDateToIso(colVal(r, hRow, 'FECHA')) || excelDateToIso(colVal(r, hRow, 'INICIA'));
            const exists = localDb.queryOne<{ id: number }>(
              'SELECT id FROM prision_preventiva WHERE numero_causa = ? AND imputado = ? AND fecha_inicio = ?',
              [numCausa, imp, excelDateToIso(colVal(r, hRow, 'INICIA'))]
            );
            if (exists) continue;
            localDb.rawRun(
              `INSERT INTO prision_preventiva (causa_id, numero_causa, carpeta_investigacion, fecha, imputado, delito, tipo_prision, tiempo, fecha_inicio, fecha_fenece, estatus)
               VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
              [
                resolveCausaId(numCausa, causaCache),
                numCausa,
                normStr(colVal(r, hRow, 'CARPETA')),
                fecha,
                imp,
                normStr(colVal(r, hRow, 'DELITO')),
                normStr(colVal(r, hRow, 'TIPO DE PRISION')) || 'OFICIOSA',
                normStr(colVal(r, hRow, 'TIEMPO')),
                excelDateToIso(colVal(r, hRow, 'INICIA')),
                excelDateToIso(colVal(r, hRow, 'FENECE')),
                'VIGENTE',
              ]
            );
            counts.prision++;
          }
        }
      });
    } catch (e) {
      warnings.push(`Prisión Preventiva: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // 5. SUSPENSIÓN CONDICIONAL
  const scpFile = findFile('SUSPENSION CONDICIONAL');
  if (scpFile) {
    try {
      const sheets = await readWorkbookSheets(scpFile, password, () => true);
      localDb.runTransaction(() => {
        for (const sh of sheets) {
          const hdr = findHeaderRow(sh.rows, ['CAUSA', 'IMPUTADO']);
          if (!hdr) continue;
          const hRow = sh.rows[hdr.idx].map(normHeader);
          const prevRow = hdr.idx > 0 ? sh.rows[hdr.idx - 1].map(normHeader) : [];
          const combined = hRow.map((h, i) => h || prevRow[i] || '');
          let lastCausa = '';
          let lastCI = '';
          let lastFecha = '';
          for (let i = hdr.idx + 1; i < sh.rows.length; i++) {
            const r = sh.rows[i];
            const rawCausa = normStr(colVal(r, combined, 'CAUSA'));
            const imp = normStr(colVal(r, combined, 'IMPUTADO'));
            if (!rawCausa && !imp) continue;
            const numCausa = isLikelyCausa(rawCausa) ? rawCausa : lastCausa;
            if (!isLikelyCausa(numCausa) || !imp) continue;
            lastCausa = numCausa;
            const ci = normStr(colVal(r, combined, 'CARPETA')) || lastCI;
            lastCI = ci;
            const fecha = excelDateToIso(colVal(r, combined, 'FECHA')) || lastFecha;
            lastFecha = fecha;
            const conds = ROMANS.filter((rm) => {
              const idx = hRow.indexOf(rm);
              return idx >= 0 && normStr(r[idx]) !== '' && normStr(r[idx]) !== '0';
            });
            const exists = localDb.queryOne<{ id: number }>(
              'SELECT id FROM suspension_condicional WHERE numero_causa = ? AND imputado = ? AND fecha = ?',
              [numCausa, imp, fecha]
            );
            if (exists) continue;
            localDb.rawRun(
              `INSERT INTO suspension_condicional (causa_id, numero_causa, carpeta_investigacion, fecha, imputado, condiciones_json, tiempo, fecha_inicio, fecha_fenece, situacion)
               VALUES (?,?,?,?,?,?,?,?,?,?)`,
              [
                resolveCausaId(numCausa, causaCache),
                numCausa,
                ci,
                fecha,
                imp,
                JSON.stringify(conds),
                normStr(colVal(r, combined, 'TIEMPO')),
                excelDateToIso(colVal(r, combined, 'INICIA')),
                excelDateToIso(colVal(r, combined, 'FENECE')),
                normStr(colVal(r, combined, 'SITUACION')) || 'VIGENTE',
              ]
            );
            counts.suspension++;
          }
        }
      });
    } catch (e) {
      warnings.push(`Suspensión Condicional: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // 6. ÓRDENES DE APREHENSIÓN Y COMPARECENCIA
  for (const [needle, tipoOrden] of [
    ['ORDENES DE APREHENSION', 'APREHENSION'],
    ['ORDENES DE COMPARECENCIA', 'COMPARECENCIA'],
  ] as const) {
    const f = findFile(needle);
    if (!f) continue;
    try {
      const sheets = await readWorkbookSheets(f, password, () => true);
      localDb.runTransaction(() => {
        for (const sh of sheets) {
          const hdr = findHeaderRow(sh.rows, ['CARPETA PROCESAL', 'DELITO']);
          if (!hdr) continue;
          const hRow = sh.rows[hdr.idx].map(normHeader);
          for (let i = hdr.idx + 1; i < sh.rows.length; i++) {
            const r = sh.rows[i];
            const numCausa = normStr(colVal(r, hRow, 'CARPETA PROCESAL'));
            if (!isLikelyCausa(numCausa)) continue;
            const fechaRec = excelDateToIso(colVal(r, hRow, 'FECHA DE RECEPCION'));
            const fecha = excelDateToIso(colVal(r, hRow, 'FECHA')) || fechaRec;
            const nombre = normStr(colVal(r, hRow, 'NOMBRE'));
            const exists = localDb.queryOne<{ id: number }>(
              'SELECT id FROM ordenes WHERE tipo_orden = ? AND numero_causa = ? AND fecha = ? AND nombre = ?',
              [tipoOrden, numCausa, fecha, nombre]
            );
            if (exists) continue;
            localDb.rawRun(
              `INSERT INTO ordenes (causa_id, numero_causa, tipo_orden, fecha, nombre, delito, fecha_recepcion, hora_recepcion, fecha_resolucion, hora_resolucion, fuera_termino, juez, sentido, fecha_audiencia, hora_audiencia, resolucion_cumplimiento)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
              [
                resolveCausaId(numCausa, causaCache),
                numCausa,
                tipoOrden,
                fecha,
                nombre,
                normStr(colVal(r, hRow, 'TIPO DE DELITO', 'DELITO')),
                fechaRec,
                excelTimeToStr(colVal(r, hRow, 'HORA DE RECEPCION')),
                excelDateToIso(colVal(r, hRow, 'FECHA DE RESOLUCION')),
                excelTimeToStr(colVal(r, hRow, 'HORA DE RESOLUCION')),
                normStr(colVal(r, hRow, 'FUERA DE TERMINO')) || '0',
                normStr(colVal(r, hRow, 'JUEZ')),
                normStr(colVal(r, hRow, 'OTORGADA')),
                excelDateToIso(colVal(r, hRow, 'FECHA PARA LA AUDIENCIA')),
                excelTimeToStr(colVal(r, hRow, 'HORA')),
                normStr(colVal(r, hRow, 'RESOLUCION')),
              ]
            );
            counts.ordenes++;
          }
        }
      });
    } catch (e) {
      warnings.push(`Órdenes ${tipoOrden}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // 7. SOBRESEIMIENTO
  const sobFile = findFile('SOBRESEIMIENTO');
  if (sobFile) {
    try {
      const sheets = await readWorkbookSheets(sobFile, password, () => true);
      localDb.runTransaction(() => {
        for (const sh of sheets) {
          const hdr = findHeaderRow(sh.rows, ['CAUSA', 'FECHA']);
          if (!hdr) continue;
          const hRow = sh.rows[hdr.idx].map(normHeader);
          for (let i = hdr.idx + 1; i < sh.rows.length; i++) {
            const r = sh.rows[i];
            const numCausa = normStr(colVal(r, hRow, 'CAUSA'));
            const fecha = excelDateToIso(colVal(r, hRow, 'FECHA'));
            if (!isLikelyCausa(numCausa) || !fecha) continue;
            const exists = localDb.queryOne<{ id: number }>(
              'SELECT id FROM sobreseimientos WHERE numero_causa = ? AND fecha = ?',
              [numCausa, fecha]
            );
            if (exists) continue;
            const porAcuerdo = normStr(colVal(r, hRow, 'POR ACUERDO')) !== '';
            localDb.rawRun(
              `INSERT INTO sobreseimientos (causa_id, numero_causa, fecha, via, tipo, juez, motivo) VALUES (?,?,?,?,?,?,?)`,
              [
                resolveCausaId(numCausa, causaCache),
                numCausa,
                fecha,
                porAcuerdo ? 'POR ACUERDO' : 'EN AUDIENCIA',
                'TOTAL',
                normStr(colVal(r, hRow, 'JUEZ')),
                normStr(colVal(r, hRow, 'MOTIVO')),
              ]
            );
            counts.sobreseimientos++;
          }
        }
      });
    } catch (e) {
      warnings.push(`Sobreseimiento: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // 8. SENTENCIAS
  const sentFile = findFile('SENTENCIAS');
  if (sentFile) {
    try {
      const sheets = await readWorkbookSheets(sentFile, password, (n) => /^SENTENCIAS$/i.test(n.trim()) || /202[4-6]/.test(n));
      localDb.runTransaction(() => {
        for (const sh of sheets) {
          const hdr = findHeaderRow(sh.rows, ['CAUSA', 'DELITO']);
          if (!hdr) continue;
          const hRow = sh.rows[hdr.idx].map(normHeader);
          for (let i = hdr.idx + 1; i < sh.rows.length; i++) {
            const r = sh.rows[i];
            const numCausa = normStr(colVal(r, hRow, 'CAUSA'));
            const fecha = excelDateToIso(colVal(r, hRow, 'FECHA'));
            if (!isLikelyCausa(numCausa) || !fecha) continue;
            const imp = normStr(colVal(r, hRow, 'IMPUTADO'));
            const exists = localDb.queryOne<{ id: number }>(
              'SELECT id FROM sentencias WHERE numero_causa = ? AND fecha = ? AND imputado = ?',
              [numCausa, fecha, imp]
            );
            if (exists) continue;
            localDb.rawRun(
              `INSERT INTO sentencias (causa_id, numero_causa, carpeta_investigacion, fecha, delito, fundamento_legal, tipo_procedimiento, juez, imputado, victima, resolucion, sentido, observaciones)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
              [
                resolveCausaId(numCausa, causaCache),
                numCausa,
                normStr(colVal(r, hRow, 'C. I.', 'CARPETA')),
                fecha,
                normStr(colVal(r, hRow, 'DELITO')),
                normStr(colVal(r, hRow, 'FUNDAMENTO')),
                normStr(colVal(r, hRow, 'AUDIENCIA', 'PROCEDIMIENTO')) || 'PROCEDIMIENTO ABREVIADO',
                normStr(colVal(r, hRow, 'JUEZ')),
                imp,
                normStr(colVal(r, hRow, 'VICTIMA')),
                normStr(colVal(r, hRow, 'RESOLUCION')),
                normStr(colVal(r, hRow, 'SITUACION')) || 'CONDENATORIA',
                normStr(colVal(r, hRow, 'OBSERVACIONES')),
              ]
            );
            counts.sentencias++;
          }
        }
      });
    } catch (e) {
      warnings.push(`Sentencias: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // 9. PROMOCIONES
  const promFile = findFile('PROMOCIONES');
  if (promFile) {
    try {
      const sheets = await readWorkbookSheets(promFile, password, () => true);
      localDb.runTransaction(() => {
        for (const sh of sheets) {
          const hdr = findHeaderRow(sh.rows, ['EXPEDIENTE', 'PROMOVENTE']);
          if (!hdr) continue;
          const hRow = sh.rows[hdr.idx].map(normHeader);
          for (let i = hdr.idx + 1; i < sh.rows.length; i++) {
            const r = sh.rows[i];
            const tipoExp = normStr(colVal(r, hRow, 'EXPEDIENTE'));
            const numExp = normStr(colVal(r, hRow, 'NUMERO'));
            const fecha = excelDateToIso(colVal(r, hRow, 'DIA', 'FECHA'));
            if (!numExp || !fecha) continue;
            const hora = excelTimeToStr(colVal(r, hRow, 'HORA'));
            const prom = normStr(colVal(r, hRow, 'PROMOVENTE'));
            const exists = localDb.queryOne<{ id: number }>(
              'SELECT id FROM promociones WHERE numero_expediente = ? AND fecha = ? AND hora_recepcion = ? AND promovente = ?',
              [numExp, fecha, hora, prom]
            );
            if (exists) continue;
            localDb.rawRun(
              `INSERT INTO promociones (causa_id, tipo_expediente, numero_expediente, fecha, hora_recepcion, promovente, observaciones)
               VALUES (?,?,?,?,?,?,?)`,
              [
                resolveCausaId(numExp, causaCache),
                tipoExp || 'CAUSA',
                numExp,
                fecha,
                hora,
                prom,
                normStr(colVal(r, hRow, 'OBSERVACIONES')),
              ]
            );
            counts.promociones++;
          }
        }
      });
    } catch (e) {
      warnings.push(`Promociones: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // 10. INVENTARIO
  const invFile = findFile('INVENTARIO');
  if (invFile) {
    try {
      const sheets = await readWorkbookSheets(invFile, password, (n) => /^INVENTARIO$/i.test(n.trim()));
      localDb.runTransaction(() => {
        // Limpiar posibles filas de pie de página de importaciones previas
        localDb.rawRun(
          `DELETE FROM inventario WHERE UPPER(descripcion) LIKE '%LOS DOCUMENTOS SE ENCUENTRAN%'
             OR UPPER(descripcion) LIKE '%REPRESENTANTE DE LA CONTRALOR%'
             OR UPPER(descripcion) LIKE '%NOMBRE Y FIRMA%'
             OR UPPER(descripcion) LIKE 'LIC RAQUEL%'`
        );
        for (const sh of sheets) {
          const hdr = findHeaderRow(sh.rows, ['DESCRIPCION', 'CODIGO']);
          if (!hdr) continue;
          const hRow = sh.rows[hdr.idx].map(normHeader);
          for (let i = hdr.idx + 1; i < sh.rows.length; i++) {
            const r = sh.rows[i];
            const firstCol = normStr(r[0]);
            const desc = normStr(colVal(r, hRow, 'DESCRIPCION'));
            const upperFirst = normHeader(firstCol);
            const upperDesc = normHeader(desc);
            // Detener al llegar al pie de firmas/notas del formato oficial
            if (
              upperFirst.startsWith('IMPORTANTE') ||
              upperDesc.includes('LOS DOCUMENTOS SE ENCUENTRAN') ||
              upperDesc.includes('REPRESENTANTE DE LA CONTRALOR') ||
              upperDesc.includes('NOMBRE Y FIRMA')
            ) {
              break;
            }
            // Solo bienes válidos con número consecutivo en la primera columna
            if (!/^\d+$/.test(firstCol) || !desc) continue;
            const codigo = normStr(colVal(r, hRow, 'CODIGO'));
            const exists = localDb.queryOne<{ id: number }>(
              'SELECT id FROM inventario WHERE descripcion = ? AND codigo = ? AND num = ?',
              [desc, codigo, parseInt(firstCol, 10)]
            );
            if (exists) continue;
            localDb.rawRun(
              `INSERT INTO inventario (num, descripcion, codigo, num_serie, marca, modelo, estado_actual, ubicacion, resguardo_actual, consignado_a, responsable)
               VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
              [
                parseInt(firstCol, 10),
                desc,
                codigo,
                normStr(colVal(r, hRow, 'SERIE')),
                normStr(colVal(r, hRow, 'MARCA')),
                normStr(colVal(r, hRow, 'MODELO')),
                normStr(colVal(r, hRow, 'ESTADO')),
                normStr(colVal(r, hRow, 'UBICACION')),
                normStr(colVal(r, hRow, 'RESGUARDO')),
                normStr(colVal(r, hRow, 'CONSIGNADO')),
                normStr(colVal(r, hRow, 'RESPONSABLE')),
              ]
            );
            counts.inventario++;
          }
        }
      });
    } catch (e) {
      warnings.push(`Inventario: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return { ok: true, counts, warnings };
}
