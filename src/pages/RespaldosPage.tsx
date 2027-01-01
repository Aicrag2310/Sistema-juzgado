import React, { useEffect, useState } from 'react';
import { FileSpreadsheet, FolderOpen, HardDriveDownload, HardDriveUpload, KeyRound, Usb } from 'lucide-react';
import { UserSession } from '../types';

interface RespaldosPageProps {
  user: UserSession;
  notify: (type: 'success' | 'error', text: string) => void;
}

export const RespaldosPage: React.FC<RespaldosPageProps> = ({ user, notify }) => {
  const [info, setInfo] = useState<{
    dbPath: string;
    backupDir: string;
    backups: Array<{ name: string; path: string; sizeKb: number; date: string }>;
  } | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Importador histórico de Excels
  const [excelFolder, setExcelFolder] = useState('');
  const [excelPass, setExcelPass] = useState('');
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{ counts: Record<string, number>; warnings: string[] } | null>(null);

  const loadInfo = async () => {
    setInfo(await window.api.backup.info());
  };

  useEffect(() => {
    loadInfo();
  }, []);

  const handleExportDb = async () => {
    const res = await window.api.backup.exportDb();
    if (res.ok) notify('success', `Respaldo guardado en: ${res.filePath}`);
  };

  const handleImportDb = async () => {
    if (!window.confirm('Al cargar un respaldo se reemplazarán los datos actuales (se guardará copia de seguridad automática antes). ¿Continuar?')) {
      return;
    }
    const res = await window.api.backup.importDb();
    if (res.ok) {
      notify('success', 'Respaldo cargado correctamente.');
      loadInfo();
    } else if (!res.canceled) {
      notify('error', res.error || 'No se pudo cargar el respaldo.');
    }
  };

  const handleChooseLocation = async () => {
    const res = await window.api.backup.chooseDbLocation();
    if (res.ok) {
      notify('success', `Ubicación de base de datos actualizada a: ${res.dbPath}`);
      loadInfo();
    }
  };

  const handleChooseExcelFolder = async () => {
    const res = await window.api.importer.chooseFolder();
    if (res.ok && res.folderPath) setExcelFolder(res.folderPath);
  };

  const handleRunImporter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!excelFolder) {
      notify('error', 'Primero selecciona la carpeta donde están tus archivos de Excel.');
      return;
    }
    setImporting(true);
    setImportResult(null);
    try {
      const res = await window.api.importer.run(excelFolder, excelPass);
      if (res.ok) {
        setImportResult({ counts: res.counts, warnings: res.warnings });
        setExcelPass('');
        const total = Object.values(res.counts).reduce((a, b) => a + b, 0);
        notify('success', `Migración completada: ${total} registros importados.`);
        loadInfo();
      } else {
        notify('error', res.error || 'No se pudo completar la importación.');
      }
    } finally {
      setImporting(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      notify('error', 'La nueva contraseña y su confirmación no coinciden.');
      return;
    }
    const res = await window.api.auth.changePassword(user.username, currentPassword, newPassword);
    if (res.ok) {
      notify('success', 'Contraseña actualizada correctamente.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } else {
      notify('error', res.error || 'No se pudo cambiar la contraseña.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Respaldos (Oficina ↔ Casa), Migración y Seguridad</h1>
        <p className="text-sm text-slate-500">
          Lleva toda tu información en un solo archivo <strong>.db</strong> en tu USB o importa tus Excels anteriores en 1 clic.
        </p>
      </div>

      {/* Oficina <-> Casa */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <HardDriveDownload className="h-8 w-8 text-brand-700" />
          <h2 className="mt-3 font-bold text-slate-900">1. Guardar respaldo para llevar</h2>
          <p className="mt-1 text-xs text-slate-500">Guarda un único archivo `.db` en tu USB al salir de la oficina o de casa.</p>
          <button onClick={handleExportDb} className="btn-primary mt-4 w-full justify-center">Exportar Respaldo (.db)</button>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <HardDriveUpload className="h-8 w-8 text-emerald-700" />
          <h2 className="mt-3 font-bold text-slate-900">2. Cargar respaldo recibido</h2>
          <p className="mt-1 text-xs text-slate-500">Carga tu archivo `.db` en la otra PC. Se respalda lo anterior automáticamente.</p>
          <button onClick={handleImportDb} className="btn-excel mt-4 w-full justify-center">Importar Respaldo (.db)</button>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <Usb className="h-8 w-8 text-indigo-700" />
          <h2 className="mt-3 font-bold text-slate-900">3. Trabajar directo en USB</h2>
          <p className="mt-1 text-xs text-slate-500">Opcional: apunta la base de datos directamente a tu memoria USB.</p>
          <button onClick={handleChooseLocation} className="btn-secondary mt-4 w-full justify-center">Cambiar Ubicación (.db)</button>
        </div>
      </div>

      {/* Importador de Excels Históricos */}
      <form onSubmit={handleRunImporter} className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <FileSpreadsheet className="h-5 w-5 text-emerald-700" /> Importar Datos Históricos desde Carpeta de Excels
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Migra automáticamente Libro de Gobierno, Audiencias, Cierres, Apelaciones, Medidas Cautelares, Prisión Preventiva, S.C.P., Órdenes, Sobreseimientos, Sentencias, Promociones e Inventario (soporta archivos con contraseña sin guardarla).
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="md:col-span-2">
            <label className="label-field">Carpeta con los Excels</label>
            <div className="flex gap-2">
              <input className="input-field flex-1 bg-white" readOnly value={excelFolder} placeholder="Selecciona la carpeta con tus .xlsx / .xlsm..." />
              <button type="button" onClick={handleChooseExcelFolder} className="btn-secondary shrink-0">Elegir Carpeta</button>
            </div>
          </div>
          <div>
            <label className="label-field">Contraseña de apertura (si están cifrados)</label>
            <input
              type="password"
              className="input-field bg-white"
              placeholder="Solo se usa en memoria"
              value={excelPass}
              onChange={(e) => setExcelPass(e.target.value)}
            />
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <button type="submit" disabled={importing} className="btn-excel">
            {importing ? 'Importando Excels (puede tardar unos segundos)...' : 'Iniciar Migración de Excels'}
          </button>
        </div>

        {importResult && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-white p-4 text-xs">
            <p className="font-bold text-emerald-800">Resumen de importación:</p>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {Object.entries(importResult.counts).map(([k, v]) => (
                <div key={k} className="rounded-lg bg-slate-50 px-3 py-1.5">
                  <span className="uppercase text-slate-500">{k}:</span> <strong className="text-slate-900">{v}</strong>
                </div>
              ))}
            </div>
            {importResult.warnings.length > 0 && (
              <div className="mt-3 rounded-lg bg-amber-50 p-2.5 text-amber-900">
                <p className="font-bold">Avisos:</p>
                {importResult.warnings.map((w, i) => (
                  <p key={i}>• {w}</p>
                ))}
              </div>
            )}
          </div>
        )}
      </form>

      {/* Archivo activo + Cambiar contraseña */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-bold text-slate-900">Archivo Activo y Copias Automáticas</h2>
            <button onClick={() => window.api.backup.openBackupFolder()} className="btn-secondary py-1 text-xs">
              <FolderOpen className="h-3.5 w-3.5" /> Abrir Carpeta
            </button>
          </div>
          <p className="text-xs font-semibold uppercase text-slate-400">Base de datos actual:</p>
          <p className="mt-1 break-all rounded-lg bg-slate-50 p-2.5 font-mono text-xs text-slate-700">{info?.dbPath || 'Cargando...'}</p>
          <p className="mt-4 text-xs font-semibold uppercase text-slate-400">Respaldos automáticos recientes ({info?.backups.length ?? 0}):</p>
          <div className="mt-2 max-h-44 space-y-1.5 overflow-y-auto">
            {info?.backups.map((b) => (
              <div key={b.name} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs">
                <span className="truncate font-mono text-slate-700">{b.name}</span>
                <span className="shrink-0 text-slate-500">{b.sizeKb} KB</span>
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={handleChangePassword} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-4 flex items-center gap-2 font-bold text-slate-900">
            <KeyRound className="h-5 w-5 text-brand-700" /> Cambiar Contraseña de Acceso ({user.username})
          </h2>
          <div className="space-y-3">
            <div><label className="label-field">Contraseña Actual</label><input type="password" className="input-field" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required /></div>
            <div><label className="label-field">Nueva Contraseña</label><input type="password" className="input-field" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required /></div>
            <div><label className="label-field">Confirmar Nueva Contraseña</label><input type="password" className="input-field" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required /></div>
            <button type="submit" className="btn-primary mt-2">Actualizar Contraseña</button>
          </div>
        </form>
      </div>
    </div>
  );
};
