import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { UpdateCheckResult } from '../types';

interface UpdateModalProps {
  updateInfo: UpdateCheckResult;
  onDismissOptional: () => void;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({ updateInfo, onDismissOptional }) => {
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState<{ percent: number; downloadedMb: string; totalMb: string } | null>(null);
  const [error, setError] = useState('');
  const [donePath, setDonePath] = useState('');

  const mandatory = Boolean(updateInfo.mandatory);
  const manifest = updateInfo.manifest;

  useEffect(() => {
    const unsub = window.api.updates.onProgress((data) => {
      setProgress(data);
    });
    return unsub;
  }, []);

  if (!manifest) return null;

  const handleDownload = async () => {
    setError('');
    setDownloading(true);
    setProgress({ percent: 0, downloadedMb: '0.0', totalMb: '?' });
    try {
      const res = await window.api.updates.downloadAndInstall(manifest.downloadUrl, manifest.version);
      if (res.ok) {
        setDonePath(res.filePath || 'Descarga completada');
      } else {
        setError(res.error || 'No se pudo descargar la actualización.');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error durante la descarga.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Cabecera */}
        <div
          className={`relative px-6 py-5 text-white ${
            mandatory
              ? 'bg-gradient-to-r from-rose-700 to-rose-600'
              : 'bg-gradient-to-r from-brand-900 to-brand-700'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15">
                {mandatory ? <AlertOctagon className="h-6 w-6 text-white" /> : <Sparkles className="h-6 w-6 text-white" />}
              </div>
              <div>
                <span className="inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider">
                  {mandatory ? 'Actualización Obligatoria' : 'Nueva Actualización Disponible'}
                </span>
                <h2 className="mt-1 text-lg font-extrabold leading-tight">
                  {manifest.title || `Versión ${manifest.version} disponible`}
                </h2>
                <div className="mt-1.5 flex items-center gap-2 text-xs font-semibold text-white/90">
                  <span className="rounded bg-black/20 px-2 py-0.5">Actual: v{updateInfo.currentVersion}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                  <span className="rounded bg-white/25 px-2 py-0.5 font-bold">Nueva: v{manifest.version}</span>
                  {manifest.releaseDate && <span className="text-white/75">· {manifest.releaseDate}</span>}
                </div>
              </div>
            </div>

            {!mandatory && !downloading && (
              <button
                onClick={onDismissOptional}
                className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
                title="Omitir por ahora"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>

        {/* Cuerpo: lista de cambios */}
        <div className="space-y-4 p-6">
          {mandatory && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900">
              Esta actualización contiene correcciones críticas y es <strong>necesario instalarla</strong> para continuar usando el sistema con seguridad.
            </div>
          )}

          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
              Qué cambió / qué se corrigió en la versión {manifest.version}:
            </p>
            <ul className="max-h-52 space-y-2 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              {manifest.changelog.length > 0 ? (
                manifest.changelog.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{item}</span>
                  </li>
                ))
              ) : (
                <li className="text-slate-500">Mejoras generales de estabilidad y rendimiento.</li>
              )}
            </ul>
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>
              Tus datos están seguros: se guarda un <strong>respaldo automático</strong> de tu base de datos antes de instalar.
            </span>
          </div>

          {/* Barra de progreso */}
          {downloading && progress && (
            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span>Descargando instalador...</span>
                <span>
                  {progress.percent}% ({progress.downloadedMb} / {progress.totalMb} MB)
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-brand-700 transition-all duration-200"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </div>
          )}

          {donePath && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-900">
              ¡Descarga completa! Se abrió el instalador ({donePath}). Sigue los pasos en pantalla para finalizar la actualización.
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800">
              {error}
            </div>
          )}

          {/* Botones */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => window.api.updates.openExternalUrl(manifest.downloadUrl)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-brand-700 hover:underline"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Descargar desde navegador
            </button>

            <div className="flex items-center gap-2">
              {!mandatory && (
                <button type="button" disabled={downloading} onClick={onDismissOptional} className="btn-secondary">
                  Omitir por ahora
                </button>
              )}
              <button
                type="button"
                disabled={downloading}
                onClick={handleDownload}
                className={mandatory ? 'btn-danger px-5 py-2.5 text-sm' : 'btn-primary px-5 py-2.5'}
              >
                <Download className="h-4 w-4" />
                {downloading ? 'Descargando...' : 'Descargar e Instalar Ahora'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
