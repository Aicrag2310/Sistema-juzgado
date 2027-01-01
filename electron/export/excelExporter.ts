import ExcelJS from 'exceljs';

const HEADER_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF1E3A8A' },
};

const SUBHEADER_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFDBEAFE' },
};

const ZEBRA_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFF8FAFC' },
};

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
};

export interface ColumnDef {
  header: string;
  key: string;
  width: number;
}

export function addStyledSheet(
  wb: ExcelJS.Workbook,
  sheetName: string,
  title: string,
  subtitle: string,
  columns: ColumnDef[],
  rows: Record<string, unknown>[]
): ExcelJS.Worksheet {
  const safeName = sheetName.replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'Datos';
  const ws = wb.addWorksheet(safeName, {
    views: [{ state: 'frozen', ySplit: 4 }],
  });

  const colCount = Math.max(columns.length, 1);

  ws.mergeCells(1, 1, 1, colCount);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = 'JUZGADO PENAL DISTRITO XI — COLOTLÁN, JALISCO';
  titleCell.font = { name: 'Calibri', size: 13, bold: true, color: { argb: 'FF1E3A8A' } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(1).height = 24;

  ws.mergeCells(2, 1, 2, colCount);
  const subCell = ws.getCell(2, 1);
  subCell.value = `${title}${subtitle ? ` — ${subtitle}` : ''}`;
  subCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF334155' } };
  subCell.alignment = { horizontal: 'center', vertical: 'middle' };
  subCell.fill = SUBHEADER_FILL;
  ws.getRow(2).height = 20;

  ws.getRow(3).height = 8;

  const headerRow = ws.getRow(4);
  headerRow.height = 24;
  columns.forEach((col, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = col.header;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = HEADER_FILL;
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = THIN_BORDER;
    ws.getColumn(i + 1).width = col.width;
  });

  rows.forEach((rowData, idx) => {
    const r = ws.getRow(5 + idx);
    columns.forEach((col, cIdx) => {
      const cell = r.getCell(cIdx + 1);
      const val = rowData[col.key];
      cell.value = val !== undefined && val !== null ? String(val) : '';
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF0F172A' } };
      cell.alignment = { vertical: 'middle', wrapText: true };
      cell.border = THIN_BORDER;
      if (idx % 2 === 1) {
        cell.fill = ZEBRA_FILL;
      }
    });
  });

  ws.autoFilter = {
    from: { row: 4, column: 1 },
    to: { row: 4 + Math.max(rows.length, 1), column: colCount },
  };

  return ws;
}

export async function exportLibroGobiernoExcel(
  rows: Record<string, unknown>[],
  subtitle: string,
  outputPath: string
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'aicrag — Sistema Juzgado Penal Distrito XI';
  wb.created = new Date();

  addStyledSheet(
    wb,
    'LIBRO DE GOBIERNO',
    'LIBRO DE GOBIERNO',
    subtitle,
    [
      { header: 'CARPETA PENAL', key: 'numero_causa', width: 15 },
      { header: 'CARPETA DE INVESTIGACIÓN', key: 'carpeta_investigacion', width: 22 },
      { header: 'FECHA DE INGRESO', key: 'fecha_ingreso', width: 15 },
      { header: 'FECHA DE TURNO', key: 'fecha_turno', width: 15 },
      { header: 'MUNICIPIO', key: 'municipio', width: 22 },
      { header: 'JUEZ EN TURNO', key: 'juez_turno', width: 28 },
      { header: 'DELITO', key: 'delito', width: 32 },
      { header: 'FUNDAMENTO LEGAL', key: 'fundamento_legal', width: 30 },
      { header: 'No. DELITOS', key: 'num_delitos', width: 12 },
      { header: 'IMPUTADO(S)', key: 'imputados', width: 32 },
      { header: 'VÍCTIMA(S) / OFENDIDO(S)', key: 'victimas', width: 32 },
      { header: 'FORMA DE INICIO', key: 'forma_inicio', width: 18 },
      { header: 'ESTADO', key: 'estado', width: 16 },
      { header: 'OBSERVACIONES', key: 'observaciones', width: 36 },
    ],
    rows
  );
  await wb.xlsx.writeFile(outputPath);
}

export async function exportCarpetasCasaExcel(
  rows: Record<string, unknown>[],
  subtitle: string,
  outputPath: string
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'aicrag — Sistema Juzgado Penal Distrito XI';
  wb.created = new Date();

  addStyledSheet(
    wb,
    'CARPETAS PENALES',
    'SÁBANA CONSOLIDADA DE CAUSAS PENALES (CARPETAS CASA)',
    subtitle,
    [
      { header: 'No.', key: '_no', width: 7 },
      { header: 'MUNICIPIO', key: 'municipio', width: 20 },
      { header: 'CAUSA', key: 'numero_causa', width: 14 },
      { header: 'CARPETA DE INVESTIGACIÓN', key: 'carpeta_investigacion', width: 20 },
      { header: 'FECHA INGRESO', key: 'fecha_ingreso', width: 14 },
      { header: 'IMPUTADO(S)', key: 'imputados', width: 30 },
      { header: 'VÍCTIMA(S)', key: 'victimas', width: 30 },
      { header: 'JUEZ', key: 'juez_turno', width: 28 },
      { header: 'DELITO', key: 'delito', width: 30 },
      { header: 'FORMA INICIO', key: 'forma_inicio', width: 16 },
      { header: 'TOTAL AUDIENCIAS', key: 'total_audiencias', width: 14 },
      { header: 'MEDIDAS CAUTELARES', key: 'medidas_resumen', width: 24 },
      { header: 'PRISIÓN PREVENTIVA', key: 'prision_resumen', width: 22 },
      { header: 'CIERRE INVESTIGACIÓN', key: 'cierre_resumen', width: 20 },
      { header: 'SUSPENSIÓN CONDICIONAL', key: 'scp_resumen', width: 22 },
      { header: 'ÓRDENES', key: 'ordenes_resumen', width: 22 },
      { header: 'SOBRESEIMIENTO', key: 'sobreseimiento_resumen', width: 22 },
      { header: 'SENTENCIA', key: 'sentencia_resumen', width: 28 },
      { header: 'ESTADO', key: 'estado', width: 16 },
      { header: 'OBSERVACIONES', key: 'observaciones', width: 34 },
    ],
    rows.map((r, i) => ({ ...r, _no: i + 1 }))
  );
  await wb.xlsx.writeFile(outputPath);
}

export async function exportAudienciasExcel(
  rows: Record<string, unknown>[],
  subtitle: string,
  outputPath: string
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'aicrag — Sistema Juzgado Penal Distrito XI';
  wb.created = new Date();

  const enriched = rows.map((r, i) => ({
    ...r,
    num_consecutivo: i + 1,
    modalidad_txt: [
      r.es_en_linea ? 'EN LÍNEA' : '',
      r.es_diferida ? 'DIFERIDA' : '',
      r.es_indigena ? 'INDÍGENA' : '',
    ]
      .filter(Boolean)
      .join(', '),
  }));

  addStyledSheet(
    wb,
    'AUDIENCIAS',
    'REGISTRO DE AUDIENCIAS',
    subtitle,
    [
      { header: 'No.', key: 'num_consecutivo', width: 8 },
      { header: 'FECHA', key: 'fecha', width: 13 },
      { header: 'CAUSA', key: 'numero_causa', width: 13 },
      { header: 'HORA', key: 'hora_programada', width: 10 },
      { header: 'TIPO DE AUDIENCIA', key: 'tipo_audiencia', width: 32 },
      { header: 'DELITO', key: 'delito', width: 28 },
      { header: 'FUNDAMENTO LEGAL', key: 'fundamento_legal', width: 28 },
      { header: 'JUEZ', key: 'juez', width: 28 },
      { header: 'SITUACIÓN DE LA AUDIENCIA', key: 'situacion', width: 40 },
      { header: 'CARPETA DE INVESTIGACIÓN', key: 'carpeta_investigacion', width: 20 },
      { header: 'INICIO', key: 'hora_inicio', width: 10 },
      { header: 'FINAL', key: 'hora_fin', width: 10 },
      { header: 'IMPUTADO', key: 'imputado_nombre', width: 28 },
      { header: 'SEXO IMP.', key: 'imputado_sexo', width: 10 },
      { header: 'VÍCTIMA', key: 'victima_nombre', width: 28 },
      { header: 'SEXO VIC.', key: 'victima_sexo', width: 10 },
      { header: 'ASESOR JURÍDICO', key: 'asesor_juridico', width: 24 },
      { header: 'DEFENSOR PRIVADO', key: 'defensor_privado', width: 24 },
      { header: 'DEFENSOR PÚBLICO', key: 'defensor_publico', width: 24 },
      { header: 'AGENTE DEL M.P.', key: 'agente_mp', width: 26 },
      { header: 'MUNICIPIO', key: 'municipio', width: 20 },
      { header: 'MODALIDAD', key: 'modalidad_txt', width: 16 },
      { header: 'OBSERVACIONES', key: 'observaciones', width: 32 },
    ],
    enriched
  );

  const meses = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
  const byJuez = new Map<string, number[]>();
  const byTipo = new Map<string, number[]>();

  for (const r of rows) {
    const fecha = String(r.fecha || '');
    const mIdx = parseInt(fecha.slice(5, 7), 10) - 1;
    const juez = String(r.juez || 'SIN ASIGNAR').trim() || 'SIN ASIGNAR';
    const tipo = String(r.tipo_audiencia || 'SIN ESPECIFICAR').trim() || 'SIN ESPECIFICAR';
    if (!byJuez.has(juez)) byJuez.set(juez, Array(12).fill(0));
    if (!byTipo.has(tipo)) byTipo.set(tipo, Array(12).fill(0));
    if (mIdx >= 0 && mIdx < 12) {
      byJuez.get(juez)![mIdx] += 1;
      byTipo.get(tipo)![mIdx] += 1;
    }
  }

  const summaryCols: ColumnDef[] = [
    { header: 'CONCEPTO', key: 'concepto', width: 38 },
    ...meses.map((m, idx) => ({ header: m, key: `m${idx}`, width: 12 })),
    { header: 'TOTAL', key: 'total', width: 12 },
  ];

  const toRows = (map: Map<string, number[]>) =>
    Array.from(map.entries())
      .sort((a, b) => b[1].reduce((s, x) => s + x, 0) - a[1].reduce((s, x) => s + x, 0))
      .map(([concepto, counts]) => {
        const obj: Record<string, unknown> = { concepto };
        let total = 0;
        counts.forEach((c, idx) => {
          obj[`m${idx}`] = c;
          total += c;
        });
        obj.total = total;
        return obj;
      });

  addStyledSheet(wb, 'RESUMEN POR JUEZ', 'AUDIENCIAS DESAHOGADAS POR JUEZ', subtitle, summaryCols, toRows(byJuez));
  addStyledSheet(wb, 'RESUMEN POR TIPO', 'AUDIENCIAS POR TIPO', subtitle, summaryCols, toRows(byTipo));

  await wb.xlsx.writeFile(outputPath);
}

const ROMANS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV'];

export async function exportGenericModuleExcel(
  moduleKey: string,
  rows: Record<string, unknown>[],
  subtitle: string,
  outputPath: string
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'aicrag — Sistema Juzgado Penal Distrito XI';
  wb.created = new Date();

  if (moduleKey === 'medidas_cautelares') {
    const mapped = rows.map((r) => {
      let arr: string[] = [];
      try {
        arr = JSON.parse(String(r.fracciones_json || '[]'));
      } catch {
        arr = [];
      }
      const extra: Record<string, unknown> = {};
      for (const rm of ROMANS) extra[`f_${rm}`] = arr.includes(rm) ? 'X' : '';
      return { ...r, ...extra };
    });
    addStyledSheet(
      wb,
      'MEDIDAS CAUTELARES',
      'MEDIDAS CAUTELARES (ART. 155 CNPP)',
      subtitle,
      [
        { header: 'FECHA', key: 'fecha', width: 13 },
        { header: 'CAUSA PENAL', key: 'numero_causa', width: 14 },
        { header: 'C.I.', key: 'carpeta_investigacion', width: 18 },
        { header: 'IMPUTADO', key: 'imputado', width: 28 },
        { header: 'JUEZ', key: 'juez', width: 26 },
        ...ROMANS.map((rm) => ({ header: rm, key: `f_${rm}`, width: 6 })),
        { header: 'TIEMPO', key: 'tiempo', width: 18 },
        { header: 'INICIAN', key: 'fecha_inicio', width: 13 },
        { header: 'FENECEN', key: 'fecha_fenece', width: 13 },
        { header: 'SITUACIÓN ACTUAL', key: 'situacion_actual', width: 18 },
        { header: 'OBSERVACIONES', key: 'observaciones', width: 30 },
      ],
      mapped
    );
  } else if (moduleKey === 'prision_preventiva') {
    addStyledSheet(
      wb,
      'PRISIÓN PREVENTIVA',
      'CONTROL DE PRISIÓN PREVENTIVA',
      subtitle,
      [
        { header: 'FECHA', key: 'fecha', width: 13 },
        { header: 'CAUSA', key: 'numero_causa', width: 14 },
        { header: 'CARPETA DE INVESTIGACIÓN', key: 'carpeta_investigacion', width: 20 },
        { header: 'IMPUTADO', key: 'imputado', width: 28 },
        { header: 'DELITO', key: 'delito', width: 30 },
        { header: 'TIPO DE PRISIÓN', key: 'tipo_prision', width: 16 },
        { header: 'TIEMPO', key: 'tiempo', width: 16 },
        { header: 'INICIA', key: 'fecha_inicio', width: 13 },
        { header: 'FENECE', key: 'fecha_fenece', width: 13 },
        { header: 'ESTATUS', key: 'estatus', width: 16 },
        { header: 'OBSERVACIONES', key: 'observaciones', width: 30 },
      ],
      rows
    );
  } else if (moduleKey === 'suspension_condicional') {
    const mapped = rows.map((r) => {
      let arr: string[] = [];
      try {
        arr = JSON.parse(String(r.condiciones_json || '[]'));
      } catch {
        arr = [];
      }
      const extra: Record<string, unknown> = {};
      for (const rm of ROMANS) extra[`c_${rm}`] = arr.includes(rm) ? 'X' : '';
      return { ...r, ...extra };
    });
    addStyledSheet(
      wb,
      'SUSPENSIÓN CONDICIONAL',
      'SUSPENSIÓN CONDICIONAL DEL PROCESO (ART. 195 CNPP)',
      subtitle,
      [
        { header: 'FECHA', key: 'fecha', width: 13 },
        { header: 'CAUSA PENAL', key: 'numero_causa', width: 14 },
        { header: 'C.I.', key: 'carpeta_investigacion', width: 18 },
        { header: 'IMPUTADO', key: 'imputado', width: 28 },
        ...ROMANS.map((rm) => ({ header: rm, key: `c_${rm}`, width: 6 })),
        { header: 'TIEMPO', key: 'tiempo', width: 16 },
        { header: 'INICIA', key: 'fecha_inicio', width: 13 },
        { header: 'FENECE', key: 'fecha_fenece', width: 13 },
        { header: 'SITUACIÓN', key: 'situacion', width: 18 },
        { header: 'OBSERVACIONES', key: 'observaciones', width: 30 },
      ],
      mapped
    );
  } else if (moduleKey === 'ordenes_aprehension') {
    addStyledSheet(
      wb,
      'ÓRDENES APREHENSIÓN',
      'ÓRDENES DE APREHENSIÓN',
      subtitle,
      [
        { header: 'CARPETA PROCESAL', key: 'numero_causa', width: 16 },
        { header: 'NOMBRE', key: 'nombre', width: 28 },
        { header: 'DELITO', key: 'delito', width: 28 },
        { header: 'FECHA RECEPCIÓN', key: 'fecha_recepcion', width: 15 },
        { header: 'HORA RECEPCIÓN', key: 'hora_recepcion', width: 14 },
        { header: 'FECHA RESOLUCIÓN', key: 'fecha_resolucion', width: 15 },
        { header: 'HORA RESOLUCIÓN', key: 'hora_resolucion', width: 14 },
        { header: 'FUERA DE TÉRMINO', key: 'fuera_termino', width: 14 },
        { header: 'JUEZ', key: 'juez', width: 26 },
        { header: 'OTORGADA / NEGADA', key: 'sentido', width: 18 },
        { header: 'RESOLUCIÓN / CUMPLIMIENTO', key: 'resolucion_cumplimiento', width: 36 },
      ],
      rows
    );
  } else if (moduleKey === 'ordenes_comparecencia') {
    addStyledSheet(
      wb,
      'ÓRDENES COMPARECENCIA',
      'SOLICITUDES Y ÓRDENES DE COMPARECENCIA',
      subtitle,
      [
        { header: 'FECHA', key: 'fecha', width: 13 },
        { header: 'CARPETA PROCESAL', key: 'numero_causa', width: 16 },
        { header: 'NOMBRE', key: 'nombre', width: 26 },
        { header: 'DELITO', key: 'delito', width: 28 },
        { header: 'FECHA RECEPCIÓN', key: 'fecha_recepcion', width: 15 },
        { header: 'HORA RECEPCIÓN', key: 'hora_recepcion', width: 14 },
        { header: 'FECHA RESOLUCIÓN', key: 'fecha_resolucion', width: 15 },
        { header: 'HORA RESOLUCIÓN', key: 'hora_resolucion', width: 14 },
        { header: 'FUERA DE TÉRMINO', key: 'fuera_termino', width: 14 },
        { header: 'FECHA AUDIENCIA', key: 'fecha_audiencia', width: 15 },
        { header: 'HORA AUDIENCIA', key: 'hora_audiencia', width: 13 },
        { header: 'JUEZ', key: 'juez', width: 26 },
      ],
      rows
    );
  } else if (moduleKey === 'sobreseimientos') {
    addStyledSheet(
      wb,
      'SOBRESEIMIENTO',
      'REGISTRO DE SOBRESEIMIENTOS',
      subtitle,
      [
        { header: 'FECHA', key: 'fecha', width: 14 },
        { header: 'CAUSA', key: 'numero_causa', width: 14 },
        { header: 'VÍA', key: 'via', width: 18 },
        { header: 'TIPO', key: 'tipo', width: 14 },
        { header: 'JUEZ', key: 'juez', width: 28 },
        { header: 'MOTIVO', key: 'motivo', width: 34 },
        { header: 'OBSERVACIONES', key: 'observaciones', width: 34 },
      ],
      rows
    );
  } else if (moduleKey === 'sentencias') {
    addStyledSheet(
      wb,
      'SENTENCIAS',
      'REGISTRO DE SENTENCIAS',
      subtitle,
      [
        { header: 'No.', key: '_no', width: 7 },
        { header: 'FECHA', key: 'fecha', width: 13 },
        { header: 'CAUSA', key: 'numero_causa', width: 14 },
        { header: 'C.I.', key: 'carpeta_investigacion', width: 18 },
        { header: 'DELITO', key: 'delito', width: 28 },
        { header: 'FUNDAMENTO LEGAL', key: 'fundamento_legal', width: 26 },
        { header: 'PROCEDIMIENTO', key: 'tipo_procedimiento', width: 24 },
        { header: 'JUEZ', key: 'juez', width: 28 },
        { header: 'IMPUTADO', key: 'imputado', width: 28 },
        { header: 'VÍCTIMA', key: 'victima', width: 28 },
        { header: 'RESOLUCIÓN', key: 'resolucion', width: 40 },
        { header: 'SENTIDO', key: 'sentido', width: 16 },
        { header: 'ELIDA', key: 'version_publica_elida', width: 10 },
        { header: 'OBSERVACIONES', key: 'observaciones', width: 28 },
      ],
      rows.map((r, i) => ({ ...r, _no: i + 1 }))
    );
  } else if (moduleKey === 'promociones') {
    addStyledSheet(
      wb,
      'PROMOCIONES',
      'REGISTRO DE PROMOCIONES (OFICIALÍA DE PARTES)',
      subtitle,
      [
        { header: 'EXPEDIENTE', key: 'tipo_expediente', width: 16 },
        { header: 'NÚMERO', key: 'numero_expediente', width: 16 },
        { header: 'FECHA', key: 'fecha', width: 14 },
        { header: 'HORA RECEPCIÓN', key: 'hora_recepcion', width: 14 },
        { header: 'PROMOVENTE O PROCEDENCIA', key: 'promovente', width: 40 },
        { header: 'OBSERVACIONES', key: 'observaciones', width: 40 },
      ],
      rows
    );
  } else if (moduleKey === 'inventario') {
    addStyledSheet(
      wb,
      'INVENTARIO',
      'INVENTARIO DE MOBILIARIO Y EQUIPO DE OFICINA',
      subtitle,
      [
        { header: 'No.', key: '_no', width: 7 },
        { header: 'DESCRIPCIÓN DEL BIEN', key: 'descripcion', width: 34 },
        { header: 'CÓDIGO', key: 'codigo', width: 18 },
        { header: 'No. DE SERIE', key: 'num_serie', width: 20 },
        { header: 'MARCA', key: 'marca', width: 16 },
        { header: 'MODELO', key: 'modelo', width: 16 },
        { header: 'ESTADO ACTUAL', key: 'estado_actual', width: 16 },
        { header: 'UBICACIÓN', key: 'ubicacion', width: 22 },
        { header: 'RESGUARDO', key: 'resguardo_actual', width: 20 },
        { header: 'CONSIGNADO A', key: 'consignado_a', width: 24 },
        { header: 'RESPONSABLE', key: 'responsable', width: 24 },
      ],
      rows.map((r, i) => ({ ...r, _no: i + 1 }))
    );
  } else if (moduleKey === 'cierres') {
    addStyledSheet(
      wb,
      'CIERRE DE INVESTIGACIÓN',
      'CIERRE DE INVESTIGACIÓN COMPLEMENTARIA',
      subtitle,
      [
        { header: 'FECHA', key: 'fecha', width: 14 },
        { header: 'CAUSA PENAL', key: 'numero_causa', width: 16 },
        { header: 'PLAZO', key: 'plazo_texto', width: 16 },
        { header: 'INICIA', key: 'fecha_inicio', width: 14 },
        { header: 'FENECE', key: 'fecha_fenece', width: 14 },
        { header: 'ESTATUS', key: 'estatus', width: 16 },
        { header: 'OBSERVACIONES', key: 'observaciones', width: 40 },
      ],
      rows
    );
  } else if (moduleKey === 'apelaciones') {
    addStyledSheet(
      wb,
      'APELACIONES',
      'REGISTRO DE APELACIONES',
      subtitle,
      [
        { header: 'FECHA', key: 'fecha', width: 14 },
        { header: 'CAUSA PENAL', key: 'numero_causa', width: 16 },
        { header: 'SOLICITA', key: 'solicita', width: 32 },
        { header: 'JUEZ', key: 'juez', width: 28 },
        { header: 'MOTIVO', key: 'motivo', width: 38 },
        { header: 'ESTATUS', key: 'estatus', width: 16 },
        { header: 'OBSERVACIONES', key: 'observaciones', width: 32 },
      ],
      rows
    );
  } else if (moduleKey === 'proteccion') {
    addStyledSheet(
      wb,
      'PROTECCIÓN Y CATEOS',
      'MEDIDAS DE PROTECCIÓN Y ÓRDENES DE CATEO',
      subtitle,
      [
        { header: 'TIPO', key: 'subtipo', width: 22 },
        { header: 'FECHA', key: 'fecha', width: 14 },
        { header: 'CAUSA PENAL', key: 'numero_causa', width: 16 },
        { header: 'ARTÍCULO', key: 'articulo', width: 18 },
        { header: 'IMPUTADO', key: 'imputado', width: 28 },
        { header: 'VÍCTIMA', key: 'victima', width: 28 },
        { header: 'JUEZ', key: 'juez', width: 28 },
        { header: 'SITUACIÓN', key: 'situacion', width: 16 },
        { header: 'MEDIDA / DURACIÓN', key: 'tipo_medida', width: 28 },
        { header: 'OBSERVACIONES', key: 'observaciones', width: 32 },
      ],
      rows
    );
  } else {
    addStyledSheet(
      wb,
      'AMPAROS',
      'REGISTRO DE AMPAROS Y EXHORTOS',
      subtitle,
      [
        { header: 'FECHA', key: 'fecha', width: 14 },
        { header: 'TIPO', key: 'tipo', width: 16 },
        { header: 'No. EXPEDIENTE', key: 'numero_expediente', width: 18 },
        { header: 'CAUSA PENAL', key: 'numero_causa', width: 16 },
        { header: 'JUEZ', key: 'juez', width: 28 },
        { header: 'MOTIVO', key: 'motivo', width: 36 },
        { header: 'ESTATUS', key: 'estatus', width: 16 },
        { header: 'OBSERVACIONES', key: 'observaciones', width: 32 },
      ],
      rows
    );
  }

  await wb.xlsx.writeFile(outputPath);
}

export async function exportExpedienteExcel(
  expediente: Record<string, unknown>,
  outputPath: string
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'aicrag — Sistema Juzgado Penal Distrito XI';
  wb.created = new Date();
  const causa = expediente.causa as Record<string, unknown>;
  const num = String(causa.numero_causa || '');

  addStyledSheet(
    wb,
    'DATOS GENERALES',
    `EXPEDIENTE DE CAUSA PENAL ${num}`,
    'Resumen General',
    [
      { header: 'CAMPO', key: 'campo', width: 28 },
      { header: 'VALOR', key: 'valor', width: 55 },
    ],
    [
      { campo: 'Causa Penal', valor: causa.numero_causa },
      { campo: 'Carpeta de Investigación', valor: causa.carpeta_investigacion },
      { campo: 'Fecha de Ingreso', valor: causa.fecha_ingreso },
      { campo: 'Municipio', valor: causa.municipio },
      { campo: 'Juez en Turno', valor: causa.juez_turno },
      { campo: 'Delito', valor: causa.delito },
      { campo: 'Fundamento Legal', valor: causa.fundamento_legal },
      { campo: 'Forma de Inicio', valor: causa.forma_inicio },
      { campo: 'Estado Actual', valor: causa.estado },
      { campo: 'Observaciones', valor: causa.observaciones },
    ]
  );

  const tabs: Array<{ key: string; name: string; title: string; cols: ColumnDef[] }> = [
    {
      key: 'partes',
      name: 'PARTES',
      title: `IMPUTADOS Y VÍCTIMAS — CAUSA ${num}`,
      cols: [
        { header: 'ROL', key: 'rol', width: 14 },
        { header: 'NOMBRE COMPLETO', key: 'nombre_completo', width: 34 },
        { header: 'SEXO', key: 'sexo', width: 10 },
        { header: 'EDAD', key: 'edad', width: 10 },
        { header: 'MENOR DE EDAD', key: 'menor_edad', width: 14 },
        { header: 'GRUPO INDÍGENA', key: 'grupo_indigena', width: 18 },
        { header: 'ESCOLARIDAD', key: 'escolaridad', width: 18 },
        { header: 'TELÉFONO', key: 'telefono', width: 16 },
      ],
    },
    {
      key: 'audiencias',
      name: 'AUDIENCIAS',
      title: `AUDIENCIAS — CAUSA ${num}`,
      cols: [
        { header: 'FECHA', key: 'fecha', width: 14 },
        { header: 'HORA', key: 'hora_programada', width: 10 },
        { header: 'TIPO DE AUDIENCIA', key: 'tipo_audiencia', width: 32 },
        { header: 'JUEZ', key: 'juez', width: 28 },
        { header: 'SITUACIÓN', key: 'situacion', width: 42 },
      ],
    },
    {
      key: 'medidas',
      name: 'MEDIDAS CAUT.',
      title: `MEDIDAS CAUTELARES — CAUSA ${num}`,
      cols: [
        { header: 'FECHA', key: 'fecha', width: 14 },
        { header: 'IMPUTADO', key: 'imputado', width: 28 },
        { header: 'FRACCIONES', key: 'fracciones_json', width: 24 },
        { header: 'TIEMPO', key: 'tiempo', width: 18 },
        { header: 'FENECE', key: 'fecha_fenece', width: 14 },
        { header: 'SITUACIÓN', key: 'situacion_actual', width: 18 },
      ],
    },
    {
      key: 'prision',
      name: 'PRISIÓN PREV.',
      title: `PRISIÓN PREVENTIVA — CAUSA ${num}`,
      cols: [
        { header: 'FECHA', key: 'fecha', width: 14 },
        { header: 'IMPUTADO', key: 'imputado', width: 28 },
        { header: 'TIPO', key: 'tipo_prision', width: 16 },
        { header: 'TIEMPO', key: 'tiempo', width: 16 },
        { header: 'INICIA', key: 'fecha_inicio', width: 14 },
        { header: 'FENECE', key: 'fecha_fenece', width: 14 },
      ],
    },
    {
      key: 'suspension',
      name: 'SUSPENSIÓN COND.',
      title: `SUSPENSIÓN CONDICIONAL — CAUSA ${num}`,
      cols: [
        { header: 'FECHA', key: 'fecha', width: 14 },
        { header: 'IMPUTADO', key: 'imputado', width: 28 },
        { header: 'CONDICIONES', key: 'condiciones_json', width: 24 },
        { header: 'TIEMPO', key: 'tiempo', width: 16 },
        { header: 'FENECE', key: 'fecha_fenece', width: 14 },
        { header: 'SITUACIÓN', key: 'situacion', width: 18 },
      ],
    },
    {
      key: 'ordenes',
      name: 'ÓRDENES',
      title: `ÓRDENES — CAUSA ${num}`,
      cols: [
        { header: 'TIPO', key: 'tipo_orden', width: 16 },
        { header: 'FECHA', key: 'fecha', width: 14 },
        { header: 'NOMBRE', key: 'nombre', width: 28 },
        { header: 'JUEZ', key: 'juez', width: 26 },
        { header: 'SENTIDO', key: 'sentido', width: 16 },
        { header: 'RESOLUCIÓN', key: 'resolucion_cumplimiento', width: 32 },
      ],
    },
    {
      key: 'sentencias',
      name: 'SENTENCIAS',
      title: `SENTENCIAS — CAUSA ${num}`,
      cols: [
        { header: 'FECHA', key: 'fecha', width: 14 },
        { header: 'PROCEDIMIENTO', key: 'tipo_procedimiento', width: 24 },
        { header: 'JUEZ', key: 'juez', width: 26 },
        { header: 'SENTIDO', key: 'sentido', width: 16 },
        { header: 'RESOLUCIÓN', key: 'resolucion', width: 40 },
      ],
    },
  ];

  for (const t of tabs) {
    const arr = (expediente[t.key] as Record<string, unknown>[]) || [];
    if (arr.length > 0 || t.key === 'partes' || t.key === 'audiencias') {
      addStyledSheet(wb, t.name, t.title, '', t.cols, arr);
    }
  }

  await wb.xlsx.writeFile(outputPath);
}
