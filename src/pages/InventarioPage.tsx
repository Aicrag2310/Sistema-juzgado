import React, { useEffect, useState } from 'react';
import { FileSpreadsheet, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { Modal } from '../components/Modal';
import { Pagination, usePagination } from '../components/Pagination';
import { ModuleExcelImportModal } from '../components/ModuleExcelImportModal';

export const InventarioPage: React.FC<{ notify: (type: 'success' | 'error', text: string) => void }> = ({ notify }) => {
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [form, setForm] = useState<Record<string, unknown>>({});

  const loadData = async () => {
    setRows(await window.api.modulos.list('inventario', { search }));
  };

  useEffect(() => {
    const t = setTimeout(loadData, 180);
    return () => clearTimeout(t);
  }, [search]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await window.api.modulos.save('inventario', form);
    if (res.ok) {
      notify('success', 'Bien guardado en inventario.');
      setModalOpen(false);
      loadData();
    } else notify('error', res.error || 'Error al guardar.');
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('¿Eliminar este bien del inventario?')) return;
    await window.api.modulos.remove('inventario', id);
    notify('success', 'Bien eliminado.');
    loadData();
  };

  const handleExport = async () => {
    const res = await window.api.exportExcel.modulo('inventario', { search });
    if (res.ok) notify('success', `Excel de Inventario guardado (${res.count} bienes).`);
  };

  const { page, setPage, pageSize, setPageSize, totalItems, paginatedItems } = usePagination(rows, 25, search);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Inventario de Mobiliario y Equipo</h1>
          <p className="text-sm text-slate-500">Control de bienes muebles, códigos, resguardos y responsables del juzgado.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setImportOpen(true)} className="btn-secondary"><Upload className="h-4 w-4 text-brand-700" /> Importar Excel</button>
          <button onClick={handleExport} className="btn-excel"><FileSpreadsheet className="h-4 w-4" /> Descargar Excel</button>
          <button
            onClick={() => {
              setForm({ descripcion: '', codigo: '', num_serie: '', marca: '', modelo: '', estado_actual: 'BUENO', ubicacion: 'JUZGADO COLOTLÁN', resguardo_actual: '', consignado_a: '', responsable: '' });
              setModalOpen(true);
            }}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" /> Nuevo Bien
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input-field pl-10" placeholder="Buscar por descripción, código, serie, ubicación o responsable..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <span className="text-xs font-semibold text-slate-500">{rows.length} bienes</span>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Descripción</th>
                <th className="px-4 py-3">Código / Serie</th>
                <th className="px-4 py-3">Marca / Modelo</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Ubicación / Responsable</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-400">Sin bienes registrados.</td></tr>
              ) : (
                paginatedItems.map((r) => (
                  <tr key={Number(r.id)} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-800">{String(r.descripcion || '')}</td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-mono font-bold text-brand-800">{String(r.codigo || '—')}</p>
                      <p className="text-slate-500">{String(r.num_serie || '')}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">{String(r.marca || '—')} {String(r.modelo || '')}</td>
                    <td className="px-4 py-3 text-xs">{String(r.estado_actual || '—')}</td>
                    <td className="px-4 py-3 text-xs">
                      <p>{String(r.ubicacion || '—')}</p>
                      <p className="text-slate-500">{String(r.responsable || '')}</p>
                    </td>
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={form.id ? 'Editar Bien' : 'Nuevo Bien'} size="lg">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="md:col-span-2"><label className="label-field">Descripción *</label><input className="input-field" value={String(form.descripcion || '')} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} required /></div>
            <div><label className="label-field">Código</label><input className="input-field" value={String(form.codigo || '')} onChange={(e) => setForm({ ...form, codigo: e.target.value })} /></div>
            <div><label className="label-field">Número de Serie</label><input className="input-field" value={String(form.num_serie || '')} onChange={(e) => setForm({ ...form, num_serie: e.target.value })} /></div>
            <div><label className="label-field">Marca</label><input className="input-field" value={String(form.marca || '')} onChange={(e) => setForm({ ...form, marca: e.target.value })} /></div>
            <div><label className="label-field">Modelo</label><input className="input-field" value={String(form.modelo || '')} onChange={(e) => setForm({ ...form, modelo: e.target.value })} /></div>
            <div><label className="label-field">Estado Actual</label><input className="input-field" value={String(form.estado_actual || '')} onChange={(e) => setForm({ ...form, estado_actual: e.target.value })} /></div>
            <div><label className="label-field">Ubicación</label><input className="input-field" value={String(form.ubicacion || '')} onChange={(e) => setForm({ ...form, ubicacion: e.target.value })} /></div>
            <div><label className="label-field">Resguardo</label><input className="input-field" value={String(form.resguardo_actual || '')} onChange={(e) => setForm({ ...form, resguardo_actual: e.target.value })} /></div>
            <div><label className="label-field">Responsable</label><input className="input-field" value={String(form.responsable || '')} onChange={(e) => setForm({ ...form, responsable: e.target.value })} /></div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancelar</button>
            <button type="submit" className="btn-primary">Guardar</button>
          </div>
        </form>
      </Modal>
      {importOpen && (
        <ModuleExcelImportModal
          modulo="inventario"
          titulo="Inventario de Mobiliario y Equipo"
          onClose={() => setImportOpen(false)}
          onImported={loadData}
          notify={notify}
        />
      )}
    </div>
  );
};
