import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Database,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  User,
} from 'lucide-react';
import { AuthInfo, UserSession } from '../types';
import { applyTheme } from '../utils/theme';

interface LoginScreenProps {
  onSuccess: (user: UserSession) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onSuccess }) => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [info, setInfo] = useState<AuthInfo | null>(null);
  const [mode, setMode] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    window.api.auth
      .info()
      .then((res) => {
        setInfo(res);
        const m = res.tema_modo === 'dark' ? 'dark' : 'light';
        setMode(m);
        applyTheme(res.tema_color || 'blue', m);
      })
      .catch(() => {});
  }, []);

  const toggleQuickMode = () => {
    const next = mode === 'dark' ? 'light' : 'dark';
    setMode(next);
    applyTheme(info?.tema_color || 'blue', next);
    window.api.config.save({ tema_modo: next }).catch(() => {});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await window.api.auth.login(username, password);
      if (res.ok && res.user) {
        onSuccess(res.user);
      } else {
        setError(res.error || 'No se pudo iniciar sesión.');
      }
    } catch {
      setError('Error al verificar credenciales.');
    } finally {
      setLoading(false);
    }
  };

  const company = info?.compania || 'aicrag';

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-slate-100 p-4 sm:p-8">
      {/* Botón rápido modo claro/oscuro */}
      <button
        type="button"
        onClick={toggleQuickMode}
        className="btn-secondary fixed right-5 top-5 z-20 rounded-full px-3 py-2 text-xs"
        title="Cambiar entre modo claro y oscuro"
      >
        {mode === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-brand-700" />}
        {mode === 'dark' ? 'Modo Claro' : 'Modo Oscuro'}
      </button>

      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl md:grid-cols-12">
        {/* Panel izquierdo institucional + marca aicrag */}
        <div className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700 p-8 text-white md:col-span-5 md:p-10">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-20 -left-16 h-64 w-64 rounded-full bg-black/20 blur-2xl" />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-white/90">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              {company}
            </div>

            <div className="mt-6 flex h-24 w-24 items-center justify-center">
              <img src="./logo.png" alt="FSGA — Flavio Salvador García Álvarez" className="h-full w-full object-contain drop-shadow-lg" />
            </div>

            <h1 className="mt-5 text-2xl font-extrabold leading-tight tracking-tight">
              Sistema de Gestión Judicial
            </h1>
            <p className="mt-2 text-xs font-medium leading-relaxed text-white/80">
              {info?.distrito || 'DISTRITO JUDICIAL XI — COLOTLÁN, JALISCO'}
            </p>
          </div>

          <div className="relative z-10 my-8 space-y-3 text-xs text-white/90">
            <div className="flex items-center gap-3 rounded-xl bg-white/10 px-3.5 py-2.5 backdrop-blur-xs">
              <Database className="h-4 w-4 shrink-0 text-white" />
              <span>Base de datos unificada 100% offline</span>
            </div>
            <div className="flex items-center gap-3 rounded-xl bg-white/10 px-3.5 py-2.5 backdrop-blur-xs">
              <FileSpreadsheet className="h-4 w-4 shrink-0 text-white" />
              <span>Descarga de Excel y Estadística en 1 clic</span>
            </div>
            <div className="flex items-center gap-3 rounded-xl bg-white/10 px-3.5 py-2.5 backdrop-blur-xs">
              <ShieldCheck className="h-4 w-4 shrink-0 text-white" />
              <span>Respaldo portable Oficina ↔ Casa</span>
            </div>
          </div>

          <div className="relative z-10 border-t border-white/15 pt-4 text-[11px] text-white/75">
            Desarrollado por <strong className="font-bold tracking-wide text-white">{company}</strong> · v1.0
          </div>
        </div>

        {/* Panel derecho: formulario limpio */}
        <div className="flex flex-col justify-center p-8 sm:p-10 md:col-span-7">
          <div className="mb-6">
            <p className="text-xs font-bold uppercase tracking-wider text-brand-700">Acceso Seguro</p>
            <h2 className="mt-1 text-2xl font-extrabold text-slate-900">Iniciar Sesión</h2>
            <p className="mt-1 text-sm text-slate-500">
              Ingresa tus credenciales locales para acceder a tus expedientes y registros.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {info?.isDefaultPassword && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div>
                  <p className="font-bold">Acceso inicial temporal</p>
                  <p className="mt-0.5">
                    Usuario: <strong>admin</strong> · Contraseña: <strong>admin123</strong>. Puedes personalizarlos en{' '}
                    <em>Configuración</em>.
                  </p>
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
                {error}
              </div>
            )}

            <div>
              <label className="label-field">Usuario</label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  className="input-field py-2.5 pl-10 pr-4"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Tu nombre de usuario"
                  autoFocus
                  required
                />
              </div>
            </div>

            <div>
              <label className="label-field">Contraseña</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPass ? 'text' : 'password'}
                  className="input-field py-2.5 pl-10 pr-11"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Ingresa tu contraseña"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:text-slate-700"
                  title={showPass ? 'Ocultar contraseña' : 'Ver contraseña'}
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full justify-center py-3 text-sm">
              {loading ? 'Verificando acceso...' : 'Entrar al Sistema'}
            </button>
          </form>

          <p className="mt-8 text-center text-xs text-slate-400">
            © {new Date().getFullYear()} <strong className="text-slate-500">{company}</strong> · Operación 100% Local
          </p>
        </div>
      </div>
    </div>
  );
};
