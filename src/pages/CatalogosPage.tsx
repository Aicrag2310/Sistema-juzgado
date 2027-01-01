import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownUp,
  Briefcase,
  Check,
  Gavel,
  MapPin,
  Pencil,
  Plus,
  Scale,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { CatalogItem } from '../types';

const CATALOG_TYPES = [
  { id: 'juez', label: 'Jueces', singular: 'Juez', desc: 'Jueces de control y tribunal', icon: Gavel, color: 'bg-blue-600' },
  { id: 'mp', label: 'Agentes del M.P.', singular: 'Agente del M.P.', desc: 'Ministerios públicos', icon: Users, color: 'bg-indigo-600' },
  { id: 'municipio', label: 'Municipios', singular: 'Municipio', desc: 'Jurisdicción Distrito XI', icon: MapPin, color: 'bg-emerald-600' },
  { id: 'delito', label: 'Delitos', singular: 'Delito', desc: 'Catálogo de delitos', icon: Scale, color: 'bg-rose-600' },
  { id: 'tipo_audiencia', label: 'Tipos de Audiencia', singular: 'Tipo de Audiencia', desc: 'Tipos de audiencia', icon: Briefcase, color: 'bg-amber-600' },
];

export const CatalogosPage: React.FC<{ notify: (type: 'success' | 'error', text: string) => void }> = ({ notify }) => {
  const [tipo, setTipo] = useState('juez');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'alpha' | 'uso'>('alpha');
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [totals, setTotals] = useState<Record<string, number>>({});
  const [nuevoValor, setNuevoValor] = useState('');

  // Edición en línea
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingVal, setEditingVal] = useState('');

  const load = async () => {
    const res = await window.api.catalogos.listWithStats(tipo, search);
    setItems(res.items);
    setTotals(res.totals);
  };

  useEffect(() => {
    setEditingId(null);
    load();
  }, [tipo]);

  useEffect(() => {
    const t = setTimeout(load, 160);
    return () => clearTimeout(t);
  }, [search]);

  const sortedItems = useMemo(() => {
    const copy = [...items];
    if (sortBy === 'uso') {
      copy.sort((a, b) => (b.uso ?? 0) - (a.uso ?? 0) || a.valor.localeCompare(b.valor));
    } else {
      copy.sort((a, b) => a.valor.localeCompare(b.valor));
    }
    return copy;
  }, [items, sortBy]);

  const activeMeta = CATALOG_TYPES.find((c) => c.id === tipo) || CATALOG_TYPES[0];

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevoValor.trim()) return;
    const res = await window.api.catalogos.add(tipo, nuevoValor);
    if (res.ok) {
      setNuevoValor('');
      notify('success', `${activeMeta.singular} agregado al catálogo.`);
      load();
    } else {
      notify('error', res.error || 'No se pudo agregar.');
    }
  };

  const handleSaveEdit = async (id: number) => {
    const res = await window.api.catalogos.update(id, editingVal);
    if (res.ok) {
      setEditingId(null);
      notify('success', 'Elemento actualizado.');
      load();
    } else {
      notify('error', res.error || 'No se pudo actualizar.');
    }
  };

  const handleRemove = async (item: CatalogItem) => {
    if (!window.confirm(`¿Quitar "${item.valor}" del catálogo de ${activeMeta.label}?`)) return;
    await window.api.catalogos.remove(item.id);
    notify('success', 'Elemento quitado del catálogo.');
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Catálogos y Directorio de Jueces</h1>
        <p className="text-sm text-slate-500">
          Busca, agrega o edita jueces, agentes del M.P., municipios, delitos y tipos de audiencia con conteo de uso real.
        </p>
      </div>

      {/* Tarjetas de selección de catálogo */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {CATALOG_TYPES.map((ct) => {
          const Icon = ct.icon;
          const active = tipo === ct.id;
          return (
            <button
              key={ct.id}
              onClick={() => {
                setTipo(ct.id);
                setSearch('');
              }}
              className={`flex flex-col items-start rounded-2xl border p-4 text-left transition ${
                active
                  ? 'border-brand-600 bg-brand-50 shadow-sm ring-1 ring-brand-600'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl text-white ${ct.color}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-extrabold text-slate-700">
                  {totals[ct.id] ?? 0}
                </span>
              </div>
              <p className="mt-3 text-sm font-bold text-slate-900">{ct.label}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">{ct.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Barra de búsqueda + Alta rápida + Orden */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:grid-cols-12">
        <div className="relative lg:col-span-5">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            className="input-field pl-10 pr-9"
            placeholder={`Buscar ${activeMeta.label.toLowerCase()} por nombre...`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
              title="Limpiar búsqueda"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <form onSubmit={handleAdd} className="flex gap-2 lg:col-span-5">
          <input
            type="text"
            className="input-field flex-1"
            placeholder={`Agregar nuevo ${activeMeta.singular.toLowerCase()}...`}
            value={nuevoValor}
            onChange={(e) => setNuevoValor(e.target.value)}
          />
          <button type="submit" className="btn-primary shrink-0">
            <Plus className="h-4 w-4" /> Agregar
          </button>
        </form>

        <div className="flex items-center justify-end lg:col-span-2">
          <button
            type="button"
            onClick={() => setSortBy((s) => (s === 'alpha' ? 'uso' : 'alpha'))}
            className="btn-secondary w-full justify-center text-xs"
            title="Cambiar orden"
          >
            <ArrowDownUp className="h-3.5 w-3.5 text-brand-700" />
            {sortBy === 'alpha' ? 'Orden: A–Z' : 'Orden: Uso'}
          </button>
        </div>
      </div>

      {/* Listado mejorado */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
            {activeMeta.label} — {sortedItems.length} {search ? 'coincidencia(s)' : 'registrados'}
          </p>
          <p className="text-[11px] text-slate-500">Haz clic en el lápiz para renombrar cualquier registro</p>
        </div>

        {sortedItems.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            {search
              ? `No se encontró ningún elemento en ${activeMeta.label} que coincida con "${search}".`
              : `No hay elementos en ${activeMeta.label}.`}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {sortedItems.map((item, idx) => {
              const isEditing = editingId === item.id;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-5 py-3 transition hover:bg-slate-50"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-500">
                      {idx + 1}
                    </span>

                    {isEditing ? (
                      <div className="flex flex-1 items-center gap-2">
                        <input
                          type="text"
                          className="input-field py-1.5"
                          value={editingVal}
                          onChange={(e) => setEditingVal(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveEdit(item.id);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          autoFocus
                        />
                        <button
                          onClick={() => handleSaveEdit(item.id)}
                          className="rounded-lg bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                          title="Guardar"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="rounded-lg bg-slate-200 p-1.5 text-slate-700 hover:bg-slate-300"
                          title="Cancelar"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <span className="truncate text-sm font-semibold text-slate-800">{item.valor}</span>
                    )}
                  </div>

                  {!isEditing && (
                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          (item.uso ?? 0) > 0
                            ? 'bg-brand-50 text-brand-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                        title="Cantidad de registros que usan este elemento"
                      >
                        {item.uso ?? 0} {(item.uso ?? 0) === 1 ? 'registro' : 'registros'}
                      </span>
                      <button
                        onClick={() => {
                          setEditingId(item.id);
                          setEditingVal(item.valor);
                        }}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-700"
                        title="Renombrar"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleRemove(item)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Quitar del catálogo"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
