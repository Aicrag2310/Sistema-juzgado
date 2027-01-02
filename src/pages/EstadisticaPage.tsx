import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  Copy,
  Edit3,
  FileSpreadsheet,
  Filter,
  Layers,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { EstadisticaMensual, PlantillaDetail, PlantillaFila, PlantillaSummary } from '../types';
import { getDynamicYearNumbers } from '../utils/years';
import { ImportPlantillaModal } from '../components/ImportPlantillaModal';
import { Pagination } from '../components/Pagination';

const MESES_SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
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
const MESES_AUTO = ['ANUAL', ...MESES_CORTE];

type MonthKey = 'm1' | 'm2' | 'm3' | 'm4' | 'm5' | 'm6' | 'm7' | 'm8' | 'm9' | 'm10' | 'm11' | 'm12';
const MONTH_KEYS: MonthKey[] = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm11', 'm12'];

function calcRowTotal(row: PlantillaFila): number {
  const vals = MONTH_KEYS.map((k) => Number(row[k] || 0));
  if (row.modo_total === 'LAST') {
    for (let i = 11; i >= 0; i--) {
      if (vals[i] > 0) return vals[i];
    }
    return 0;
  }
  return vals.reduce((a, b) => a + b, 0);
}

export const EstadisticaPage: React.FC<{ notify: (type: 'success' | 'error', text: string) => void }> = ({ notify }) => {
  const [viewMode, setViewMode] = useState<'plantilla' | 'automatico'>('plantilla');
  const [anio, setAnio] = useState(new Date().getFullYear());

  // Estado de Plantilla Oficial
  const [plantillasList, setPlantillasList] = useState<PlantillaSummary[]>([]);
  const [plantillaData, setPlantillaData] = useState<PlantillaDetail | null>(null);
  const [loadingPlantilla, setLoadingPlantilla] = useState(true);
  const [activeApartadoId, setActiveApartadoId] = useState<number>(0);
  const [mesCortePlantilla, setMesCortePlantilla] = useState(MESES_CORTE[new Date().getMonth()] || 'ENERO');

  const [showImportModal, setShowImportModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [onlyNonZero, setOnlyNonZero] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  // Edición de nombre de apartado y nueva fila
  const [editingApartadoId, setEditingApartadoId] = useState<number | null>(null);
  const [editingApartadoName, setEditingApartadoName] = useState('');
  const [newRowConcepto, setNewRowConcepto] = useState('');
  const [showAddRow, setShowAddRow] = useState(false);
  const [saveBadge, setSaveBadge] = useState('');
  const saveTimerRef = useRef<number | null>(null);

  // Estado de Referencia Automática
  const [mesCorteAuto, setMesCorteAuto] = useState('ANUAL');
  const [autoData, setAutoData] = useState<EstadisticaMensual | null>(null);
  const [autoSection, setAutoSection] = useState<'generales' | 'delitos' | 'tipos' | 'jueces'>('generales');

  const flashSaved = () => {
    setSaveBadge('Guardado');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => setSaveBadge(''), 1800);
  };

  const loadPlantilla = useCallback(
    async (targetYear: number) => {
      setLoadingPlantilla(true);
      const [list, detail] = await Promise.all([
        window.api.plantilla.list(),
        window.api.plantilla.getByYear(targetYear),
      ]);
      setPlantillasList(list);
      setPlantillaData(detail);
      if (detail) {
        setMesCortePlantilla(detail.plantilla.mes_corte || MESES_CORTE[new Date().getMonth()] || 'ENERO');
        setActiveApartadoId((prev) =>
          detail.apartados.some((a) => a.id === prev) ? prev : detail.apartados[0]?.id || 0
        );
      } else {
        setActiveApartadoId(0);
      }
      setLoadingPlantilla(false);
    },
    []
  );

  useEffect(() => {
    loadPlantilla(anio);
  }, [anio, loadPlantilla]);

  useEffect(() => {
    if (viewMode === 'automatico') {
      window.api.estadistica.get(anio, mesCorteAuto).then(setAutoData);
    }
  }, [viewMode, anio, mesCorteAuto]);

  useEffect(() => {
    setPage(1);
  }, [activeApartadoId, searchTerm, onlyNonZero]);

  const handleCellChange = (filaId: number, monthIndex: number, rawValue: string) => {
    const num = Math.max(0, Math.round(Number(rawValue) || 0));
    const key = MONTH_KEYS[monthIndex - 1];
    setPlantillaData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        filas: prev.filas.map((f) => (f.id === filaId ? { ...f, [key]: num } : f)),
      };
    });
    window.api.plantilla.updateCell(filaId, monthIndex, num).then(() => flashSaved());
  };

  const handleToggleModoTotal = async (row: PlantillaFila) => {
    const nextMode: 'SUM' | 'LAST' = row.modo_total === 'LAST' ? 'SUM' : 'LAST';
    setPlantillaData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        filas: prev.filas.map((f) => (f.id === row.id ? { ...f, modo_total: nextMode } : f)),
      };
    });
    await window.api.plantilla.updateRowMeta(row.id, { modo_total: nextMode });
    flashSaved();
  };

  const handleMesCorteChange = async (newMes: string) => {
    setMesCortePlantilla(newMes);
    if (plantillaData) {
      await window.api.plantilla.updateMesCorte(plantillaData.plantilla.id, newMes);
      flashSaved();
    }
  };

  const handleRenameApartado = async () => {
    if (!editingApartadoId || !editingApartadoName.trim()) {
      setEditingApartadoId(null);
      return;
    }
    const clean = editingApartadoName.trim();
    await window.api.plantilla.renameApartado(editingApartadoId, clean);
    setPlantillaData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        apartados: prev.apartados.map((a) => (a.id === editingApartadoId ? { ...a, nombre: clean } : a)),
      };
    });
    setEditingApartadoId(null);
    notify('success', 'Nombre del apartado actualizado.');
  };

  const handleAddRow = async () => {
    if (!plantillaData || !activeApartadoId || !newRowConcepto.trim()) return;
    const res = await window.api.plantilla.addRow(plantillaData.plantilla.id, activeApartadoId, newRowConcepto.trim());
    if (res.ok) {
      setNewRowConcepto('');
      setShowAddRow(false);
      await loadPlantilla(anio);
      notify('success', 'Concepto agregado al apartado.');
    }
  };

  const handleDeleteCustomRow = async (row: PlantillaFila) => {
    if (!window.confirm(`¿Eliminar la fila "${row.concepto}"?`)) return;
    await window.api.plantilla.deleteRow(row.id);
    await loadPlantilla(anio);
    notify('success', 'Fila eliminada.');
  };

  const handleCloneFromYear = async (sourceAnio: number) => {
    const res = await window.api.plantilla.cloneToYear(sourceAnio, anio, true);
    if (res.ok) {
      await loadPlantilla(anio);
      notify('success', `Plantilla copiada de ${sourceAnio} para iniciar ${anio} en ceros.`);
    } else {
      notify('error', res.error || 'No se pudo copiar la plantilla.');
    }
  };

  const handleDeletePlantilla = async () => {
    if (!plantillaData) return;
    if (!window.confirm(`¿Eliminar la plantilla guardada del año ${anio} y todos sus valores mensuales?`)) return;
    await window.api.plantilla.delete(plantillaData.plantilla.id);
    await loadPlantilla(anio);
    notify('success', `Plantilla del año ${anio} eliminada.`);
  };

  const handleExportPlantilla = async () => {
    const res = await window.api.plantilla.exportExcel(anio, mesCortePlantilla);
    if (res.canceled) return;
    if (res.ok) {
      notify('success', `Plantilla oficial llena guardada en ${res.filePath}`);
    } else {
      notify('error', res.error || 'No se pudo exportar la plantilla Excel.');
    }
  };

  const handleExportAuto = async () => {
    const res = await window.api.estadistica.exportPenalesOrales(anio, mesCorteAuto);
    if (res.ok) notify('success', `Estadística automática guardada en ${res.filePath}`);
  };

  // Filas del apartado activo
  const activeApartado = useMemo(
    () => plantillaData?.apartados.find((a) => a.id === activeApartadoId) || null,
    [plantillaData, activeApartadoId]
  );

  const apartadoAllRows = useMemo(
    () => (plantillaData ? plantillaData.filas.filter((f) => f.apartado_id === activeApartadoId) : []),
    [plantillaData, activeApartadoId]
  );

  const filteredApartadoRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return apartadoAllRows.filter((r) => {
      if (onlyNonZero && calcRowTotal(r) === 0) return false;
      if (!q) return true;
      return r.concepto.toLowerCase().includes(q) || (r.numero_item || '').toLowerCase().includes(q);
    });
  }, [apartadoAllRows, searchTerm, onlyNonZero]);

  const paginatedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredApartadoRows.slice(start, start + pageSize);
  }, [filteredApartadoRows, page]);

  // Totales por columna de TODO el apartado activo (no solo de la página visible)
  const columnTotals = useMemo(() => {
    const sums = Array(12).fill(0) as number[];
    let grandTotal = 0;
    for (const r of apartadoAllRows) {
      for (let i = 0; i < 12; i++) {
        sums[i] += Number(r[MONTH_KEYS[i]] || 0);
      }
      grandTotal += calcRowTotal(r);
    }
    return { sums, grandTotal };
  }, [apartadoAllRows]);

  // Totales por apartado para las etiquetas/pills
  const apartadoTotalsMap = useMemo(() => {
    const map = new Map<number, { count: number; total: number }>();
    if (!plantillaData) return map;
    for (const ap of plantillaData.apartados) {
      map.set(ap.id, { count: 0, total: 0 });
    }
    for (const f of plantillaData.filas) {
      const entry = map.get(f.apartado_id);
      if (entry) {
        entry.count++;
        entry.total += calcRowTotal(f);
      }
    }
    return map;
  }, [plantillaData]);

  const yearsWithTemplate = useMemo(() => new Set(plantillasList.map((p) => p.anio)), [plantillasList]);

  // Filas de modo referencia automática
  const autoRows =
    !autoData
      ? []
      : autoSection === 'generales'
        ? autoData.indicadoresGenerales.map((x) => ({ label: `${x.num}. ${x.concepto}`, meses: x.meses, total: x.total }))
        : autoSection === 'delitos'
          ? autoData.delitosPorMes.map((x) => ({ label: x.delito, meses: x.meses, total: x.total }))
          : autoSection === 'tipos'
            ? autoData.audienciasPorTipo.map((x) => ({ label: x.tipo, meses: x.meses, total: x.total }))
            : autoData.audienciasPorJuez.map((x) => ({ label: x.juez, meses: x.meses, total: x.total }));

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <BarChart3 className="h-6 w-6 text-brand-700" /> Estadística Oficial (6.- PENALES ORALES)
          </h1>
          <p className="text-sm text-slate-500">
            Importa tu plantilla oficial de Excel, captura mes por mes en cada apartado con totales automáticos y descárgala respetando el formato exacto.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewMode === 'plantilla' ? (
            <>
              <button onClick={() => setShowImportModal(true)} className="btn-secondary">
                <Upload className="h-4 w-4" />
                {plantillaData ? 'Subir / Cambiar Plantilla' : 'Subir Plantilla Excel (.xlsx)'}
              </button>
              {plantillaData && (
                <button onClick={handleExportPlantilla} className="btn-excel">
                  <FileSpreadsheet className="h-4 w-4" />
                  Descargar Plantilla Llena (.xlsx)
                </button>
              )}
            </>
          ) : (
            <button onClick={handleExportAuto} className="btn-excel">
              <FileSpreadsheet className="h-4 w-4" />
              Descargar Estadística Automática (.xlsx)
            </button>
          )}
        </div>
      </div>

      {/* Selector de modo + año + mes */}
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <label className="label-field">Año</label>
          <select className="input-field w-36 font-bold" value={anio} onChange={(e) => setAnio(Number(e.target.value))}>
            {getDynamicYearNumbers(2016).map((y) => (
              <option key={y} value={y}>
                {y} {yearsWithTemplate.has(y) ? '✓' : ''}
              </option>
            ))}
          </select>
        </div>

        {viewMode === 'plantilla' ? (
          <div>
            <label className="label-field">Mes de Corte (Celda {plantillaData?.plantilla.celda_mes || 'O3'})</label>
            <select
              className="input-field w-44"
              value={mesCortePlantilla}
              disabled={!plantillaData}
              onChange={(e) => handleMesCorteChange(e.target.value)}
            >
              {MESES_CORTE.map((m) => (
                <option key={m} value={m}>
                  {m} {anio}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div>
            <label className="label-field">Mes de Corte</label>
            <select className="input-field w-44" value={mesCorteAuto} onChange={(e) => setMesCorteAuto(e.target.value)}>
              {MESES_AUTO.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        )}

        {saveBadge && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 border border-emerald-200">
            <Check className="h-3.5 w-3.5" /> {saveBadge}
          </span>
        )}

        <div className="ml-auto flex rounded-xl bg-slate-100 p-1">
          <button
            onClick={() => setViewMode('plantilla')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              viewMode === 'plantilla' ? 'bg-brand-800 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Plantilla Oficial (Editable)
          </button>
          <button
            onClick={() => setViewMode('automatico')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              viewMode === 'automatico' ? 'bg-brand-800 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Referencia Automática
          </button>
        </div>
      </div>

      {/* ================== MODO 1: PLANTILLA OFICIAL EDITABLE ================== */}
      {viewMode === 'plantilla' && (
        <>
          {loadingPlantilla ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              Cargando plantilla del año {anio}...
            </div>
          ) : !plantillaData ? (
            <div className="rounded-3xl border-2 border-dashed border-slate-300 bg-white p-10 text-center shadow-xs">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
                <FileSpreadsheet className="h-8 w-8" />
              </div>
              <h2 className="text-xl font-bold text-slate-900">
                Aún no hay una plantilla cargada para el año {anio}
              </h2>
              <p className="mx-auto mt-2 max-w-xl text-sm text-slate-500">
                Sube el archivo oficial <strong>6.- PENALES ORALES.xlsx</strong> para visualizarlo, elegir desde qué fila empezar y separar sus apartados. Después podrás llenar los números mes por mes y descargar el Excel listo para enviar.
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button onClick={() => setShowImportModal(true)} className="btn-primary px-6 py-3 text-sm">
                  <Upload className="h-4 w-4" />
                  Subir Plantilla Excel (.xlsx) para {anio}
                </button>

                {plantillasList.length > 0 && (
                  <button
                    onClick={() => handleCloneFromYear(plantillasList[0].anio)}
                    className="btn-secondary px-5 py-3 text-sm"
                  >
                    <Copy className="h-4 w-4" />
                    Copiar estructura de {plantillasList[0].anio} (iniciar {anio} en ceros)
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Info de plantilla + Tabs de Apartados */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2 text-xs text-slate-600">
                    <Layers className="h-4 w-4 text-brand-700" />
                    <span>
                      Archivo base: <strong className="text-slate-900">{plantillaData.plantilla.archivo_nombre}</strong>{' '}
                      • Hoja: <strong>{plantillaData.plantilla.hoja_nombre}</strong> •{' '}
                      <strong>{plantillaData.apartados.length}</strong> apartados •{' '}
                      <strong>{plantillaData.filas.length}</strong> filas editables
                    </span>
                  </div>
                  <button
                    onClick={handleDeletePlantilla}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                    title="Eliminar plantilla de este año"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Quitar plantilla {anio}
                  </button>
                </div>

                {/* Pills de Apartados */}
                <div className="flex flex-wrap gap-2">
                  {plantillaData.apartados.map((ap) => {
                    const stats = apartadoTotalsMap.get(ap.id) || { count: 0, total: 0 };
                    const isActive = ap.id === activeApartadoId;
                    return (
                      <button
                        key={ap.id}
                        onClick={() => setActiveApartadoId(ap.id)}
                        className={`group flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                          isActive
                            ? 'border-brand-800 bg-brand-800 text-white shadow-xs'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-brand-300 hover:bg-white'
                        }`}
                      >
                        <span className="max-w-[260px] truncate">{ap.nombre}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            isActive ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {stats.total}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Barra del Apartado Activo */}
              {activeApartado && (
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
                    <div className="flex items-center gap-2 min-w-0">
                      {editingApartadoId === activeApartado.id ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            className="input-field w-72 text-sm font-bold"
                            value={editingApartadoName}
                            onChange={(e) => setEditingApartadoName(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleRenameApartado()}
                            autoFocus
                          />
                          <button onClick={handleRenameApartado} className="btn-primary py-1.5 text-xs">
                            Guardar
                          </button>
                          <button
                            onClick={() => setEditingApartadoId(null)}
                            className="btn-secondary py-1.5 text-xs"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <>
                          <h2 className="truncate text-sm font-extrabold text-slate-900">{activeApartado.nombre}</h2>
                          <button
                            onClick={() => {
                              setEditingApartadoId(activeApartado.id);
                              setEditingApartadoName(activeApartado.nombre);
                            }}
                            className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                            title="Renombrar este apartado"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-[11px] font-bold text-brand-800">
                            {apartadoAllRows.length} filas
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          className="input-field w-56 pl-9 py-1.5 text-xs"
                          placeholder="Buscar concepto..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                        />
                      </div>
                      <button
                        onClick={() => setOnlyNonZero((v) => !v)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                          onlyNonZero
                            ? 'border-brand-700 bg-brand-700 text-white'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <Filter className="h-3.5 w-3.5" />
                        Solo con datos (&gt;0)
                      </button>
                      <button
                        onClick={() => setShowAddRow((v) => !v)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                      >
                        <Plus className="h-3.5 w-3.5" /> Agregar fila
                      </button>
                    </div>
                  </div>

                  {showAddRow && (
                    <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-brand-50/50 px-4 py-3">
                      <input
                        type="text"
                        className="input-field flex-1 min-w-[260px] text-xs"
                        placeholder="Nombre del nuevo concepto..."
                        value={newRowConcepto}
                        onChange={(e) => setNewRowConcepto(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleAddRow()}
                      />
                      <button onClick={handleAddRow} className="btn-primary py-1.5 text-xs">
                        Agregar
                      </button>
                      <button onClick={() => setShowAddRow(false)} className="btn-secondary py-1.5 text-xs">
                        Cancelar
                      </button>
                    </div>
                  )}

                  {/* Tabla Mensual Editable */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-brand-900 text-white">
                        <tr>
                          <th className="w-12 px-2 py-3 text-center">Núm.</th>
                          <th className="min-w-[260px] px-3 py-3">CONCEPTO</th>
                          {MESES_SHORT.map((m) => (
                            <th key={m} className="w-[62px] px-1 py-3 text-center">
                              {m}
                            </th>
                          ))}
                          <th className="w-24 bg-brand-800 px-3 py-3 text-right font-extrabold">TOTAL</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {paginatedRows.length === 0 ? (
                          <tr>
                            <td colSpan={15} className="px-4 py-10 text-center text-slate-400">
                              No se encontraron conceptos con los filtros actuales.
                            </td>
                          </tr>
                        ) : (
                          paginatedRows.map((row) => {
                            const rowTotal = calcRowTotal(row);
                            return (
                              <tr key={row.id} className="hover:bg-slate-50/80">
                                <td className="px-2 py-2 text-center font-mono text-[11px] text-slate-400">
                                  {row.numero_item || '—'}
                                </td>
                                <td className="px-3 py-2">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-slate-800">{row.concepto}</span>
                                    {row.fila_excel === 0 && (
                                      <button
                                        onClick={() => handleDeleteCustomRow(row)}
                                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                        title="Eliminar fila agregada manualmente"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </button>
                                    )}
                                  </div>
                                </td>
                                {MONTH_KEYS.map((mk, idx) => {
                                  const val = Number(row[mk] || 0);
                                  return (
                                    <td key={mk} className="px-1 py-1.5 text-center">
                                      <input
                                        type="number"
                                        min={0}
                                        value={val === 0 ? '' : val}
                                        placeholder="0"
                                        onChange={(e) => handleCellChange(row.id, idx + 1, e.target.value)}
                                        onFocus={(e) => e.currentTarget.select()}
                                        className={`w-14 rounded-lg border px-1.5 py-1 text-right font-mono text-xs transition focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/25 ${
                                          val > 0
                                            ? 'border-brand-300 bg-brand-50/60 font-bold text-slate-900'
                                            : 'border-slate-200 bg-white text-slate-400'
                                        }`}
                                      />
                                    </td>
                                  );
                                })}
                                <td className="bg-slate-50 px-3 py-2 text-right">
                                  <div className="flex flex-col items-end">
                                    <span
                                      className={`font-mono text-sm font-extrabold ${
                                        rowTotal > 0 ? 'text-brand-800' : 'text-slate-400'
                                      }`}
                                    >
                                      {rowTotal}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleToggleModoTotal(row)}
                                      className="text-[10px] font-semibold text-slate-400 hover:text-brand-700"
                                      title={
                                        row.modo_total === 'LAST'
                                          ? 'Muestra el último mes con dato (ej. Núm. de Jueces). Clic para cambiar a Suma.'
                                          : 'Suma de Enero a Diciembre. Clic para cambiar a Último valor.'
                                      }
                                    >
                                      {row.modo_total === 'LAST' ? 'Último' : 'Suma'}
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>

                      {/* Pie de totales por columna (Enero..Diciembre + Gran Total del apartado completo) */}
                      <tfoot className="border-t-2 border-brand-800 bg-brand-50 font-extrabold text-brand-900">
                        <tr>
                          <td colSpan={2} className="px-3 py-3 text-right text-xs uppercase tracking-wide">
                            TOTAL DEL APARTADO ({apartadoAllRows.length} filas)
                          </td>
                          {columnTotals.sums.map((sum, idx) => (
                            <td key={idx} className="px-2 py-3 text-right font-mono text-xs">
                              {sum}
                            </td>
                          ))}
                          <td className="bg-brand-800 px-3 py-3 text-right font-mono text-sm text-white">
                            {columnTotals.grandTotal}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  <Pagination
                    totalItems={filteredApartadoRows.length}
                    page={page}
                    pageSize={pageSize}
                    onPageChange={setPage}
                    onPageSizeChange={(sz) => {
                      setPageSize(sz);
                      setPage(1);
                    }}
                  />
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* ================== MODO 2: REFERENCIA AUTOMÁTICA DEL SISTEMA ================== */}
      {viewMode === 'automatico' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <span className="text-xs font-semibold text-slate-500 mr-2">
              Conteo automático calculado de tus capturas en Libro de Gobierno y Audiencias ({anio}):
            </span>
            <div className="ml-auto flex flex-wrap gap-2">
              {[
                { id: 'generales', label: 'Indicadores Generales' },
                { id: 'delitos', label: 'Delitos por Mes' },
                { id: 'tipos', label: 'Audiencias por Tipo' },
                { id: 'jueces', label: 'Audiencias por Juez' },
              ].map((s) => (
                <button
                  key={s.id}
                  onClick={() => setAutoSection(s.id as typeof autoSection)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    autoSection === s.id ? 'bg-brand-800 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-brand-900 text-white">
                  <tr>
                    <th className="min-w-[280px] px-4 py-3">CONCEPTO</th>
                    {MESES_SHORT.map((m) => (
                      <th key={m} className="px-2 py-3 text-right">
                        {m}
                      </th>
                    ))}
                    <th className="bg-brand-800 px-3 py-3 text-right font-extrabold">TOTAL</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {autoRows.length === 0 ? (
                    <tr>
                      <td colSpan={14} className="px-4 py-10 text-center text-slate-400">
                        Sin datos registrados para el año {anio}.
                      </td>
                    </tr>
                  ) : (
                    autoRows.map((r, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-semibold text-slate-800">{r.label}</td>
                        {r.meses.map((v, mi) => (
                          <td
                            key={mi}
                            className={`px-2 py-2.5 text-right ${v > 0 ? 'font-semibold text-slate-900' : 'text-slate-300'}`}
                          >
                            {v}
                          </td>
                        ))}
                        <td className="bg-slate-50 px-3 py-2.5 text-right font-extrabold text-brand-800">{r.total}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal de importación visual de plantilla */}
      {showImportModal && (
        <ImportPlantillaModal
          defaultYear={anio}
          onClose={() => setShowImportModal(false)}
          onSaved={async (savedAnio, summary) => {
            setShowImportModal(false);
            setAnio(savedAnio);
            await loadPlantilla(savedAnio);
            notify(
              'success',
              `Plantilla ${savedAnio} importada: ${summary.apartadosCount} apartados y ${summary.filasCount} filas listas para capturar.`
            );
          }}
          notify={notify}
        />
      )}
    </div>
  );
};
