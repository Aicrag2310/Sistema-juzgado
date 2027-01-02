import React, { useEffect, useState } from 'react';
import { BarChart3, FileSpreadsheet, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { Audiencia, CatalogItem, Causa } from '../types';
import { Modal } from '../components/Modal';
import { CatalogInput } from '../components/CatalogInput';
import { MultiPersonInput } from '../components/MultiPersonInput';
import { Pagination, usePagination } from '../components/Pagination';
import { ModuleExcelImportModal } from '../components/ModuleExcelImportModal';
import { getDynamicYearOptions } from '../utils/years';

interface AudienciasPageProps {
  onOpenExpediente: (causaId: number) => void;
  notify: (type: 'success' | 'error', text: string) => void;
}

const EMPTY_AUD = (): Audiencia => ({
  causa_id: null,
  numero_causa: '',
  carpeta_investigacion: '',
  anio: new Date().getFullYear(),
  fecha: new Date().toISOString().slice(0, 10),
  hora_programada: '10:00',
  tipo_audiencia: '',
  delito: '',
  fundamento_legal: '',
  juez: '',
  situacion: '',
  hora_inicio: '',
  hora_fin: '',
  imputado_nombre: '',
  imputado_sexo: '',
  victima_nombre: '',
  victima_sexo: '',
  asesor_juridico: '',
  defensor_privado: '',
  defensor_publico: '',
  agente_mp: '',
  municipio: 'COLOTLÁN',
  es_en_linea: 0,
  es_diferida: 0,
  es_indigena: 0,
  observaciones: '',
});

export const AudienciasPage: React.FC<AudienciasPageProps> = ({ onOpenExpediente, notify }) => {
  const [audiencias, setAudiencias] = useState<Audiencia[]>([]);
  const [resumen, setResumen] = useState<Array<{ juez: string; total: number; diferidas: number; en_linea: number }>>([]);
  const [causas, setCausas] = useState<Causa[]>([]);
  const [catalogos, setCatalogos] = useState<CatalogItem[]>([]);

  const [anioFilter, setAnioFilter] = useState<string>('TODOS');
  const [juezFilter, setJuezFilter] = useState('TODOS');
  const [search, setSearch] = useState('');
  const [showResumen, setShowResumen] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Audiencia>(EMPTY_AUD());
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    const anioNum = anioFilter === 'TODOS' ? null : Number(anioFilter);
    const [list, cats, cList, resJuez] = await Promise.all([
      window.api.audiencias.list({ anio: anioNum, search, juez: juezFilter }),
      window.api.catalogos.list(),
      window.api.causas.list({}),
      window.api.audiencias.resumenPorJuez(anioNum || new Date().getFullYear()),
    ]);
    setAudiencias(list);
    setCatalogos(cats);
    setCausas(cList);
    setResumen(resJuez);
  };

  useEffect(() => {
    loadData();
  }, [anioFilter, juezFilter]);

  useEffect(() => {
    const t = setTimeout(loadData, 200);
    return () => clearTimeout(t);
  }, [search]);

  const catOptions = (tipo: string) => catalogos.filter((c) => c.tipo === tipo).map((c) => c.valor);

  const handleSelectCausa = async (numeroCausa: string) => {
    setForm((prev) => ({ ...prev, numero_causa: numeroCausa }));
    const match = causas.find((c) => c.numero_causa.toLowerCase() === numeroCausa.trim().toLowerCase());
    if (match && match.id) {
      const detail = await window.api.causas.get(match.id);
      if (detail) {
        const imps = detail.partes.filter((p) => p.rol === 'IMPUTADO');
        const vics = detail.partes.filter((p) => p.rol === 'VICTIMA');
        setForm((prev) => ({
          ...prev,
          causa_id: match.id!,
          numero_causa: match.numero_causa,
          carpeta_investigacion: match.carpeta_investigacion || prev.carpeta_investigacion,
          delito: match.delito || prev.delito,
          fundamento_legal: match.fundamento_legal || prev.fundamento_legal,
          juez: match.juez_turno || prev.juez,
          municipio: match.municipio || prev.municipio,
          imputado_nombre: imps.map((p) => p.nombre_completo).join('; ') || prev.imputado_nombre,
          imputado_sexo: imps[0]?.sexo || prev.imputado_sexo,
          victima_nombre: vics.map((p) => p.nombre_completo).join('; ') || prev.victima_nombre,
          victima_sexo: vics[0]?.sexo || prev.victima_sexo,
        }));
      }
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await window.api.audiencias.save(form);
      if (res.ok) {
        notify('success', 'Audiencia guardada correctamente.');
        setModalOpen(false);
        loadData();
      } else {
        notify('error', res.error || 'Error al guardar la audiencia.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (a: Audiencia) => {
    if (!a.id) return;
    if (!window.confirm(`¿Eliminar la audiencia de la causa ${a.numero_causa} del ${a.fecha}?`)) return;
    await window.api.audiencias.remove(a.id);
    notify('success', 'Audiencia eliminada.');
    loadData();
  };

  const handleExport = async () => {
    const res = await window.api.exportExcel.audiencias({
      anio: anioFilter === 'TODOS' ? null : Number(anioFilter),
      search,
      juez: juezFilter,
    });
    if (res.ok) {
      notify('success', `Excel de Audiencias guardado con resumen por Juez y Tipo (${res.count} filas).`);
    }
  };

  const [importOpen, setImportOpen] = useState(false);

  const years = getDynamicYearOptions(2019, true);
  const { page, setPage, pageSize, setPageSize, totalItems, paginatedItems } = usePagination(
    audiencias,
    25,
    `${anioFilter}|${juezFilter}|${search}`
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Registro de Audiencias</h1>
          <p className="text-sm text-slate-500">
            Al elegir una Causa registrada, los datos del delito, imputado, víctima y municipio se llenan solos.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setShowResumen(!showResumen)} className="btn-secondary">
            <BarChart3 className="h-4 w-4 text-brand-700" />
            {showResumen ? 'Ocultar Resumen por Juez' : 'Ver Resumen por Juez'}
          </button>
          <button onClick={() => setImportOpen(true)} className="btn-secondary">
            <Upload className="h-4 w-4 text-brand-700" />
            Importar Excel
          </button>
          <button onClick={handleExport} className="btn-excel">
            <FileSpreadsheet className="h-4 w-4" />
            Descargar Excel
          </button>
          <button
            onClick={() => {
              setForm(EMPTY_AUD());
              setModalOpen(true);
            }}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" />
            Nueva Audiencia
          </button>
        </div>
      </div>

      {showResumen && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-3 text-sm font-bold uppercase text-slate-600">
            Resumen Automático por Juez ({anioFilter === 'TODOS' ? new Date().getFullYear() : anioFilter})
          </h2>
          {resumen.length === 0 ? (
            <p className="text-sm text-slate-400">Sin audiencias registradas en este año.</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {resumen.map((r) => (
                <button
                  key={r.juez}
                  type="button"
                  onClick={() => setJuezFilter(r.juez === 'SIN ASIGNAR' ? 'TODOS' : r.juez)}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-left transition hover:border-brand-600"
                  title="Clic para filtrar audiencias de este juez"
                >
                  <p className="truncate text-xs font-bold text-slate-800">{r.juez}</p>
                  <p className="mt-1 text-2xl font-extrabold text-brand-800">{r.total}</p>
                  <p className="text-[11px] text-slate-500">
                    En línea: {r.en_linea} · Diferidas: {r.diferidas}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative min-w-[260px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            className="input-field pl-10"
            placeholder="Buscar por Causa, Tipo de Audiencia, Imputado, Víctima, Delito o Juez..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="input-field w-36" value={anioFilter} onChange={(e) => setAnioFilter(e.target.value)}>
          {years.map((y) => (
            <option key={y} value={y}>
              {y === 'TODOS' ? 'Todos los años' : `Año ${y}`}
            </option>
          ))}
        </select>
        <div className="relative w-64">
          <input
            type="text"
            list="filtro-jueces-list"
            className="input-field pr-8"
            placeholder="Buscar / filtrar por Juez..."
            value={juezFilter === 'TODOS' ? '' : juezFilter}
            onChange={(e) => setJuezFilter(e.target.value.trim() ? e.target.value : 'TODOS')}
          />
          <datalist id="filtro-jueces-list">
            {catOptions('juez').map((j) => (
              <option key={j} value={j} />
            ))}
          </datalist>
          {juezFilter !== 'TODOS' && (
            <button
              type="button"
              onClick={() => setJuezFilter('TODOS')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-700"
              title="Quitar filtro de juez"
            >
              ✕
            </button>
          )}
        </div>
        <span className="text-xs font-semibold text-slate-500">{audiencias.length} audiencias</span>
      </div>

      {/* Tabla */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Fecha / Hora</th>
                <th className="px-4 py-3">Causa</th>
                <th className="px-4 py-3">Tipo de Audiencia</th>
                <th className="px-4 py-3">Juez</th>
                <th className="px-4 py-3">Imputado</th>
                <th className="px-4 py-3">Etiquetas</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {audiencias.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    No hay audiencias registradas con estos filtros.
                  </td>
                </tr>
              ) : (
                paginatedItems.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-semibold text-slate-800">{a.fecha}</p>
                      <p className="text-xs text-slate-500">{a.hora_programada || '—'}</p>
                    </td>
                    <td className="px-4 py-3 font-bold text-brand-800">
                      {a.causa_id ? (
                        <button onClick={() => onOpenExpediente(a.causa_id!)} className="hover:underline">
                          {a.numero_causa}
                        </button>
                      ) : (
                        a.numero_causa
                      )}
                    </td>
                    <td className="max-w-[260px] px-4 py-3">
                      <p className="truncate font-semibold text-slate-900" title={a.tipo_audiencia}>
                        {a.tipo_audiencia}
                      </p>
                      <p className="truncate text-xs text-slate-500" title={a.delito}>
                        {a.delito || '—'}
                      </p>
                    </td>
                    <td className="max-w-[180px] truncate px-4 py-3 text-xs text-slate-700">{a.juez || '—'}</td>
                    <td className="max-w-[180px] truncate px-4 py-3 text-xs text-slate-700">
                      {a.imputado_nombre || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {Boolean(a.es_en_linea) && (
                          <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                            EN LÍNEA
                          </span>
                        )}
                        {Boolean(a.es_diferida) && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            DIFERIDA
                          </span>
                        )}
                        {Boolean(a.es_indigena) && (
                          <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-bold text-purple-800">
                            INDÍGENA
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1">
                        <button
                          onClick={() => {
                            setForm({ ...a });
                            setModalOpen(true);
                          }}
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                          title="Editar"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(a)}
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

      {/* Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? `Editar Audiencia — Causa ${form.numero_causa}` : 'Registrar Audiencia'}
        subtitle="Escribe o selecciona el número de causa para autocompletar sus datos del Libro de Gobierno"
        size="xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div>
              <label className="label-field">
                Causa Penal <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                list="causas-existentes"
                className="input-field font-bold"
                placeholder="Ej. 03/2026"
                value={form.numero_causa}
                onChange={(e) => handleSelectCausa(e.target.value)}
                required
              />
              <datalist id="causas-existentes">
                {causas.map((c) => (
                  <option key={c.id} value={c.numero_causa}>
                    {c.delito} — {c.imputados}
                  </option>
                ))}
              </datalist>
            </div>
            <div>
              <label className="label-field">Carpeta de Investigación</label>
              <input
                type="text"
                className="input-field"
                value={form.carpeta_investigacion}
                onChange={(e) => setForm({ ...form, carpeta_investigacion: e.target.value })}
              />
            </div>
            <div>
              <label className="label-field">
                Fecha <span className="text-rose-600">*</span>
              </label>
              <input
                type="date"
                className="input-field"
                value={form.fecha}
                onChange={(e) => setForm({ ...form, fecha: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="label-field">Hora Programada</label>
              <input
                type="time"
                className="input-field"
                value={form.hora_programada}
                onChange={(e) => setForm({ ...form, hora_programada: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <CatalogInput
              label="Tipo de Audiencia"
              value={form.tipo_audiencia}
              onChange={(v) => setForm({ ...form, tipo_audiencia: v })}
              options={catOptions('tipo_audiencia')}
              placeholder="Ej. FORMULACIÓN DE IMPUTACIÓN"
              required
            />
            <CatalogInput
              label="Juez"
              value={form.juez}
              onChange={(v) => setForm({ ...form, juez: v })}
              options={catOptions('juez')}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <CatalogInput
              label="Delito"
              value={form.delito}
              onChange={(v) => setForm({ ...form, delito: v })}
              options={catOptions('delito')}
            />
            <CatalogInput
              label="Municipio"
              value={form.municipio}
              onChange={(v) => setForm({ ...form, municipio: v })}
              options={catOptions('municipio')}
            />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label-field">Inicio Real</label>
                <input
                  type="time"
                  className="input-field"
                  value={form.hora_inicio}
                  onChange={(e) => setForm({ ...form, hora_inicio: e.target.value })}
                />
              </div>
              <div>
                <label className="label-field">Final Real</label>
                <input
                  type="time"
                  className="input-field"
                  value={form.hora_fin}
                  onChange={(e) => setForm({ ...form, hora_fin: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div>
            <label className="label-field">Situación / Resultado de la Audiencia</label>
            <textarea
              rows={2}
              className="input-field"
              placeholder="Ej. SE VINCULA A PROCESO, SE IMPONEN MEDIDAS CAUTELARES..."
              value={form.situacion}
              onChange={(e) => setForm({ ...form, situacion: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div className="md:col-span-3">
              <MultiPersonInput
                label="Imputado(s)"
                value={form.imputado_nombre}
                onChange={(v) => setForm({ ...form, imputado_nombre: v })}
                placeholder="Nombre completo del imputado"
                addButtonLabel="+ Imputado"
                badgeTone="amber"
              />
            </div>
            <div>
              <label className="label-field">Sexo Imp.</label>
              <select
                className="input-field"
                value={form.imputado_sexo}
                onChange={(e) => setForm({ ...form, imputado_sexo: e.target.value })}
              >
                <option value="">—</option>
                <option value="H">H</option>
                <option value="M">M</option>
              </select>
            </div>
            <div className="md:col-span-3">
              <MultiPersonInput
                label="Víctima(s) / Ofendido(s)"
                value={form.victima_nombre}
                onChange={(v) => setForm({ ...form, victima_nombre: v })}
                placeholder="Nombre completo de la víctima"
                addButtonLabel="+ Víctima"
                badgeTone="emerald"
              />
            </div>
            <div>
              <label className="label-field">Sexo Víc.</label>
              <select
                className="input-field"
                value={form.victima_sexo}
                onChange={(e) => setForm({ ...form, victima_sexo: e.target.value })}
              >
                <option value="">—</option>
                <option value="H">H</option>
                <option value="M">M</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <CatalogInput
              label="Agente del Ministerio Público"
              value={form.agente_mp}
              onChange={(v) => setForm({ ...form, agente_mp: v })}
              options={catOptions('mp')}
            />
            <div>
              <label className="label-field">Asesor Jurídico</label>
              <input
                type="text"
                className="input-field"
                value={form.asesor_juridico}
                onChange={(e) => setForm({ ...form, asesor_juridico: e.target.value })}
              />
            </div>
            <div>
              <label className="label-field">Defensor Privado</label>
              <input
                type="text"
                className="input-field"
                value={form.defensor_privado}
                onChange={(e) => setForm({ ...form, defensor_privado: e.target.value })}
              />
            </div>
            <div>
              <label className="label-field">Defensor Público</label>
              <input
                type="text"
                className="input-field"
                value={form.defensor_publico}
                onChange={(e) => setForm({ ...form, defensor_publico: e.target.value })}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 rounded-xl bg-slate-50 p-3">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(form.es_en_linea)}
                onChange={(e) => setForm({ ...form, es_en_linea: e.target.checked ? 1 : 0 })}
              />
              Audiencia en línea
            </label>
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(form.es_diferida)}
                onChange={(e) => setForm({ ...form, es_diferida: e.target.checked ? 1 : 0 })}
              />
              Diferida
            </label>
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(form.es_indigena)}
                onChange={(e) => setForm({ ...form, es_indigena: e.target.checked ? 1 : 0 })}
              />
              Comunidad indígena / intérprete
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Guardando...' : 'Guardar Audiencia'}
            </button>
          </div>
        </form>
      </Modal>
      {importOpen && (
        <ModuleExcelImportModal
          modulo="audiencias"
          titulo="Registro de Audiencias"
          onClose={() => setImportOpen(false)}
          onImported={loadData}
          notify={notify}
        />
      )}
    </div>
  );
};
