import React, { useEffect, useState } from 'react';
import { FileSpreadsheet, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { CatalogItem, Causa } from '../types';
import { Modal } from '../components/Modal';
import { CatalogInput } from '../components/CatalogInput';
import { MultiPersonInput } from '../components/MultiPersonInput';
import { Pagination, usePagination } from '../components/Pagination';
import { ModuleExcelImportModal } from '../components/ModuleExcelImportModal';
import { getDynamicYearOptions } from '../utils/years';

type TabKey = 'ordenes_aprehension' | 'ordenes_comparecencia' | 'sobreseimientos' | 'sentencias';

export const ResolucionesPage: React.FC<{ notify: (type: 'success' | 'error', text: string) => void }> = ({ notify }) => {
  const [tab, setTab] = useState<TabKey>('ordenes_aprehension');
  const [search, setSearch] = useState('');
  const [anioFilter, setAnioFilter] = useState('TODOS');
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [importOpen, setImportOpen] = useState(false);
  const [causas, setCausas] = useState<Causa[]>([]);
  const [catalogos, setCatalogos] = useState<CatalogItem[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Record<string, unknown>>({});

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
    if (tab === 'ordenes_aprehension' || tab === 'ordenes_comparecencia') {
      setForm({
        numero_causa: '',
        fecha: today,
        nombre: '',
        delito: '',
        fecha_recepcion: today,
        hora_recepcion: '10:00',
        fecha_resolucion: today,
        hora_resolucion: '12:00',
        fuera_termino: '0',
        juez: '',
        sentido: 'OTORGADA',
        fecha_audiencia: '',
        hora_audiencia: '',
        resolucion_cumplimiento: '',
      });
    } else if (tab === 'sobreseimientos') {
      setForm({
        numero_causa: '',
        fecha: today,
        via: 'EN AUDIENCIA',
        tipo: 'TOTAL',
        juez: '',
        motivo: '',
        observaciones: '',
        actualizar_causa: true,
      });
    } else {
      setForm({
        numero_causa: '',
        carpeta_investigacion: '',
        fecha: today,
        delito: '',
        fundamento_legal: '',
        tipo_procedimiento: 'PROCEDIMIENTO ABREVIADO',
        juez: '',
        imputado: '',
        victima: '',
        resolucion: '',
        sentido: 'CONDENATORIA',
        protocolo: '',
        version_publica_elida: 'NO',
        lectura_facil: 'NO',
        observaciones: '',
        actualizar_causa: true,
      });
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
        nombre: m.imputados || prev.nombre,
        imputado: m.imputados || prev.imputado,
        victima: m.victimas || prev.victima,
        delito: m.delito || prev.delito,
        fundamento_legal: m.fundamento_legal || prev.fundamento_legal,
        juez: m.juez_turno || prev.juez,
      }));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await window.api.modulos.save(tab, form);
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

  const years = getDynamicYearOptions(2016, true);
  const { page, setPage, pageSize, setPageSize, totalItems, paginatedItems } = usePagination(
    rows,
    25,
    `${tab}|${anioFilter}|${search}`
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Órdenes, Sobreseimientos y Sentencias</h1>
          <p className="text-sm text-slate-500">
            Órdenes de aprehensión, comparecencia, sobreseimientos y sentencias (abreviado / juicio oral).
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
          { id: 'ordenes_aprehension', label: 'Órdenes de Aprehensión' },
          { id: 'ordenes_comparecencia', label: 'Órdenes de Comparecencia' },
          { id: 'sobreseimientos', label: 'Sobreseimiento' },
          { id: 'sentencias', label: 'Sentencias' },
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
            placeholder="Buscar por Causa, Nombre, Delito, Juez o Motivo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="input-field w-36" value={anioFilter} onChange={(e) => setAnioFilter(e.target.value)}>
          {years.map((y) => (
            <option key={y} value={y}>{y === 'TODOS' ? 'Todos los años' : `Año ${y}`}</option>
          ))}
        </select>
        <span className="text-xs font-semibold text-slate-500">{rows.length} registros</span>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
              {tab === 'ordenes_aprehension' || tab === 'ordenes_comparecencia' ? (
                <tr>
                  <th className="px-4 py-3">Causa</th>
                  <th className="px-4 py-3">Nombre / Delito</th>
                  <th className="px-4 py-3">Recepción</th>
                  <th className="px-4 py-3">Resolución</th>
                  <th className="px-4 py-3">Juez</th>
                  <th className="px-4 py-3">{tab === 'ordenes_aprehension' ? 'Sentido' : 'Audiencia'}</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              ) : tab === 'sobreseimientos' ? (
                <tr>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Causa</th>
                  <th className="px-4 py-3">Vía / Tipo</th>
                  <th className="px-4 py-3">Juez</th>
                  <th className="px-4 py-3">Motivo</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              ) : (
                <tr>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Causa</th>
                  <th className="px-4 py-3">Procedimiento</th>
                  <th className="px-4 py-3">Imputado / Delito</th>
                  <th className="px-4 py-3">Juez</th>
                  <th className="px-4 py-3">Sentido</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              )}
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">Sin registros.</td>
                </tr>
              ) : (
                paginatedItems.map((r) => {
                  const id = Number(r.id);
                  if (tab === 'ordenes_aprehension' || tab === 'ordenes_comparecencia') {
                    return (
                      <tr key={id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-bold text-brand-800">{String(r.numero_causa || '')}</td>
                        <td className="max-w-[240px] px-4 py-3 text-xs">
                          <p className="truncate font-semibold text-slate-800">{String(r.nombre || '—')}</p>
                          <p className="truncate text-slate-500">{String(r.delito || '—')}</p>
                        </td>
                        <td className="px-4 py-3 text-xs whitespace-nowrap">{String(r.fecha_recepcion || r.fecha || '—')} {String(r.hora_recepcion || '')}</td>
                        <td className="px-4 py-3 text-xs whitespace-nowrap">{String(r.fecha_resolucion || '—')} {String(r.hora_resolucion || '')}</td>
                        <td className="max-w-[180px] truncate px-4 py-3 text-xs">{String(r.juez || '—')}</td>
                        <td className="px-4 py-3 text-xs font-bold">
                          {tab === 'ordenes_aprehension' ? String(r.sentido || '—') : `${String(r.fecha_audiencia || '—')} ${String(r.hora_audiencia || '')}`}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button onClick={() => { setForm({ ...r }); setModalOpen(true); }} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"><Pencil className="h-4 w-4" /></button>
                          <button onClick={() => handleDelete(id)} className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button>
                        </td>
                      </tr>
                    );
                  }
                  if (tab === 'sobreseimientos') {
                    return (
                      <tr key={id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 text-xs">{String(r.fecha || '')}</td>
                        <td className="px-4 py-3 font-bold text-brand-800">{String(r.numero_causa || '')}</td>
                        <td className="px-4 py-3 text-xs">{String(r.via || '')} · <strong>{String(r.tipo || '')}</strong></td>
                        <td className="px-4 py-3 text-xs">{String(r.juez || '—')}</td>
                        <td className="max-w-[260px] truncate px-4 py-3 text-xs">{String(r.motivo || '—')}</td>
                        <td className="px-4 py-3 text-right">
                          <button onClick={() => { setForm({ ...r }); setModalOpen(true); }} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"><Pencil className="h-4 w-4" /></button>
                          <button onClick={() => handleDelete(id)} className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button>
                        </td>
                      </tr>
                    );
                  }
                  return (
                    <tr key={id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 text-xs">{String(r.fecha || '')}</td>
                      <td className="px-4 py-3 font-bold text-brand-800">{String(r.numero_causa || '')}</td>
                      <td className="px-4 py-3 text-xs font-semibold">{String(r.tipo_procedimiento || '')}</td>
                      <td className="max-w-[240px] px-4 py-3 text-xs">
                        <p className="truncate font-semibold text-slate-800">{String(r.imputado || '—')}</p>
                        <p className="truncate text-slate-500">{String(r.delito || '—')}</p>
                      </td>
                      <td className="max-w-[170px] truncate px-4 py-3 text-xs">{String(r.juez || '—')}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${String(r.sentido).includes('ABSOLUT') ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                          {String(r.sentido || '—')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => { setForm({ ...r }); setModalOpen(true); }} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"><Pencil className="h-4 w-4" /></button>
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
          <datalist id="causas-res-list">
            {causas.map((c) => (
              <option key={c.id} value={c.numero_causa}>{c.delito} — {c.imputados}</option>
            ))}
          </datalist>

          {(tab === 'ordenes_aprehension' || tab === 'ordenes_comparecencia') && (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="label-field">Causa Penal *</label>
                  <input list="causas-res-list" className="input-field font-bold" value={String(form.numero_causa || '')} onChange={(e) => handleSelectCausa(e.target.value)} required />
                </div>
                <MultiPersonInput
                  label="Nombre(s) / Imputado(s)"
                  value={String(form.nombre || '')}
                  onChange={(v) => setForm({ ...form, nombre: v })}
                  placeholder="Nombre del imputado"
                  addButtonLabel="+ Imputado"
                  badgeTone="amber"
                />
                <CatalogInput label="Delito" value={String(form.delito || '')} onChange={(v) => setForm({ ...form, delito: v })} options={delitos} />
              </div>
              <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
                <div><label className="label-field">F. Recepción</label><input type="date" className="input-field" value={String(form.fecha_recepcion || '')} onChange={(e) => setForm({ ...form, fecha_recepcion: e.target.value, fecha: e.target.value })} /></div>
                <div><label className="label-field">H. Recepción</label><input type="time" className="input-field" value={String(form.hora_recepcion || '')} onChange={(e) => setForm({ ...form, hora_recepcion: e.target.value })} /></div>
                <div><label className="label-field">F. Resolución</label><input type="date" className="input-field" value={String(form.fecha_resolucion || '')} onChange={(e) => setForm({ ...form, fecha_resolucion: e.target.value })} /></div>
                <div><label className="label-field">H. Resolución</label><input type="time" className="input-field" value={String(form.hora_resolucion || '')} onChange={(e) => setForm({ ...form, hora_resolucion: e.target.value })} /></div>
                <div><label className="label-field">Fuera Término</label><input className="input-field" value={String(form.fuera_termino || '0')} onChange={(e) => setForm({ ...form, fuera_termino: e.target.value })} /></div>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <CatalogInput label="Juez" value={String(form.juez || '')} onChange={(v) => setForm({ ...form, juez: v })} options={jueces} />
                {tab === 'ordenes_aprehension' ? (
                  <>
                    <div>
                      <label className="label-field">Sentido</label>
                      <select className="input-field" value={String(form.sentido || 'OTORGADA')} onChange={(e) => setForm({ ...form, sentido: e.target.value })}>
                        <option value="OTORGADA">OTORGADA</option>
                        <option value="NEGADA">NEGADA</option>
                        <option value="PENDIENTE">PENDIENTE</option>
                      </select>
                    </div>
                    <div>
                      <label className="label-field">Cumplimiento / Resolución</label>
                      <input className="input-field" value={String(form.resolucion_cumplimiento || '')} onChange={(e) => setForm({ ...form, resolucion_cumplimiento: e.target.value })} />
                    </div>
                  </>
                ) : (
                  <>
                    <div><label className="label-field">Fecha Audiencia</label><input type="date" className="input-field" value={String(form.fecha_audiencia || '')} onChange={(e) => setForm({ ...form, fecha_audiencia: e.target.value })} /></div>
                    <div><label className="label-field">Hora Audiencia</label><input type="time" className="input-field" value={String(form.hora_audiencia || '')} onChange={(e) => setForm({ ...form, hora_audiencia: e.target.value })} /></div>
                  </>
                )}
              </div>
            </>
          )}

          {tab === 'sobreseimientos' && (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                <div><label className="label-field">Causa Penal *</label><input list="causas-res-list" className="input-field font-bold" value={String(form.numero_causa || '')} onChange={(e) => handleSelectCausa(e.target.value)} required /></div>
                <div><label className="label-field">Fecha *</label><input type="date" className="input-field" value={String(form.fecha || '')} onChange={(e) => setForm({ ...form, fecha: e.target.value })} required /></div>
                <div>
                  <label className="label-field">Vía</label>
                  <select className="input-field" value={String(form.via || 'EN AUDIENCIA')} onChange={(e) => setForm({ ...form, via: e.target.value })}>
                    <option value="EN AUDIENCIA">EN AUDIENCIA</option>
                    <option value="POR ACUERDO">POR ACUERDO</option>
                  </select>
                </div>
                <div>
                  <label className="label-field">Tipo</label>
                  <select className="input-field" value={String(form.tipo || 'TOTAL')} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
                    <option value="TOTAL">TOTAL</option>
                    <option value="PARCIAL">PARCIAL</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <CatalogInput label="Juez" value={String(form.juez || '')} onChange={(v) => setForm({ ...form, juez: v })} options={jueces} />
                <div><label className="label-field">Motivo</label><input className="input-field" placeholder="Ej. CUMPLIÓ LA S.C.P., ACUERDO REPARATORIO..." value={String(form.motivo || '')} onChange={(e) => setForm({ ...form, motivo: e.target.value })} /></div>
              </div>
              {!form.id && (
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={Boolean(form.actualizar_causa)} onChange={(e) => setForm({ ...form, actualizar_causa: e.target.checked })} />
                  Actualizar automáticamente el estado de la Causa en Libro de Gobierno a <strong>SOBRESEÍDA</strong>
                </label>
              )}
            </>
          )}

          {tab === 'sentencias' && (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                <div><label className="label-field">Causa Penal *</label><input list="causas-res-list" className="input-field font-bold" value={String(form.numero_causa || '')} onChange={(e) => handleSelectCausa(e.target.value)} required /></div>
                <div><label className="label-field">C.I.</label><input className="input-field" value={String(form.carpeta_investigacion || '')} onChange={(e) => setForm({ ...form, carpeta_investigacion: e.target.value })} /></div>
                <div><label className="label-field">Fecha *</label><input type="date" className="input-field" value={String(form.fecha || '')} onChange={(e) => setForm({ ...form, fecha: e.target.value })} required /></div>
                <div>
                  <label className="label-field">Procedimiento</label>
                  <select className="input-field" value={String(form.tipo_procedimiento || 'PROCEDIMIENTO ABREVIADO')} onChange={(e) => setForm({ ...form, tipo_procedimiento: e.target.value })}>
                    <option value="PROCEDIMIENTO ABREVIADO">PROCEDIMIENTO ABREVIADO</option>
                    <option value="JUICIO ORAL">JUICIO ORAL</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <CatalogInput label="Delito" value={String(form.delito || '')} onChange={(v) => setForm({ ...form, delito: v })} options={delitos} />
                <CatalogInput label="Juez / Tribunal" value={String(form.juez || '')} onChange={(v) => setForm({ ...form, juez: v })} options={jueces} />
                <div>
                  <label className="label-field">Sentido</label>
                  <select className="input-field" value={String(form.sentido || 'CONDENATORIA')} onChange={(e) => setForm({ ...form, sentido: e.target.value })}>
                    <option value="CONDENATORIA">CONDENATORIA</option>
                    <option value="ABSOLUTORIA">ABSOLUTORIA</option>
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
                <MultiPersonInput
                  label="Víctima(s)"
                  value={String(form.victima || '')}
                  onChange={(v) => setForm({ ...form, victima: v })}
                  placeholder="Nombre completo de la víctima"
                  addButtonLabel="+ Víctima"
                  badgeTone="emerald"
                />
              </div>
              <div>
                <label className="label-field">Resolución / Pena Impuesta</label>
                <textarea rows={2} className="input-field" value={String(form.resolucion || '')} onChange={(e) => setForm({ ...form, resolucion: e.target.value })} />
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div><label className="label-field">Protocolo Aplicado</label><input className="input-field" value={String(form.protocolo || '')} onChange={(e) => setForm({ ...form, protocolo: e.target.value })} /></div>
                <div>
                  <label className="label-field">Versión Pública ELIDA</label>
                  <select className="input-field" value={String(form.version_publica_elida || 'NO')} onChange={(e) => setForm({ ...form, version_publica_elida: e.target.value })}>
                    <option value="NO">NO</option>
                    <option value="SI">SÍ</option>
                  </select>
                </div>
                <div>
                  <label className="label-field">Lenguaje Sencillo</label>
                  <select className="input-field" value={String(form.lectura_facil || 'NO')} onChange={(e) => setForm({ ...form, lectura_facil: e.target.value })}>
                    <option value="NO">NO</option>
                    <option value="SI">SÍ</option>
                  </select>
                </div>
              </div>
              {!form.id && (
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={Boolean(form.actualizar_causa)} onChange={(e) => setForm({ ...form, actualizar_causa: e.target.checked })} />
                  Actualizar automáticamente el estado de la Causa en Libro de Gobierno a <strong>SENTENCIADA</strong>
                </label>
              )}
            </>
          )}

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
            tab === 'ordenes_aprehension'
              ? 'Órdenes de Aprehensión'
              : tab === 'ordenes_comparecencia'
                ? 'Órdenes de Comparecencia'
                : tab === 'sobreseimientos'
                  ? 'Sobreseimientos'
                  : 'Sentencias'
          }
          onClose={() => setImportOpen(false)}
          onImported={loadData}
          notify={notify}
        />
      )}
    </div>
  );
};
