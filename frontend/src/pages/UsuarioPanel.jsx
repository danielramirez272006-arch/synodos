import React, { Suspense, lazy, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LayoutUsuario } from '../layouts/LayoutUsuario';
const ExplorarPage = lazy(() => import('./ExplorarPage').then((m) => ({ default: m.ExplorarPage })));
const MisPlanesPage = lazy(() => import('./MisPlanesPage').then((m) => ({ default: m.MisPlanesPage })));
const FavoritosPage = lazy(() => import('./FavoritosPage').then((m) => ({ default: m.FavoritosPage })));
const MiMascotaPage = lazy(() => import('./MiMascotaPage').then((m) => ({ default: m.MiMascotaPage })));
const MiRestaurantePage = lazy(() => import('./MiRestaurantePage').then((m) => ({ default: m.MiRestaurantePage })));
const Perfil = lazy(() => import('./Perfil').then((m) => ({ default: m.Perfil })));
import { useSesion } from '../hooks/useSesion';
import { useIdioma } from '../context/IdiomaContext';
import { obtenerFavoritosIds } from '../servicios/almacenamientoCliente';
import { getSavedPlanCodes } from '../shared/services/social-plans-service';
import { Compass, Calendar, Heart, Dog, User, Store } from 'lucide-react';

const TABS_BASE = ['cuenta', 'explorar', 'planes', 'favoritos', 'mascota'];

/**
 * Página exclusiva para usuarios autenticados (/usuario).
 * Agrupa únicamente las herramientas personales del usuario:
 * Mi Cuenta, Explorar Lugares, Mis Planes, Favoritos y Mi Mascota
 * (y Mi Restaurante exclusivamente para cuentas de propietarios/business_owner).
 * Al presionar el logo GoToX en la barra lateral o móvil, regresa a la página principal (/).
 */
export function UsuarioPanel() {
  const { t, tl } = useIdioma();
  const { sesion, esAdmin } = useSesion();
  const esDuenoRestaurante = Boolean(
    esAdmin ||
      ['business_owner', 'owner', 'restaurant_owner', 'propietario'].includes(
        String(sesion?.usuario?.role || '').toLowerCase()
      )
  );
  const tabsValidas = esDuenoRestaurante ? [...TABS_BASE, 'restaurante'] : TABS_BASE;

  const [searchParams, setSearchParams] = useSearchParams();
  const tabQuery = searchParams.get('tab');
  const initialTab = tabsValidas.includes(tabQuery) ? tabQuery : 'cuenta';

  const [tabActiva, setTabActiva] = useState(initialTab);
  const [favoritosCount, setFavoritosCount] = useState(() => obtenerFavoritosIds().length);
  const [planesCount, setPlanesCount] = useState(() => getSavedPlanCodes().length);

  // Sincronizar si cambia ?tab=... en la URL y proteger la pestaña de propietario
  useEffect(() => {
    if (tabQuery && tabsValidas.includes(tabQuery) && tabQuery !== tabActiva) {
      setTabActiva(tabQuery);
    } else if (!esDuenoRestaurante && tabActiva === 'restaurante') {
      setTabActiva('cuenta');
      setSearchParams({ tab: 'cuenta' }, { replace: true });
    }
  }, [tabQuery, tabActiva, esDuenoRestaurante]);

  // Mantener contadores reactivos
  useEffect(() => {
    const actualizar = () => {
      setFavoritosCount(obtenerFavoritosIds().length);
      setPlanesCount(getSavedPlanCodes().length);
    };
    window.addEventListener('gotox:favoritos', actualizar);
    window.addEventListener('gotox:planes', actualizar);
    return () => {
      window.removeEventListener('gotox:favoritos', actualizar);
      window.removeEventListener('gotox:planes', actualizar);
    };
  }, []);

  const handleTabChange = (nuevaTab) => {
    if (nuevaTab === 'restaurante' && !esDuenoRestaurante) return;
    setTabActiva(nuevaTab);
    setSearchParams({ tab: nuevaTab }, { replace: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const tabsConfig = [
    { id: 'cuenta', label: t('usuario.cuenta'), icon: User },
    { id: 'explorar', label: t('usuario.explorar'), icon: Compass },
    { id: 'planes', label: t('usuario.planes'), icon: Calendar, badge: planesCount },
    { id: 'favoritos', label: t('usuario.favoritos'), icon: Heart, badge: favoritosCount },
    { id: 'mascota', label: t('usuario.mascota'), icon: Dog },
    ...(esDuenoRestaurante ? [{ id: 'restaurante', label: tl('Mi Restaurante'), icon: Store }] : [])
  ];

  return (
    <LayoutUsuario tabs={tabsConfig} tabActiva={tabActiva} onTabChange={handleTabChange}>
      <Suspense fallback={<div role="status" className="p-6 text-center text-sm opacity-70">{tl('Cargando sección…')}</div>}>
        {tabActiva === 'cuenta' && <Perfil embebido={true} />}
        {tabActiva === 'explorar' && <ExplorarPage />}
        {tabActiva === 'planes' && <MisPlanesPage />}
        {tabActiva === 'favoritos' && <FavoritosPage />}
        {tabActiva === 'mascota' && <MiMascotaPage />}
        {tabActiva === 'restaurante' && esDuenoRestaurante && <MiRestaurantePage />}
      </Suspense>
    </LayoutUsuario>
  );
}

export default UsuarioPanel;
