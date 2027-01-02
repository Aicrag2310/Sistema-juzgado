import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarClock,
  Eye,
  EyeOff,
  Lock,
  Moon,
  Sun,
  User,
} from 'lucide-react';
import { AuthInfo, UserSession } from '../types';
import { applyTheme } from '../utils/theme';

interface LoginScreenProps {
  onSuccess: (user: UserSession) => void;
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Buenos días';
  if (h < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onSuccess }) => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [info, setInfo] = useState<AuthInfo | null>(null);
  const [appVersion, setAppVersion] = useState('1.2.0');
  const [mode, setMode] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    window.api.updates.getVersion().then(setAppVersion).catch(() => {});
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
  const greeting = getGreeting();

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-slate-200 via-slate-100 to-blue-50/70 p-4 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 sm:p-8">
      {/* Detalles decorativos ambientales */}
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-brand-600/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-amber-500/10 blur-3xl" />

      {/* Botón modo claro/oscuro */}
      <button
        type="button"
        onClick={toggleQuickMode}
        className="btn-secondary fixed right-6 top-5 z-20 rounded-full px-3.5 py-2 text-xs shadow-md"
        title="Cambiar entre modo claro y oscuro"
      >
        {mode === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-brand-700" />}
        <span>{mode === 'dark' ? 'Modo Claro' : 'Modo Oscuro'}</span>
      </button>

      {/* Tarjeta principal con acento dorado superior */}
      <div className="relative z-10 w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_25px_70px_-15px_rgba(15,23,42,0.28)]">
        <div className="h-1.5 w-full bg-gradient-to-r from-brand-800 via-amber-400 to-brand-800" />

        <div className="grid md:grid-cols-12">
          {/* Panel izquierdo institucional premium */}
          <div className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-900 via-brand-800 to-slate-900 p-8 text-white md:col-span-5 md:p-10">
            <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-amber-400/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-white/5 blur-2xl" />

            <div className="relative z-10 flex flex-col items-center text-center">
              <div className="relative flex h-32 w-32 items-center justify-center">
                <div className="absolute inset-0 rounded-3xl bg-amber-300/20 blur-xl" />
                <img
                  src="./logo.png"
                  alt="FSGA — Flavio Salvador García Álvarez"
                  className="relative h-32 w-32 object-contain drop-shadow-[0_12px_24px_rgba(0,0,0,0.45)]"
                />
              </div>

              <h1 className="mt-5 text-xl font-extrabold tracking-tight text-white">
                Sistema de Gestión Judicial
              </h1>
              <div className="mx-auto my-2.5 h-px w-16 bg-gradient-to-r from-transparent via-amber-300/80 to-transparent" />
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-200/95">
                {info?.distrito || 'DISTRITO JUDICIAL XI — COLOTLÁN, JALISCO'}
              </p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-white/70">
                {info?.juzgado ||
                  'Juzgado de Control, Enjuiciamiento, Justicia Integral para Adolescentes y Ejecución Penal'}
              </p>
            </div>

            <div className="relative z-10 my-7 space-y-2.5 text-xs">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 backdrop-blur-xs">
                <BookOpen className="h-4 w-4 shrink-0 text-amber-300" />
                <span className="text-white/90">Expediente único por Causa Penal</span>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 backdrop-blur-xs">
                <CalendarClock className="h-4 w-4 shrink-0 text-amber-300" />
                <span className="text-white/90">Control de audiencias, medidas y plazos</span>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 backdrop-blur-xs">
                <BarChart3 className="h-4 w-4 shrink-0 text-amber-300" />
                <span className="text-white/90">Reportes oficiales y estadística mensual</span>
              </div>
            </div>

            <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-4 text-[11px] text-white/70">
              <span>
                Desarrollado por <strong className="font-bold tracking-wide text-amber-200">{company}</strong>
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-semibold text-white/90">
                v{appVersion}
              </span>
            </div>
          </div>

          {/* Panel derecho: acceso elegante */}
          <div className="flex flex-col justify-center p-8 sm:p-12 md:col-span-7">
            <div className="mb-8">
              <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-brand-700">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-600" />
                Portal Privado · {company}
              </span>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">
                {greeting}
              </h2>
              <p className="mt-1.5 text-sm text-slate-500">
                Ingresa tu usuario y contraseña para continuar con tu jornada de trabajo.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {info?.isDefaultPassword && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    <p className="font-bold">Acceso inicial temporal</p>
                    <p className="mt-0.5">
                      Usuario: <strong>admin</strong> · Contraseña: <strong>admin123</strong>. Puedes cambiarlos en{' '}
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
                  <User className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    className="input-field rounded-xl py-3 pl-11 pr-4 text-sm"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Escribe tu usuario"
                    autoFocus
                    required
                  />
                </div>
              </div>

              <div>
                <label className="label-field">Contraseña</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    className="input-field rounded-xl py-3 pl-11 pr-11 text-sm"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Escribe tu contraseña"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:text-slate-700"
                    title={showPass ? 'Ocultar contraseña' : 'Ver contraseña'}
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-primary mt-2 w-full justify-center rounded-xl py-3.5 text-sm font-bold shadow-md transition hover:shadow-lg"
              >
                <span>{loading ? 'Verificando acceso...' : 'Ingresar al Sistema'}</span>
                {!loading && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>

            <div className="mt-10 flex items-center justify-between border-t border-slate-100 pt-5 text-xs text-slate-400">
              <span>© {new Date().getFullYear()} {company}</span>
              <span>Juzgado Penal · Distrito XI</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
