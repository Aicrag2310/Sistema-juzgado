import React, { useEffect, useState } from 'react';
import { FileSpreadsheet, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { Modal } from '../components/Modal';
import { Pagination, usePagination } from '../components/Pagination';
import { ModuleExcelImportModal } from '../components/ModuleExcelImportModal';
import { getDynamicYearOptions } from '../utils/years';

export const PromocionesPage: React.FC<{ notify: (type: 'success' | 'error', text: string) => void }> = ({ notify }) => {
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [search, setSearch] = useState('');
  const [anioFilter, setAnioFilter] = useState('TODOS');
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [form, setForm] = useState<Record<string, unknown>>({});

  const loadData = async () => {
    const list = await window.api.modulos.list('promociones', {
      search,
      anio: anioFilter === 'TODOS' ? null : Number(anioFilter),
    });
    setRows(list);
  };

  useEffect(() => {
    loadData();
  }, [anioFilter]);

  useEffect(() => {
    const t = setTimeout(loadData, 200);
    return () => clearTimeout(t);
  }, [search]);

  const openNew = () => {
    const now = new Date();
    setForm({
      tipo_expediente: 'CAUSA',
      numero_expediente: '',
      fecha: now.toISOString().slice(0, 10),
      hora_recepcion: now.toTimeString().slice(0, 5),
      promovente: '',
      observaciones: '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await window.api.modulos.save('promociones', form);
    if (res.ok) {
      notify('success', 'Promoción guardada.');
      setModalOpen(false);
      loadData();
    } else {
      notify('error', res.error || 'No se pudo guardar.');
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('¿Eliminar esta promoción?')) return;
    await window.api.modulos.remove('promociones', id);
    notify('success', 'Promoción eliminada.');
    loadData();
  };

  const handleExport = async () => {
    const res = await window.api.exportExcel.modulo('promociones', {
      search,
      anio: anioFilter === 'TODOS' ? null : Number(anioFilter),
    });
    if (res.ok) notify('success', `Excel de Promociones guardado (${res.count} filas).`);
  };

  const { page, setPage, pageSize, setPageSize, totalItems, paginatedItems } = usePagination(
    rows,
    25,
    `${anioFilter}|${search}`
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Promociones (Oficialía de Partes)</h1>
          <p className="text-sm text-slate-500">Registro y búsqueda instantánea de escritos, oficios y solicitudes recibidas.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setImportOpen(true)} className="btn-secondary"><Upload className="h-4 w-4 text-brand-700" /> Importar Excel</button>
          <button onClick={handleExport} className="btn-excel"><FileSpreadsheet className="h-4 w-4" /> Descargar Excel</button>
          <button onClick={openNew} className="btn-primary"><Plus className="h-4 w-4" /> Nueva Promoción</button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="relative min-w-[260px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input-field pl-10" placeholder="Buscar por expediente, número, promovente u observaciones..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input-field w-36" value={anioFilter} onChange={(e) => setAnioFilter(e.target.value)}>
          {getDynamicYearOptions(2020, true).map((y) => (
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
                <th className="px-4 py-3">Fecha / Hora</th>
                <th className="px-4 py-3">Tipo</th>
                <th className="px-4 py-3">Número</th>
                <th className="px-4 py-3">Promovente / Procedencia</th>
                <th className="px-4 py-3">Observaciones</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-400">Sin promociones registradas.</td></tr>
              ) : (
                paginatedItems.map((r) => (
                  <tr key={Number(r.id)} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-xs whitespace-nowrap">{String(r.fecha || '')} · {String(r.hora_recepcion || '')}</td>
                    <td className="px-4 py-3 text-xs font-bold">{String(r.tipo_expediente || '')}</td>
                    <td className="px-4 py-3 font-bold text-brand-800">{String(r.numero_expediente || '')}</td>
                    <td className="max-w-[260px] truncate px-4 py-3 text-xs">{String(r.promovente || '')}</td>
                    <td className="max-w-[260px] truncate px-4 py-3 text-xs text-slate-600">{String(r.observaciones || '')}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => { setForm({ ...r }); setModalOpen(true); }} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"><Pencil className="h-4 w-4" /></button>
                      <button onClick={() => handleDelete(Number(r.id))} className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button>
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={form.id ? 'Editar Promoción' : 'Nueva Promoción'} size="lg">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div>
              <label className="label-field">Expediente</label>
              <select className="input-field" value={String(form.tipo_expediente || 'CAUSA')} onChange={(e) => setForm({ ...form, tipo_expediente: e.target.value })}>
                <option value="CAUSA">CAUSA</option>
                <option value="AMPARO">AMPARO</option>
                <option value="EXHORTO">EXHORTO</option>
                <option value="C.I.">C.I.</option>
                <option value="OFICIO">OFICIO</option>
              </select>
            </div>
            <div><label className="label-field">Número *</label><input className="input-field font-bold" value={String(form.numero_expediente || '')} onChange={(e) => setForm({ ...form, numero_expediente: e.target.value })} required /></div>
            <div><label className="label-field">Fecha *</label><input type="date" className="input-field" value={String(form.fecha || '')} onChange={(e) => setForm({ ...form, fecha: e.target.value })} required /></div>
            <div><label className="label-field">Hora</label><input type="time" className="input-field" value={String(form.hora_recepcion || '')} onChange={(e) => setForm({ ...form, hora_recepcion: e.target.value })} /></div>
          </div>
          <div><label className="label-field">Promovente o Procedencia</label><input className="input-field" value={String(form.promovente || '')} onChange={(e) => setForm({ ...form, promovente: e.target.value })} /></div>
          <div><label className="label-field">Observaciones / Asunto</label><textarea rows={2} className="input-field" value={String(form.observaciones || '')} onChange={(e) => setForm({ ...form, observaciones: e.target.value })} /></div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancelar</button>
            <button type="submit" className="btn-primary">Guardar</button>
          </div>
        </form>
      </Modal>
      {importOpen && (
        <ModuleExcelImportModal
          modulo="promociones"
          titulo="Promociones (Oficialía de Partes)"
          onClose={() => setImportOpen(false)}
          onImported={loadData}
          notify={notify}
        />
      )}
    </div>
  );
};
