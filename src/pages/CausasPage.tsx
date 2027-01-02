import React, { useEffect, useState } from 'react';
import { Eye, FileSpreadsheet, Pencil, Plus, Search, Trash2, Upload, UserPlus } from 'lucide-react';
import { CatalogItem, Causa, Parte } from '../types';
import { Modal } from '../components/Modal';
import { CatalogInput } from '../components/CatalogInput';
import { Pagination, usePagination } from '../components/Pagination';
import { ModuleExcelImportModal } from '../components/ModuleExcelImportModal';
import { getDynamicYearOptions } from '../utils/years';

interface CausasPageProps {
  onOpenExpediente: (causaId: number) => void;
  notify: (type: 'success' | 'error', text: string) => void;
}

const EMPTY_CAUSA = (): Causa => {
  const today = new Date().toISOString().slice(0, 10);
  return {
    numero_causa: '',
    anio: new Date().getFullYear(),
    carpeta_investigacion: '',
    fecha_ingreso: today,
    fecha_turno: today,
    municipio: 'COLOTLÁN',
    juez_turno: '',
    delito: '',
    fuero: 'COMÚN',
    fundamento_legal: '',
    num_delitos: 1,
    forma_inicio: 'SIN DETENIDO',
    control_detencion_legal: '',
    vinculado_proceso: '',
    fecha_vinculacion: '',
    juez_vinculacion: '',
    estado: 'EN TRÁMITE',
    forma_conclusion: '',
    fecha_conclusion: '',
    observaciones: '',
  };
};

const EMPTY_PARTE = (rol: 'IMPUTADO' | 'VICTIMA'): Parte => ({
  rol,
  nombre: '',
  apellido_paterno: '',
  apellido_materno: '',
  nombre_completo: '',
  apodos: '',
  sexo: '',
  grupo_indigena: 'MESTIZO',
  edad: '',
  menor_edad: 'NO',
  fecha_nacimiento: '',
  lugar_nacimiento: '',
  estado_civil: '',
  ocupacion: '',
  escolaridad: '',
  nacionalidad: 'MEXICANA',
  telefono: '',
  observaciones: '',
});

export const CausasPage: React.FC<CausasPageProps> = ({ onOpenExpediente, notify }) => {
  const [causas, setCausas] = useState<Causa[]>([]);
  const [search, setSearch] = useState('');
  const [anioFilter, setAnioFilter] = useState<string>('TODOS');
  const [estadoFilter, setEstadoFilter] = useState('TODOS');
  const [delitoFilter, setDelitoFilter] = useState('');
  const [delitosDisponibles, setDelitosDisponibles] = useState<string[]>([]);
  const [catalogos, setCatalogos] = useState<CatalogItem[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [formCausa, setFormCausa] = useState<Causa>(EMPTY_CAUSA());
  const [formPartes, setFormPartes] = useState<Parte[]>([EMPTY_PARTE('IMPUTADO'), EMPTY_PARTE('VICTIMA')]);
  const [saving, setSaving] = useState(false);
  const [duplicateAlert, setDuplicateAlert] = useState<{
    id: number;
    numero_causa: string;
    delito: string;
    fecha_ingreso: string;
  } | null>(null);

  useEffect(() => {
    if (!modalOpen || !formCausa.numero_causa.trim()) {
      setDuplicateAlert(null);
      return;
    }
    const t = setTimeout(async () => {
      const res = await window.api.causas.checkDuplicate(formCausa.numero_causa, formCausa.id);
      setDuplicateAlert(res.exists && res.causa ? res.causa : null);
    }, 220);
    return () => clearTimeout(t);
  }, [modalOpen, formCausa.numero_causa, formCausa.id]);

  const [importOpen, setImportOpen] = useState(false);

  const loadData = async () => {
    const [list, cats, delOpts] = await Promise.all([
      window.api.causas.list({
        anio: anioFilter === 'TODOS' ? null : Number(anioFilter),
        search,
        estado: estadoFilter,
        delito: delitoFilter,
      }),
      window.api.catalogos.list(),
      window.api.causas.delitosOptions(),
    ]);
    setCausas(list);
    setCatalogos(cats);
    setDelitosDisponibles(delOpts);
  };

  useEffect(() => {
    loadData();
  }, [anioFilter, estadoFilter]);

  useEffect(() => {
    const t = setTimeout(loadData, 200);
    return () => clearTimeout(t);
  }, [search, delitoFilter]);

  const catOptions = (tipo: string) => catalogos.filter((c) => c.tipo === tipo).map((c) => c.valor);

  const openNew = () => {
    setFormCausa(EMPTY_CAUSA());
    setFormPartes([EMPTY_PARTE('IMPUTADO'), EMPTY_PARTE('VICTIMA')]);
    setModalOpen(true);
  };

  const openEdit = async (id: number) => {
    const detail = await window.api.causas.get(id);
    if (!detail) return;
    setFormCausa(detail.causa);
    setFormPartes(detail.partes.length ? detail.partes : [EMPTY_PARTE('IMPUTADO'), EMPTY_PARTE('VICTIMA')]);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await window.api.causas.save({ causa: formCausa, partes: formPartes });
      if (res.ok) {
        notify('success', `Causa ${formCausa.numero_causa} guardada correctamente.`);
        setModalOpen(false);
        loadData();
      } else {
        notify('error', res.error || 'No se pudo guardar la causa.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (c: Causa) => {
    if (!c.id) return;
    if (!window.confirm(`¿Eliminar la Causa Penal ${c.numero_causa}? Esta acción no se puede deshacer.`)) return;
    await window.api.causas.remove(c.id);
    notify('success', `Causa ${c.numero_causa} eliminada.`);
    loadData();
  };

  const handleExport = async () => {
    const res = await window.api.exportExcel.libroGobierno({
      anio: anioFilter === 'TODOS' ? null : Number(anioFilter),
      search,
      estado: estadoFilter,
      delito: delitoFilter,
    });
    if (res.ok) {
      notify('success', `Libro de Gobierno exportado (${res.count} causas).`);
    }
  };

  const handleExportCarpetasCasa = async () => {
    const res = await window.api.exportExcel.carpetasCasa({
      anio: anioFilter === 'TODOS' ? null : Number(anioFilter),
      search,
      estado: estadoFilter,
      delito: delitoFilter,
    });
    if (res.ok) {
      notify('success', `Sábana Carpetas Casa exportada (${res.count} causas).`);
    }
  };

  const updateParte = (idx: number, field: keyof Parte, value: string) => {
    setFormPartes((prev) => prev.map((p, i) => (i === idx ? { ...p, [field]: value } : p)));
  };

  const years = getDynamicYearOptions(2016, true);
  const { page, setPage, pageSize, setPageSize, totalItems, paginatedItems } = usePagination(
    causas,
    25,
    `${anioFilter}|${estadoFilter}|${delitoFilter}|${search}`
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Libro de Gobierno — Causas Penales</h1>
          <p className="text-sm text-slate-500">
            Registro maestro de causas, imputados y víctimas. Una sola captura alimenta todos los módulos.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setImportOpen(true)} className="btn-secondary">
            <Upload className="h-4 w-4 text-brand-700" />
            Importar Excel
          </button>
          <button onClick={handleExport} className="btn-excel">
            <FileSpreadsheet className="h-4 w-4" />
            Libro de Gobierno (.xlsx)
          </button>
          <button onClick={handleExportCarpetasCasa} className="btn-secondary">
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
            Carpetas Casa (.xlsx)
          </button>
          <button onClick={openNew} className="btn-primary">
            <Plus className="h-4 w-4" />
            Nueva Causa Penal
          </button>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative min-w-[260px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            className="input-field pl-10"
            placeholder="Buscar por Causa, Carpeta de Inv., Imputado, Delito o Municipio..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="relative w-60">
          <input
            type="text"
            list="filtro-delitos-causas"
            className="input-field pr-8"
            placeholder="Filtrar por Delito..."
            value={delitoFilter}
            onChange={(e) => setDelitoFilter(e.target.value)}
          />
          <datalist id="filtro-delitos-causas">
            {delitosDisponibles.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
          {delitoFilter && (
            <button
              type="button"
              onClick={() => setDelitoFilter('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-700"
              title="Quitar filtro de delito"
            >
              ✕
            </button>
          )}
        </div>
        <select className="input-field w-36" value={anioFilter} onChange={(e) => setAnioFilter(e.target.value)}>
          {years.map((y) => (
            <option key={y} value={y}>
              {y === 'TODOS' ? 'Todos los años' : `Año ${y}`}
            </option>
          ))}
        </select>
        <select className="input-field w-44" value={estadoFilter} onChange={(e) => setEstadoFilter(e.target.value)}>
          <option value="TODOS">Todos los estados</option>
          <option value="EN TRÁMITE">EN TRÁMITE</option>
          <option value="SUSPENDIDA">SUSPENDIDA</option>
          <option value="SOBRESEÍDA">SOBRESEÍDA</option>
          <option value="SENTENCIADA">SENTENCIADA</option>
          <option value="CONCLUIDA">CONCLUIDA</option>
          <option value="SUSTRAÍDO">SUSTRAÍDO</option>
        </select>
        <span className="text-xs font-semibold text-slate-500">{causas.length} registros</span>
      </div>

      {/* Tabla */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Causa</th>
                <th className="px-4 py-3">C.I.</th>
                <th className="px-4 py-3">Ingreso</th>
                <th className="px-4 py-3">Municipio / Juez</th>
                <th className="px-4 py-3">Delito</th>
                <th className="px-4 py-3">Imputado(s)</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {causas.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                    No hay causas registradas con estos filtros. Haz clic en <strong>Nueva Causa Penal</strong> para comenzar.
                  </td>
                </tr>
              ) : (
                paginatedItems.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-brand-800">
                      <button onClick={() => c.id && onOpenExpediente(c.id)} className="hover:underline">
                        {c.numero_causa}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{c.carpeta_investigacion || '—'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{c.fecha_ingreso || '—'}</td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-semibold text-slate-800">{c.municipio || '—'}</p>
                      <p className="text-[11px] text-slate-500">{c.juez_turno || 'Sin juez'}</p>
                    </td>
                    <td className="max-w-[220px] truncate px-4 py-3 text-xs font-medium text-slate-800" title={c.delito}>
                      {c.delito || '—'}
                    </td>
                    <td className="max-w-[260px] px-4 py-3 text-xs text-slate-700" title={c.imputados}>
                      {c.imputados ? (
                        <div className="space-y-0.5">
                          {c.imputados.split(';').map((nm, i) => (
                            <p key={i} className="truncate font-medium">
                              {(c.num_imputados ?? 0) > 1 ? `${i + 1}. ` : ''}
                              {nm.trim()}
                            </p>
                          ))}
                        </div>
                      ) : (
                        '—'
                      )}
                      {(c.num_imputados ?? 0) > 1 && (
                        <span className="mt-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          {c.num_imputados} imputados
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-brand-800">
                        {c.estado}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => c.id && onOpenExpediente(c.id)}
                          className="rounded-lg p-1.5 text-brand-700 hover:bg-brand-50"
                          title="Ver Expediente Completo"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => c.id && openEdit(c.id)}
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                          title="Editar"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(c)}
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                          title="Eliminar"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          page={page}
          pageSize={pageSize}
          totalItems={totalItems}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </div>

      {/* Modal Alta/Edición de Causa */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={formCausa.id ? `Editar Causa ${formCausa.numero_causa}` : 'Nueva Causa Penal (Libro de Gobierno)'}
        subtitle="Captura los datos principales y las partes involucradas"
        size="xl"
      >
        <form onSubmit={handleSave} className="space-y-6">
          {duplicateAlert && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-900">
              <div>
                <p className="font-bold">
                  ¡Atención! La Causa Penal {duplicateAlert.numero_causa} ya existe en el sistema.
                </p>
                <p className="mt-0.5 text-rose-800">
                  Delito: {duplicateAlert.delito || 'Sin delito'} · Ingreso: {duplicateAlert.fecha_ingreso || '—'}. No se
                  pueden crear causas duplicadas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openEdit(duplicateAlert.id)}
                className="rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-800"
              >
                Abrir y editar la existente
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div>
              <label className="label-field">
                Causa Penal <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                className="input-field font-bold"
                placeholder="Ej. 03/2026"
                value={formCausa.numero_causa}
                onChange={(e) => setFormCausa({ ...formCausa, numero_causa: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="label-field">Carpeta de Investigación</label>
              <input
                type="text"
                className="input-field"
                placeholder="Ej. 40/2026"
                value={formCausa.carpeta_investigacion}
                onChange={(e) => setFormCausa({ ...formCausa, carpeta_investigacion: e.target.value })}
              />
            </div>
            <div>
              <label className="label-field">Fecha de Ingreso</label>
              <input
                type="date"
                className="input-field"
                value={formCausa.fecha_ingreso}
                onChange={(e) => setFormCausa({ ...formCausa, fecha_ingreso: e.target.value })}
              />
            </div>
            <div>
              <label className="label-field">Fecha de Turno</label>
              <input
                type="date"
                className="input-field"
                value={formCausa.fecha_turno}
                onChange={(e) => setFormCausa({ ...formCausa, fecha_turno: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <CatalogInput
              label="Municipio"
              value={formCausa.municipio}
              onChange={(v) => setFormCausa({ ...formCausa, municipio: v })}
              options={catOptions('municipio')}
              placeholder="Ej. COLOTLÁN"
            />
            <CatalogInput
              label="Juez en Turno"
              value={formCausa.juez_turno}
              onChange={(v) => setFormCausa({ ...formCausa, juez_turno: v })}
              options={catOptions('juez')}
              placeholder="Seleccionar o escribir juez"
            />
            <div>
              <label className="label-field">Forma de Inicio</label>
              <select
                className="input-field"
                value={formCausa.forma_inicio}
                onChange={(e) => setFormCausa({ ...formCausa, forma_inicio: e.target.value })}
              >
                <option value="SIN DETENIDO">SIN DETENIDO</option>
                <option value="CON DETENIDO">CON DETENIDO</option>
                <option value="POR INCOMPETENCIA">POR INCOMPETENCIA</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="md:col-span-2">
              <CatalogInput
                label="Delito"
                value={formCausa.delito}
                onChange={(v) => setFormCausa({ ...formCausa, delito: v })}
                options={delitosDisponibles}
                placeholder="Ej. LESIONES CALIFICADAS"
              />
            </div>
            <div>
              <label className="label-field">Estado Procesal</label>
              <select
                className="input-field"
                value={formCausa.estado}
                onChange={(e) => setFormCausa({ ...formCausa, estado: e.target.value })}
              >
                <option value="EN TRÁMITE">EN TRÁMITE</option>
                <option value="SUSPENDIDA">SUSPENDIDA</option>
                <option value="SOBRESEÍDA">SOBRESEÍDA</option>
                <option value="SENTENCIADA">SENTENCIADA</option>
                <option value="CONCLUIDA">CONCLUIDA</option>
                <option value="SUSTRAÍDO">SUSTRAÍDO</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div className="md:col-span-3">
              <label className="label-field">Fundamento Legal</label>
              <input
                type="text"
                className="input-field"
                placeholder="Ej. ARTÍCULO 206 Y 207 FRACCIÓN I..."
                value={formCausa.fundamento_legal}
                onChange={(e) => setFormCausa({ ...formCausa, fundamento_legal: e.target.value })}
              />
            </div>
            <div>
              <label className="label-field">No. de Delitos</label>
              <input
                type="number"
                min={1}
                className="input-field"
                value={formCausa.num_delitos}
                onChange={(e) => setFormCausa({ ...formCausa, num_delitos: Number(e.target.value) })}
              />
            </div>
          </div>

          {/* Partes: Imputados y Víctimas */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-slate-800">Imputados y Víctimas / Ofendidos</h3>
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                  {formPartes.filter((p) => p.rol === 'IMPUTADO').length} imputado(s)
                </span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                  {formPartes.filter((p) => p.rol === 'VICTIMA').length} víctima(s)
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setFormPartes([...formPartes, EMPTY_PARTE('IMPUTADO')])}
                  className="btn-secondary py-1 text-xs"
                >
                  <UserPlus className="h-3.5 w-3.5" /> + Imputado
                </button>
                <button
                  type="button"
                  onClick={() => setFormPartes([...formPartes, EMPTY_PARTE('VICTIMA')])}
                  className="btn-secondary py-1 text-xs"
                >
                  <UserPlus className="h-3.5 w-3.5" /> + Víctima
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {formPartes.map((p, idx) => {
                const sameRoleIdx = formPartes.slice(0, idx + 1).filter((x) => x.rol === p.rol).length;
                return (
                <div key={idx} className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        p.rol === 'IMPUTADO' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {p.rol} #{sameRoleIdx}
                    </span>
                    {formPartes.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setFormPartes(formPartes.filter((_, i) => i !== idx))}
                        className="text-xs font-semibold text-rose-600 hover:underline"
                      >
                        Quitar
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-6">
                    <div className="md:col-span-3">
                      <label className="label-field">Nombre Completo</label>
                      <input
                        type="text"
                        className="input-field"
                        placeholder="Nombre completo o iniciales si es menor"
                        value={p.nombre_completo}
                        onChange={(e) => updateParte(idx, 'nombre_completo', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="label-field">Sexo</label>
                      <select
                        className="input-field"
                        value={p.sexo}
                        onChange={(e) => updateParte(idx, 'sexo', e.target.value)}
                      >
                        <option value="">—</option>
                        <option value="H">H (Hombre)</option>
                        <option value="M">M (Mujer)</option>
                      </select>
                    </div>
                    <div>
                      <label className="label-field">Edad</label>
                      <input
                        type="text"
                        className="input-field"
                        placeholder="Ej. 32"
                        value={p.edad}
                        onChange={(e) => updateParte(idx, 'edad', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="label-field">Menor Edad</label>
                      <select
                        className="input-field"
                        value={p.menor_edad}
                        onChange={(e) => updateParte(idx, 'menor_edad', e.target.value)}
                      >
                        <option value="NO">NO</option>
                        <option value="SI">SÍ</option>
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <label className="label-field">Grupo Indígena</label>
                      <input
                        type="text"
                        className="input-field"
                        placeholder="MESTIZO / WIXARIKA"
                        value={p.grupo_indigena}
                        onChange={(e) => updateParte(idx, 'grupo_indigena', e.target.value)}
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="label-field">Escolaridad</label>
                      <input
                        type="text"
                        className="input-field"
                        value={p.escolaridad}
                        onChange={(e) => updateParte(idx, 'escolaridad', e.target.value)}
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="label-field">Teléfono / Apodo</label>
                      <input
                        type="text"
                        className="input-field"
                        value={p.telefono}
                        onChange={(e) => updateParte(idx, 'telefono', e.target.value)}
                      />
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          </div>

          <div>
            <label className="label-field">Observaciones</label>
            <textarea
              rows={2}
              className="input-field"
              value={formCausa.observaciones}
              onChange={(e) => setFormCausa({ ...formCausa, observaciones: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={saving || Boolean(duplicateAlert)} className="btn-primary">
              {saving ? 'Guardando...' : 'Guardar Causa Penal'}
            </button>
          </div>
        </form>
      </Modal>
      {importOpen && (
        <ModuleExcelImportModal
          modulo="causas"
          titulo="Libro de Gobierno (Causas Penales)"
          onClose={() => setImportOpen(false)}
          onImported={loadData}
          notify={notify}
        />
      )}
    </div>
  );
};
