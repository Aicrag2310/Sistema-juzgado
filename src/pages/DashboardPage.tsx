import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CalendarClock,
  FileSpreadsheet,
  FileText,
  Gavel,
  HardDriveDownload,
  Package,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { DashboardSummary, PageRoute } from '../types';

interface DashboardPageProps {
  onNavigate: (route: PageRoute) => void;
  onOpenExpediente: (causaId: number) => void;
  notify: (type: 'success' | 'error', text: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate, onOpenExpediente, notify }) => {
  const [data, setData] = useState<DashboardSummary | null>(null);

  useEffect(() => {
    window.api.dashboard.summary().then(setData);
  }, []);

  const quickExport = async (kind: 'libro' | 'audiencias' | 'penales') => {
    const anio = data?.currentYear || new Date().getFullYear();
    if (kind === 'penales') {
      const res = await window.api.estadistica.exportPenalesOrales(anio, 'ANUAL');
      if (res.ok) notify('success', 'Estadística 6.- PENALES ORALES.xlsx guardada.');
      return;
    }
    const res =
      kind === 'libro'
        ? await window.api.exportExcel.libroGobierno({ anio })
        : await window.api.exportExcel.audiencias({ anio });
    if (res.ok) notify('success', `Excel guardado correctamente (${res.count ?? 0} registros).`);
  };

  const shortcuts: Array<{
    title: string;
    desc: string;
    icon: React.FC<{ className?: string }>;
    color: string;
    route: PageRoute;
  }> = [
    { title: 'Libro de Gobierno', desc: 'Causas penales, imputados, víctimas y Carpetas Casa', icon: BookOpen, color: 'bg-blue-600', route: 'causas' },
    { title: 'Registro de Audiencias', desc: 'Audiencias, resumen por juez y exportación a Excel', icon: CalendarClock, color: 'bg-indigo-600', route: 'audiencias' },
    { title: 'Medidas, Prisión y S.C.P.', desc: 'Medidas cautelares I–XIV, prisión preventiva y suspensión condicional', icon: ShieldCheck, color: 'bg-emerald-600', route: 'medidas' },
    { title: 'Órdenes y Sentencias', desc: 'Aprehensión, comparecencia, sobreseimiento y sentencias', icon: Gavel, color: 'bg-rose-600', route: 'resoluciones' },
    { title: 'Cierres, Apelaciones y Cateos', desc: 'Plazos de investigación, apelaciones, protección y amparos', icon: ShieldAlert, color: 'bg-amber-600', route: 'seguimiento' },
    { title: 'Promociones', desc: 'Oficialía de partes y recepción de escritos', icon: FileText, color: 'bg-cyan-600', route: 'promociones' },
    { title: 'Estadística Mensual', desc: 'Cálculo automático y descarga de 6.- PENALES ORALES.xlsx', icon: BarChart3, color: 'bg-violet-600', route: 'estadistica' },
    { title: 'Inventario', desc: 'Mobiliario, equipo y resguardos del juzgado', icon: Package, color: 'bg-teal-600', route: 'inventario' },
    { title: 'Respaldos e Importar Excel', desc: 'Sincronización Oficina ↔ Casa (.db) y migración histórica', icon: HardDriveDownload, color: 'bg-slate-700', route: 'respaldos' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Índice General</h1>
          <p className="text-sm text-slate-500">
            Juzgado de Control, Enjuiciamiento y Ejecución Penal — Distrito XI, Colotlán, Jalisco
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => quickExport('libro')} className="btn-excel">
            <FileSpreadsheet className="h-4 w-4" /> Libro de Gobierno
          </button>
          <button onClick={() => quickExport('audiencias')} className="btn-excel">
            <FileSpreadsheet className="h-4 w-4" /> Audiencias
          </button>
          <button onClick={() => quickExport('penales')} className="btn-primary">
            <BarChart3 className="h-4 w-4" /> 6.- PENALES ORALES.xlsx
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-bold uppercase text-slate-500">Causas Penales</p>
          <p className="mt-1 text-3xl font-extrabold text-slate-900">{data?.stats.totalCausas ?? 0}</p>
          <p className="text-xs text-slate-500">{data?.stats.causasAnio ?? 0} en {data?.currentYear}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-bold uppercase text-slate-500">Audiencias</p>
          <p className="mt-1 text-3xl font-extrabold text-slate-900">{data?.stats.totalAudiencias ?? 0}</p>
          <p className="text-xs text-slate-500">{data?.stats.audienciasAnio ?? 0} en {data?.currentYear}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-bold uppercase text-slate-500">Prisión / S.C.P. Vigentes</p>
          <p className="mt-1 text-3xl font-extrabold text-slate-900">
            {(data?.stats.prisionVigente ?? 0) + (data?.stats.scpVigente ?? 0)}
          </p>
          <p className="text-xs text-slate-500">
            {data?.stats.prisionVigente ?? 0} prisión · {data?.stats.scpVigente ?? 0} S.C.P.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-bold uppercase text-slate-500">Sentencias / Promociones</p>
          <p className="mt-1 text-3xl font-extrabold text-slate-900">{data?.stats.totalSentencias ?? 0}</p>
          <p className="text-xs text-slate-500">{data?.stats.totalPromociones ?? 0} promociones registradas</p>
        </div>
      </div>

      {/* Módulos tipo Índice General */}
      <div>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">Accesos Directos</h2>
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
          {shortcuts.map((s) => {
            const Icon = s.icon;
            return (
              <button
                key={s.title}
                onClick={() => onNavigate(s.route)}
                className="group flex items-start gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-brand-600 hover:shadow-md"
              >
                <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white ${s.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 group-hover:text-brand-700">{s.title}</h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{s.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Alertas + Últimas audiencias */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              Alertas de Vencimientos (Próximos 30 días)
            </h2>
            <span className="text-xs font-bold text-slate-500">{data?.alertas.length ?? 0} alertas</span>
          </div>
          {!data?.alertas.length ? (
            <p className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">
              No hay plazos vencidos ni próximos a vencer en Cierres, Prisión, Medidas o S.C.P.
            </p>
          ) : (
            <div className="max-h-72 space-y-2 overflow-y-auto">
              {data.alertas.map((al, i) => {
                const vencido = al.dias_restantes < 0;
                const urgente = al.dias_restantes <= 10;
                return (
                  <div
                    key={`${al.modulo}-${al.id}-${i}`}
                    className={`flex items-center justify-between rounded-xl border p-3 text-sm ${
                      vencido ? 'border-rose-200 bg-rose-50' : urgente ? 'border-amber-200 bg-amber-50' : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <button
                        onClick={() => al.causa_id && onOpenExpediente(al.causa_id)}
                        className="font-bold text-slate-900 hover:text-brand-700 hover:underline"
                      >
                        Causa {al.numero_causa}
                      </button>
                      <p className="truncate text-xs text-slate-600">
                        <strong>{al.modulo}</strong> · Fenece: {al.fecha_fenece} {al.detalle ? `· ${al.detalle}` : ''}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                        vencido ? 'bg-rose-600 text-white' : urgente ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {vencido ? `Vencido (${Math.abs(al.dias_restantes)}d)` : `En ${al.dias_restantes}d`}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <CalendarClock className="h-5 w-5 text-brand-600" />
              Últimas Audiencias
            </h2>
            <button onClick={() => onNavigate('audiencias')} className="text-xs font-semibold text-brand-700 hover:underline">
              Ver todas
            </button>
          </div>
          {!data?.ultimasAudiencias.length ? (
            <p className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">
              Aún no hay audiencias registradas. Puedes importar tus Excels actuales en <strong>Respaldos e Importar Excel</strong>.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.ultimasAudiencias.map((a) => (
                <div key={a.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div className="min-w-0 pr-3">
                    <p className="truncate font-semibold text-slate-900">
                      {a.numero_causa} · {a.tipo_audiencia}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {a.juez || 'Sin juez'} {a.imputado_nombre ? `· ${a.imputado_nombre}` : ''}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-medium text-slate-600">{a.fecha}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
