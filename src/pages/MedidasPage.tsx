import React, { useEffect, useState } from 'react';
import { FileSpreadsheet, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { CatalogItem, Causa } from '../types';
import { Modal } from '../components/Modal';
import { CatalogInput } from '../components/CatalogInput';
import { MultiPersonInput } from '../components/MultiPersonInput';
import { Pagination, usePagination } from '../components/Pagination';
import { ModuleExcelImportModal } from '../components/ModuleExcelImportModal';
import { getDynamicYearOptions } from '../utils/years';

type TabKey = 'medidas_cautelares' | 'prision_preventiva' | 'suspension_condicional';

const FRACCIONES_155: Array<{ code: string; desc: string }> = [
  { code: 'I', desc: 'Presentación periódica ante juez o autoridad' },
  { code: 'II', desc: 'Exhibición de garantía económica' },
  { code: 'III', desc: 'Embargo de bienes' },
  { code: 'IV', desc: 'Inmovilización de cuentas y valores' },
  { code: 'V', desc: 'Prohibición de salir sin autorización del país/localidad' },
  { code: 'VI', desc: 'Sometimiento al cuidado o vigilancia de persona/institución' },
  { code: 'VII', desc: 'Prohibición de concurrir a determinadas reuniones o lugares' },
  { code: 'VIII', desc: 'Prohibición de convivir, acercarse o comunicarse con personas' },
  { code: 'IX', desc: 'Separación inmediata del domicilio' },
  { code: 'X', desc: 'Suspensión temporal en el ejercicio del cargo' },
  { code: 'XI', desc: 'Suspensión temporal en el ejercicio de actividad profesional' },
  { code: 'XII', desc: 'Colocación de localizadores electrónicos' },
  { code: 'XIII', desc: 'Resguardo en su propio domicilio' },
  { code: 'XIV', desc: 'Prisión preventiva' },
];

const CONDICIONES_195: Array<{ code: string; desc: string }> = [
  { code: 'I', desc: 'Residir en un lugar determinado' },
  { code: 'II', desc: 'Frecuentar o dejar de frecuentar lugares o personas' },
  { code: 'III', desc: 'Abstenerse de consumir drogas o abusar de alcohol' },
  { code: 'IV', desc: 'Participar en programas de prevención/tratamiento adicciones' },
  { code: 'V', desc: 'Aprender profesión u oficio / capacitación' },
  { code: 'VI', desc: 'Prestar servicio social' },
  { code: 'VII', desc: 'Someterse a tratamiento médico o psicológico' },
  { code: 'VIII', desc: 'Tener un trabajo o empleo' },
  { code: 'IX', desc: 'Someterse a vigilancia determinada por el Juez' },
  { code: 'X', desc: 'No poseer ni portar armas' },
  { code: 'XI', desc: 'No conducir vehículos' },
  { code: 'XII', desc: 'Abstenerse de viajar al extranjero' },
  { code: 'XIII', desc: 'Cumplir deberes de deudor alimentario' },
  { code: 'XIV', desc: 'Cualquier otra condición fijada por el Juez' },
];

function addMonths(dateIso: string, months: number): string {
  if (!dateIso || !months) return '';
  const d = new Date(`${dateIso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

export const MedidasPage: React.FC<{ notify: (type: 'success' | 'error', text: string) => void }> = ({ notify }) => {
  const [tab, setTab] = useState<TabKey>('medidas_cautelares');
  const [search, setSearch] = useState('');
  const [anioFilter, setAnioFilter] = useState('TODOS');
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [causas, setCausas] = useState<Causa[]>([]);
  const [catalogos, setCatalogos] = useState<CatalogItem[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);

  const loadData = async () => {
    const [list, cats, cList] = await Promise.all([
      window.api.modulos.list(tab, { search, anio: anioFilter === 'TODOS' ? null : Number(anioFilter) }),
      window.api.catalogos.list(),
      window.api.causas.list({}),
    ]);
    setRows(list);
    setCatalogos(cats);
    setCausas(cList);
  };

  useEffect(() => {
    loadData();
  }, [tab, anioFilter]);

  useEffect(() => {
    const t = setTimeout(loadData, 200);
    return () => clearTimeout(t);
  }, [search]);

  const jueces = catalogos.filter((c) => c.tipo === 'juez').map((c) => c.valor);
  const delitos = catalogos.filter((c) => c.tipo === 'delito').map((c) => c.valor);

  const openNew = () => {
    const today = new Date().toISOString().slice(0, 10);
    setSelectedCodes([]);
    if (tab === 'medidas_cautelares') {
      setForm({
        numero_causa: '',
        carpeta_investigacion: '',
        fecha: today,
        imputado: '',
        juez: '',
        tiempo: 'POR LO QUE DURE EL PROCESO',
        fecha_inicio: today,
        fecha_fenece: '',
        situacion_actual: 'VIGENTE',
        observaciones: '',
      });
    } else if (tab === 'prision_preventiva') {
      setForm({
        numero_causa: '',
        carpeta_investigacion: '',
        fecha: today,
        imputado: '',
        delito: '',
        tipo_prision: 'OFICIOSA',
        tiempo: '1 AÑO',
        fecha_inicio: today,
        fecha_fenece: addMonths(today, 12),
        estatus: 'VIGENTE',
        observaciones: '',
      });
    } else {
      setForm({
        numero_causa: '',
        carpeta_investigacion: '',
        fecha: today,
        imputado: '',
        tiempo: '6 MESES',
        fecha_inicio: today,
        fecha_fenece: addMonths(today, 6),
        situacion: 'VIGENTE',
        observaciones: '',
      });
    }
    setModalOpen(true);
  };

  const openEdit = (r: Record<string, unknown>) => {
    setForm({ ...r });
    try {
      const raw = tab === 'medidas_cautelares' ? r.fracciones_json : r.condiciones_json;
      setSelectedCodes(raw ? JSON.parse(String(raw)) : []);
    } catch {
      setSelectedCodes([]);
    }
    setModalOpen(true);
  };

  const handleSelectCausa = (num: string) => {
    setForm((prev) => ({ ...prev, numero_causa: num }));
    const m = causas.find((c) => c.numero_causa.toLowerCase() === num.trim().toLowerCase());
    if (m) {
      setForm((prev) => ({
        ...prev,
        causa_id: m.id,
        numero_causa: m.numero_causa,
        carpeta_investigacion: m.carpeta_investigacion || prev.carpeta_investigacion,
        imputado: m.imputados || prev.imputado,
        juez: m.juez_turno || prev.juez,
        delito: m.delito || prev.delito,
      }));
    }
  };

  const toggleCode = (code: string) => {
    setSelectedCodes((prev) => (prev.includes(code) ? prev.filter((x) => x !== code) : [...prev, code]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload =
      tab === 'medidas_cautelares'
        ? { ...form, fracciones: selectedCodes }
        : tab === 'suspension_condicional'
          ? { ...form, condiciones: selectedCodes }
          : form;
    const res = await window.api.modulos.save(tab, payload);
    if (res.ok) {
      notify('success', 'Registro guardado correctamente.');
      setModalOpen(false);
      loadData();
    } else {
      notify('error', res.error || 'No se pudo guardar.');
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('¿Eliminar este registro?')) return;
    await window.api.modulos.remove(tab, id);
    notify('success', 'Registro eliminado.');
    loadData();
  };

  const handleExport = async () => {
    const res = await window.api.exportExcel.modulo(tab, {
      search,
      anio: anioFilter === 'TODOS' ? null : Number(anioFilter),
    });
    if (res.ok) notify('success', `Excel descargado (${res.count} registros).`);
  };

  const renderBadge = (dias: unknown, active: boolean) => {
    if (!active || dias === null || dias === undefined) return <span className="text-xs text-slate-400">—</span>;
    const d = Number(dias);
    return (
      <span
        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
          d < 0 ? 'bg-rose-100 text-rose-800' : d <= 15 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
        }`}
      >
        {d < 0 ? `Vencido (${Math.abs(d)}d)` : `${d} días`}
      </span>
    );
  };

  const years = getDynamicYearOptions(2019, true);
  const { page, setPage, pageSize, setPageSize, totalItems, paginatedItems } = usePagination(
    rows,
    25,
    `${tab}|${anioFilter}|${search}`
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Medidas Cautelares, Prisión y Suspensión Condicional</h1>
          <p className="text-sm text-slate-500">
            Control de fracciones Art. 155 / Art. 195 CNPP y alertas automáticas antes del vencimiento.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setImportOpen(true)} className="btn-secondary">
            <Upload className="h-4 w-4 text-brand-700" /> Importar Excel
          </button>
          <button onClick={handleExport} className="btn-excel">
            <FileSpreadsheet className="h-4 w-4" /> Descargar Excel
          </button>
          <button onClick={openNew} className="btn-primary">
            <Plus className="h-4 w-4" /> Nuevo Registro
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'medidas_cautelares', label: 'Medidas Cautelares (I–XIV)' },
          { id: 'prision_preventiva', label: 'Prisión Preventiva' },
          { id: 'suspension_condicional', label: 'Suspensión Condicional (I–XIV)' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as TabKey)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === t.id ? 'bg-brand-800 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className="input-field pl-10"
            placeholder="Buscar por Causa, Imputado, Delito o Juez..."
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
        <span className="text-xs font-semibold text-slate-500">{rows.length} registros</span>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Causa</th>
                <th className="px-4 py-3">Imputado</th>
                <th className="px-4 py-3">
                  {tab === 'prision_preventiva' ? 'Delito / Tipo' : tab === 'medidas_cautelares' ? 'Fracciones / Juez' : 'Condiciones'}
                </th>
                <th className="px-4 py-3">Plazo</th>
                <th className="px-4 py-3">Inicia / Fenece</th>
                <th className="px-4 py-3">Semáforo</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Sin registros en este módulo.
                  </td>
                </tr>
              ) : (
                paginatedItems.map((r) => {
                  const id = Number(r.id);
                  const statusStr = String(r.situacion_actual || r.estatus || r.situacion || 'VIGENTE');
                  let codes: string[] = [];
                  try {
                    const raw = tab === 'medidas_cautelares' ? r.fracciones_json : r.condiciones_json;
                    codes = raw ? JSON.parse(String(raw)) : [];
                  } catch {
                    codes = [];
                  }
                  return (
                    <tr key={id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-bold text-brand-800">{String(r.numero_causa || '')}</td>
                      <td className="max-w-[210px] truncate px-4 py-3 text-xs font-medium text-slate-800">
                        {String(r.imputado || '—')}
                      </td>
                      <td className="max-w-[240px] px-4 py-3 text-xs">
                        {tab === 'prision_preventiva' ? (
                          <>
                            <p className="truncate font-semibold text-slate-800">{String(r.delito || '—')}</p>
                            <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold">
                              {String(r.tipo_prision || '')}
                            </span>
                          </>
                        ) : (
                          <>
                            <p className="font-bold text-brand-700">{codes.length ? codes.join(', ') : '—'}</p>
                            {tab === 'medidas_cautelares' && <p className="truncate text-[11px] text-slate-500">{String(r.juez || '')}</p>}
                          </>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs">{String(r.tiempo || '—')}</td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        <p>{String(r.fecha_inicio || '—')}</p>
                        <p className="font-bold text-slate-800">{String(r.fecha_fenece || '—')}</p>
                      </td>
                      <td className="px-4 py-3">{renderBadge(r.dias_restantes, statusStr === 'VIGENTE')}</td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => openEdit(r)} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"><Pencil className="h-4 w-4" /></button>
                        <button onClick={() => handleDelete(id)} className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button>
                      </td>
                    </tr>
                  );
                })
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={form.id ? 'Editar Registro' : 'Nuevo Registro'} size="xl">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div>
              <label className="label-field">Causa Penal *</label>
              <input
                list="causas-med-list"
                className="input-field font-bold"
                value={String(form.numero_causa || '')}
                onChange={(e) => handleSelectCausa(e.target.value)}
                required
              />
              <datalist id="causas-med-list">
                {causas.map((c) => (
                  <option key={c.id} value={c.numero_causa}>{c.imputados}</option>
                ))}
              </datalist>
            </div>
            <div>
              <label className="label-field">Carpeta de Investigación</label>
              <input className="input-field" value={String(form.carpeta_investigacion || '')} onChange={(e) => setForm({ ...form, carpeta_investigacion: e.target.value })} />
            </div>
            <div>
              <label className="label-field">Fecha</label>
              <input type="date" className="input-field" value={String(form.fecha || '')} onChange={(e) => setForm({ ...form, fecha: e.target.value })} />
            </div>
            <div>
              <label className="label-field">Situación / Estatus</label>
              <select
                className="input-field"
                value={String(form.situacion_actual || form.estatus || form.situacion || 'VIGENTE')}
                onChange={(e) =>
                  setForm({
                    ...form,
                    situacion_actual: e.target.value,
                    estatus: e.target.value,
                    situacion: e.target.value,
                  })
                }
              >
                <option value="VIGENTE">VIGENTE</option>
                <option value="CUMPLIDA">CUMPLIDA</option>
                <option value="MODIFICADA">MODIFICADA</option>
                <option value="REVOCADA">REVOCADA</option>
                <option value="CONCLUIDA">CONCLUIDA</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <MultiPersonInput
              label="Imputado(s)"
              value={String(form.imputado || '')}
              onChange={(v) => setForm({ ...form, imputado: v })}
              placeholder="Nombre completo del imputado"
              addButtonLabel="+ Imputado"
              badgeTone="amber"
            />
            {tab === 'medidas_cautelares' && (
              <CatalogInput label="Juez" value={String(form.juez || '')} onChange={(v) => setForm({ ...form, juez: v })} options={jueces} />
            )}
            {tab === 'prision_preventiva' && (
              <CatalogInput label="Delito" value={String(form.delito || '')} onChange={(v) => setForm({ ...form, delito: v })} options={delitos} />
            )}
          </div>

          {tab === 'prision_preventiva' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="label-field">Tipo de Prisión</label>
                <select className="input-field" value={String(form.tipo_prision || 'OFICIOSA')} onChange={(e) => setForm({ ...form, tipo_prision: e.target.value })}>
                  <option value="OFICIOSA">OFICIOSA</option>
                  <option value="JUSTIFICADA">JUSTIFICADA</option>
                </select>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="label-field">Tiempo / Plazo</label>
              <input
                className="input-field"
                placeholder="Ej. 6 MESES, 1 AÑO"
                value={String(form.tiempo || '')}
                onChange={(e) => {
                  const txt = e.target.value;
                  const ini = String(form.fecha_inicio || '');
                  const mMatch = txt.match(/(\d+)\s*MES/i);
                  const yMatch = txt.match(/(\d+)\s*A[ÑN]O/i);
                  let fen = String(form.fecha_fenece || '');
                  if (ini && mMatch) fen = addMonths(ini, parseInt(mMatch[1], 10));
                  else if (ini && yMatch) fen = addMonths(ini, parseInt(yMatch[1], 10) * 12);
                  setForm({ ...form, tiempo: txt, fecha_fenece: fen });
                }}
              />
            </div>
            <div>
              <label className="label-field">Fecha Inicio</label>
              <input type="date" className="input-field" value={String(form.fecha_inicio || '')} onChange={(e) => setForm({ ...form, fecha_inicio: e.target.value })} />
            </div>
            <div>
              <label className="label-field">Fecha Fenece</label>
              <input type="date" className="input-field font-bold" value={String(form.fecha_fenece || '')} onChange={(e) => setForm({ ...form, fecha_fenece: e.target.value })} />
            </div>
          </div>

          {(tab === 'medidas_cautelares' || tab === 'suspension_condicional') && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="mb-2.5 text-xs font-bold uppercase text-slate-600">
                {tab === 'medidas_cautelares' ? 'Fracciones Art. 155 CNPP' : 'Condiciones Art. 195 CNPP'}
              </p>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {(tab === 'medidas_cautelares' ? FRACCIONES_155 : CONDICIONES_195).map((item) => (
                  <label
                    key={item.code}
                    className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2 text-xs transition ${
                      selectedCodes.includes(item.code) ? 'border-brand-600 bg-brand-50 font-semibold text-brand-900' : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={selectedCodes.includes(item.code)}
                      onChange={() => toggleCode(item.code)}
                    />
                    <span>
                      <strong>{item.code}.</strong> {item.desc}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="label-field">Observaciones</label>
            <textarea rows={2} className="input-field" value={String(form.observaciones || '')} onChange={(e) => setForm({ ...form, observaciones: e.target.value })} />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancelar</button>
            <button type="submit" className="btn-primary">Guardar</button>
          </div>
        </form>
      </Modal>
      {importOpen && (
        <ModuleExcelImportModal
          modulo={tab}
          titulo={
            tab === 'medidas_cautelares'
              ? 'Medidas Cautelares'
              : tab === 'prision_preventiva'
                ? 'Prisión Preventiva'
                : 'Suspensión Condicional del Proceso'
          }
          onClose={() => setImportOpen(false)}
          onImported={loadData}
          notify={notify}
        />
      )}
    </div>
  );
};
