import { localDb } from '../db/database';
import { EstadisticaMensualData } from './penalesOralesExporter';

function getMonthIdx(dateStr: unknown): number {
  const s = String(dateStr || '');
  const m = parseInt(s.slice(5, 7), 10) - 1;
  return m >= 0 && m < 12 ? m : -1;
}

function sumArr(arr: number[]): number {
  return arr.reduce((a, b) => a + b, 0);
}

export function calculateEstadisticaMensual(anio: number, mesCorte = 'ANUAL'): EstadisticaMensualData {
  const yPrefix = `${anio}-%`;

  const causas = localDb.queryAll<Record<string, unknown>>(
    'SELECT * FROM causas WHERE anio = ? OR fecha_ingreso LIKE ?',
    [anio, yPrefix]
  );
  const audiencias = localDb.queryAll<Record<string, unknown>>(
    'SELECT * FROM audiencias WHERE anio = ? OR fecha LIKE ?',
    [anio, yPrefix]
  );
  const medidas = localDb.queryAll<Record<string, unknown>>(
    'SELECT * FROM medidas_cautelares WHERE fecha LIKE ?',
    [yPrefix]
  );
  const prision = localDb.queryAll<Record<string, unknown>>(
    'SELECT * FROM prision_preventiva WHERE fecha LIKE ? OR fecha_inicio LIKE ?',
    [yPrefix, yPrefix]
  );
  const scp = localDb.queryAll<Record<string, unknown>>(
    'SELECT * FROM suspension_condicional WHERE fecha LIKE ?',
    [yPrefix]
  );
  const sobre = localDb.queryAll<Record<string, unknown>>(
    'SELECT * FROM sobreseimientos WHERE fecha LIKE ?',
    [yPrefix]
  );
  const sentencias = localDb.queryAll<Record<string, unknown>>(
    'SELECT * FROM sentencias WHERE fecha LIKE ?',
    [yPrefix]
  );
  const apelaciones = localDb.queryAll<Record<string, unknown>>(
    'SELECT * FROM apelaciones WHERE fecha LIKE ?',
    [yPrefix]
  );
  const proteccion = localDb.queryAll<Record<string, unknown>>(
    `SELECT mp.*, COALESCE(c.delito, '') AS delito, COALESCE(c.municipio, '') AS municipio
     FROM medidas_proteccion_cateos mp
     LEFT JOIN causas c ON c.id = mp.causa_id
     WHERE mp.subtipo = 'MEDIDA_PROTECCION' AND mp.fecha LIKE ?
     ORDER BY mp.fecha ASC`,
    [yPrefix]
  );

  const countByMonth = (rows: Record<string, unknown>[], dateField: string, filter?: (r: Record<string, unknown>) => boolean) => {
    const arr = Array(12).fill(0);
    for (const r of rows) {
      if (filter && !filter(r)) continue;
      const m = getMonthIdx(r[dateField]);
      if (m >= 0) arr[m]++;
    }
    return arr;
  };

  const carpetasMes = countByMonth(causas, 'fecha_ingreso');
  const audMes = countByMonth(audiencias, 'fecha');
  const detenidosMes = countByMonth(causas, 'fecha_ingreso', (r) => String(r.forma_inicio || '').toUpperCase().includes('CON DETENIDO'));
  const medidasMes = countByMonth(medidas, 'fecha');
  const abrevMes = countByMonth(sentencias, 'fecha', (r) => String(r.tipo_procedimiento || '').toUpperCase().includes('ABREVIADO'));
  const abrevCondMes = countByMonth(
    sentencias,
    'fecha',
    (r) => String(r.tipo_procedimiento || '').toUpperCase().includes('ABREVIADO') && String(r.sentido || '').toUpperCase().includes('CONDENAT')
  );
  const abrevAbsMes = countByMonth(
    sentencias,
    'fecha',
    (r) => String(r.tipo_procedimiento || '').toUpperCase().includes('ABREVIADO') && String(r.sentido || '').toUpperCase().includes('ABSOLUT')
  );
  const juicioMes = countByMonth(sentencias, 'fecha', (r) => String(r.tipo_procedimiento || '').toUpperCase().includes('JUICIO'));
  const juicioCondMes = countByMonth(
    sentencias,
    'fecha',
    (r) => String(r.tipo_procedimiento || '').toUpperCase().includes('JUICIO') && String(r.sentido || '').toUpperCase().includes('CONDENAT')
  );
  const juicioAbsMes = countByMonth(
    sentencias,
    'fecha',
    (r) => String(r.tipo_procedimiento || '').toUpperCase().includes('JUICIO') && String(r.sentido || '').toUpperCase().includes('ABSOLUT')
  );
  const scpMes = countByMonth(scp, 'fecha');
  const sobreTotalMes = countByMonth(sobre, 'fecha', (r) => String(r.tipo || 'TOTAL').toUpperCase() !== 'PARCIAL');
  const sobreParcialMes = countByMonth(sobre, 'fecha', (r) => String(r.tipo || '').toUpperCase() === 'PARCIAL');
  const apelMes = countByMonth(apelaciones, 'fecha');
  const prisionMes = countByMonth(prision, 'fecha');

  const juecesUnicos = new Set(audiencias.map((a) => String(a.juez || '').trim()).filter(Boolean));
  const juecesMes = Array(12).fill(0).map((_, mi) => {
    const s = new Set(audiencias.filter((a) => getMonthIdx(a.fecha) === mi).map((a) => String(a.juez || '').trim()).filter(Boolean));
    return s.size;
  });

  const indicadoresGenerales = [
    { num: '1', concepto: 'NÚMERO DE JUECES CON AUDIENCIA', meses: juecesMes, total: juecesUnicos.size },
    { num: '2', concepto: 'NÚMERO TOTAL DE CARPETAS DE INVESTIGACIÓN JUDICIALIZADAS', meses: carpetasMes, total: sumArr(carpetasMes) },
    { num: '3', concepto: 'NÚMERO TOTAL DE AUDIENCIAS CELEBRADAS', meses: audMes, total: sumArr(audMes) },
    { num: '11', concepto: 'CARPETAS INICIADAS CON DETENIDO', meses: detenidosMes, total: sumArr(detenidosMes) },
    { num: '21', concepto: 'NÚMERO TOTAL DE MEDIDAS CAUTELARES IMPUESTAS', meses: medidasMes, total: sumArr(medidasMes) },
    { num: '21B', concepto: 'PRISIÓN PREVENTIVA IMPUESTA', meses: prisionMes, total: sumArr(prisionMes) },
    { num: '22', concepto: 'PROCEDIMIENTOS ABREVIADOS', meses: abrevMes, total: sumArr(abrevMes) },
    { num: '23', concepto: 'SENTENCIADOS CONDENATORIA (ABREVIADO)', meses: abrevCondMes, total: sumArr(abrevCondMes) },
    { num: '24', concepto: 'ABSUELTOS (ABREVIADO)', meses: abrevAbsMes, total: sumArr(abrevAbsMes) },
    { num: '25', concepto: 'SUSPENSIÓN CONDICIONAL DEL PROCESO', meses: scpMes, total: sumArr(scpMes) },
    { num: '27', concepto: 'SOBRESEIMIENTO TOTAL', meses: sobreTotalMes, total: sumArr(sobreTotalMes) },
    { num: '28', concepto: 'SOBRESEIMIENTO PARCIAL', meses: sobreParcialMes, total: sumArr(sobreParcialMes) },
    { num: '30', concepto: 'APELACIONES REGISTRADAS', meses: apelMes, total: sumArr(apelMes) },
    { num: '31', concepto: 'JUICIOS ORALES', meses: juicioMes, total: sumArr(juicioMes) },
    { num: '32', concepto: 'SENTENCIADOS CONDENATORIA (JUICIO ORAL)', meses: juicioCondMes, total: sumArr(juicioCondMes) },
    { num: '33', concepto: 'ABSUELTOS (JUICIO ORAL)', meses: juicioAbsMes, total: sumArr(juicioAbsMes) },
  ];

  const groupMonthly = (rows: Record<string, unknown>[], keyField: string, dateField: string) => {
    const map = new Map<string, number[]>();
    for (const r of rows) {
      const k = String(r[keyField] || 'NO ESPECIFICADO').trim().toUpperCase() || 'NO ESPECIFICADO';
      const m = getMonthIdx(r[dateField]);
      if (!map.has(k)) map.set(k, Array(12).fill(0));
      if (m >= 0) map.get(k)![m]++;
    }
    return Array.from(map.entries())
      .map(([k, meses]) => ({ key: k, meses, total: sumArr(meses) }))
      .sort((a, b) => b.total - a.total);
  };

  const delitosPorMes = groupMonthly(causas, 'delito', 'fecha_ingreso').map((x) => ({
    delito: x.key,
    meses: x.meses,
    total: x.total,
  }));
  const audienciasPorTipo = groupMonthly(audiencias, 'tipo_audiencia', 'fecha').map((x) => ({
    tipo: x.key,
    meses: x.meses,
    total: x.total,
  }));
  const audienciasPorJuez = groupMonthly(audiencias, 'juez', 'fecha').map((x) => ({
    juez: x.key,
    meses: x.meses,
    total: x.total,
  }));

  // Detenidos / Medidas / Prisión para PENAL ORAL-4
  const detenidosVinculaciones = medidas.map((m) => {
    let fracs: string[] = [];
    try {
      fracs = JSON.parse(String(m.fracciones_json || '[]'));
    } catch {
      fracs = [];
    }
    const c = m.causa_id
      ? localDb.queryOne<Record<string, unknown>>('SELECT delito, municipio FROM causas WHERE id = ?', [m.causa_id])
      : null;
    const p = prision.find((pr) => pr.numero_causa === m.numero_causa);
    return {
      numero_causa: m.numero_causa,
      fecha: m.fecha,
      municipio: c?.municipio || '',
      delito: c?.delito || p?.delito || '',
      imputado: m.imputado,
      tipo_prision: p?.tipo_prision || (fracs.includes('XIV') ? 'PRISIÓN PREVENTIVA' : 'NO'),
      medidas_txt: fracs.join(', '),
      tiempo: m.tiempo,
      juez: m.juez,
    };
  });

  return {
    anio,
    mesCorte,
    indicadoresGenerales,
    delitosPorMes,
    audienciasPorTipo,
    audienciasPorJuez,
    medidasProteccion: proteccion,
    detenidosVinculaciones,
    sentenciados: sentencias,
  };
}
