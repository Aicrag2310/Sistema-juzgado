import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Moon,
  Palette,
  RefreshCw,
  Save,
  Sun,
  Trash2,
  UserCog,
} from 'lucide-react';
import { UpdateCheckResult, UserSession } from '../types';
import { applyTheme, THEME_PALETTES, ThemeColorId, ThemeMode } from '../utils/theme';

const CLEANABLE_MODULES: Array<{ key: string; label: string }> = [
  { key: 'causas', label: 'Libro de Gobierno (Causas e Imputados/Víctimas)' },
  { key: 'audiencias', label: 'Registro de Audiencias' },
  { key: 'medidas_cautelares', label: 'Medidas Cautelares' },
  { key: 'prision_preventiva', label: 'Prisión Preventiva' },
  { key: 'suspension_condicional', label: 'Suspensión Condicional del Proceso' },
  { key: 'ordenes', label: 'Órdenes de Aprehensión y Comparecencia' },
  { key: 'sobreseimientos', label: 'Sobreseimientos' },
  { key: 'sentencias', label: 'Sentencias' },
  { key: 'cierres', label: 'Cierres de Investigación' },
  { key: 'apelaciones', label: 'Apelaciones' },
  { key: 'proteccion', label: 'Medidas de Protección y Cateos' },
  { key: 'amparos', label: 'Amparos y Exhortos' },
  { key: 'promociones', label: 'Promociones (Oficialía de Partes)' },
  { key: 'inventario', label: 'Inventario de Mobiliario y Equipo' },
  { key: 'estadistica', label: 'Estadística (Plantillas Oficiales Guardadas)' },
  { key: 'catalogos', label: 'Catálogos (Jueces, Delitos, Municipios, MP)' },
];

interface ConfiguracionPageProps {
  user: UserSession;
  onUserUpdated: (user: UserSession) => void;
  onCompanyUpdated: (company: string) => void;
  onUpdateFound: (info: UpdateCheckResult) => void;
  notify: (type: 'success' | 'error', text: string) => void;
}

export const ConfiguracionPage: React.FC<ConfiguracionPageProps> = ({
  user,
  onUserUpdated,
  onCompanyUpdated,
  onUpdateFound,
  notify,
}) => {
  // Tema y apariencia
  const [themeColor, setThemeColor] = useState<ThemeColorId>('blue');
  const [themeMode, setThemeMode] = useState<ThemeMode>('light');

  // Datos institucionales / compañía / actualizaciones
  const [juzgado, setJuzgado] = useState('');
  const [distrito, setDistrito] = useState('');
  const [compania, setCompania] = useState('aicrag');
  const [appVersion, setAppVersion] = useState('1.0.0');
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  // Perfil y contraseña
  const [username, setUsername] = useState(user.username);
  const [nombre, setNombre] = useState(user.nombre);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  // Limpieza segura de registros por módulo
  const [moduleCounts, setModuleCounts] = useState<Record<string, number>>({});
  const [selectedClearScope, setSelectedClearScope] = useState('causas');
  const [confirmClearModal, setConfirmClearModal] = useState<{ scope: string; label: string; count: number } | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const [clearing, setClearing] = useState(false);

  const loadModuleCounts = () => {
    window.api.admin.moduleCounts().then(setModuleCounts).catch(() => {});
  };

  useEffect(() => {
    window.api.updates.getVersion().then(setAppVersion).catch(() => {});
    loadModuleCounts();
    window.api.config.getAll().then((cfg) => {
      const c = (cfg.tema_color || 'blue') as ThemeColorId;
      const m = (cfg.tema_modo === 'dark' ? 'dark' : 'light') as ThemeMode;
      setThemeColor(c);
      setThemeMode(m);
      setJuzgado(cfg.juzgado || '');
      setDistrito(cfg.distrito || '');
      setCompania(cfg.compania || 'aicrag');
      applyTheme(c, m);
    });
  }, []);

  const handleCheckUpdatesNow = async () => {
    setCheckingUpdate(true);
    try {
      const res = await window.api.updates.check();
      if (res.status === 'update-available') {
        onUpdateFound(res);
      } else if (res.status === 'up-to-date') {
        notify('success', `Tienes la versión más reciente instalada (v${res.currentVersion}).`);
      } else if (res.status === 'offline') {
        notify('error', 'Sin conexión a internet en este momento. El sistema sigue funcionando offline.');
      } else {
        notify('error', res.error || 'No se pudo comprobar actualizaciones.');
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleSelectColor = async (color: ThemeColorId) => {
    setThemeColor(color);
    applyTheme(color, themeMode);
    await window.api.config.save({ tema_color: color });
    notify('success', 'Tema de color actualizado.');
  };

  const handleSelectMode = async (mode: ThemeMode) => {
    setThemeMode(mode);
    applyTheme(themeColor, mode);
    await window.api.config.save({ tema_modo: mode });
    notify('success', mode === 'dark' ? 'Modo oscuro activado.' : 'Modo claro activado.');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword && newPassword !== confirmPassword) {
      notify('error', 'La nueva contraseña y su confirmación no coinciden.');
      return;
    }
    const res = await window.api.auth.updateProfile({
      id: user.id,
      username,
      nombre,
      currentPassword,
      newPassword: newPassword || undefined,
    });
    if (res.ok && res.user) {
      onUserUpdated(res.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notify('success', 'Usuario y credenciales actualizados correctamente.');
    } else {
      notify('error', res.error || 'No se pudieron actualizar los datos del usuario.');
    }
  };

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanComp = compania.trim() || 'aicrag';
    await window.api.config.save({
      juzgado: juzgado.trim(),
      distrito: distrito.trim(),
      compania: cleanComp,
    });
    onCompanyUpdated(cleanComp);
    notify('success', 'Configuración institucional guardada.');
  };

  const totalAllRecords = Object.entries(moduleCounts)
    .filter(([k]) => k !== 'catalogos')
    .reduce((acc, [, v]) => acc + (Number(v) || 0), 0);

  const openClearModuleConfirm = () => {
    const meta = CLEANABLE_MODULES.find((m) => m.key === selectedClearScope);
    if (!meta) return;
    const count =
      selectedClearScope === 'causas'
        ? (moduleCounts.causas || 0) + (moduleCounts.partes || 0)
        : moduleCounts[selectedClearScope] || 0;
    setConfirmText('');
    setConfirmClearModal({ scope: selectedClearScope, label: meta.label, count });
  };

  const openClearAllConfirm = () => {
    setConfirmText('');
    setConfirmClearModal({
      scope: 'ALL',
      label: 'TODOS LOS MÓDULOS DEL SISTEMA (se conservará tu usuario, contraseña y configuración)',
      count: totalAllRecords,
    });
  };

  const executeClearData = async () => {
    if (!confirmClearModal) return;
    setClearing(true);
    try {
      const res = await window.api.admin.clearData(confirmClearModal.scope);
      if (res.ok) {
        notify(
          'success',
          `Se eliminaron ${res.deletedTotal || 0} registros correctamente. Se creó un respaldo automático de seguridad antes de borrar.`
        );
        setConfirmClearModal(null);
        setConfirmText('');
        loadModuleCounts();
      } else {
        notify('error', res.error || 'No se pudieron eliminar los registros.');
      }
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Configuración del Sistema</h1>
        <p className="text-sm text-slate-500">
          Personaliza colores, modo claro/oscuro, cambia tu usuario o contraseña y ajusta los datos del juzgado.
        </p>
      </div>

      {/* 1. Apariencia y Temas */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Palette className="h-5 w-5 text-brand-700" /> Apariencia, Modo y Colores
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Los cambios se aplican al instante y quedan guardados en tu base de datos.
            </p>
          </div>

          {/* Selector Modo Claro / Oscuro */}
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => handleSelectMode('light')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                themeMode === 'light' ? 'bg-brand-700 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sun className="h-3.5 w-3.5" /> Claro
            </button>
            <button
              type="button"
              onClick={() => handleSelectMode('dark')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                themeMode === 'dark' ? 'bg-brand-700 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Moon className="h-3.5 w-3.5" /> Oscuro
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {THEME_PALETTES.map((pal) => {
            const active = themeColor === pal.id;
            return (
              <button
                key={pal.id}
                type="button"
                onClick={() => handleSelectColor(pal.id)}
                className={`flex items-center justify-between rounded-2xl border p-4 text-left transition ${
                  active
                    ? 'border-brand-600 bg-brand-50 ring-2 ring-brand-600/30'
                    : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="flex -space-x-2">
                    <span className="h-8 w-8 rounded-full border-2 border-white shadow-xs" style={{ backgroundColor: pal.darkSwatch }} />
                    <span className="h-8 w-8 rounded-full border-2 border-white shadow-xs" style={{ backgroundColor: pal.swatch }} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">{pal.name}</p>
                    <p className="text-[11px] text-slate-500">{pal.desc}</p>
                  </div>
                </div>
                {active && (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-700 text-white">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Usuario y Contraseña + 3. Datos Institucionales */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form onSubmit={handleSaveProfile} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="mb-1 flex items-center gap-2 text-base font-bold text-slate-900">
            <UserCog className="h-5 w-5 text-brand-700" /> Usuario y Contraseña
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            Cambia tu nombre de usuario, nombre visible y opcionalmente tu contraseña de acceso.
          </p>

          <div className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="label-field">Nombre de Usuario *</label>
                <input
                  type="text"
                  className="input-field font-semibold"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="label-field">Nombre Visible *</label>
                <input
                  type="text"
                  className="input-field"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <label className="label-field">Contraseña Actual (requerida para guardar cambios) *</label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  className="input-field pr-10"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Ingresa tu contraseña actual"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="label-field">Nueva Contraseña (opcional)</label>
                <input
                  type={showPass ? 'text' : 'password'}
                  className="input-field"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Déjalo vacío para conservar"
                />
              </div>
              <div>
                <label className="label-field">Confirmar Nueva Contraseña</label>
                <input
                  type={showPass ? 'text' : 'password'}
                  className="input-field"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repite la nueva clave"
                />
              </div>
            </div>

            <button type="submit" className="btn-primary mt-2">
              <KeyRound className="h-4 w-4" /> Guardar Usuario y Seguridad
            </button>
          </div>
        </form>

        <form onSubmit={handleSaveGeneral} className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="space-y-3.5">
            <h2 className="mb-1 flex items-center gap-2 text-base font-bold text-slate-900">
              <Building2 className="h-5 w-5 text-brand-700" /> Datos Institucionales y Compañía
            </h2>
            <p className="text-xs text-slate-500">
              Estos textos se muestran en el inicio de sesión, barra lateral y encabezados del sistema.
            </p>

            <div>
              <label className="label-field">Nombre de la Compañía</label>
              <input
                type="text"
                className="input-field font-bold"
                value={compania}
                onChange={(e) => setCompania(e.target.value)}
              />
            </div>

            <div>
              <label className="label-field">Distrito Judicial / Sede</label>
              <input
                type="text"
                className="input-field"
                value={distrito}
                onChange={(e) => setDistrito(e.target.value)}
              />
            </div>

            <div>
              <label className="label-field">Nombre del Juzgado</label>
              <textarea
                rows={2}
                className="input-field"
                value={juzgado}
                onChange={(e) => setJuzgado(e.target.value)}
              />
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-4">
            <span className="text-xs text-slate-500">
              Desarrollado por <strong className="text-brand-700">{compania || 'aicrag'}</strong> · v{appVersion}
            </span>
            <button type="submit" className="btn-primary">
              <Save className="h-4 w-4" /> Guardar Datos
            </button>
          </div>
        </form>
      </div>

      {/* 4. Actualizaciones del Sistema (limpio y simple para el usuario) */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <RefreshCw className="h-5 w-5 text-brand-700" /> Actualizaciones del Sistema
            </h2>
            <span className="rounded-full bg-brand-50 px-3 py-0.5 text-xs font-extrabold text-brand-700">
              Versión instalada: v{appVersion}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Cuando tengas conexión a internet, el sistema revisará automáticamente si hay mejoras disponibles. Sin internet sigue funcionando con normalidad.
          </p>
        </div>

        <button
          type="button"
          disabled={checkingUpdate}
          onClick={handleCheckUpdatesNow}
          className="btn-primary shrink-0"
        >
          <RefreshCw className={`h-4 w-4 ${checkingUpdate ? 'animate-spin' : ''}`} />
          {checkingUpdate ? 'Revisando...' : 'Buscar Actualizaciones'}
        </button>
      </div>

      {/* 5. Gestión y Limpieza de Datos por Módulo */}
      <div className="rounded-2xl border border-rose-200 bg-white p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-rose-800">
              <Trash2 className="h-5 w-5 text-rose-600" /> Eliminar Registros por Módulo o Reiniciar Datos
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Útil si deseas limpiar un módulo para volver a importarlo desde Excel. Antes de eliminar, el sistema guarda un respaldo automático en tu carpeta de respaldos.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
            Total actual: {totalAllRecords.toLocaleString('es-MX')} registros
          </span>
        </div>

        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="min-w-[280px] flex-1">
            <label className="label-field">Seleccionar módulo a vaciar</label>
            <select
              className="input-field font-semibold"
              value={selectedClearScope}
              onChange={(e) => setSelectedClearScope(e.target.value)}
            >
              {CLEANABLE_MODULES.map((m) => {
                const count =
                  m.key === 'causas'
                    ? (moduleCounts.causas || 0)
                    : moduleCounts[m.key] || 0;
                return (
                  <option key={m.key} value={m.key}>
                    {m.label} ({count} registros)
                  </option>
                );
              })}
            </select>
          </div>

          <button
            type="button"
            onClick={openClearModuleConfirm}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-700 transition hover:bg-rose-100"
          >
            <Trash2 className="h-4 w-4" /> Eliminar Módulo Seleccionado
          </button>

          <button
            type="button"
            onClick={openClearAllConfirm}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-rose-700"
          >
            <AlertTriangle className="h-4 w-4" /> Eliminar TODOS los Registros
          </button>
        </div>
      </div>

      {/* Modal de Confirmación Fuerte de Borrado */}
      {confirmClearModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-rose-200 bg-white shadow-2xl">
            <div className="flex items-center gap-3 bg-rose-600 px-6 py-4 text-white">
              <AlertTriangle className="h-6 w-6 shrink-0" />
              <div>
                <h3 className="text-base font-bold">Confirmar Eliminación de Registros</h3>
                <p className="text-xs text-rose-100">Esta acción vaciará los datos seleccionados del sistema.</p>
              </div>
            </div>

            <div className="space-y-4 p-6">
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
                <p className="font-bold">Se eliminarán los datos de:</p>
                <p className="mt-1 font-extrabold">{confirmClearModal.label}</p>
                <p className="mt-2 text-xs text-rose-700">
                  Registros aproximados afectados: <strong>{confirmClearModal.count.toLocaleString('es-MX')}</strong>.
                </p>
              </div>

              <p className="text-xs text-slate-600">
                Por seguridad, antes de borrar se guardará automáticamente una copia de respaldo en <strong>Respaldos y Migración</strong> para que puedas restaurar tus datos si cambias de opinión.
              </p>

              <div>
                <label className="label-field">
                  Para confirmar, escribe la palabra <strong className="text-rose-700">ELIMINAR</strong>:
                </label>
                <input
                  type="text"
                  className="input-field font-bold uppercase tracking-wider"
                  placeholder="Escribe ELIMINAR"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  autoFocus
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setConfirmClearModal(null)}
                  disabled={clearing}
                  className="btn-secondary"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={executeClearData}
                  disabled={clearing || confirmText.trim().toUpperCase() !== 'ELIMINAR'}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-rose-700 disabled:opacity-40"
                >
                  <Trash2 className="h-4 w-4" />
                  {clearing ? 'Eliminando...' : 'Confirmar y Eliminar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
