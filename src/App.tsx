import React, { useEffect, useState } from 'react';
import { BellRing, Download } from 'lucide-react';
import { PageRoute, UpdateCheckResult, UserSession } from './types';
import { LoginScreen } from './components/LoginScreen';
import { Layout } from './components/Layout';
import { ToastContainer, ToastMessage } from './components/Toast';
import { UpdateModal } from './components/UpdateModal';
import { DashboardPage } from './pages/DashboardPage';
import { CausasPage } from './pages/CausasPage';
import { ExpedientePage } from './pages/ExpedientePage';
import { AudienciasPage } from './pages/AudienciasPage';
import { MedidasPage } from './pages/MedidasPage';
import { ResolucionesPage } from './pages/ResolucionesPage';
import { SeguimientoPage } from './pages/SeguimientoPage';
import { PromocionesPage } from './pages/PromocionesPage';
import { EstadisticaPage } from './pages/EstadisticaPage';
import { InventarioPage } from './pages/InventarioPage';
import { CatalogosPage } from './pages/CatalogosPage';
import { RespaldosPage } from './pages/RespaldosPage';
import { ConfiguracionPage } from './pages/ConfiguracionPage';
import { TutorialPage } from './pages/TutorialPage';
import { applyTheme, loadSavedThemeQuick } from './utils/theme';

export default function App() {
  const [user, setUser] = useState<UserSession | null>(null);
  const [companyName, setCompanyName] = useState('aicrag');
  const [route, setRoute] = useState<PageRoute>('dashboard');
  const [selectedCausaId, setSelectedCausaId] = useState<number | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Estado de actualizaciones
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);

  useEffect(() => {
    loadSavedThemeQuick();
    window.api.config
      .getAll()
      .then((cfg) => {
        if (cfg.compania) setCompanyName(cfg.compania);
        applyTheme(cfg.tema_color || 'blue', cfg.tema_modo || 'light');
      })
      .catch(() => {});

    // Revisión automática al abrir la app (silenciosa si no hay internet)
    window.api.updates
      .check()
      .then((res) => {
        if (res.status === 'update-available') {
          setUpdateInfo(res);
          setShowUpdateModal(true);
        }
      })
      .catch(() => {});
  }, []);

  const notify = (type: 'success' | 'error', text: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  };

  const openExpediente = (causaId: number) => {
    setSelectedCausaId(causaId);
    setRoute('expediente');
  };

  const handleUpdateFoundFromSettings = (info: UpdateCheckResult) => {
    setUpdateInfo(info);
    setShowUpdateModal(true);
  };

  const hasOptionalReminder =
    updateInfo && updateInfo.status === 'update-available' && !updateInfo.mandatory && !showUpdateModal;

  const updateModalEl =
    showUpdateModal && updateInfo && updateInfo.status === 'update-available' ? (
      <UpdateModal
        updateInfo={updateInfo}
        onDismissOptional={() => {
          if (!updateInfo.mandatory) setShowUpdateModal(false);
        }}
      />
    ) : null;

  if (!user) {
    return (
      <>
        <LoginScreen onSuccess={setUser} />
        {updateModalEl}
      </>
    );
  }

  return (
    <>
      <Layout
        user={user}
        companyName={companyName}
        route={route}
        onNavigate={setRoute}
        onOpenExpediente={openExpediente}
        onLogout={() => {
          setUser(null);
          setRoute('dashboard');
        }}
      >
        {/* Banner recordatorio persistente cuando omitió una actualización opcional */}
        {hasOptionalReminder && updateInfo.manifest && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 shadow-xs">
            <div className="flex items-center gap-2.5">
              <BellRing className="h-5 w-5 shrink-0 text-amber-600" />
              <p className="text-xs sm:text-sm">
                <strong>Recordatorio de actualización:</strong> está disponible la versión{' '}
                <strong>v{updateInfo.manifest.version}</strong> (actual: v{updateInfo.currentVersion}).{' '}
                {updateInfo.manifest.title ? `— ${updateInfo.manifest.title}` : ''}
              </p>
            </div>
            <button
              onClick={() => setShowUpdateModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-amber-700"
            >
              <Download className="h-3.5 w-3.5" /> Ver cambios y actualizar
            </button>
          </div>
        )}

        {route === 'dashboard' && <DashboardPage onNavigate={setRoute} onOpenExpediente={openExpediente} notify={notify} />}
        {route === 'causas' && <CausasPage onOpenExpediente={openExpediente} notify={notify} />}
        {route === 'expediente' && selectedCausaId !== null && (
          <ExpedientePage causaId={selectedCausaId} onBack={() => setRoute('causas')} notify={notify} />
        )}
        {route === 'audiencias' && <AudienciasPage onOpenExpediente={openExpediente} notify={notify} />}
        {route === 'medidas' && <MedidasPage notify={notify} />}
        {route === 'resoluciones' && <ResolucionesPage notify={notify} />}
        {route === 'seguimiento' && <SeguimientoPage notify={notify} />}
        {route === 'promociones' && <PromocionesPage notify={notify} />}
        {route === 'estadistica' && <EstadisticaPage notify={notify} />}
        {route === 'inventario' && <InventarioPage notify={notify} />}
        {route === 'catalogos' && <CatalogosPage notify={notify} />}
        {route === 'respaldos' && <RespaldosPage user={user} notify={notify} />}
        {route === 'configuracion' && (
          <ConfiguracionPage
            user={user}
            onUserUpdated={setUser}
            onCompanyUpdated={setCompanyName}
            onUpdateFound={handleUpdateFoundFromSettings}
            notify={notify}
          />
        )}
        {route === 'tutorial' && <TutorialPage onNavigate={setRoute} />}
      </Layout>

      {updateModalEl}
      <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />
    </>
  );
}
