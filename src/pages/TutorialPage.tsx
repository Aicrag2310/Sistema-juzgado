import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  FileText,
  Gavel,
  HardDriveDownload,
  HelpCircle,
  Home,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { PageRoute } from '../types';

interface TutorialSection {
  id: string;
  title: string;
  summary: string;
  route: PageRoute;
  routeLabel: string;
  icon: React.FC<{ className?: string }>;
  color: string;
  steps: string[];
  tip: string;
}

const SECTIONS: TutorialSection[] = [
  {
    id: 'inicio',
    title: '1. Índice General, Buscador Rápido y Menú',
    summary: 'Cómo moverte rápido por todo el sistema y leer las alertas de vencimientos.',
    route: 'dashboard',
    routeLabel: 'Ir al Índice General',
    icon: Home,
    color: 'bg-blue-600',
    steps: [
      'En el Índice General tienes tarjetas de acceso directo a todos los módulos (igual que tu índice anterior en Excel, pero más rápido).',
      'En la barra superior hay un Buscador Rápido: escribe cualquier número de Causa (ej. 03/2026), Carpeta de Investigación, nombre de Imputado, Delito o apellido de un Juez y haz clic en el resultado para abrir su expediente.',
      'El recuadro de Alertas de Vencimientos te muestra en semáforo (rojo = vencido, amarillo = próximos 10 días) los plazos por vencer de Cierre de Investigación, Prisión Preventiva, Medidas Cautelares y Suspensión Condicional.',
      'Si quieres más espacio para ver tablas grandes, usa el botón "Ocultar menú" arriba a la izquierda y vuélvelo a mostrar cuando lo necesites.',
    ],
    tip: 'Usa el Buscador Rápido de arriba siempre que quieras consultar una causa sin importar en qué pantalla estés.',
  },
  {
    id: 'libro',
    title: '2. Libro de Gobierno, Causas y Expediente Único',
    summary: 'Aquí nace cada Causa Penal. Se captura una sola vez y alimenta todos los módulos.',
    route: 'causas',
    routeLabel: 'Ir a Libro de Gobierno',
    icon: BookOpen,
    color: 'bg-indigo-600',
    steps: [
      'Haz clic en "Nueva Causa Penal" y llena el número de causa (ej. 15/2026), Carpeta de Investigación, fecha, municipio, juez en turno y delito.',
      'En la parte inferior agrega uno o varios Imputados y Víctimas con sus botones "+ Imputado" y "+ Víctima".',
      'Al guardar, haz clic en el número azul de la causa (o en el ícono de ojito) para abrir su Expediente Completo 360°, donde verás juntas todas sus audiencias, medidas, órdenes, sentencias y promociones.',
      'Usa el botón verde "Libro de Gobierno (.xlsx)" o "Carpetas Casa (.xlsx)" para descargar el Excel con el nombre que tú elijas y compartirlo.',
    ],
    tip: 'Siempre registra primero la causa en Libro de Gobierno para que los demás módulos te autocompleten el delito, imputado, víctima y municipio.',
  },
  {
    id: 'audiencias',
    title: '3. Registro de Audiencias y Resumen por Juez',
    summary: 'Captura audiencias sin recapturar nombres y consulta totales por juez automáticamente.',
    route: 'audiencias',
    routeLabel: 'Ir a Audiencias',
    icon: CalendarClock,
    color: 'bg-violet-600',
    steps: [
      'Haz clic en "Nueva Audiencia" y escribe o elige la Causa Penal: el sistema llenará automáticamente Carpeta de Investigación, delito, municipio, juez, imputado y víctima.',
      'Elige el Tipo de Audiencia del catálogo, anota fecha, horario y el resultado/situación de la audiencia, y marca si fue En línea, Diferida o de Comunidad indígena.',
      'Para buscar las audiencias de un juez específico, escribe su nombre en el buscador "Buscar / filtrar por Juez..." o haz clic en "Ver Resumen por Juez" y da clic en su tarjeta.',
      'Al presionar "Descargar Excel", el archivo se genera con 3 pestañas listas: listado de Audiencias, Resumen por Juez y Resumen por Tipo de Audiencia.',
    ],
    tip: 'Ya no necesitas abrir archivos lentos de 100 MB: aquí las búsquedas son instantáneas.',
  },
  {
    id: 'medidas',
    title: '4. Medidas Cautelares, Prisión Preventiva y Suspensión Condicional',
    summary: 'Checkboxes de fracciones I–XIV (Art. 155 y 195 CNPP) y cálculo automático de vencimientos.',
    route: 'medidas',
    routeLabel: 'Ir a Medidas, Prisión y S.C.P.',
    icon: ShieldCheck,
    color: 'bg-emerald-600',
    steps: [
      'Usa las 3 pestañas superiores para cambiar entre Medidas Cautelares, Prisión Preventiva y Suspensión Condicional del Proceso.',
      'Al crear un registro y elegir la Causa, el imputado y la C.I. se llenan solos.',
      'Escribe el plazo (por ejemplo "6 MESES" o "1 AÑO") junto con la Fecha de Inicio y el sistema calculará automáticamente la Fecha Fenece.',
      'Marca las casillas de las fracciones (I a XIV) que correspondan y guarda. El semáforo te avisará antes de que venzan.',
    ],
    tip: 'Cuando una medida o suspensión concluya, edítala y cambia su estatus a CUMPLIDA o CONCLUIDA para que deje de salir en alertas.',
  },
  {
    id: 'resoluciones',
    title: '5. Órdenes, Sobreseimientos, Sentencias y Seguimiento',
    summary: 'Órdenes de aprehensión/comparecencia, sobreseimientos, sentencias, cierres y apelaciones.',
    route: 'resoluciones',
    routeLabel: 'Ir a Órdenes y Sentencias',
    icon: Gavel,
    color: 'bg-rose-600',
    steps: [
      'En "Órdenes, Sobres. y Sentencias" tienes 4 pestañas: Órdenes de Aprehensión, Órdenes de Comparecencia, Sobreseimiento y Sentencias.',
      'Al registrar un Sobreseimiento o una Sentencia, puedes dejar marcada la casilla para que el estado de la Causa en Libro de Gobierno se actualice automáticamente a SOBRESEÍDA o SENTENCIADA.',
      'En "Cierres, Apelaciones y Cateos" llevas el control de Cierre de Investigación Complementaria (calcula fecha fenece por meses), Apelaciones, Medidas de Protección / Órdenes de Cateo y Amparos.',
      'En "Promociones" capturas todos los escritos de oficialía de partes con búsqueda instantánea.',
    ],
    tip: 'Todos estos registros aparecen automáticamente en el Expediente 360° de la Causa y alimentan la Estadística Mensual.',
  },
  {
    id: 'estadistica',
    title: '6. Estadística Mensual Automática (6.- PENALES ORALES.xlsx)',
    summary: 'Genera el informe mensual oficial con 5 pestañas sin contar nada a mano.',
    route: 'estadistica',
    routeLabel: 'Ir a Estadística',
    icon: BarChart3,
    color: 'bg-amber-600',
    steps: [
      'Entra a "Estadística (Penales Orales)" y selecciona el Año y el Mes de Corte que aparecerá en el encabezado.',
      'Puedes revisar en pantalla las tablas mensuales de Indicadores Generales, Delitos por Mes, Audiencias por Tipo y Audiencias por Juez.',
      'Haz clic en el botón verde "Descargar 6.- PENALES ORALES.xlsx", ponle el nombre que quieras y guárdalo listo para enviar.',
    ],
    tip: 'Entre más completa esté tu captura diaria en Causas, Audiencias, Medidas y Sentencias, más exacta sale tu estadística mensual.',
  },
  {
    id: 'respaldos',
    title: '7. Trabajar Oficina ↔ Casa sin internet e Importar Excels',
    summary: 'Lleva todo tu trabajo en 1 solo archivo de ~2.5 MB en tu USB y migra tus Excels anteriores.',
    route: 'respaldos',
    routeLabel: 'Ir a Respaldos e Importar',
    icon: HardDriveDownload,
    color: 'bg-slate-700',
    steps: [
      'Primera vez (migrar tus Excels actuales): en la tarjeta verde elige la carpeta con tus Excels, escribe su contraseña de apertura y dale "Iniciar Migración". Tus Excels originales NO se modifican.',
      'Al salir de la oficina para trabajar en casa: da clic en "1. Exportar Respaldo (.db)" y guarda ese único archivo en tu memoria USB.',
      'Al llegar a tu casa (o de regreso a la oficina): abre la app, da clic en "2. Importar Respaldo (.db)" y elige el archivo de tu USB. El sistema siempre guarda copia de seguridad automática antes de reemplazar.',
      'Opcional: con el botón "3. Cambiar Ubicación (.db)" puedes apuntar directo a tu USB si prefieres trabajar siempre desde ella.',
    ],
    tip: 'Cada vez que abres el programa, se guarda automáticamente un respaldo de seguridad en la carpeta de backups de la computadora.',
  },
  {
    id: 'catalogos_config',
    title: '8. Catálogos de Jueces, Colores, Usuario y Actualizaciones',
    summary: 'Administra jueces/delitos, cambia colores o modo oscuro y cambia tu contraseña.',
    route: 'configuracion',
    routeLabel: 'Ir a Configuración',
    icon: Settings,
    color: 'bg-teal-600',
    steps: [
      'En "Catálogos y Jueces" puedes buscar cualquier Juez, Agente del M.P., Municipio, Delito o Tipo de Audiencia, ver en cuántos registros aparece, agregar nuevos o renombrar con el lápiz.',
      'En "Configuración" puedes elegir entre 6 temas de color, activar Modo Claro u Oscuro, y cambiar tu nombre de usuario y contraseña.',
      'Cuando tu laptop tenga internet, el sistema buscará mejoras automáticamente y te avisará qué cambios trae cada versión antes de instalarla.',
    ],
    tip: 'Si cambias de tema o modo oscuro, tu preferencia queda guardada para la próxima vez que abras el sistema.',
  },
];

const FAQS = [
  {
    q: '¿Necesito internet para usar el sistema?',
    a: 'No. Funciona 100% sin internet tanto en la oficina como en casa. Solo usa internet si deseas descargar una nueva actualización cuando haya una disponible.',
  },
  {
    q: '¿Cómo comparto un archivo con otra persona o con el Poder Judicial?',
    a: 'En cualquier módulo presiona el botón verde "Descargar Excel", escribe el nombre que tú quieras y guárdalo en el Escritorio o en tu USB para enviarlo por correo o WhatsApp.',
  },
  {
    q: '¿Si actualizo el programa pierdo mis causas o registros?',
    a: 'No. Tu base de datos se guarda aparte y además el sistema crea un respaldo automático antes de iniciar cualquier actualización.',
  },
  {
    q: '¿Qué pasa si intento registrar una causa, juez o audiencia que ya existe?',
    a: 'El sistema lo bloquea automáticamente y te avisa en pantalla. Detecta duplicados incluso si cambian acentos, mayúsculas, espacios o ceros a la izquierda (por ejemplo 3/2026 y 03/2026). En Causas incluso te ofrece un botón para abrir y editar la causa ya existente.',
  },
  {
    q: '¿Qué pasa si importo mis Excels dos veces por accidente?',
    a: 'No pasa nada: el importador detecta los registros ya existentes y evita crear duplicados.',
  },
];

export const TutorialPage: React.FC<{ onNavigate: (route: PageRoute) => void }> = ({ onNavigate }) => {
  const [search, setSearch] = useState('');
  const [openIds, setOpenIds] = useState<string[]>(['inicio', 'libro']);

  const toggle = (id: string) => {
    setOpenIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const filteredSections = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return SECTIONS;
    return SECTIONS.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        s.steps.some((st) => st.toLowerCase().includes(q)) ||
        s.tip.toLowerCase().includes(q)
    );
  }, [search]);

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="rounded-3xl bg-gradient-to-r from-brand-900 via-brand-800 to-brand-700 p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
              <Sparkles className="h-3.5 w-3.5" /> Guía Rápida del Usuario
            </span>
            <h1 className="mt-2.5 text-2xl font-extrabold">Tutorial Completo del Sistema</h1>
            <p className="mt-1 text-sm text-white/85">
              Aprende paso a paso cómo capturar causas, audiencias, medidas, descargar tus archivos de Excel y llevar tu trabajo entre la oficina y tu casa sin internet.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setOpenIds(SECTIONS.map((s) => s.id))}
              className="rounded-xl bg-white/15 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-white/25"
            >
              Expandir todo
            </button>
            <button
              type="button"
              onClick={() => setOpenIds([])}
              className="rounded-xl bg-white/10 px-3.5 py-2 text-xs font-bold text-white/90 transition hover:bg-white/20"
            >
              Contraer todo
            </button>
          </div>
        </div>

        {/* Flujo resumido en 4 pasos */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { num: '1', title: 'Importa o Registra', desc: 'Crea la Causa en Libro de Gobierno o importa tus Excels', icon: BookOpen },
            { num: '2', title: 'Captura Eventos', desc: 'Agrega audiencias, medidas, órdenes o sentencias', icon: FileText },
            { num: '3', title: 'Descarga Excel', desc: 'Exporta cualquier reporte o 6.- PENALES ORALES en 1 clic', icon: FileSpreadsheet },
            { num: '4', title: 'Respalda en USB', desc: 'Guarda 1 solo archivo .db para llevar entre oficina y casa', icon: HardDriveDownload },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.num} className="rounded-2xl bg-white/10 p-3.5 backdrop-blur-xs">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-xs font-extrabold text-brand-900">
                    {item.num}
                  </span>
                  <Icon className="h-4 w-4 text-white/90" />
                  <p className="text-xs font-bold text-white">{item.title}</p>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-white/80">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Buscador de temas */}
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            className="input-field pl-10"
            placeholder="Buscar en el tutorial (ej. USB, Excel, juez, respaldo, contraseña, estadística, prisión)..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              if (e.target.value.trim()) setOpenIds(SECTIONS.map((s) => s.id));
            }}
          />
        </div>
        <span className="text-xs font-semibold text-slate-500">{filteredSections.length} temas</span>
      </div>

      {/* Acordeones por módulo */}
      <div className="space-y-3">
        {filteredSections.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No se encontraron temas que coincidan con "{search}".
          </div>
        ) : (
          filteredSections.map((sec) => {
            const Icon = sec.icon;
            const isOpen = openIds.includes(sec.id);
            return (
              <div key={sec.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <button
                  type="button"
                  onClick={() => toggle(sec.id)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-slate-50"
                >
                  <div className="flex items-center gap-3.5">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white ${sec.color}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold text-slate-900 sm:text-base">{sec.title}</h2>
                      <p className="text-xs text-slate-500">{sec.summary}</p>
                    </div>
                  </div>
                  {isOpen ? (
                    <ChevronUp className="h-5 w-5 shrink-0 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-5 w-5 shrink-0 text-slate-400" />
                  )}
                </button>

                {isOpen && (
                  <div className="space-y-4 border-t border-slate-100 bg-slate-50/50 px-5 py-4">
                    <ul className="space-y-2.5 text-sm text-slate-700">
                      {sec.steps.map((step, i) => (
                        <li key={i} className="flex items-start gap-2.5">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-100 bg-brand-50 px-4 py-3">
                      <p className="text-xs text-brand-900">
                        <strong>Consejo práctico:</strong> {sec.tip}
                      </p>
                      <button
                        type="button"
                        onClick={() => onNavigate(sec.route)}
                        className="btn-primary shrink-0 py-1.5 text-xs"
                      >
                        {sec.routeLabel} <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Preguntas Frecuentes */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900">
          <HelpCircle className="h-5 w-5 text-brand-700" /> Preguntas Frecuentes
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {FAQS.map((f, i) => (
            <div key={i} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
              <p className="text-sm font-bold text-slate-900">{f.q}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{f.a}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
