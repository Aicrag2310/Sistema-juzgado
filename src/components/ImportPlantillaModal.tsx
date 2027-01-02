import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileSpreadsheet,
  FolderOpen,
  Layers,
  Lock,
  Play,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { PlantillaPreviewResult } from '../types';
import { getDynamicYearNumbers } from '../utils/years';
import { Pagination } from './Pagination';

type RowRole = 'data' | 'section' | 'total' | 'skip';

interface EditablePreviewRow {
  rowNumber: number;
  numCol: string;
  concepto: string;
  meses: number[];
  hasFormulaInMonths: boolean;
  type: RowRole;
  sectionName: string;
  modoTotal: 'SUM' | 'LAST';
}

interface Props {
  defaultYear: number;
  onClose: () => void;
  onSaved: (anio: number, summary: { apartadosCount: number; filasCount: number }) => void;
  notify: (type: 'success' | 'error', text: string) => void;
}

const MESES_CORTE = [
  'ENERO',
  'FEBRERO',
  'MARZO',
  'ABRIL',
  'MAYO',
  'JUNIO',
  'JULIO',
  'AGOSTO',
  'SEPTIEMBRE',
  'OCTUBRE',
  'NOVIEMBRE',
  'DICIEMBRE',
];

export const ImportPlantillaModal: React.FC<Props> = ({ defaultYear, onClose, onSaved, notify }) => {
  const [anio, setAnio] = useState(defaultYear);
  const [mesCorte, setMesCorte] = useState(MESES_CORTE[new Date().getMonth()] || 'ENERO');
  const [conservarValores, setConservarValores] = useState(false);
  const [password, setPassword] = useState('');
  const [showPasswordField, setShowPasswordField] = useState(false);

  const [filePath, setFilePath] = useState('');
  const [preview, setPreview] = useState<PlantillaPreviewResult | null>(null);
  const [rows, setRows] = useState<EditablePreviewRow[]>([]);
  const [filaInicio, setFilaInicio] = useState(8);
  const [selectedSheet, setSelectedSheet] = useState('');

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'structure'>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const loadPreview = async (pathToLoad: string, sheet?: string, pwd?: string) => {
    setLoading(true);
    setErrorMsg('');
    const res = await window.api.plantilla.preview(pathToLoad, sheet, pwd ?? password);
    setLoading(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'No se pudo leer la plantilla Excel.');
      if ((res.error || '').toLowerCase().includes('contraseña')) {
        setShowPasswordField(true);
      }
      return;
    }
    setPreview(res);
    setSelectedSheet(res.selectedSheet || '');
    setFilaInicio(res.detectedStartRow || 8);
    setRows(
      (res.rows || []).map((r) => ({
        rowNumber: r.rowNumber,
        numCol: r.numCol,
        concepto: r.concepto,
        meses: r.meses,
        hasFormulaInMonths: r.hasFormulaInMonths,
        type: r.suggestedType,
        sectionName: r.suggestedSectionName || r.concepto,
        modoTotal: r.modoTotal,
      }))
    );
    setPage(1);
  };

  const handleChooseFile = async () => {
    const picked = await window.api.plantilla.chooseFile();
    if (!picked.ok || !picked.filePath) return;
    setFilePath(picked.filePath);
    await loadPreview(picked.filePath);
  };

  const handleSheetChange = async (newSheet: string) => {
    setSelectedSheet(newSheet);
    if (filePath) {
      await loadPreview(filePath, newSheet);
    }
  };

  const updateRowType = (rowNumber: number, newType: RowRole) => {
    setRows((prev) =>
      prev.map((r) =>
        r.rowNumber === rowNumber
          ? {
              ...r,
              type: newType,
              sectionName:
                newType === 'section' && !r.sectionName
                  ? `${r.numCol ? `${r.numCol}. ` : ''}${r.concepto.split('(')[0].replace(/:$/, '').trim()}`
                  : r.sectionName,
            }
          : r
      )
    );
  };

  const updateRowSectionName = (rowNumber: number, name: string) => {
    setRows((prev) => prev.map((r) => (r.rowNumber === rowNumber ? { ...r, sectionName: name } : r)));
  };

  // Calcular resumen en vivo de los apartados que se crearán
  const liveSummary = useMemo(() => {
    const sections: Array<{ name: string; count: number; hasTotalRow: boolean }> = [];
    let currentIdx = -1;
    let totalDataRows = 0;

    for (const r of rows) {
      if (r.rowNumber < filaInicio) continue;
      if (r.type === 'skip') continue;

      if (r.type === 'section') {
        sections.push({
          name: (r.sectionName || r.concepto || `Apartado ${sections.length + 1}`).trim(),
          count: 0,
          hasTotalRow: false,
        });
        currentIdx = sections.length - 1;
        continue;
      }

      if (r.type === 'total') {
        if (currentIdx >= 0) sections[currentIdx].hasTotalRow = true;
        currentIdx = -1;
        continue;
      }

      // data row
      if (currentIdx < 0) {
        const autoName =
          sections.length === 0
            ? 'Indicadores Generales'
            : `Indicadores Adicionales (${r.numCol || sections.length + 1})`;
        sections.push({ name: autoName, count: 0, hasTotalRow: false });
        currentIdx = sections.length - 1;
      }
      sections[currentIdx].count++;
      totalDataRows++;
    }

    return { sections, totalDataRows };
  }, [rows, filaInicio]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return rows.filter((r) => {
      if (filterMode === 'structure' && r.type !== 'section' && r.type !== 'total' && r.rowNumber !== filaInicio) {
        return false;
      }
      if (!q) return true;
      return (
        String(r.rowNumber).includes(q) ||
        r.numCol.toLowerCase().includes(q) ||
        r.concepto.toLowerCase().includes(q) ||
        r.sectionName.toLowerCase().includes(q)
      );
    });
  }, [rows, searchTerm, filterMode, filaInicio]);

  const paginatedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, page]);

  const handleSave = async () => {
    if (!preview || !filePath) return;
    if (liveSummary.totalDataRows === 0) {
      setErrorMsg('No hay filas de datos seleccionadas a partir de la fila de inicio.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    const res = await window.api.plantilla.save({
      anio,
      nombre: `6.- PENALES ORALES ${anio}`,
      filePath,
      password,
      hojaNombre: selectedSheet || preview.selectedSheet || 'PENAL ORAL-1',
      filaInicio,
      colNum: preview.colNum || 2,
      colConcepto: preview.colConcepto || 3,
      colEnero: preview.colEnero || 4,
      colTotal: preview.colTotal || 16,
      celdaMes: preview.celdaMes || 'O3',
      mesCorte,
      conservarValores,
      rows: rows.map((r) => ({
        rowNumber: r.rowNumber,
        numCol: r.numCol,
        concepto: r.concepto,
        type: r.type,
        sectionName: r.sectionName,
        modoTotal: r.modoTotal,
        meses: r.meses,
      })),
    });
    setSaving(false);

    if (!res.ok) {
      setErrorMsg(res.error || 'Error al guardar la plantilla.');
      notify('error', res.error || 'Error al guardar la plantilla.');
      return;
    }

    onSaved(anio, {
      apartadosCount: res.apartadosCount || 0,
      filasCount: res.filasCount || 0,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-brand-900 px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Importar Plantilla Oficial de Estadística (.xlsx)</h2>
              <p className="text-xs text-white/75">
                Sube el archivo oficial, elige desde qué fila empezar y divide los apartados exactamente como viene tu plantilla.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-2 text-white/80 transition hover:bg-white/15 hover:text-white"
            title="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Paso 1: Archivo y configuración básica */}
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <label className="label-field">1. Archivo de plantilla oficial (.xlsx)</label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleChooseFile}
                  disabled={loading}
                  className="btn-primary shrink-0"
                >
                  <FolderOpen className="h-4 w-4" />
                  {filePath ? 'Cambiar archivo' : 'Elegir Excel...'}
                </button>
                <div className="flex min-w-0 flex-1 items-center rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-600">
                  <span className="truncate">{preview?.fileName || 'Ningún archivo seleccionado'}</span>
                </div>
              </div>
              {showPasswordField && (
                <div className="mt-2 flex items-center gap-2">
                  <div className="relative flex-1">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="password"
                      className="input-field pl-9 text-xs"
                      placeholder="Contraseña del Excel (si está protegido)"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => filePath && loadPreview(filePath, selectedSheet, password)}
                    className="btn-secondary text-xs"
                  >
                    Reintentar
                  </button>
                </div>
              )}
            </div>

            <div className="lg:col-span-2">
              <label className="label-field">2. Año de captura</label>
              <select
                className="input-field"
                value={anio}
                onChange={(e) => setAnio(Number(e.target.value))}
              >
                {getDynamicYearNumbers(2016).map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label className="label-field">Mes inicial</label>
              <select
                className="input-field"
                value={mesCorte}
                onChange={(e) => setMesCorte(e.target.value)}
              >
                {MESES_CORTE.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-3 flex flex-col justify-end">
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 rounded accent-brand-700"
                  checked={!conservarValores}
                  onChange={(e) => setConservarValores(!e.target.checked)}
                />
                <span>
                  <strong className="block text-slate-800">Iniciar meses en cero (0)</strong>
                  <span className="text-[11px] text-slate-500">
                    Desmárcalo si deseas conservar los números que ya trae el archivo.
                  </span>
                </span>
              </label>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
              {errorMsg}
            </div>
          )}

          {loading && (
            <div className="flex items-center justify-center py-12 text-sm font-semibold text-slate-500">
              Analizando la estructura de la plantilla Excel...
            </div>
          )}

          {!loading && preview && (
            <>
              {/* Controles de hoja, fila de inicio y resumen de apartados */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-7 space-y-3">
                  <div className="flex flex-wrap items-end gap-3">
                    <div>
                      <label className="label-field">Hoja del Excel</label>
                      <select
                        className="input-field w-44"
                        value={selectedSheet}
                        onChange={(e) => handleSheetChange(e.target.value)}
                      >
                        {(preview.sheets || []).map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="label-field">Importar desde fila #</label>
                      <input
                        type="number"
                        min={1}
                        className="input-field w-28 font-bold text-brand-800"
                        value={filaInicio}
                        onChange={(e) => setFilaInicio(Math.max(1, Number(e.target.value) || 1))}
                      />
                    </div>
                    <div className="relative flex-1 min-w-[200px]">
                      <label className="label-field">Buscar en la vista previa</label>
                      <Search className="pointer-events-none absolute left-3 top-[34px] h-4 w-4 text-slate-400" />
                      <input
                        type="text"
                        className="input-field pl-9"
                        placeholder="Buscar fila, delito o apartado..."
                        value={searchTerm}
                        onChange={(e) => {
                          setSearchTerm(e.target.value);
                          setPage(1);
                        }}
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setFilterMode('all');
                        setPage(1);
                      }}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        filterMode === 'all'
                          ? 'bg-brand-800 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      Ver todas las filas ({rows.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFilterMode('structure');
                        setPage(1);
                      }}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        filterMode === 'structure'
                          ? 'bg-brand-800 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      Ver solo Apartados y Totales
                    </button>
                    <span className="ml-auto text-[11px] text-slate-500">
                      Usa el botón <strong>"Iniciar aquí"</strong> o cambia cualquier fila a <strong>Nuevo Apartado</strong>.
                    </span>
                  </div>
                </div>

                {/* Resumen en vivo de apartados */}
                <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-4 lg:col-span-5">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-brand-900">
                      <Layers className="h-4 w-4 text-brand-700" />
                      Apartados detectados ({liveSummary.sections.length})
                    </span>
                    <span className="rounded-full bg-brand-800 px-2.5 py-0.5 text-[11px] font-bold text-white">
                      {liveSummary.totalDataRows} conceptos editables
                    </span>
                  </div>
                  <div className="max-h-28 space-y-1 overflow-y-auto pr-1 text-xs">
                    {liveSummary.sections.map((sec, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1 border border-brand-100"
                      >
                        <span className="truncate font-semibold text-slate-700 pr-2">{sec.name}</span>
                        <span className="shrink-0 text-[11px] text-slate-500">
                          {sec.count} filas {sec.hasTotalRow ? '• con Total' : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Tabla de vista previa de la plantilla */}
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="max-h-[38vh] overflow-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-100 text-slate-700">
                      <tr>
                        <th className="w-20 px-3 py-2.5">Fila Excel</th>
                        <th className="w-24 px-2 py-2.5">Inicio</th>
                        <th className="w-16 px-2 py-2.5">Núm.</th>
                        <th className="min-w-[260px] px-3 py-2.5">Concepto / Texto de la Plantilla</th>
                        <th className="w-52 px-3 py-2.5">Tipo de fila</th>
                        <th className="w-20 px-2 py-2.5 text-right">Ene</th>
                        <th className="w-20 px-3 py-2.5 text-right">Suma</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paginatedRows.map((r) => {
                        const isBeforeStart = r.rowNumber < filaInicio;
                        const rowSum = r.meses.reduce((a, b) => a + b, 0);
                        const rowBg = isBeforeStart
                          ? 'bg-slate-50/70 opacity-50'
                          : r.type === 'section'
                            ? 'bg-indigo-50/80'
                            : r.type === 'total'
                              ? 'bg-amber-50/80'
                              : r.type === 'skip'
                                ? 'bg-slate-50 opacity-55'
                                : 'hover:bg-slate-50';

                        return (
                          <tr key={r.rowNumber} className={rowBg}>
                            <td className="px-3 py-2 font-mono font-bold text-slate-600">
                              #{r.rowNumber}
                            </td>
                            <td className="px-2 py-2">
                              {r.rowNumber === filaInicio ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                  <CheckCircle2 className="h-3 w-3" /> Inicio
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setFilaInicio(r.rowNumber)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:border-brand-400 hover:text-brand-700"
                                  title="Empezar a importar desde esta fila"
                                >
                                  <Play className="h-2.5 w-2.5" /> Aquí
                                </button>
                              )}
                            </td>
                            <td className="px-2 py-2 font-semibold text-slate-500">{r.numCol || '—'}</td>
                            <td className="px-3 py-2">
                              <div className="font-medium text-slate-800 line-clamp-2">{r.concepto || '(Sin texto)'}</div>
                              {!isBeforeStart && r.type === 'section' && (
                                <input
                                  type="text"
                                  className="mt-1.5 w-full rounded-lg border border-indigo-300 bg-white px-2.5 py-1 text-xs font-bold text-indigo-900 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                                  value={r.sectionName}
                                  placeholder="Nombre del apartado..."
                                  onChange={(e) => updateRowSectionName(r.rowNumber, e.target.value)}
                                />
                              )}
                            </td>
                            <td className="px-3 py-2">
                              {isBeforeStart ? (
                                <span className="text-[11px] italic text-slate-400">Encabezado (antes del inicio)</span>
                              ) : (
                                <select
                                  className={`w-full rounded-lg border px-2 py-1 text-xs font-semibold ${
                                    r.type === 'section'
                                      ? 'border-indigo-300 bg-indigo-100 text-indigo-900'
                                      : r.type === 'total'
                                        ? 'border-amber-300 bg-amber-100 text-amber-900'
                                        : r.type === 'skip'
                                          ? 'border-slate-300 bg-slate-100 text-slate-500'
                                          : 'border-slate-200 bg-white text-slate-800'
                                  }`}
                                  value={r.type}
                                  onChange={(e) => updateRowType(r.rowNumber, e.target.value as RowRole)}
                                >
                                  <option value="data">Fila de datos (editable)</option>
                                  <option value="section">Nuevo Apartado / Módulo</option>
                                  <option value="total">Fila TOTAL (suma columnas)</option>
                                  <option value="skip">Omitir esta fila</option>
                                </select>
                              )}
                            </td>
                            <td className="px-2 py-2 text-right font-mono text-slate-600">{r.meses[0] || 0}</td>
                            <td className="px-3 py-2 text-right font-mono font-bold text-slate-800">{rowSum}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <Pagination
                  totalItems={filteredRows.length}
                  page={page}
                  pageSize={pageSize}
                  onPageChange={setPage}
                  onPageSizeChange={(sz) => {
                    setPageSize(sz);
                    setPage(1);
                  }}
                />
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <p className="text-xs text-slate-500">
            El archivo original se guarda intacto en tu base de datos para que al descargarlo respete al 100% el formato oficial y todas las pestañas.
          </p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!preview || saving || liveSummary.totalDataRows === 0}
              className="btn-primary disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              {saving ? 'Guardando plantilla...' : `Importar Plantilla para ${anio}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
