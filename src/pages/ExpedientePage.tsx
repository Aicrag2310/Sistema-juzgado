import React, { useEffect, useState } from 'react';
import { ArrowLeft, CalendarClock, Clock, FileSpreadsheet, Gavel, ShieldAlert, ShieldCheck, Users } from 'lucide-react';
import { Amparo, Apelacion, Audiencia, Causa, CierreInvestigacion, MedidaProteccionCateo, Parte } from '../types';

interface ExpedientePageProps {
  causaId: number;
  onBack: () => void;
  notify: (type: 'success' | 'error', text: string) => void;
}

export const ExpedientePage: React.FC<ExpedientePageProps> = ({ causaId, onBack, notify }) => {
  const [data, setData] = useState<{
    causa: Causa;
    partes: Parte[];
    audiencias: Audiencia[];
    cierres: CierreInvestigacion[];
    apelaciones: Apelacion[];
    proteccion: MedidaProteccionCateo[];
    amparos: Amparo[];
    medidas: Record<string, unknown>[];
    prision: Record<string, unknown>[];
    suspension: Record<string, unknown>[];
    ordenes: Record<string, unknown>[];
    sobreseimientos: Record<string, unknown>[];
    sentencias: Record<string, unknown>[];
    promociones: Record<string, unknown>[];
  } | null>(null);

  useEffect(() => {
    window.api.causas.expediente(causaId).then(setData);
  }, [causaId]);

  const handleExport = async () => {
    const res = await window.api.exportExcel.expediente(causaId);
    if (res.ok) notify('success', 'Expediente completo descargado en Excel.');
  };

  if (!data) return <p className="text-sm text-slate-500">Cargando expediente...</p>;

  const { causa, partes, audiencias, cierres, apelaciones, proteccion, amparos, medidas, prision, suspension, ordenes, sobreseimientos, sentencias, promociones } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="btn-secondary px-3 py-2">
            <ArrowLeft className="h-4 w-4" /> Volver
          </button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Expediente Causa {causa.numero_causa}</h1>
            <p className="text-sm text-slate-500">
              C.I.: {causa.carpeta_investigacion || '—'} · {causa.municipio || '—'} · Estado: <strong>{causa.estado}</strong>
            </p>
          </div>
        </div>
        <button onClick={handleExport} className="btn-excel">
          <FileSpreadsheet className="h-4 w-4" /> Descargar Expediente en Excel
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs md:grid-cols-3">
        <div>
          <p className="text-xs font-bold uppercase text-slate-400">Delito</p>
          <p className="mt-1 font-semibold text-slate-900">{causa.delito || '—'}</p>
          <p className="mt-1 text-xs text-slate-500">{causa.fundamento_legal}</p>
        </div>
        <div>
          <p className="text-xs font-bold uppercase text-slate-400">Juez en Turno / Inicio</p>
          <p className="mt-1 font-semibold text-slate-900">{causa.juez_turno || '—'}</p>
          <p className="mt-1 text-xs text-slate-500">Ingreso: {causa.fecha_ingreso || '—'} · {causa.forma_inicio}</p>
        </div>
        <div>
          <p className="text-xs font-bold uppercase text-slate-400">Observaciones</p>
          <p className="mt-1 text-sm text-slate-700">{causa.observaciones || 'Sin observaciones'}</p>
        </div>
      </div>

      {/* Partes */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
          <Users className="h-5 w-5 text-brand-600" /> Imputados y Víctimas ({partes.length})
        </h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {partes.map((p) => (
            <div key={p.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${p.rol === 'IMPUTADO' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                {p.rol}
              </span>
              <p className="mt-1.5 font-bold text-slate-900">{p.nombre_completo}</p>
              <p className="mt-0.5 text-xs text-slate-600">
                Sexo: {p.sexo || '—'} · Edad: {p.edad || '—'} · Grupo: {p.grupo_indigena || '—'} · Menor: {p.menor_edad}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Medidas, Prisión, Suspensión */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase text-slate-600">
            <ShieldCheck className="h-4 w-4 text-emerald-600" /> Medidas Cautelares ({medidas.length})
          </h3>
          {medidas.length === 0 ? <p className="text-xs text-slate-400">Sin registros.</p> : medidas.map((m) => (
            <div key={Number(m.id)} className="mt-1.5 rounded-lg bg-slate-50 p-2 text-xs">
              <p className="font-bold">{String(m.imputado || '')}</p>
              <p>Fracciones: {String(m.fracciones_json || '[]')} · Fenece: <strong>{String(m.fecha_fenece || '—')}</strong></p>
            </div>
          ))}
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase text-slate-600">
            <Clock className="h-4 w-4 text-rose-600" /> Prisión Preventiva ({prision.length})
          </h3>
          {prision.length === 0 ? <p className="text-xs text-slate-400">Sin registros.</p> : prision.map((p) => (
            <div key={Number(p.id)} className="mt-1.5 rounded-lg bg-rose-50 p-2 text-xs">
              <p className="font-bold">{String(p.imputado || '')} ({String(p.tipo_prision || '')})</p>
              <p>Inicia: {String(p.fecha_inicio || '—')} · Fenece: <strong>{String(p.fecha_fenece || '—')}</strong></p>
            </div>
          ))}
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase text-slate-600">
            <ShieldAlert className="h-4 w-4 text-amber-600" /> Suspensión Condicional ({suspension.length})
          </h3>
          {suspension.length === 0 ? <p className="text-xs text-slate-400">Sin registros.</p> : suspension.map((s) => (
            <div key={Number(s.id)} className="mt-1.5 rounded-lg bg-amber-50 p-2 text-xs">
              <p className="font-bold">{String(s.imputado || '')} ({String(s.tiempo || '')})</p>
              <p>Fenece: <strong>{String(s.fecha_fenece || '—')}</strong> · {String(s.situacion || '')}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Órdenes, Sobreseimientos, Sentencias */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-800">
            <Gavel className="h-4 w-4 text-rose-600" /> Órdenes ({ordenes.length}), Sobreseimientos ({sobreseimientos.length}) y Sentencias ({sentencias.length})
          </h3>
          {ordenes.length + sobreseimientos.length + sentencias.length === 0 ? (
            <p className="text-xs text-slate-400">Sin registros.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {ordenes.map((o) => (
                <div key={`o-${o.id}`} className="rounded-lg bg-slate-50 p-2">
                  <strong>Orden {String(o.tipo_orden)} ({String(o.fecha)}):</strong> {String(o.sentido || '')} {String(o.resolucion_cumplimiento || '')}
                </div>
              ))}
              {sobreseimientos.map((s) => (
                <div key={`sb-${s.id}`} className="rounded-lg bg-emerald-50 p-2">
                  <strong>Sobreseimiento ({String(s.fecha)}):</strong> {String(s.via)} · {String(s.motivo)}
                </div>
              ))}
              {sentencias.map((st) => (
                <div key={`st-${st.id}`} className="rounded-lg bg-blue-50 p-2">
                  <strong>Sentencia {String(st.sentido)} ({String(st.fecha)}):</strong> {String(st.tipo_procedimiento)} — {String(st.resolucion)}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="mb-2 text-sm font-bold text-slate-800">
            Cierres ({cierres.length}), Apelaciones ({apelaciones.length}), Protección ({proteccion.length}), Amparos ({amparos.length}) y Promociones ({promociones.length})
          </h3>
          <div className="max-h-48 space-y-1.5 overflow-y-auto text-xs">
            {cierres.map((c) => (
              <div key={`ci-${c.id}`} className="rounded-lg bg-amber-50 p-2">
                <strong>Cierre Inv.:</strong> {c.plazo_texto} · Fenece <strong>{c.fecha_fenece}</strong> ({c.estatus})
              </div>
            ))}
            {apelaciones.map((ap) => (
              <div key={`ap-${ap.id}`} className="rounded-lg bg-slate-50 p-2">
                <strong>Apelación ({ap.fecha}):</strong> {ap.motivo || ap.solicita}
              </div>
            ))}
            {promociones.slice(0, 10).map((pr) => (
              <div key={`pr-${pr.id}`} className="rounded-lg bg-slate-50 p-2">
                <strong>Promoción ({String(pr.fecha)}):</strong> {String(pr.promovente)} — {String(pr.observaciones)}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Audiencias */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
          <CalendarClock className="h-5 w-5 text-indigo-600" /> Historial de Audiencias ({audiencias.length})
        </h2>
        {audiencias.length === 0 ? (
          <p className="text-sm text-slate-500">Sin audiencias registradas para esta causa.</p>
        ) : (
          <div className="space-y-2.5">
            {audiencias.map((a) => (
              <div key={a.id} className="rounded-xl border border-slate-200 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-slate-900">{a.tipo_audiencia}</p>
                  <span className="text-xs font-semibold text-slate-600">{a.fecha} {a.hora_programada ? `· ${a.hora_programada}` : ''}</span>
                </div>
                <p className="mt-1 text-xs text-slate-600">Juez: <strong>{a.juez || '—'}</strong> · M.P.: {a.agente_mp || '—'}</p>
                {a.situacion && <p className="mt-1.5 text-sm text-slate-700">{a.situacion}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
