import React, { useEffect, useState } from 'react';
import { FileSpreadsheet, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { Amparo, Apelacion, CatalogItem, CierreInvestigacion, MedidaProteccionCateo } from '../types';
import { Modal } from '../components/Modal';
import { CatalogInput } from '../components/CatalogInput';
import { MultiPersonInput } from '../components/MultiPersonInput';
import { Pagination, usePagination } from '../components/Pagination';
import { ModuleExcelImportModal } from '../components/ModuleExcelImportModal';

type TabType = 'cierres' | 'apelaciones' | 'proteccion' | 'amparos';

interface SeguimientoPageProps {
  notify: (type: 'success' | 'error', text: string) => void;
}

function addMonths(dateIso: string, months: number): string {
  if (!dateIso || !months) return dateIso;
  const d = new Date(`${dateIso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return dateIso;
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

export const SeguimientoPage: React.FC<SeguimientoPageProps> = ({ notify }) => {
  const [tab, setTab] = useState<TabType>('cierres');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [catalogos, setCatalogos] = useState<CatalogItem[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Record<string, unknown>>({});

  const loadData = async () => {
    const [list, cats] = await Promise.all([
      window.api.seguimiento.list(tab, { search }),
      window.api.catalogos.list(),
    ]);
    setRows(list);
    setCatalogos(cats);
  };

  useEffect(() => {
    loadData();
  }, [tab]);

  useEffect(() => {
    const t = setTimeout(loadData, 200);
    return () => clearTimeout(t);
  }, [search]);

  const jueces = catalogos.filter((c) => c.tipo === 'juez').map((c) => c.valor);

  const openNew = () => {
    const today = new Date().toISOString().slice(0, 10);
    if (tab === 'cierres') {
      setForm({
        numero_causa: '',
        fecha: today,
        plazo_meses: 6,
        plazo_texto: '6 MESES',
        fecha_inicio: today,
        fecha_fenece: addMonths(today, 6),
        estatus: 'VIGENTE',
        observaciones: '',
      });
    } else if (tab === 'apelaciones') {
      setForm({ numero_causa: '', fecha: today, solicita: '', juez: '', motivo: '', estatus: 'EN TRÁMITE', observaciones: '' });
    } else if (tab === 'proteccion') {
      setForm({
        numero_causa: '',
        subtipo: 'MEDIDA_PROTECCION',
        fecha: today,
        articulo: '',
        imputado: '',
        victima: '',
        juez: '',
        situacion: 'OTORGADA',
        tipo_medida: '',
        duracion: '',
        protocolo: '',
        observaciones: '',
      });
    } else {
      setForm({
        numero_causa: '',
        fecha: today,
        tipo: 'AMPARO',
        numero_expediente: '',
        juez: '',
        motivo: '',
        estatus: 'EN TRÁMITE',
        observaciones: '',
      });
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await window.api.seguimiento.save(tab, form);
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
    await window.api.seguimiento.remove(tab, id);
    notify('success', 'Registro eliminado.');
    loadData();
  };

  const handleExport = async () => {
    const res = await window.api.exportExcel.seguimiento(tab);
    if (res.ok) notify('success', `Excel descargado (${res.count} registros).`);
  };

  const [importOpen, setImportOpen] = useState(false);

  const tabs: Array<{ id: TabType; label: string }> = [
    { id: 'cierres', label: 'Cierre de Investigación' },
    { id: 'apelaciones', label: 'Apelaciones' },
    { id: 'proteccion', label: 'Medidas de Protección y Cateos' },
    { id: 'amparos', label: 'Amparos y Exhortos' },
  ];

  const { page, setPage, pageSize, setPageSize, totalItems, paginatedItems } = usePagination(
    rows,
    25,
    `${tab}|${search}`
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Seguimiento de Audiencias y Plazos</h1>
          <p className="text-sm text-slate-500">
            Cierres de investigación (con cálculo automático de vencimiento), apelaciones, cateos, medidas de protección y amparos.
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

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === t.id ? 'bg-brand-800 text-white shadow-xs' : 'bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            className="input-field pl-10"
            placeholder="Buscar por causa, juez, motivo o observaciones..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <span className="text-xs font-semibold text-slate-500">{rows.length} registros</span>
      </div>

      {/* Tabla según pestaña */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
              {tab === 'cierres' && (
                <tr>
                  <th className="px-4 py-3">Causa</th>
                  <th className="px-4 py-3">Plazo</th>
                  <th className="px-4 py-3">Inicia</th>
                  <th className="px-4 py-3">Fenece</th>
                  <th className="px-4 py-3">Semáforo</th>
                  <th className="px-4 py-3">Estatus</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              )}
              {tab === 'apelaciones' && (
                <tr>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Causa</th>
                  <th className="px-4 py-3">Solicita</th>
                  <th className="px-4 py-3">Juez</th>
                  <th className="px-4 py-3">Motivo</th>
                  <th className="px-4 py-3">Estatus</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              )}
              {tab === 'proteccion' && (
                <tr>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Causa</th>
                  <th className="px-4 py-3">Imputado / Víctima</th>
                  <th className="px-4 py-3">Juez</th>
                  <th className="px-4 py-3">Situación</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              )}
              {tab === 'amparos' && (
                <tr>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Expediente</th>
                  <th className="px-4 py-3">Causa</th>
                  <th className="px-4 py-3">Juez</th>
                  <th className="px-4 py-3">Motivo</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              )}
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Sin registros en esta sección.
                  </td>
                </tr>
              ) : (
                paginatedItems.map((r) => {
                  const id = Number(r.id);
                  if (tab === 'cierres') {
                    const c = r as unknown as CierreInvestigacion;
                    const dias = Number(c.dias_restantes ?? 999);
                    return (
                      <tr key={id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-bold text-brand-800">{c.numero_causa}</td>
                        <td className="px-4 py-3 text-xs">{c.plazo_texto || `${c.plazo_meses} MESES`}</td>
                        <td className="px-4 py-3 text-xs">{c.fecha_inicio}</td>
                        <td className="px-4 py-3 text-xs font-bold">{c.fecha_fenece}</td>
                        <td className="px-4 py-3">
                          {c.estatus === 'VIGENTE' ? (
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                dias < 0
                                  ? 'bg-rose-100 text-rose-800'
                                  : dias <= 15
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {dias < 0 ? `Vencido (${Math.abs(dias)}d)` : `${dias} días`}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold">{c.estatus}</td>
                        <td className="px-4 py-3 text-right">
                          <button onClick={() => { setForm({ ...r }); setModalOpen(true); }} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"><Pencil className="h-4 w-4" /></button>
                          <button onClick={() => handleDelete(id)} className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button>
                        </td>
                      </tr>
                    );
                  }
                  if (tab === 'apelaciones') {
                    const ap = r as unknown as Apelacion;
                    return (
                      <tr key={id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 text-xs">{ap.fecha}</td>
                        <td className="px-4 py-3 font-bold text-brand-800">{ap.numero_causa}</td>
                        <td className="px-4 py-3 text-xs">{ap.solicita}</td>
                        <td className="px-4 py-3 text-xs">{ap.juez}</td>
                        <td className="max-w-[220px] truncate px-4 py-3 text-xs">{ap.motivo}</td>
                        <td className="px-4 py-3 text-xs font-semibold">{ap.estatus}</td>
                        <td className="px-4 py-3 text-right">
                          <button onClick={() => { setForm({ ...r }); setModalOpen(true); }} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"><Pencil className="h-4 w-4" /></button>
                          <button onClick={() => handleDelete(id)} className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button>
                        </td>
                      </tr>
                    );
                  }
                  if (tab === 'proteccion') {
                    const pr = r as unknown as MedidaProteccionCateo;
                    return (
                      <tr key={id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 text-xs font-bold">
                          {pr.subtipo === 'ORDEN_CATEO' ? 'ORDEN DE CATEO' : 'MEDIDA PROTECCIÓN'}
                        </td>
                        <td className="px-4 py-3 text-xs">{pr.fecha}</td>
                        <td className="px-4 py-3 font-bold text-brand-800">{pr.numero_causa}</td>
                        <td className="max-w-[220px] truncate px-4 py-3 text-xs">
                          {pr.imputado || '—'} / {pr.victima || '—'}
                        </td>
                        <td className="px-4 py-3 text-xs">{pr.juez}</td>
                        <td className="px-4 py-3 text-xs font-semibold">{pr.situacion}</td>
                        <td className="px-4 py-3 text-right">
                          <button onClick={() => { setForm({ ...r }); setModalOpen(true); }} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"><Pencil className="h-4 w-4" /></button>
                          <button onClick={() => handleDelete(id)} className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button>
                        </td>
                      </tr>
                    );
                  }
                  const am = r as unknown as Amparo;
                  return (
                    <tr key={id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 text-xs">{am.fecha}</td>
                      <td className="px-4 py-3 text-xs font-bold">{am.tipo}</td>
                      <td className="px-4 py-3 text-xs">{am.numero_expediente}</td>
                      <td className="px-4 py-3 font-bold text-brand-800">{am.numero_causa || '—'}</td>
                      <td className="px-4 py-3 text-xs">{am.juez}</td>
                      <td className="max-w-[220px] truncate px-4 py-3 text-xs">{am.motivo}</td>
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

      {/* Modal dinámico */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'Editar Registro' : 'Nuevo Registro'}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {tab === 'cierres' && (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="label-field">Causa Penal *</label>
                  <input
                    className="input-field font-bold"
                    value={String(form.numero_causa || '')}
                    onChange={(e) => setForm({ ...form, numero_causa: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="label-field">Plazo (meses)</label>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    className="input-field"
                    value={Number(form.plazo_meses || 0)}
                    onChange={(e) => {
                      const m = Number(e.target.value);
                      const ini = String(form.fecha_inicio || '');
                      setForm({
                        ...form,
                        plazo_meses: m,
                        plazo_texto: `${m} ${m === 1 ? 'MES' : 'MESES'}`,
                        fecha_fenece: addMonths(ini, m),
                      });
                    }}
                  />
                </div>
                <div>
                  <label className="label-field">Estatus</label>
                  <select
                    className="input-field"
                    value={String(form.estatus || 'VIGENTE')}
                    onChange={(e) => setForm({ ...form, estatus: e.target.value })}
                  >
                    <option value="VIGENTE">VIGENTE</option>
                    <option value="PRORROGADO">PRORROGADO</option>
                    <option value="CUMPLIDO">CUMPLIDO / CERRADO</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="label-field">Fecha de Inicio *</label>
                  <input
                    type="date"
                    className="input-field"
                    value={String(form.fecha_inicio || '')}
                    onChange={(e) => {
                      const ini = e.target.value;
                      const m = Number(form.plazo_meses || 0);
                      setForm({
                        ...form,
                        fecha: ini,
                        fecha_inicio: ini,
                        fecha_fenece: m ? addMonths(ini, m) : String(form.fecha_fenece || ''),
                      });
                    }}
                    required
                  />
                </div>
                <div>
                  <label className="label-field">Fecha que Fenece *</label>
                  <input
                    type="date"
                    className="input-field font-bold"
                    value={String(form.fecha_fenece || '')}
                    onChange={(e) => setForm({ ...form, fecha_fenece: e.target.value })}
                    required
                  />
                </div>
              </div>
            </>
          )}

          {tab === 'apelaciones' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="label-field">Causa Penal *</label>
                <input className="input-field font-bold" value={String(form.numero_causa || '')} onChange={(e) => setForm({ ...form, numero_causa: e.target.value })} required />
              </div>
              <div>
                <label className="label-field">Fecha *</label>
                <input type="date" className="input-field" value={String(form.fecha || '')} onChange={(e) => setForm({ ...form, fecha: e.target.value })} required />
              </div>
              <div>
                <label className="label-field">Quién Solicita</label>
                <input className="input-field" value={String(form.solicita || '')} onChange={(e) => setForm({ ...form, solicita: e.target.value })} />
              </div>
              <CatalogInput label="Juez" value={String(form.juez || '')} onChange={(v) => setForm({ ...form, juez: v })} options={jueces} />
              <div>
                <label className="label-field">Motivo</label>
                <input className="input-field" value={String(form.motivo || '')} onChange={(e) => setForm({ ...form, motivo: e.target.value })} />
              </div>
              <div>
                <label className="label-field">Estatus</label>
                <select className="input-field" value={String(form.estatus || 'EN TRÁMITE')} onChange={(e) => setForm({ ...form, estatus: e.target.value })}>
                  <option value="EN TRÁMITE">EN TRÁMITE</option>
                  <option value="CONFIRMADA">CONFIRMADA</option>
                  <option value="REVOCADA">REVOCADA</option>
                  <option value="MODIFICADA">MODIFICADA</option>
                </select>
              </div>
            </div>
          )}

          {tab === 'proteccion' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="label-field">Tipo</label>
                <select className="input-field" value={String(form.subtipo || 'MEDIDA_PROTECCION')} onChange={(e) => setForm({ ...form, subtipo: e.target.value })}>
                  <option value="MEDIDA_PROTECCION">MEDIDA DE PROTECCIÓN</option>
                  <option value="ORDEN_CATEO">ORDEN DE CATEO</option>
                </select>
              </div>
              <div>
                <label className="label-field">Fecha *</label>
                <input type="date" className="input-field" value={String(form.fecha || '')} onChange={(e) => setForm({ ...form, fecha: e.target.value })} required />
              </div>
              <div>
                <label className="label-field">Causa Penal *</label>
                <input className="input-field font-bold" value={String(form.numero_causa || '')} onChange={(e) => setForm({ ...form, numero_causa: e.target.value })} required />
              </div>
              <div>
                <label className="label-field">Situación</label>
                <select className="input-field" value={String(form.situacion || 'OTORGADA')} onChange={(e) => setForm({ ...form, situacion: e.target.value })}>
                  <option value="OTORGADA">OTORGADA / DECRETADA</option>
                  <option value="NEGADA">NEGADA</option>
                  <option value="RATIFICADA">RATIFICADA</option>
                </select>
              </div>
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
              <CatalogInput label="Juez" value={String(form.juez || '')} onChange={(v) => setForm({ ...form, juez: v })} options={jueces} />
              <div>
                <label className="label-field">Tipo de Medida / Duración</label>
                <input className="input-field" value={String(form.tipo_medida || '')} onChange={(e) => setForm({ ...form, tipo_medida: e.target.value })} />
              </div>
            </div>
          )}

          {tab === 'amparos' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="label-field">Tipo</label>
                <select className="input-field" value={String(form.tipo || 'AMPARO')} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
                  <option value="AMPARO">AMPARO</option>
                  <option value="EXHORTO">EXHORTO</option>
                  <option value="ACUERDO">ACUERDO</option>
                </select>
              </div>
              <div>
                <label className="label-field">Fecha *</label>
                <input type="date" className="input-field" value={String(form.fecha || '')} onChange={(e) => setForm({ ...form, fecha: e.target.value })} required />
              </div>
              <div>
                <label className="label-field">No. de Expediente / Amparo</label>
                <input className="input-field" value={String(form.numero_expediente || '')} onChange={(e) => setForm({ ...form, numero_expediente: e.target.value })} />
              </div>
              <div>
                <label className="label-field">Causa Penal Relacionada</label>
                <input className="input-field" value={String(form.numero_causa || '')} onChange={(e) => setForm({ ...form, numero_causa: e.target.value })} />
              </div>
              <CatalogInput label="Juez" value={String(form.juez || '')} onChange={(v) => setForm({ ...form, juez: v })} options={jueces} />
              <div>
                <label className="label-field">Motivo</label>
                <input className="input-field" value={String(form.motivo || '')} onChange={(e) => setForm({ ...form, motivo: e.target.value })} />
              </div>
            </div>
          )}

          <div>
            <label className="label-field">Observaciones</label>
            <textarea
              rows={2}
              className="input-field"
              value={String(form.observaciones || '')}
              onChange={(e) => setForm({ ...form, observaciones: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" className="btn-primary">
              Guardar
            </button>
          </div>
        </form>
      </Modal>
      {importOpen && (
        <ModuleExcelImportModal
          modulo={tab}
          titulo={tabs.find((t) => t.id === tab)?.label || 'Seguimiento'}
          onClose={() => setImportOpen(false)}
          onImported={loadData}
          notify={notify}
        />
      )}
    </div>
  );
};
