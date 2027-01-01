import React, { useEffect, useState } from 'react';
import { Building2, Check, Eye, EyeOff, KeyRound, Moon, Palette, RefreshCw, Save, Sun, UserCog } from 'lucide-react';
import { UpdateCheckResult, UserSession } from '../types';
import { applyTheme, THEME_PALETTES, ThemeColorId, ThemeMode } from '../utils/theme';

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
  const [updateUrl, setUpdateUrl] = useState('');
  const [appVersion, setAppVersion] = useState('1.0.0');
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  // Perfil y contraseña
  const [username, setUsername] = useState(user.username);
  const [nombre, setNombre] = useState(user.nombre);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  useEffect(() => {
    window.api.updates.getVersion().then(setAppVersion).catch(() => {});
    window.api.config.getAll().then((cfg) => {
      const c = (cfg.tema_color || 'blue') as ThemeColorId;
      const m = (cfg.tema_modo === 'dark' ? 'dark' : 'light') as ThemeMode;
      setThemeColor(c);
      setThemeMode(m);
      setJuzgado(cfg.juzgado || '');
      setDistrito(cfg.distrito || '');
      setCompania(cfg.compania || 'aicrag');
      setUpdateUrl(cfg.update_url || '');
      applyTheme(c, m);
    });
  }, []);

  const handleSaveUpdateUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    await window.api.config.save({ update_url: updateUrl.trim() });
    notify('success', 'URL de actualizaciones guardada.');
  };

  const handleCheckUpdatesNow = async () => {
    setCheckingUpdate(true);
    try {
      await window.api.config.save({ update_url: updateUrl.trim() });
      const res = await window.api.updates.check(updateUrl.trim());
      if (res.status === 'update-available') {
        onUpdateFound(res);
      } else if (res.status === 'up-to-date') {
        notify('success', `Tienes la versión más reciente instalada (v${res.currentVersion}).`);
      } else if (res.status === 'not-configured') {
        notify('error', 'Primero ingresa la URL de tu archivo update-manifest.json en GitHub.');
      } else if (res.status === 'offline') {
        notify('error', 'Sin conexión a internet (o no se pudo alcanzar la URL). La app sigue funcionando offline.');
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

      {/* 4. Actualizaciones Automáticas (Offline-First vía GitHub) */}
      <form onSubmit={handleSaveUpdateUrl} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <RefreshCw className="h-5 w-5 text-brand-700" /> Actualizaciones del Sistema
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Cuando la laptop tenga internet, la app revisará automáticamente si subiste una nueva versión a GitHub. Sin internet sigue funcionando normal.
            </p>
          </div>
          <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-extrabold text-brand-700">
            Versión instalada: v{appVersion}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-8">
            <label className="label-field">URL del Manifiesto de Actualizaciones (update-manifest.json en GitHub)</label>
            <input
              type="url"
              className="input-field font-mono text-xs"
              placeholder="https://raw.githubusercontent.com/Aicrag2310/Sistema-juzgado/dev/update-manifest.json"
              value={updateUrl}
              onChange={(e) => setUpdateUrl(e.target.value)}
            />
          </div>
          <div className="flex items-end gap-2 md:col-span-4">
            <button type="submit" className="btn-secondary flex-1 justify-center">
              <Save className="h-4 w-4" /> Guardar URL
            </button>
            <button
              type="button"
              disabled={checkingUpdate}
              onClick={handleCheckUpdatesNow}
              className="btn-primary flex-1 justify-center"
            >
              <RefreshCw className={`h-4 w-4 ${checkingUpdate ? 'animate-spin' : ''}`} />
              {checkingUpdate ? 'Revisando...' : 'Buscar Ahora'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
