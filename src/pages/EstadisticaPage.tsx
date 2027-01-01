import React, { useEffect, useState } from 'react';
import { BarChart3, FileSpreadsheet } from 'lucide-react';
import { EstadisticaMensual } from '../types';
import { getDynamicYearNumbers } from '../utils/years';

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const MESES_FULL = ['ANUAL', 'ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];

export const EstadisticaPage: React.FC<{ notify: (type: 'success' | 'error', text: string) => void }> = ({ notify }) => {
  const [anio, setAnio] = useState(new Date().getFullYear());
  const [mesCorte, setMesCorte] = useState('ANUAL');
  const [data, setData] = useState<EstadisticaMensual | null>(null);
  const [section, setSection] = useState<'generales' | 'delitos' | 'tipos' | 'jueces'>('generales');

  useEffect(() => {
    window.api.estadistica.get(anio, mesCorte).then(setData);
  }, [anio, mesCorte]);

  const handleExport = async () => {
    const res = await window.api.estadistica.exportPenalesOrales(anio, mesCorte);
    if (res.ok) notify('success', `Estadística oficial (5 pestañas PENAL ORAL-1 a 5) guardada en ${res.filePath}`);
  };

  const rows =
    !data
      ? []
      : section === 'generales'
        ? data.indicadoresGenerales.map((x) => ({ label: `${x.num}. ${x.concepto}`, meses: x.meses, total: x.total }))
        : section === 'delitos'
          ? data.delitosPorMes.map((x) => ({ label: x.delito, meses: x.meses, total: x.total }))
          : section === 'tipos'
            ? data.audienciasPorTipo.map((x) => ({ label: x.tipo, meses: x.meses, total: x.total }))
            : data.audienciasPorJuez.map((x) => ({ label: x.juez, meses: x.meses, total: x.total }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <BarChart3 className="h-6 w-6 text-brand-700" /> Estadística Oficial (6.- PENALES ORALES)
          </h1>
          <p className="text-sm text-slate-500">
            Cálculo automático mensual a partir de todo lo capturado. Genera las 5 pestañas listas para enviar.
          </p>
        </div>
        <button onClick={handleExport} className="btn-excel">
          <FileSpreadsheet className="h-4 w-4" />
          Descargar 6.- PENALES ORALES.xlsx
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <label className="label-field">Año</label>
          <select className="input-field w-32" value={anio} onChange={(e) => setAnio(Number(e.target.value))}>
            {getDynamicYearNumbers(2016).map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label-field">Mes de Corte (Encabezado)</label>
          <select className="input-field w-44" value={mesCorte} onChange={(e) => setMesCorte(e.target.value)}>
            {MESES_FULL.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          {[
            { id: 'generales', label: 'Indicadores Generales' },
            { id: 'delitos', label: 'Delitos por Mes' },
            { id: 'tipos', label: 'Audiencias por Tipo' },
            { id: 'jueces', label: 'Audiencias por Juez' },
          ].map((s) => (
            <button
              key={s.id}
              onClick={() => setSection(s.id as typeof section)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                section === s.id ? 'bg-brand-800 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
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
                {MESES.map((m) => (
                  <th key={m} className="px-2 py-3 text-right">{m}</th>
                ))}
                <th className="bg-brand-800 px-3 py-3 text-right font-extrabold">TOTAL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr><td colSpan={14} className="px-4 py-10 text-center text-slate-400">Sin datos registrados para el año {anio}.</td></tr>
              ) : (
                rows.map((r, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-semibold text-slate-800">{r.label}</td>
                    {r.meses.map((v, mi) => (
                      <td key={mi} className={`px-2 py-2.5 text-right ${v > 0 ? 'font-semibold text-slate-900' : 'text-slate-300'}`}>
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
  );
};
