import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarClock,
  FileText,
  FolderSearch,
  Gavel,
  HardDriveDownload,
  HelpCircle,
  Home,
  ListChecks,
  LogOut,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { PageRoute, UserSession } from '../types';

interface LayoutProps {
  user: UserSession;
  companyName: string;
  route: PageRoute;
  onNavigate: (route: PageRoute) => void;
  onOpenExpediente: (causaId: number) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

// Cambiar a true cuando se quiera volver a mostrar el apartado Tutorial / Ayuda en el menú
const SHOW_TUTORIAL_MENU = false;

const NAV_ITEMS: Array<{ id: PageRoute; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Índice General', icon: Home },
  { id: 'causas', label: 'Libro de Gobierno', icon: BookOpen },
  { id: 'audiencias', label: 'Audiencias', icon: CalendarClock },
  { id: 'medidas', label: 'Medidas, Prisión y S.C.P.', icon: ShieldCheck },
  { id: 'resoluciones', label: 'Órdenes, Sobres. y Sentencias', icon: Gavel },
  { id: 'seguimiento', label: 'Cierres, Apelaciones y Cateos', icon: ShieldAlert },
  { id: 'promociones', label: 'Promociones', icon: FileText },
  { id: 'estadistica', label: 'Estadística (Penales Orales)', icon: BarChart3 },
  { id: 'inventario', label: 'Inventario', icon: Package },
  { id: 'catalogos', label: 'Catálogos y Jueces', icon: ListChecks },
  { id: 'respaldos', label: 'Respaldos e Importar Excel', icon: HardDriveDownload },
  { id: 'configuracion', label: 'Configuración', icon: Settings },
  ...(SHOW_TUTORIAL_MENU ? [{ id: 'tutorial' as PageRoute, label: 'Tutorial / Ayuda', icon: HelpCircle }] : []),
];

export const Layout: React.FC<LayoutProps> = ({
  user,
  companyName,
  route,
  onNavigate,
  onOpenExpediente,
  onLogout,
  children,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem('aicrag_sidebar_open') !== '0';
    } catch {
      return true;
    }
  });
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{
    causas: Array<{ id: number; numero_causa: string; delito: string; imputados: string; estado: string; juez_turno?: string }>;
    audiencias: Array<{ id: number; causa_id: number | null; numero_causa: string; fecha: string; tipo_audiencia: string; juez?: string }>;
  } | null>(null);
  const [openSearch, setOpenSearch] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  const toggleSidebar = () => {
    setSidebarOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('aicrag_sidebar_open', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setOpenSearch(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  useEffect(() => {
    if (!query.trim()) {
      setResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      const res = await window.api.search.global(query);
      setResults(res);
      setOpenSearch(true);
    }, 180);
    return () => clearTimeout(timer);
  }, [query]);

  return (
    <div className="flex h-screen overflow-hidden bg-slate-100">
      {/* Sidebar ocultable con transición suave */}
      <aside
        className={`flex shrink-0 flex-col overflow-hidden bg-brand-900 text-white transition-all duration-200 ${
          sidebarOpen ? 'w-64' : 'w-0'
        }`}
      >
        <div className="flex w-64 items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center">
              <img src="./logo.png" alt="FSGA" className="h-full w-full object-contain drop-shadow-sm" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold leading-tight">Juzgado Penal XI</p>
              <p className="truncate text-[11px] text-white/70">Colotlán · {companyName}</p>
            </div>
          </div>
          <button
            onClick={toggleSidebar}
            className="rounded-lg p-1.5 text-white/70 transition hover:bg-white/10 hover:text-white"
            title="Ocultar menú lateral"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        </div>

        <nav className="no-scrollbar w-64 flex-1 space-y-0.5 overflow-y-auto px-3 py-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.id || (route === 'expediente' && item.id === 'causas');
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-1.5 text-left text-xs font-semibold transition ${
                  active
                    ? 'bg-white text-brand-900 shadow-sm'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="w-64 border-t border-white/10 px-3 py-2.5">
          <div className="mb-1.5 flex items-center justify-between rounded-xl bg-white/10 px-3 py-1.5 text-xs">
            <div className="min-w-0">
              <p className="truncate font-semibold text-white">{user.nombre}</p>
              <p className="truncate text-[11px] text-white/70">@{user.username} · {companyName}</p>
            </div>
            <button
              onClick={() => onNavigate('configuracion')}
              className="rounded-lg p-1.5 text-white/75 hover:bg-white/15 hover:text-white"
              title="Configuración"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
          <button
            onClick={onLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/90 transition hover:bg-rose-600 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Cerrar Sesión
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3 shadow-xs">
          <div className="flex flex-1 items-center gap-3">
            <button
              onClick={toggleSidebar}
              className="btn-secondary shrink-0 px-2.5 py-2"
              title={sidebarOpen ? 'Ocultar menú lateral' : 'Mostrar menú lateral'}
            >
              {sidebarOpen ? (
                <PanelLeftClose className="h-4 w-4 text-brand-700" />
              ) : (
                <PanelLeftOpen className="h-4 w-4 text-brand-700" />
              )}
              <span className="hidden text-xs sm:inline">{sidebarOpen ? 'Ocultar menú' : 'Mostrar menú'}</span>
            </button>

            <div ref={searchRef} className="relative w-full max-w-xl">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onFocus={() => results && setOpenSearch(true)}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar Causa, C.I., Imputado, Delito o Juez..."
                className="input-field pl-10"
              />
              {openSearch && results && (
                <div className="absolute left-0 right-0 top-11 z-40 max-h-96 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                  {results.causas.length === 0 && results.audiencias.length === 0 ? (
                    <p className="p-3 text-center text-sm text-slate-500">Sin resultados para "{query}"</p>
                  ) : (
                    <>
                      {results.causas.length > 0 && (
                        <div className="mb-2">
                          <p className="px-2 py-1 text-[11px] font-bold uppercase text-slate-400">Causas Penales</p>
                          {results.causas.map((c) => (
                            <button
                              key={c.id}
                              onClick={() => {
                                setOpenSearch(false);
                                setQuery('');
                                onOpenExpediente(c.id);
                              }}
                              className="flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-slate-50"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-brand-800">
                                  Causa {c.numero_causa}{' '}
                                  <span className="font-normal text-slate-500">· {c.delito || 'Sin delito'}</span>
                                </p>
                                <p className="truncate text-xs text-slate-600">
                                  {c.imputados ? `Imputado: ${c.imputados}` : ''}
                                  {c.juez_turno ? ` · Juez: ${c.juez_turno}` : ''}
                                </p>
                              </div>
                              <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                                {c.estado}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      {results.audiencias.length > 0 && (
                        <div>
                          <p className="px-2 py-1 text-[11px] font-bold uppercase text-slate-400">Audiencias</p>
                          {results.audiencias.map((a) => (
                            <button
                              key={a.id}
                              onClick={() => {
                                setOpenSearch(false);
                                setQuery('');
                                if (a.causa_id) onOpenExpediente(a.causa_id);
                                else onNavigate('audiencias');
                              }}
                              className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-50"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-slate-800">
                                  {a.numero_causa} — {a.tipo_audiencia}
                                </p>
                                {a.juez && <p className="truncate text-[11px] text-slate-500">Juez: {a.juez}</p>}
                              </div>
                              <span className="shrink-0 text-[11px] text-slate-500">{a.fecha}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={() => onNavigate('respaldos')}
              className="btn-secondary text-xs"
              title="Respaldar para llevar entre oficina y casa o importar Excels históricos"
            >
              <FolderSearch className="h-4 w-4 text-brand-700" />
              <span className="hidden md:inline">Oficina ↔ Casa</span>
            </button>
            <button
              onClick={() => onNavigate('configuracion')}
              className="btn-secondary px-2.5 py-2 text-xs"
              title="Configuración de usuario, temas y colores"
            >
              <Settings className="h-4 w-4 text-brand-700" />
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
};
