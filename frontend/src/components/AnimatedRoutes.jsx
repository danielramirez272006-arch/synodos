import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { LayoutPublico } from '../layouts/LayoutPublico';
import { RutaPrivada } from './RutaPrivada';
import { RutaAdmin } from './RutaAdmin';
import { Home } from '../pages/Home';

const UsuarioPanel = lazy(() => import('../pages/UsuarioPanel').then((m) => ({ default: m.UsuarioPanel })));
const MapaPage = lazy(() => import('../pages/MapaPage').then((m) => ({ default: m.MapaPage })));
const TerrazasPage = lazy(() => import('../pages/TerrazasPage').then((m) => ({ default: m.TerrazasPage })));
const CopilotoPage = lazy(() => import('../pages/CopilotoPage').then((m) => ({ default: m.CopilotoPage })));
const Nosotros = lazy(() => import('../pages/Nosotros').then((m) => ({ default: m.Nosotros })));
const TerminosCondiciones = lazy(() => import('../pages/TerminosCondiciones').then((m) => ({ default: m.TerminosCondiciones })));
const Acceso = lazy(() => import('../pages/Acceso').then((m) => ({ default: m.Acceso })));
const Panel = lazy(() => import('../pages/Panel').then((m) => ({ default: m.Panel })));
const MinijuegoPage = lazy(() => import('../pages/MinijuegoPage').then((m) => ({ default: m.MinijuegoPage })));
const ReportarIncidenciaPage = lazy(() => import('../pages/ReportarIncidenciaPage').then((m) => ({ default: m.ReportarIncidenciaPage })));

function CargadorRuta() {
  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10 space-y-6 animate-pulse">
      <div className="space-y-3">
        <div className="h-5 w-36 rounded-full bg-[#501228]/20 dark:bg-[#F27B91]/15" />
        <div className="h-9 w-72 max-w-full rounded-2xl bg-current/10" />
        <div className="h-4 w-96 max-w-full rounded-xl bg-current/[0.06]" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-44 rounded-3xl border border-current/10 bg-current/[0.04] p-5 flex flex-col justify-between"
          >
            <div className="w-10 h-10 rounded-2xl bg-[#501228]/20 dark:bg-[#F27B91]/15" />
            <div className="space-y-2">
              <div className="h-4 w-3/4 rounded-lg bg-current/10" />
              <div className="h-3 w-full rounded-lg bg-current/[0.06]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Enrutador con code-splitting por ruta para reducir el bundle inicial.
 */
export function AnimatedRoutes() {
  const location = useLocation();

  return (
    <Suspense fallback={<CargadorRuta />}>
      <Routes location={location}>
      {/* Rutas Públicas de Synodos */}
      <Route element={<LayoutPublico />}>
        <Route path="/" element={<Home />} />
        <Route path="/mapa" element={<MapaPage />} />
        <Route path="/terrazas" element={<TerrazasPage />} />
        <Route path="/copiloto" element={<CopilotoPage />} />
        <Route path="/minijuego" element={<MinijuegoPage />} />
        <Route path="/nosotros" element={<Nosotros />} />
        <Route path="/reportar-incidencia" element={<RutaPrivada><ReportarIncidenciaPage /></RutaPrivada>} />
        <Route path="/terminos" element={<TerminosCondiciones />} />
        <Route path="/acceso" element={<Acceso />} />

        {/* Atajos de rutas de usuario redirigen al Portal Exclusivo de Usuarios */}
        <Route
          path="/explorar"
          element={
            <RutaPrivada modulo="usuario.explorar">
              <Navigate to="/usuario?tab=explorar" replace />
            </RutaPrivada>
          }
        />
        <Route
          path="/mis-planes"
          element={
            <RutaPrivada modulo="usuario.planes">
              <Navigate to="/usuario?tab=planes" replace />
            </RutaPrivada>
          }
        />
        <Route
          path="/favoritos"
          element={
            <RutaPrivada modulo="usuario.favoritos">
              <Navigate to="/usuario?tab=favoritos" replace />
            </RutaPrivada>
          }
        />
        <Route
          path="/mi-mascota"
          element={
            <RutaPrivada modulo="usuario.mascota">
              <Navigate to="/usuario?tab=mascota" replace />
            </RutaPrivada>
          }
        />
        <Route
          path="/perfil"
          element={
            <RutaPrivada modulo="usuario.cuenta">
              <Navigate to="/usuario?tab=cuenta" replace />
            </RutaPrivada>
          }
        />

        {/* Compatibilidad con rutas anteriores */}
        <Route path="/servicios" element={<Navigate to="/explorar" replace />} />
        <Route path="/emergencias" element={<Navigate to="/mi-mascota" replace />} />
      </Route>

      {/* Página Exclusiva de Usuarios (Portal independiente, logo apunta a /) */}
      <Route
        path="/usuario"
        element={
          <RutaPrivada modulo="nav.miEspacioCorto">
            <UsuarioPanel />
          </RutaPrivada>
        }
      />

      {/* Página Exclusiva de Administración (solo cuentas role === 'admin', logo apunta a /) */}
      <Route
        path="/panel"
        element={
          <RutaAdmin>
            <Panel />
          </RutaAdmin>
        }
      />

      {/* Redirección por defecto */}
      <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default AnimatedRoutes;
