import ExcelJS from 'exceljs';

export interface EstadisticaMensualData {
  anio: number;
  mesCorte: string;
  indicadoresGenerales: Array<{ num: string; concepto: string; meses: number[]; total: number }>;
  delitosPorMes: Array<{ delito: string; meses: number[]; total: number }>;
  audienciasPorTipo: Array<{ tipo: string; meses: number[]; total: number }>;
  audienciasPorJuez: Array<{ juez: string; meses: number[]; total: number }>;
  medidasProteccion: Record<string, unknown>[];
  detenidosVinculaciones: Record<string, unknown>[];
  sentenciados: Record<string, unknown>[];
}

const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const BLUE_FILL: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
const SUB_FILL: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } };
const SEC_FILL: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
const ZEBRA_FILL: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
const BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
};

export async function exportPenalesOralesExcel(
  data: EstadisticaMensualData,
  outputPath: string
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'aicrag — Sistema Juzgado Penal Distrito XI';
  wb.created = new Date();

  // ========== PENAL ORAL-1 ==========
  const ws1 = wb.addWorksheet('PENAL ORAL-1', { views: [{ state: 'frozen', ySplit: 6 }] });
  ws1.mergeCells('A1:O1');
  ws1.getCell('A1').value = 'INFORMACIÓN ESTADÍSTICA GENERAL — JUZGADOS DE CONTROL Y JUICIO ORAL DEL ESTADO DE JALISCO';
  ws1.getCell('A1').font = { name: 'Calibri', size: 12, bold: true, color: { argb: 'FF1E3A8A' } };
  ws1.getCell('A1').alignment = { horizontal: 'center', vertical: 'middle' };
  ws1.getRow(1).height = 24;

  ws1.mergeCells('A2:O2');
  ws1.getCell('A2').value = `DISTRITO JUDICIAL: DÉCIMO PRIMERO (COLOTLÁN, JALISCO)  |  PERIODO: ${data.mesCorte} ${data.anio}`;
  ws1.getCell('A2').font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF334155' } };
  ws1.getCell('A2').alignment = { horizontal: 'center', vertical: 'middle' };
  ws1.getCell('A2').fill = SUB_FILL;
  ws1.getRow(2).height = 20;

  const hRow = ws1.getRow(5);
  hRow.height = 22;
  const headers1 = ['No.', 'CONCEPTO', ...MESES, 'TOTAL'];
  headers1.forEach((h, i) => {
    const c = hRow.getCell(i + 1);
    c.value = h;
    c.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = BLUE_FILL;
    c.alignment = { horizontal: 'center', vertical: 'middle' };
    c.border = BORDER;
  });
  ws1.getColumn(1).width = 7;
  ws1.getColumn(2).width = 56;
  for (let i = 3; i <= 15; i++) ws1.getColumn(i).width = 11;

  let curRow = 6;
  const writeMonthlyRows = (
    items: Array<{ num: string; label: string; meses: number[]; total: number }>,
    sectionTitle?: string
  ) => {
    if (sectionTitle) {
      ws1.mergeCells(curRow, 1, curRow, 15);
      const sc = ws1.getCell(curRow, 1);
      sc.value = sectionTitle;
      sc.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF0F172A' } };
      sc.fill = SEC_FILL;
      sc.border = BORDER;
      ws1.getRow(curRow).height = 20;
      curRow++;
    }
    items.forEach((it, idx) => {
      const r = ws1.getRow(curRow);
      r.getCell(1).value = it.num;
      r.getCell(1).alignment = { horizontal: 'center' };
      r.getCell(2).value = it.label;
      it.meses.forEach((m, mi) => {
        r.getCell(3 + mi).value = m;
        r.getCell(3 + mi).alignment = { horizontal: 'right' };
      });
      r.getCell(15).value = it.total;
      r.getCell(15).font = { name: 'Calibri', size: 10, bold: true };
      r.getCell(15).alignment = { horizontal: 'right' };
      for (let c = 1; c <= 15; c++) {
        r.getCell(c).border = BORDER;
        if (idx % 2 === 1) r.getCell(c).fill = ZEBRA_FILL;
      }
      curRow++;
    });
  };

  writeMonthlyRows(
    data.indicadoresGenerales.map((x) => ({ num: x.num, label: x.concepto, meses: x.meses, total: x.total })),
    'INDICADORES GENERALES'
  );
  writeMonthlyRows(
    data.delitosPorMes.map((x, i) => ({ num: `6.${i + 1}`, label: x.delito, meses: x.meses, total: x.total })),
    '6. CARPETAS DE INVESTIGACIÓN JUDICIALIZADAS POR DELITO'
  );
  writeMonthlyRows(
    data.audienciasPorTipo.map((x, i) => ({ num: `7.${i + 1}`, label: x.tipo, meses: x.meses, total: x.total })),
    '7. AUDIENCIAS CELEBRADAS POR TIPO DE AUDIENCIA'
  );
  writeMonthlyRows(
    data.audienciasPorJuez.map((x, i) => ({ num: `8.${i + 1}`, label: x.juez, meses: x.meses, total: x.total })),
    '8. AUDIENCIAS DESAHOGADAS POR JUEZ'
  );

  // Helper para hojas 2 a 5
  const addDetailTab = (
    name: string,
    title: string,
    cols: Array<{ header: string; key: string; width: number }>,
    rows: Record<string, unknown>[]
  ) => {
    const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 4 }] });
    ws.mergeCells(1, 1, 1, cols.length);
    ws.getCell(1, 1).value = `${title} — DISTRITO XI COLOTLÁN (${data.mesCorte} ${data.anio})`;
    ws.getCell(1, 1).font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF1E3A8A' } };
    ws.getCell(1, 1).alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(1).height = 24;

    const hr = ws.getRow(4);
    hr.height = 24;
    cols.forEach((col, i) => {
      const cell = hr.getCell(i + 1);
      cell.value = col.header;
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = BLUE_FILL;
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = BORDER;
      ws.getColumn(i + 1).width = col.width;
    });

    rows.forEach((r, idx) => {
      const row = ws.getRow(5 + idx);
      cols.forEach((col, ci) => {
        const cell = row.getCell(ci + 1);
        cell.value = col.key === '_no' ? idx + 1 : String(r[col.key] ?? '');
        cell.border = BORDER;
        cell.alignment = { vertical: 'middle', wrapText: true };
        if (idx % 2 === 1) cell.fill = ZEBRA_FILL;
      });
    });
  };

  // ========== PENAL ORAL-2 ==========
  addDetailTab(
    'PENAL ORAL-2',
    'MEDIDAS DE PROTECCIÓN',
    [
      { header: 'NO.', key: '_no', width: 7 },
      { header: 'FECHA', key: 'fecha', width: 13 },
      { header: 'No. CARPETA JUDICIALIZADA', key: 'numero_causa', width: 20 },
      { header: 'DELITO', key: 'delito', width: 28 },
      { header: 'MUNICIPIO', key: 'municipio', width: 20 },
      { header: 'INCULPADO', key: 'imputado', width: 28 },
      { header: 'OFENDIDO', key: 'victima', width: 28 },
      { header: 'SENTIDO', key: 'situacion', width: 16 },
      { header: 'TIPO DE MEDIDA', key: 'tipo_medida', width: 28 },
      { header: 'DURACIÓN', key: 'duracion', width: 16 },
      { header: 'PROTOCOLO', key: 'protocolo', width: 22 },
    ],
    data.medidasProteccion
  );

  // ========== PENAL ORAL-3 ==========
  addDetailTab(
    'PENAL ORAL-3',
    'MEDIDAS DE REPARACIÓN DEL DAÑO',
    [
      { header: 'NO.', key: '_no', width: 7 },
      { header: 'No. CARPETA JUDICIALIZADA', key: 'numero_causa', width: 20 },
      { header: 'DELITO', key: 'delito', width: 28 },
      { header: 'MUNICIPIO', key: 'municipio', width: 20 },
      { header: 'INCULPADO', key: 'imputado', width: 28 },
      { header: 'OFENDIDO', key: 'victima', width: 28 },
      { header: 'TIPO DE REPARACIÓN', key: 'reparacion', width: 30 },
      { header: 'OBSERVACIONES', key: 'observaciones', width: 30 },
    ],
    []
  );

  // ========== PENAL ORAL-4 ==========
  addDetailTab(
    'PENAL ORAL-4',
    'DETENIDOS, VINCULACIONES Y MEDIDAS CAUTELARES',
    [
      { header: 'NO.', key: '_no', width: 7 },
      { header: 'C.A. / CAUSA', key: 'numero_causa', width: 16 },
      { header: 'FECHA', key: 'fecha', width: 13 },
      { header: 'MUNICIPIO', key: 'municipio', width: 20 },
      { header: 'DELITO', key: 'delito', width: 28 },
      { header: 'IMPUTADO', key: 'imputado', width: 28 },
      { header: 'PRISIÓN PREVENTIVA', key: 'tipo_prision', width: 20 },
      { header: 'MEDIDAS CAUTELARES (FRACC.)', key: 'medidas_txt', width: 26 },
      { header: 'PLAZO', key: 'tiempo', width: 18 },
      { header: 'JUEZ', key: 'juez', width: 28 },
    ],
    data.detenidosVinculaciones
  );

  // ========== PENAL ORAL-5 ==========
  addDetailTab(
    'PENAL ORAL-5',
    'SENTENCIADOS EN PROCESOS ABREVIADOS Y JUICIOS ORALES',
    [
      { header: 'NO.', key: '_no', width: 7 },
      { header: 'FECHA', key: 'fecha', width: 13 },
      { header: 'No. CARPETA JUDICIALIZADA', key: 'numero_causa', width: 20 },
      { header: 'TIPO DE PROCEDIMIENTO', key: 'tipo_procedimiento', width: 24 },
      { header: 'DELITO', key: 'delito', width: 28 },
      { header: 'INCULPADO', key: 'imputado', width: 28 },
      { header: 'OFENDIDO', key: 'victima', width: 28 },
      { header: 'SENTIDO', key: 'sentido', width: 16 },
      { header: 'RESOLUCIÓN', key: 'resolucion', width: 38 },
      { header: 'PROTOCOLO', key: 'protocolo', width: 20 },
      { header: 'VERSIÓN PÚBLICA ELIDA', key: 'version_publica_elida', width: 18 },
      { header: 'LENGUAJE SENCILLO', key: 'lectura_facil', width: 18 },
    ],
    data.sentenciados
  );

  await wb.xlsx.writeFile(outputPath);
}
