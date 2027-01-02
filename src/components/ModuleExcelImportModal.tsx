import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  FileSpreadsheet,
  FolderOpen,
  Layers,
  Lock,
  Plus,
  Search,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ImportableModulo, ModuleExcelPreviewResult } from '../types';
import { Pagination } from './Pagination';

interface Props {
  modulo: ImportableModulo;
  titulo: string;
  onClose: () => void;
  onImported: () => void;
  notify: (type: 'success' | 'error', text: string) => void;
}

interface EditableRow {
  tempId: string;
  sheetName?: string;
  rowNumber: number;
  fromMergedCell: boolean;
  isDuplicate: boolean;
  selected: boolean;
  data: Record<string, string>;
}

export const ModuleExcelImportModal: React.FC<Props> = ({ modulo, titulo, onClose, onImported, notify }) => {
  const [filePath, setFilePath] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [preview, setPreview] = useState<ModuleExcelPreviewResult | null>(null);
  const [selectedSheet, setSelectedSheet] = useState('');
  const [headerRow, setHeaderRow] = useState<number>(1);
  const [rows, setRows] = useState<EditableRow[]>([]);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [search, setSearch] = useState('');
  const [onlyNew, setOnlyNew] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const loadPreview = async (pathToLoad: string, sheet?: string, pwd?: string, customHdr?: number) => {
    setLoading(true);
    setErrorMsg('');
    const res = await window.api.moduleImport.preview(modulo, pathToLoad, sheet, pwd ?? password, customHdr);
    setLoading(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'No se pudo leer el archivo Excel.');
      if ((res.error || '').toLowerCase().includes('contraseña')) {
        setShowPwd(true);
      }
      return;
    }
    setPreview(res);
    setSelectedSheet(res.selectedSheet || '');
    setHeaderRow(res.headerRowNumber || 1);
    setRows(res.rows || []);
    setPage(1);
  };

  const handleChooseFile = async () => {
    const res = await window.api.moduleImport.chooseFile();
    if (!res.ok || !res.filePath) return;
    setFilePath(res.filePath);
    await loadPreview(res.filePath);
  };

  const columns = preview?.columns || [];

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (onlyNew && r.isDuplicate) return false;
      if (!q) return true;
      return Object.values(r.data).some((v) => (v || '').toLowerCase().includes(q));
    });
  }, [rows, search, onlyNew]);

  const paginatedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, page, pageSize]);

  const selectedCount = useMemo(() => rows.filter((r) => r.selected).length, [rows]);
  const mergedRowsCount = useMemo(() => rows.filter((r) => r.fromMergedCell).length, [rows]);

  const handleCellEdit = (tempId: string, key: string, value: string) => {
    setRows((prev) =>
      prev.map((r) => (r.tempId === tempId ? { ...r, data: { ...r.data, [key]: value }, selected: true } : r))
    );
  };

  const handleToggleRow = (tempId: string) => {
    setRows((prev) => prev.map((r) => (r.tempId === tempId ? { ...r, selected: !r.selected } : r)));
  };

  const handleDeleteRow = (tempId: string) => {
    setRows((prev) => prev.filter((r) => r.tempId !== tempId));
  };

  const handleAddBlankRow = () => {
    const empty: Record<string, string> = {};
    for (const col of columns) empty[col.key] = '';
    const newRow: EditableRow = {
      tempId: `manual_${Date.now()}`,
      sheetName: selectedSheet === '__ALL__' ? 'Manual' : selectedSheet,
      rowNumber: 0,
      fromMergedCell: false,
      isDuplicate: false,
      selected: true,
      data: empty,
    };
    setRows((prev) => [newRow, ...prev]);
    setPage(1);
  };

  const handleSelectMode = (mode: 'new' | 'all' | 'none') => {
    setRows((prev) =>
      prev.map((r) => ({
        ...r,
        selected: mode === 'all' ? true : mode === 'none' ? false : !r.isDuplicate,
      }))
    );
  };

  const handleCommit = async () => {
    const toImport = rows.filter((r) => r.selected).map((r) => r.data);
    if (toImport.length === 0) {
      setErrorMsg('Selecciona al menos un registro para importar.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    const res = await window.api.moduleImport.commit(modulo, toImport);
    setSaving(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Ocurrió un error al importar los registros.');
      notify('error', res.error || 'Error al importar.');
      return;
    }
    notify(
      'success',
      `Importación completada en ${titulo}: ${res.inserted} registros nuevos${
        res.updated > 0 ? ` y ${res.updated} imputados/actualizaciones agregados` : ''
      }.`
    );
    onImported();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-[95vw] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-brand-900 px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Importar desde Excel — {titulo}</h2>
              <p className="text-xs text-white/75">
                Visualiza tu hoja de Excel, detecta automáticamente filas combinadas (múltiples imputados), edita o corrige cualquier celda y confirma.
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
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Controles de archivo */}
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <label className="label-field">Archivo Excel (.xlsx / .xlsm)</label>
              <div className="flex gap-2">
                <button type="button" onClick={handleChooseFile} disabled={loading} className="btn-primary shrink-0">
                  <FolderOpen className="h-4 w-4" />
                  {filePath ? 'Cambiar Excel' : 'Elegir archivo...'}
                </button>
                <div className="flex min-w-0 flex-1 items-center rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-600">
                  <span className="truncate">{preview?.fileName || 'Ningún archivo seleccionado'}</span>
                </div>
              </div>
              {showPwd && (
                <div className="mt-2 flex items-center gap-2">
                  <div className="relative flex-1">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="password"
                      className="input-field pl-9 text-xs"
                      placeholder="Contraseña del archivo Excel"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && filePath && loadPreview(filePath, selectedSheet, password)}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => filePath && loadPreview(filePath, selectedSheet, password)}
                    className="btn-secondary text-xs"
                  >
                    Abrir
                  </button>
                </div>
              )}
            </div>

            {preview && (
              <>
                <div className="lg:col-span-4">
                  <label className="label-field">Hoja del libro ({(preview.sheets || []).length} hojas)</label>
                  <div className="flex gap-1.5">
                    <select
                      className="input-field flex-1"
                      value={selectedSheet}
                      onChange={(e) => {
                        setSelectedSheet(e.target.value);
                        loadPreview(filePath, e.target.value, password);
                      }}
                    >
                      {(preview.sheets || []).length > 1 && (
                        <option value="__ALL__">
                          Todas las hojas ({(preview.sheets || []).length})
                        </option>
                      )}
                      {(preview.sheets || []).map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    {(preview.sheets || []).length > 1 && (
                      <button
                        type="button"
                        disabled={loading || selectedSheet === '__ALL__'}
                        onClick={() => {
                          setSelectedSheet('__ALL__');
                          loadPreview(filePath, '__ALL__', password);
                        }}
                        className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                          selectedSheet === '__ALL__'
                            ? 'border-brand-700 bg-brand-700 text-white'
                            : 'border-brand-300 bg-brand-50 text-brand-800 hover:bg-brand-100'
                        }`}
                        title="Cargar los registros de todas las hojas del archivo Excel"
                      >
                        <Layers className="inline h-3.5 w-3.5 mr-1" />
                        Todas las hojas
                      </button>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-3 flex items-end gap-2">
                  {selectedSheet !== '__ALL__' && (
                    <div className="flex-1">
                      <label className="label-field">Fila encabezados</label>
                      <div className="flex gap-1">
                        <input
                          type="number"
                          min={1}
                          className="input-field w-16 font-bold"
                          value={headerRow}
                          onChange={(e) => setHeaderRow(Math.max(1, Number(e.target.value) || 1))}
                        />
                        <button
                          type="button"
                          onClick={() => filePath && loadPreview(filePath, selectedSheet, password, headerRow)}
                          className="btn-secondary px-2 text-xs"
                          title="Recargar usando esta fila de encabezados"
                        >
                          Aplicar
                        </button>
                      </div>
                    </div>
                  )}
                  <button type="button" onClick={handleAddBlankRow} className="btn-secondary shrink-0 justify-center text-xs">
                    <Plus className="h-3.5 w-3.5" /> Agregar fila
                  </button>
                </div>
              </>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
              {errorMsg}
            </div>
          )}

          {loading && (
            <div className="py-12 text-center text-sm font-semibold text-slate-500">
              Leyendo hoja de Excel y expandiendo celdas combinadas...
            </div>
          )}

          {!loading && preview && (
            <>
              {/* Desglose por hoja cuando se cargan múltiples hojas */}
              {preview.sheetStats && preview.sheetStats.length > 1 && (
                <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-brand-900">
                      Resumen de todas las hojas cargadas ({preview.sheetStats.length} hojas con datos):
                    </span>
                    <span className="font-extrabold text-brand-800">
                      Total general: {rows.length.toLocaleString('es-MX')} registros ({rows.filter((r) => !r.isDuplicate).length.toLocaleString('es-MX')} nuevos)
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {preview.sheetStats.map((st) => (
                      <span
                        key={st.name}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                      >
                        <strong className="text-brand-800">{st.name}:</strong>
                        <span>{st.count} reg.</span>
                        {st.newCount !== st.count && (
                          <span className="text-emerald-700">({st.newCount} nuevos)</span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Barra de herramientas y resumen */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full bg-brand-100 px-3 py-1 font-bold text-brand-800">
                    {rows.length} filas detectadas
                  </span>
                  <span className="rounded-full bg-emerald-100 px-3 py-1 font-bold text-emerald-800">
                    {selectedCount} seleccionadas para importar
                  </span>
                  {mergedRowsCount > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-3 py-1 font-bold text-indigo-800">
                      <Layers className="h-3.5 w-3.5" />
                      {mergedRowsCount} registros con celdas combinadas unificados
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      className="input-field w-52 pl-9 py-1.5 text-xs"
                      placeholder="Buscar en vista previa..."
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectMode('new')}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Solo nuevos
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectMode('all')}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Todos
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectMode('none')}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Ninguno
                  </button>
                  <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={onlyNew}
                      onChange={(e) => {
                        setOnlyNew(e.target.checked);
                        setPage(1);
                      }}
                    />
                    Ocultar ya existentes
                  </label>
                </div>
              </div>

              {/* Tabla tipo Excel editable */}
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="max-h-[46vh] overflow-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-100 text-slate-700">
                      <tr>
                        <th className="w-10 px-2 py-2.5 text-center">Inc.</th>
                        <th className="w-24 px-2 py-2.5">Fila / Estado</th>
                        {columns.map((c) => (
                          <th key={c.key} className="min-w-[130px] px-2 py-2.5 font-bold">
                            {c.label}
                          </th>
                        ))}
                        <th className="w-10 px-2 py-2.5 text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paginatedRows.length === 0 ? (
                        <tr>
                          <td colSpan={columns.length + 3} className="px-4 py-10 text-center text-slate-400">
                            No se detectaron registros en esta hoja con la fila de encabezados actual. Prueba cambiar la hoja o el número de fila de encabezados.
                          </td>
                        </tr>
                      ) : (
                        paginatedRows.map((row) => (
                          <tr
                            key={row.tempId}
                            className={`${
                              row.selected ? 'bg-white' : 'bg-slate-50/70 opacity-60'
                            } ${row.fromMergedCell ? 'border-l-4 border-l-indigo-400' : ''}`}
                          >
                            <td className="px-2 py-1.5 text-center">
                              <button
                                type="button"
                                onClick={() => handleToggleRow(row.tempId)}
                                className="text-brand-700 hover:text-brand-900"
                              >
                                {row.selected ? (
                                  <CheckSquare className="h-4 w-4" />
                                ) : (
                                  <Square className="h-4 w-4 text-slate-400" />
                                )}
                              </button>
                            </td>
                            <td className="px-2 py-1.5">
                              <div className="flex flex-col gap-0.5">
                                {selectedSheet === '__ALL__' && row.sheetName && (
                                  <span className="truncate max-w-[96px] text-[10px] font-extrabold text-brand-700" title={row.sheetName}>
                                    {row.sheetName}
                                  </span>
                                )}
                                <span className="font-mono text-[10px] font-bold text-slate-500">
                                  {row.rowNumber > 0 ? `Fila #${row.rowNumber}` : 'Manual'}
                                </span>
                                {row.isDuplicate ? (
                                  <span className="inline-block w-fit rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                    Ya existe
                                  </span>
                                ) : (
                                  <span className="inline-block w-fit rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                    Nuevo
                                  </span>
                                )}
                                {row.fromMergedCell && (
                                  <span className="inline-block w-fit rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-800">
                                    Unificada
                                  </span>
                                )}
                              </div>
                            </td>
                            {columns.map((col) => (
                              <td key={col.key} className="px-1.5 py-1">
                                <input
                                  type="text"
                                  value={row.data[col.key] || ''}
                                  onChange={(e) => handleCellEdit(row.tempId, col.key, e.target.value)}
                                  className="w-full min-w-[110px] rounded-md border border-transparent bg-transparent px-1.5 py-1 text-xs text-slate-800 transition hover:border-slate-300 focus:border-brand-500 focus:bg-white focus:outline-none"
                                />
                              </td>
                            ))}
                            <td className="px-2 py-1.5 text-center">
                              <button
                                type="button"
                                onClick={() => handleDeleteRow(row.tempId)}
                                className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                title="Quitar esta fila de la importación"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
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
            Haz clic en cualquier celda para corregir antes de guardar. Antes de importar se genera un respaldo automático.
          </p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleCommit}
              disabled={saving || selectedCount === 0}
              className="btn-primary disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              {saving ? 'Importando...' : `Importar ${selectedCount} registros`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
