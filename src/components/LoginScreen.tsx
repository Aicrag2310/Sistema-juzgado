import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Scale,
  ShieldCheck,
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

function getFormattedToday(): string {
  try {
    const str = new Date().toLocaleDateString('es-MX', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    return str.charAt(0).toUpperCase() + str.slice(1);
  } catch {
    return '';
  }
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onSuccess }) => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [info, setInfo] = useState<AuthInfo | null>(null);
  const [appVersion, setAppVersion] = useState('1.4.0');

  useEffect(() => {
    window.api.updates.getVersion().then(setAppVersion).catch(() => {});
    window.api.auth
      .info()
      .then((res) => {
        setInfo(res);
        const m = res.tema_modo === 'dark' ? 'dark' : 'light';
        applyTheme(res.tema_color || 'blue', m);
      })
      .catch(() => {});
  }, []);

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
  const todayLabel = getFormattedToday();

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-gradient-to-br from-[#060d1c] via-[#0c1b36] to-[#050a14] text-slate-100">
      {/* Filete dorado institucional en borde superior */}
      <div className="h-1 w-full bg-gradient-to-r from-amber-600/40 via-amber-400 to-amber-600/40" />

      {/* Fondo arquitectónico sutil: rejilla tenue + halos azul/oro + balanza en marca de agua */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(251,191,36,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(251,191,36,0.35) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
        }}
      />
      <div className="pointer-events-none absolute -left-40 top-10 h-[520px] w-[520px] rounded-full bg-blue-700/15 blur-3xl" />
      <div className="pointer-events-none absolute -right-32 bottom-0 h-[460px] w-[460px] rounded-full bg-amber-500/10 blur-3xl" />
      <Scale
        strokeWidth={0.6}
        className="pointer-events-none absolute -right-24 top-1/2 h-[540px] w-[540px] -translate-y-1/2 text-amber-300/[0.045]"
      />

      {/* Barra superior institucional discreta */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-6 pt-5 text-xs text-slate-400">
        <div className="flex items-center gap-2.5">
          <Scale className="h-4 w-4 text-amber-400" />
          <span className="font-semibold uppercase tracking-[0.18em] text-amber-200/90">
            {info?.distrito || 'DISTRITO JUDICIAL XI · COLOTLÁN, JALISCO'}
          </span>
        </div>
        <div className="hidden items-center gap-3 sm:flex">
          <span className="text-slate-300/80">{todayLabel}</span>
          <span className="h-3 w-px bg-slate-700" />
          <span className="rounded-full border border-amber-400/25 bg-amber-400/10 px-2.5 py-0.5 font-semibold text-amber-200">
            v{appVersion}
          </span>
        </div>
      </header>

      {/* Contenedor central del Login Judicial */}
      <main className="relative z-10 flex flex-1 items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-[980px] overflow-hidden rounded-3xl border border-amber-400/20 bg-[#0b1528]/85 shadow-[0_30px_90px_-15px_rgba(0,0,0,0.8)] backdrop-blur-xl">
          <div className="grid md:grid-cols-12">
            {/* Panel izquierdo: Placa solemne del Juzgado */}
            <div className="relative flex flex-col justify-between overflow-hidden border-b border-amber-400/15 bg-gradient-to-b from-[#102347] via-[#0b1a36] to-[#071124] p-8 md:col-span-5 md:border-b-0 md:border-r md:p-10">
              {/* Marco interior dorado sutil */}
              <div className="pointer-events-none absolute inset-4 rounded-2xl border border-amber-300/15" />

              <div className="relative z-10 flex flex-col items-center pt-2 text-center">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Sistema Oficial de Gestión
                </span>

                {/* Emblema FSGA */}
                <div className="relative mt-6 flex h-36 w-36 items-center justify-center">
                  <div className="absolute inset-2 rounded-full bg-amber-400/15 blur-2xl" />
                  <img
                    src="./logo.png"
                    alt="FSGA — Flavio Salvador García Álvarez"
                    className="relative h-36 w-36 object-contain drop-shadow-[0_14px_28px_rgba(0,0,0,0.65)]"
                  />
                </div>

                <h1 className="mt-5 font-serif text-2xl font-bold tracking-wide text-white">
                  Juzgado Penal
                </h1>

                {/* Separador ornamental con balanza */}
                <div className="my-3 flex w-full max-w-[200px] items-center gap-2.5">
                  <div className="h-px flex-1 bg-gradient-to-r from-transparent to-amber-400/60" />
                  <Scale className="h-3.5 w-3.5 text-amber-400" />
                  <div className="h-px flex-1 bg-gradient-to-l from-transparent to-amber-400/60" />
                </div>

                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-200/90">
                  Distrito Judicial XI
                </p>
                <p className="mt-2.5 max-w-[260px] text-xs leading-relaxed text-slate-300/80">
                  {info?.juzgado ||
                    'Juzgado de Control, Enjuiciamiento, Justicia Integral para Adolescentes y Ejecución Penal, con sede en Colotlán, Jalisco'}
                </p>
              </div>

              <div className="relative z-10 mt-8 border-t border-amber-400/15 pt-4 text-center">
                <p className="text-[11px] tracking-wide text-slate-400">
                  Libro de Gobierno · Audiencias · Medidas · Resoluciones · Estadística
                </p>
              </div>
            </div>

            {/* Panel derecho: Acceso oscuro ejecutivo */}
            <div className="flex flex-col justify-center bg-[#091224]/90 p-8 sm:p-12 md:col-span-7">
              <div className="mb-8">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-400">
                  Acceso al Expediente Judicial
                </p>
                <h2 className="mt-2 font-serif text-3xl font-bold tracking-tight text-white">
                  {greeting}
                </h2>
                <p className="mt-1.5 text-sm text-slate-400">
                  Ingresa tus credenciales para acceder a la gestión del juzgado.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                {info?.isDefaultPassword && (
                  <div className="flex items-start gap-2.5 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-3.5 text-xs text-amber-100">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <div>
                      <p className="font-bold text-amber-300">Acceso inicial temporal</p>
                      <p className="mt-0.5 text-amber-100/85">
                        Usuario: <strong className="text-white">admin</strong> · Contraseña:{' '}
                        <strong className="text-white">admin123</strong>. Puedes cambiarlos en <em>Configuración</em>.
                      </p>
                    </div>
                  </div>
                )}

                {error && (
                  <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm font-semibold text-rose-200">
                    {error}
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-300">
                    Usuario
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-amber-400/80" />
                    <input
                      type="text"
                      className="w-full rounded-xl border border-slate-700/90 bg-[#050b16]/90 py-3.5 pl-11 pr-4 text-sm font-medium text-white placeholder-slate-500 transition focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Escribe tu usuario"
                      autoFocus
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-300">
                    Contraseña
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-amber-400/80" />
                    <input
                      type={showPass ? 'text' : 'password'}
                      className="w-full rounded-xl border border-slate-700/90 bg-[#050b16]/90 py-3.5 pl-11 pr-11 text-sm font-medium text-white placeholder-slate-500 transition focus:border-amber-400/70 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Escribe tu contraseña"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:text-amber-300"
                      title={showPass ? 'Ocultar contraseña' : 'Ver contraseña'}
                    >
                      {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 px-5 py-3.5 text-sm font-extrabold tracking-wide text-slate-950 shadow-lg shadow-amber-500/20 transition hover:brightness-105 active:scale-[0.99] disabled:opacity-50"
                >
                  <span>{loading ? 'Verificando acceso...' : 'Ingresar al Sistema'}</span>
                  {!loading && <ArrowRight className="h-4 w-4" />}
                </button>
              </form>

              <div className="mt-9 flex items-center justify-between border-t border-slate-800 pt-5 text-[11px] text-slate-400">
                <span>
                  Desarrollado por <strong className="font-bold tracking-wide text-amber-300">{company}</strong>
                </span>
                <span>Uso exclusivo institucional</span>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Pie discreto inferior */}
      <footer className="relative z-10 pb-4 text-center text-[11px] text-slate-500">
        © {new Date().getFullYear()} {company} · Juzgado Penal Distrito XI, Colotlán, Jalisco
      </footer>
    </div>
  );
};
