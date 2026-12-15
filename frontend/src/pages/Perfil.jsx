import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CarnetDigital } from '../components/CarnetDigital';
import { QrCollar } from '../components/QrCollar';
import { SelectorFotoMascota } from '../components/SelectorFotoMascota';
import { AvatarUsuario, SelectorAvatarUsuario } from '../components/AvatarUsuario';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { PageWrapper } from '../components/PageWrapper';
import { Tabla, Tr, Td } from '../components/ui/Tabla';
import { AnimacionCierreSesion } from '../components/AnimacionCierreSesion';
import { ModalConfirmarCierre } from '../components/ModalConfirmarCierre';
import { useSesion } from '../hooks/useSesion';
import { api } from '../shared/services/api-client';
import { useIdioma } from '../context/IdiomaContext';
import { authService } from '../shared/services/auth-service';
import { abrirConfiguracionCookies } from '../shared/utils/cookie-consent';
import { obtenerFavoritosIds } from '../servicios/almacenamientoCliente';
import { getSavedPlanCodes } from '../shared/services/social-plans-service';
import { ownerPlacesService } from '../shared/services/owner-places-service';
import {
  User,
  Dog,
  ShieldCheck,
  Heart,
  Calendar,
  MapPin,
  Syringe,
  LogOut,
  Lock,
  Sparkles,
  Sliders,
  CheckCircle2,
  Save,
  AlertTriangle,
  Compass,
  ArrowRight,
  Trash2,
  FileCheck2,
  Cookie,
  KeyRound,
  Eye,
  EyeOff,
  Store,
  Award,
  Printer,
  Mail,
  Phone
} from 'lucide-react';

export function Perfil({ embebido = false }) {
  const {
    mascota,
    usuario,
    boveda,
    isLoggedIn,
    esAdmin,
    cerrarSesion,
    cargarBovedaBackend,
    guardarBovedaBackend,
    marcarPasswordCreada
  } = useSesion();
  const navigate = useNavigate();
  const location = useLocation();
  const { t, tl, idiomaActual } = useIdioma();
  const accesoDenegadoAdmin = Boolean(location.state?.accesoDenegadoAdmin);

  const [tabPerfil, setTabPerfil] = useState('cuenta'); // 'cuenta' | 'preferencias' | 'mascota' | 'privacidad'
  const [tabMascota, setTabMascota] = useState('pasaporte'); // 'pasaporte' | 'vacunacion' | 'collar'
  const [modalConfirmacionAbierto, setModalConfirmacionAbierto] = useState(false);
  const [animandoSalida, setAnimandoSalida] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [guardadoExito, setGuardadoExito] = useState('');
  const [errorGuardado, setErrorGuardado] = useState('');
  const [claveBaja, setClaveBaja] = useState('');
  const [eliminandoCuenta, setEliminandoCuenta] = useState(false);
  const [mensajeBaja, setMensajeBaja] = useState('');
  const [memoriaArgos, setMemoriaArgos] = useState(null);
  const [cargandoMemoriaArgos, setCargandoMemoriaArgos] = useState(false);
  const [borrandoMemoriaArgos, setBorrandoMemoriaArgos] = useState(false);
  const [errorMemoriaArgos, setErrorMemoriaArgos] = useState('');
  const [exitoMemoriaArgos, setExitoMemoriaArgos] = useState('');

  const [favoritosCount, setFavoritosCount] = useState(() => obtenerFavoritosIds().length);
  const [planesCount, setPlanesCount] = useState(() => getSavedPlanCodes().length);
  const [restaurantesDueno, setRestaurantesDueno] = useState([]);

  // Estado del usuario conectado
  const [perfilUsuario, setPerfilUsuario] = useState({
    nombre: usuario?.nombre || 'Usuario Synodos',
    correo: usuario?.correo || '',
    telefono: usuario?.telefono || '',
    ubicacionHabitual: usuario?.ubicacion || 'San José, Costa Rica',
    tieneMascota: Boolean(usuario?.tieneMascota),
    presupuestoHabitual: boveda?.budget_level || 'medio',
    intereses: boveda?.interests || ['Cafeterías de especialidad', 'Terrazas al aire libre'],
    notificacionesLluvia: boveda?.preferences?.notificacionesLluvia ?? true,
    notificacionesAcusticas: boveda?.preferences?.notificacionesAcusticas ?? true,
    notificacionesEventos: boveda?.preferences?.notificacionesEventos ?? false,
    compartirUbicacion: boveda?.preferences?.compartirUbicacion ?? true,
    avatar: usuario?.avatar || boveda?.preferences?.avatarUsuario || { tipo: 'auto', url: null, semilla: '' }
  });

  // Estado editable de la mascota propia del usuario
  const [formMascota, setFormMascota] = useState({
    nombre: mascota?.nombre && mascota.nombre !== 'Sin mascota registrada' ? mascota.nombre : '',
    especie: mascota?.especie || 'Canino',
    raza: mascota?.raza && mascota.raza !== 'Sin especificar' ? mascota.raza : '',
    pesoKg: mascota?.pesoKg > 0 ? String(mascota.pesoKg) : '',
    edadAnos: mascota?.edadAnos > 0 ? String(mascota.edadAnos) : '',
    microchipId: mascota?.microchipId && mascota.microchipId !== 'En trámite' ? mascota.microchipId : '',
    colorManto: mascota?.colorManto || '',
    foto: mascota?.foto || mascota?.photoUrl || null,
    alergias: Array.isArray(mascota?.alergias) ? mascota.alergias.join(', ') : ''
  });

  // Cargar bóveda real desde el backend al montar
  useEffect(() => {
    cargarBovedaBackend().catch(() => {});
  }, [cargarBovedaBackend]);

  useEffect(() => {
    if (tabPerfil !== 'privacidad' || !isLoggedIn) return undefined;
    let activo = true;
    setCargandoMemoriaArgos(true);
    setErrorMemoriaArgos('');
    api.get('/client/ai-memory')
      .then((data) => { if (activo) setMemoriaArgos(data); })
      .catch((err) => { if (activo) setErrorMemoriaArgos(err.message ? tl(err.message) : tl('No se pudo cargar la memoria de Argos.')); })
      .finally(() => { if (activo) setCargandoMemoriaArgos(false); });
    return () => { activo = false; };
  }, [tabPerfil, isLoggedIn, usuario?.id]);

  const handleBorrarMemoriaArgos = async () => {
    if (!window.confirm(tl('¿Borrar la memoria y el historial de conversación de Argos de tu cuenta? Esta acción no se puede deshacer.'))) return;
    setBorrandoMemoriaArgos(true);
    setErrorMemoriaArgos('');
    setExitoMemoriaArgos('');
    try {
      await api.delete('/client/ai-memory');
      setMemoriaArgos({ summary: '', updated_at: null, messages_saved: 0 });
      setExitoMemoriaArgos(tl('Se borraron la memoria y el historial de Argos de tu cuenta.'));
    } catch (err) {
      setErrorMemoriaArgos(err.message ? tl(err.message) : tl('No se pudo borrar la memoria de Argos.'));
    } finally {
      setBorrandoMemoriaArgos(false);
    }
  };

  // Cargar restaurantes del dueño para insignia y certificado identificativo
  useEffect(() => {
    if (!isLoggedIn) {
      setRestaurantesDueno([]);
      return;
    }
    let activo = true;
    setRestaurantesDueno([]);
    ownerPlacesService
      .getMyPlaces()
      .then((lista) => {
        if (activo && Array.isArray(lista)) {
          setRestaurantesDueno(lista);
        }
      })
      .catch(() => {});
    return () => {
      activo = false;
    };
  }, [isLoggedIn, usuario?.id, usuario?.correo]);

  const esDuenoLocal = usuario?.rol === 'business_owner' || restaurantesDueno.length > 0;
  const localPrincipalDueno = restaurantesDueno[0] || null;
  const folioCertificadoDueno = `SYN-LOCAL-${String(localPrincipalDueno?.id || usuario?.id || '2026')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(-6)
    .toUpperCase()}`;

  // Sincronizar contadores locales si cambian en otras vistas
  useEffect(() => {
    const syncLocal = () => {
      setFavoritosCount(obtenerFavoritosIds().length);
      setPlanesCount(getSavedPlanCodes().length);
    };
    window.addEventListener('gotox:favoritos', syncLocal);
    window.addEventListener('gotox:planes', syncLocal);
    return () => {
      window.removeEventListener('gotox:favoritos', syncLocal);
      window.removeEventListener('gotox:planes', syncLocal);
    };
  }, []);

  // Reflejar actualizaciones de Sesión / Backend en el formulario
  useEffect(() => {
    setPerfilUsuario((prev) => ({
      ...prev,
      nombre: usuario?.nombre || prev.nombre,
      correo: usuario?.correo || prev.correo,
      telefono: usuario?.telefono ?? prev.telefono,
      ubicacionHabitual: usuario?.ubicacion || prev.ubicacionHabitual,
      tieneMascota: usuario?.tieneMascota !== undefined ? Boolean(usuario.tieneMascota) : prev.tieneMascota,
      presupuestoHabitual: boveda?.budget_level || prev.presupuestoHabitual,
      intereses: Array.isArray(boveda?.interests) ? boveda.interests : prev.intereses,
      notificacionesLluvia: boveda?.preferences?.notificacionesLluvia ?? prev.notificacionesLluvia,
      notificacionesAcusticas: boveda?.preferences?.notificacionesAcusticas ?? prev.notificacionesAcusticas,
      notificacionesEventos: boveda?.preferences?.notificacionesEventos ?? prev.notificacionesEventos,
      compartirUbicacion: boveda?.preferences?.compartirUbicacion ?? prev.compartirUbicacion,
      avatar: usuario?.avatar || boveda?.preferences?.avatarUsuario || prev.avatar
    }));
  }, [usuario, boveda]);

  useEffect(() => {
    if (mascota) {
      setFormMascota({
        nombre: mascota.nombre && mascota.nombre !== 'Sin mascota registrada' ? mascota.nombre : '',
        especie: mascota.especie || 'Canino',
        raza: mascota.raza && mascota.raza !== 'Sin especificar' ? mascota.raza : '',
        pesoKg: mascota.pesoKg > 0 ? String(mascota.pesoKg) : '',
        edadAnos: mascota.edadAnos > 0 ? String(mascota.edadAnos) : '',
        microchipId: mascota.microchipId && mascota.microchipId !== 'En trámite' ? mascota.microchipId : '',
        colorManto: mascota.colorManto || '',
        foto: mascota.foto || mascota.photoUrl || null,
        alergias: Array.isArray(mascota.alergias) ? mascota.alergias.join(', ') : ''
      });
    }
  }, [mascota]);

  const handleSolicitarCierre = () => setModalConfirmacionAbierto(true);
  const handleConfirmarSalida = () => {
    setModalConfirmacionAbierto(false);
    setAnimandoSalida(true);
  };
  const handleCompletarSalida = () => {
    cerrarSesion();
    setAnimandoSalida(false);
    navigate('/acceso');
  };

  // Detección de cuenta vinculada con Google y estado de contraseña local
  const esCuentaGoogle =
    usuario?.authProvider === 'google' ||
    boveda?.preferences?.auth_provider === 'google' ||
    Boolean(boveda?.preferences?.google_picture);

  const tienePasswordLocal =
    usuario?.hasPassword !== undefined
      ? Boolean(usuario.hasPassword)
      : boveda?.preferences?.has_local_password !== undefined
      ? Boolean(boveda.preferences.has_local_password)
      : !esCuentaGoogle;

  // Estados para Establecer / Cambiar Contraseña Local (Opción 1 para cuentas Google)
  const [mostrarFormPassword, setMostrarFormPassword] = useState(false);
  const [passwordActual, setPasswordActual] = useState('');
  const [nuevaPassword, setNuevaPassword] = useState('');
  const [confirmarPassword, setConfirmarPassword] = useState('');
  const [verNuevaPassword, setVerNuevaPassword] = useState(false);
  const [guardandoPassword, setGuardandoPassword] = useState(false);
  const [mensajePasswordOk, setMensajePasswordOk] = useState('');
  const [errorPassword, setErrorPassword] = useState('');

  const reglasPassword = [
    { id: 'len', label: tl('8+ caracteres'), ok: nuevaPassword.length >= 8 },
    { id: 'case', label: tl('Mayúscula y minúscula'), ok: /[A-Z]/.test(nuevaPassword) && /[a-z]/.test(nuevaPassword) },
    { id: 'num', label: tl('Al menos 1 número'), ok: /[0-9]/.test(nuevaPassword) },
    { id: 'sym', label: tl('1 símbolo (@$!%*?&#._-)'), ok: /[^A-Za-z0-9]/.test(nuevaPassword) }
  ];
  const puntajePassword = reglasPassword.filter((r) => r.ok).length;

  const handleGuardarPassword = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setErrorPassword('');
    setMensajePasswordOk('');

    if (tienePasswordLocal && !passwordActual.trim()) {
      setErrorPassword(tl('Ingresa tu contraseña actual para confirmar el cambio.'));
      return;
    }
    if (puntajePassword < 4) {
      setErrorPassword(tl('La nueva contraseña debe cumplir los 4 requisitos de seguridad.'));
      return;
    }
    if (nuevaPassword !== confirmarPassword) {
      setErrorPassword(tl('Las contraseñas no coinciden.'));
      return;
    }

    setGuardandoPassword(true);
    try {
      const res = await authService.setPassword({
        newPassword: nuevaPassword,
        currentPassword: tienePasswordLocal ? passwordActual : ''
      });
      marcarPasswordCreada();
      setPasswordActual('');
      setNuevaPassword('');
      setConfirmarPassword('');
      setMostrarFormPassword(false);
      setMensajePasswordOk(res.message ? tl(res.message) : '');
      setTimeout(() => setMensajePasswordOk(''), 6000);
    } catch (err) {
      setErrorPassword(err?.message ? tl(err.message) : tl('No se pudo guardar la contraseña.'));
    } finally {
      setGuardandoPassword(false);
    }
  };

  // Estados para Baja del Sistema y Eliminación de Datos Personales (Ley N.º 8968 CR)
  const [mostrarFormBaja, setMostrarFormBaja] = useState(false);
  const [passwordBaja, setPasswordBaja] = useState('');
  const [motivoBaja, setMotivoBaja] = useState('Ejercicio de derecho de supresión (Art. 7 Ley N.º 8968)');
  const [confirmaBajaIrreversible, setConfirmaBajaIrreversible] = useState(false);
  const [procesandoBaja, setProcesandoBaja] = useState(false);
  const [errorBaja, setErrorBaja] = useState('');
  const [comprobanteBaja, setComprobanteBaja] = useState(null);

  const handleSolicitarEliminacionCuenta = async (e) => {
    e.preventDefault();
    setErrorBaja('');

    if (!tienePasswordLocal) {
      const correoIngresado = String(passwordBaja || '').trim().toLowerCase();
      const correoCuenta = String(perfilUsuario.correo || '').trim().toLowerCase();
      if (correoIngresado !== correoCuenta && correoIngresado !== 'eliminar') {
        setErrorBaja(`${tl('Escribe tu correo')} (${perfilUsuario.correo}) ${tl('para confirmar la baja.')}`);
        return;
      }
    } else if (!passwordBaja || passwordBaja.trim().length < 4) {
      setErrorBaja(t('perfil.errPassReq'));
      return;
    }
    if (!confirmaBajaIrreversible) {
      setErrorBaja(t('perfil.errChkReq'));
      return;
    }

    setProcesandoBaja(true);
    try {
      const res = await authService.deleteAccount({
        email: perfilUsuario.correo,
        ...(tienePasswordLocal ? { password: passwordBaja } : { confirmEmail: passwordBaja.trim() }),
        reason: motivoBaja
      });
      setComprobanteBaja(res);
      setTimeout(() => {
        cerrarSesion();
        navigate('/acceso', {
          replace: true,
          state: { cuentaEliminadaRecibo: res.receiptId }
        });
      }, 3200);
    } catch (err) {
      setErrorBaja(err?.message || t('perfil.errBajaGen'));
    } finally {
      setProcesandoBaja(false);
    }
  };

  const handleGuardarCambios = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setGuardando(true);
    setGuardadoExito('');
    setErrorGuardado('');

    try {
      const petPayload =
        perfilUsuario.tieneMascota && formMascota.nombre.trim()
          ? {
              nombre: formMascota.nombre.trim(),
              especie: formMascota.especie.trim() || 'Canino',
              raza: formMascota.raza.trim() || t('carnet.mestizo'),
              pesoKg: formMascota.pesoKg ? Number(formMascota.pesoKg) : 15,
              edadAnos: formMascota.edadAnos ? Number(formMascota.edadAnos) : 2,
              microchipId: formMascota.microchipId.trim(),
              colorManto: formMascota.colorManto.trim() || t('carnet.variado'),
              foto: formMascota.foto || null,
              alergias: formMascota.alergias
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
            }
          : null;

      await guardarBovedaBackend({
        name: perfilUsuario.nombre.trim(),
        phone: perfilUsuario.telefono.trim(),
        zone: perfilUsuario.ubicacionHabitual.trim(),
        has_pet: perfilUsuario.tieneMascota,
        budget_level: perfilUsuario.presupuestoHabitual,
        interests: perfilUsuario.intereses,
        avatar: perfilUsuario.avatar,
        preferences: {
          notificacionesLluvia: perfilUsuario.notificacionesLluvia,
          notificacionesAcusticas: perfilUsuario.notificacionesAcusticas,
          notificacionesEventos: perfilUsuario.notificacionesEventos,
          compartirUbicacion: perfilUsuario.compartirUbicacion,
          avatarUsuario: perfilUsuario.avatar
        },
        pet: petPayload
      });

      setGuardadoExito(t('perfil.msgGuardadoOk'));
      setTimeout(() => setGuardadoExito(''), 3500);
    } catch (err) {
      setErrorGuardado(err?.message || t('perfil.msgGuardadoErr'));
    } finally {
      setGuardando(false);
    }
  };

  const toggleInteres = (item) => {
    setPerfilUsuario((prev) => {
      const existe = prev.intereses.includes(item);
      return {
        ...prev,
        intereses: existe ? prev.intereses.filter((i) => i !== item) : [...prev.intereses, item]
      };
    });
  };

  const mascotaActualVista = {
    ...mascota,
    nombre: formMascota.nombre || mascota?.nombre || t('comun.miMascotaDefault'),
    especie: formMascota.especie || 'Canino',
    raza: formMascota.raza || t('carnet.mestizo'),
    pesoKg: formMascota.pesoKg ? Number(formMascota.pesoKg) : 15,
    edadAnos: formMascota.edadAnos ? Number(formMascota.edadAnos) : 2,
    microchipId: formMascota.microchipId || t('comun.enTramite'),
    colorManto: formMascota.colorManto || t('carnet.variado'),
    foto: formMascota.foto || null,
    photoUrl: formMascota.foto || null,
    tutor: {
      ...mascota?.tutor,
      nombre: perfilUsuario.nombre,
      correo: perfilUsuario.correo,
      telefono: perfilUsuario.telefono || t('comun.sinRegistrar')
    }
  };

  const interesesTraducidos = t('perfil.interesesOpc');
  const interesesCanonicos = [
    'Gastronomía de autor',
    'Cafeterías de especialidad',
    'Parques y senderos',
    'Terrazas al aire libre',
    'Museos y cultura',
    'Cervecerías artesanales',
    'Heladerías artesanales',
    'Miradores del GAM'
  ];
  const presupuestoLabel =
    perfilUsuario.presupuestoHabitual === 'economico'
      ? t('perfil.tierEconLabel')
      : perfilUsuario.presupuestoHabitual === 'premium'
      ? t('perfil.tierPremLabel')
      : t('perfil.tierModLabel');

  return (
    <PageWrapper className={embebido ? 'py-2' : 'py-8 md:py-14'}>
      <ModalConfirmarCierre
        isOpen={modalConfirmacionAbierto}
        onClose={() => setModalConfirmacionAbierto(false)}
        onConfirmar={handleConfirmarSalida}
        nombreUsuario={perfilUsuario.nombre}
      />

      <AnimacionCierreSesion
        visible={animandoSalida}
        nombreUsuario={perfilUsuario.nombre}
        onCompletado={handleCompletarSalida}
      />

      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-8">
        {accesoDenegadoAdmin && (
          <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-xs flex items-center gap-3">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              <strong>{t('perfil.adminAvisoTitulo')}:</strong> {t('perfil.adminAvisoDesc')}
            </span>
          </div>
        )}

        {/* Cabecera Visual Vibrante del Usuario */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="synodos-animated-border synodos-sheen relative rounded-3xl overflow-hidden border border-slate-200/80 dark:border-white/10 shadow-xl"
        >
          {/* Fondo ilustrado animado */}
          <div className="relative h-28 sm:h-32 overflow-hidden synodos-kenburns">
            <img
              src="/imagenes/usuario-espacio-art.svg"
              alt={tl('Espacio Personal Synodos')}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />
            <div className="absolute top-3 left-4 right-4 flex items-center justify-between gap-2">
              <span
                className="synodos-badge-pulse inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-gradient-to-r from-[#501228] via-[#9F1239] to-[#D97706] shadow-md"
                style={{ color: '#FFFFFF' }}
              >
                <Sparkles className="w-3 h-3" />
                <span>{tl('Mi Espacio Synodos')}</span>
              </span>
              {isLoggedIn && (
                <button
                  type="button"
                  onClick={handleSolicitarCierre}
                  className="synodos-chip-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-black/55 hover:bg-rose-700/90 backdrop-blur-md border border-white/20 shadow-sm cursor-pointer"
                  style={{ color: '#FFFFFF' }}
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t('nav.cerrarSesion')}</span>
                </button>
              )}
            </div>
          </div>

          <div className="p-5 sm:p-6 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md flex flex-col sm:flex-row sm:items-center justify-between gap-4 -mt-6 relative z-10 rounded-t-3xl">
            <div className="flex items-center gap-4">
              <div className="-mt-10 sm:-mt-12 p-1 rounded-3xl bg-white dark:bg-[#0F172A] shadow-lg ring-2 ring-[#F27B91]/50">
                <AvatarUsuario
                  nombre={perfilUsuario.nombre}
                  avatar={perfilUsuario.avatar}
                  size="lg"
                  mostrarPuntoOnline={true}
                />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="font-serif font-bold text-2xl sm:text-3xl text-[#111827] dark:text-white">
                    {perfilUsuario.nombre}
                  </h1>
                  <Badge variant="burdeos">
                    {esAdmin
                      ? t('perfil.rolAdmin')
                      : esDuenoLocal
                      ? tl('Dueño de Local Verificado')
                      : t('perfil.rolUsuario')}
                  </Badge>
                  {esDuenoLocal && (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-0.5 rounded-full border border-amber-300/80 dark:border-amber-700/50">
                      <Award className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      <span>
                        {localPrincipalDueno?.name
                          ? `${tl('Certificado:')} ${localPrincipalDueno.name}`
                          : tl('Certificado de Propietario')}
                      </span>
                    </span>
                  )}
                  {perfilUsuario.tieneMascota ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full border border-emerald-200/70 dark:border-emerald-800/40">
                      <Dog className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                      <span>{formMascota.nombre ? t('perfil.badgeMascota', { nombre: formMascota.nombre }) : t('perfil.badgeConMascota')}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-800 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 px-2.5 py-0.5 rounded-full border border-blue-200/70 dark:border-blue-800/40">
                      <User className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                      <span>{t('perfil.badgeExplorador')}</span>
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-2 flex-wrap">
                  <span>{perfilUsuario.correo}</span>
                  <span>&bull;</span>
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#F27B91]" />
                    {perfilUsuario.ubicacionHabitual}
                  </span>
                </p>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Tarjetas KPI Visuales de Resumen */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            {
              titulo: t('perfilKpi.favoritos'),
              valor: `${favoritosCount}`,
              sub: t('perfilKpi.lugaresGuardados'),
              icono: Heart,
              grad: 'from-rose-600 to-pink-500',
              onClick: () => navigate('/favoritos')
            },
            {
              titulo: t('perfilKpi.misPlanes'),
              valor: `${planesCount}`,
              sub: t('perfilKpi.itinerariosActivos'),
              icono: Calendar,
              grad: 'from-amber-600 to-orange-500',
              onClick: () => navigate('/mis-planes')
            },
            {
              titulo: t('perfilKpi.miMascota'),
              valor: formMascota.nombre || t('perfilKpi.sinRegistro'),
              sub: perfilUsuario.tieneMascota ? t('perfilKpi.pasaporteActivo') : t('perfilKpi.configurarFicha'),
              icono: Dog,
              grad: 'from-emerald-600 to-teal-500',
              onClick: () => setTabPerfil('mascota')
            },
            {
              titulo: esDuenoLocal ? t('perfilKpi.misLocales') : t('perfilKpi.explorarGam'),
              valor: esDuenoLocal ? `${restaurantesDueno.length}` : t('perfilKpi.mapaVivo'),
              sub: esDuenoLocal ? t('perfilKpi.portalPropietario') : t('perfilKpi.terrazasYRutas'),
              icono: esDuenoLocal ? Store : Compass,
              grad: 'from-violet-600 to-indigo-500',
              onClick: () => navigate(esDuenoLocal ? '/usuario?tab=restaurante' : '/explorar')
            }
          ].map((kpi, idx) => {
            const IconoKpi = kpi.icono;
            return (
              <motion.button
                key={kpi.titulo}
                type="button"
                onClick={kpi.onClick}
                initial={{ opacity: 0, y: 14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.35, delay: idx * 0.06 }}
                whileHover={{ y: -4, scale: 1.015 }}
                className="synodos-animated-border group text-left p-4 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/95 dark:bg-[#0F172A]/90 shadow-sm hover:shadow-lg transition-all flex items-center gap-3 cursor-pointer"
              >
                <div
                  className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${kpi.grad} flex items-center justify-center shrink-0 shadow-md group-hover:scale-105 transition-transform`}
                  style={{ color: '#FFFFFF' }}
                >
                  <IconoKpi className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {kpi.titulo}
                  </p>
                  <p className="font-serif font-bold text-base sm:text-lg text-[#111827] dark:text-white truncate">
                    {kpi.valor}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {kpi.sub}
                  </p>
                </div>
              </motion.button>
            );
          })}
        </div>

        {guardadoExito && (
          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 rounded-xl text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{guardadoExito}</span>
          </div>
        )}

        {errorGuardado && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-300 rounded-xl text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorGuardado}</span>
          </div>
        )}

        {/* Pestañas Segmentadas de la Página de Usuario */}
        <div className="p-1.5 rounded-2xl bg-slate-100/90 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 inline-flex items-center gap-1.5 overflow-x-auto max-w-full gotox-scrollbar">
          {[
            { id: 'cuenta', label: t('perfil.tabCuenta'), Icono: User },
            { id: 'preferencias', label: t('perfil.tabPreferencias'), Icono: Sliders },
            { id: 'mascota', label: t('perfil.tabMascota'), Icono: Dog },
            { id: 'privacidad', label: t('perfil.tabPrivacidad'), Icono: Lock }
          ].map(({ id, label, Icono }) => {
            const activa = tabPerfil === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTabPerfil(id)}
                style={activa ? { color: '#FFFFFF' } : undefined}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap flex items-center gap-2 cursor-pointer ${
                  activa
                    ? 'bg-[#501228] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/70 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/5'
                }`}
              >
                <Icono className="w-4 h-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* ============================================================
            1. MI CUENTA (INFORMACIÓN PERSONAL DEL USUARIO)
            ============================================================ */}
        {tabPerfil === 'cuenta' && (
          <form onSubmit={handleGuardarCambios} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-6">
              <Card className="p-6 border-slate-200/80 dark:border-white/10 space-y-5">
                {(() => {
                  const campos = [
                    Boolean(perfilUsuario.nombre?.trim()),
                    Boolean(perfilUsuario.correo?.trim()),
                    Boolean(perfilUsuario.telefono?.trim()),
                    Boolean(perfilUsuario.ubicacionHabitual?.trim())
                  ];
                  const completados = campos.filter(Boolean).length;
                  const pct = Math.round((completados / campos.length) * 100);
                  return (
                    <div className="pb-3 border-b border-slate-100 dark:border-white/10 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-serif font-bold text-lg text-[#111827] dark:text-white">
                          {t('perfil.infoUsuarioTitulo')}
                        </h3>
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/40">
                          {t('perfilKpi.perfilCompleto', { pct })}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#501228] via-[#9F1239] to-emerald-500 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })()}

                {/* Selector Interactivo de Avatar (Mascotas deterministas según nombre o subida de foto) */}
                <SelectorAvatarUsuario
                  nombre={perfilUsuario.nombre}
                  valor={perfilUsuario.avatar}
                  onChange={(nuevoAvatar) =>
                    setPerfilUsuario((prev) => ({ ...prev, avatar: nuevoAvatar }))
                  }
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="text-slate-600 dark:text-slate-300 block mb-1.5 font-semibold">{t('perfil.lblNombre')}</label>
                    <div className="relative">
                      <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={perfilUsuario.nombre}
                        onChange={(e) => setPerfilUsuario({ ...perfilUsuario, nombre: e.target.value })}
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#162032] text-slate-800 dark:text-white text-xs outline-none focus:ring-2 focus:ring-[#501228]/20 focus:border-[#501228] transition-all"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-slate-600 dark:text-slate-300 block mb-1.5 font-semibold">{t('perfil.lblCorreo')}</label>
                    <div className="relative">
                      <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        value={perfilUsuario.correo}
                        readOnly
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#162032]/70 text-slate-500 dark:text-slate-400 text-xs cursor-not-allowed"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-slate-600 dark:text-slate-300 block mb-1.5 font-semibold">{t('perfil.lblTelefono')}</label>
                    <div className="relative">
                      <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={perfilUsuario.telefono}
                        onChange={(e) => setPerfilUsuario({ ...perfilUsuario, telefono: e.target.value })}
                        placeholder={t('accesoExt.telefonoPlaceholder')}
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#162032] text-slate-800 dark:text-white text-xs outline-none focus:ring-2 focus:ring-[#501228]/20 focus:border-[#501228] transition-all"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-slate-600 dark:text-slate-300 block mb-1.5 font-semibold">{t('perfil.lblZona')}</label>
                    <div className="relative">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={perfilUsuario.ubicacionHabitual}
                        onChange={(e) => setPerfilUsuario({ ...perfilUsuario, ubicacionHabitual: e.target.value })}
                        placeholder={t('accesoExt.zonaPlaceholder')}
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#162032] text-slate-800 dark:text-white text-xs outline-none focus:ring-2 focus:ring-[#501228]/20 focus:border-[#501228] transition-all"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <Button type="submit" variant="primary" size="sm" disabled={guardando} className="gap-2">
                    <Save className="w-3.5 h-3.5" />
                    <span>{guardando ? t('comun.guardando') : t('perfil.guardarCambiosBtn')}</span>
                  </Button>
                </div>
              </Card>

              <Card className="p-6 border-slate-200/80 dark:border-white/10 space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-white/10">
                  <h3 className="font-serif font-bold text-lg text-[#111827] dark:text-white">
                    {t('perfil.modalidadTitulo')}
                  </h3>
                  <Badge variant={perfilUsuario.tieneMascota ? 'burdeos' : 'outline'}>
                    {perfilUsuario.tieneMascota ? t('perfil.conMascotaEstado') : t('perfil.sinMascotaEstado')}
                  </Badge>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {t('perfil.modalidadDesc')}
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setPerfilUsuario({ ...perfilUsuario, tieneMascota: true })}
                    style={perfilUsuario.tieneMascota ? { color: '#FFFFFF' } : undefined}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      perfilUsuario.tieneMascota
                        ? 'bg-[#501228] text-white border-[#501228] shadow-xs'
                        : 'bg-white dark:bg-[#162032] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-[#501228]/40'
                    }`}
                  >
                    {t('perfil.btnTengoMascota')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPerfilUsuario({ ...perfilUsuario, tieneMascota: false })}
                    style={!perfilUsuario.tieneMascota ? { color: '#FFFFFF' } : undefined}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      !perfilUsuario.tieneMascota
                        ? 'bg-[#501228] text-white border-[#501228] shadow-xs'
                        : 'bg-white dark:bg-[#162032] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-[#501228]/40'
                    }`}
                  >
                    {t('perfil.btnSoloAmigos')}
                  </button>
                </div>
              </Card>
            </div>

            {/* Columna derecha: Accesos rápidos personales */}
            <div className="lg:col-span-5 space-y-6">
              {esDuenoLocal && (
                <Card className="synodos-cert-border p-6 border border-amber-300/60 dark:border-amber-600/35 bg-gradient-to-br from-[#FFFDF9] via-white to-[#FDF6EC] dark:from-[#1B1622] dark:via-[#161B26] dark:to-[#1F1824] shadow-md space-y-4 relative overflow-hidden">
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-amber-200/70 dark:border-amber-700/30">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-xl bg-[#501228] flex items-center justify-center shrink-0 shadow-sm">
                        <Award className="w-5 h-5 text-amber-300" />
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-300">
                          {tl('Acreditación Oficial Synodos')}
                        </p>
                        <h3 className="font-serif font-bold text-lg text-[#111827] dark:text-white leading-tight">
                          {tl('Certificado de Dueño de Local')}
                        </h3>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300/70 dark:border-emerald-700/50 shrink-0">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {tl('Verificado')}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {tl('Synodos certifica que')} <strong className="text-slate-900 dark:text-white">{perfilUsuario.nombre}</strong> {tl('es propietario autorizado dentro de la red de comercios pet-friendly en Costa Rica.')}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs bg-white/80 dark:bg-black/20 p-3.5 rounded-xl border border-amber-200/60 dark:border-white/10">
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                        {tl('Folio de Certificado')}
                      </span>
                      <strong className="font-mono text-[#501228] dark:text-amber-300">
                        {folioCertificadoDueno}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                        {tl('Locales Acreditados')}
                      </span>
                      <strong className="text-slate-800 dark:text-white">
                        {restaurantesDueno.length > 0
                          ? restaurantesDueno.map((r) => r.name).join(', ')
                          : tl('Comercio en registro')}
                      </strong>
                    </div>
                    {localPrincipalDueno?.zone && (
                      <div>
                        <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                          {tl('Zona / Ubicación')}
                        </span>
                        <span className="text-slate-700 dark:text-slate-200 font-medium">
                          {localPrincipalDueno.zone}
                        </span>
                      </div>
                    )}
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                        {tl('Estado del Sello')}
                      </span>
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                        {tl('Activo • Pet-Friendly')}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Link
                      to="/usuario?tab=restaurante"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#501228] hover:bg-[#3f0e1f] transition-colors shadow-xs"
                      style={{ color: '#FFFFFF' }}
                    >
                      <Store className="w-3.5 h-3.5" />
                      <span>{tl('Gestionar Mi Local')}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-amber-300/80 dark:border-amber-700/50 bg-white dark:bg-[#162032] text-slate-700 dark:text-slate-200 hover:bg-amber-50 dark:hover:bg-amber-950/30 transition-colors"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>{tl('Imprimir Certificado')}</span>
                    </button>
                  </div>
                </Card>
              )}

              <Card className="p-6 border-slate-200/80 dark:border-white/10 space-y-4">
                <h3 className="font-serif font-bold text-lg text-[#111827] dark:text-white pb-2 border-b border-slate-100 dark:border-white/10">
                  {t('perfil.actividadTitulo')}
                </h3>
                <div className="space-y-3 text-xs">
                  <Link
                    to="/favoritos"
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#162032] hover:border hover:border-[#F27B91]/40 transition-all"
                  >
                    <span className="text-slate-600 dark:text-slate-300 flex items-center gap-2">
                      <Heart className="w-3.5 h-3.5 text-rose-500" />
                      {t('perfil.lugaresFavoritos')}
                    </span>
                    <strong className="text-slate-800 dark:text-white flex items-center gap-1">
                      {t('perfil.guardadosCount', { n: favoritosCount })} <ArrowRight className="w-3 h-3" />
                    </strong>
                  </Link>
                  <Link
                    to="/mis-planes"
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#162032] hover:border hover:border-[#F27B91]/40 transition-all"
                  >
                    <span className="text-slate-600 dark:text-slate-300 flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-[#F27B91]" />
                      {t('perfil.misPlanesItin')}
                    </span>
                    <strong className="text-slate-800 dark:text-white flex items-center gap-1">
                      {t('perfil.activosCount', { n: planesCount })} <ArrowRight className="w-3 h-3" />
                    </strong>
                  </Link>
                  <Link
                    to="/explorar"
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#162032] hover:border hover:border-[#F27B91]/40 transition-all"
                  >
                    <span className="text-slate-600 dark:text-slate-300 flex items-center gap-2">
                      <Compass className="w-3.5 h-3.5 text-emerald-500" />
                      {t('perfil.explorarCatalogo')}
                    </span>
                    <strong className="text-[#501228] dark:text-[#F27B91] flex items-center gap-1">
                      {t('perfil.abrirBtn')} <ArrowRight className="w-3 h-3" />
                    </strong>
                  </Link>
                </div>
              </Card>

              {/* Tarjeta Profesional: Agregar Contraseña en 1 Paso (Cuentas Google) o Cambiar Contraseña */}
              <Card className="p-6 border-slate-200/80 dark:border-white/10 space-y-4 text-left">
                <div className="flex items-start justify-between gap-3 pb-2 border-b border-slate-100 dark:border-white/10">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {esCuentaGoogle && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60">
                          <svg className="w-3 h-3" viewBox="0 0 24 24" aria-hidden="true">
                            <path
                              fill="#4285F4"
                              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                            />
                            <path
                              fill="#34A853"
                              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                            />
                            <path
                              fill="#FBBC05"
                              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                            />
                            <path
                              fill="#EA4335"
                              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                            />
                          </svg>
                          <span>{t('perfilSec.vinculadoGoogle')}</span>
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          tienePasswordLocal
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/50'
                            : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/50'
                        }`}
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>{tienePasswordLocal ? t('perfilSec.passConfigurada') : t('perfilSec.sinPassLocal')}</span>
                      </span>
                    </div>
                    <h3 className="font-serif font-bold text-base text-[#111827] dark:text-white">
                      {tienePasswordLocal ? t('perfilSec.tituloSeguridadPass') : t('perfilSec.tituloAgregarPass')}
                    </h3>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {tienePasswordLocal
                    ? t('perfilSec.descPassActiva')
                    : t('perfilSec.descSinPass')}
                </p>

                {mensajePasswordOk && (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{mensajePasswordOk}</span>
                  </div>
                )}

                {!tienePasswordLocal || mostrarFormPassword ? (
                  <div className="space-y-3 pt-1 text-xs">
                    {tienePasswordLocal && (
                      <div>
                        <label className="text-slate-500 dark:text-slate-400 block mb-1 font-medium">
                          {t('perfilSec.passActual')}
                        </label>
                        <input
                          type="password"
                          value={passwordActual}
                          onChange={(e) => setPasswordActual(e.target.value)}
                          placeholder={t('perfilSec.phPassActual')}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#162032] text-slate-800 dark:text-white text-xs"
                        />
                      </div>
                    )}

                    <div>
                      <label className="text-slate-500 dark:text-slate-400 block mb-1 font-medium">
                        {tienePasswordLocal ? t('perfilSec.nuevaPass') : t('perfilSec.crearPass')}
                      </label>
                      <div className="relative">
                        <input
                          type={verNuevaPassword ? 'text' : 'password'}
                          value={nuevaPassword}
                          onChange={(e) => setNuevaPassword(e.target.value)}
                          placeholder={t('perfilSec.phNuevaPass')}
                          className="w-full pl-3 pr-9 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#162032] text-slate-800 dark:text-white text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setVerNuevaPassword((v) => !v)}
                          aria-label={tl('Mostrar u ocultar contraseña')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                        >
                          {verNuevaPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    {nuevaPassword.length > 0 && (
                      <div className="space-y-1.5 p-2.5 rounded-xl bg-slate-50 dark:bg-[#162032]/70 border border-slate-200/70 dark:border-white/10">
                        <div className="grid grid-cols-4 gap-1">
                          {[1, 2, 3, 4].map((n) => (
                            <div
                              key={n}
                              className={`h-1.5 rounded-full transition-colors ${
                                puntajePassword >= n
                                  ? puntajePassword === 4
                                    ? 'bg-emerald-500'
                                    : puntajePassword >= 2
                                    ? 'bg-amber-500'
                                    : 'bg-rose-500'
                                  : 'bg-slate-200 dark:bg-white/10'
                              }`}
                            />
                          ))}
                        </div>
                        <div className="grid grid-cols-2 gap-1 pt-0.5">
                          {reglasPassword.map((r) => (
                            <span
                              key={r.id}
                              className={`text-[10px] flex items-center gap-1 ${
                                r.ok ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-400'
                              }`}
                            >
                              <span>{r.ok ? '✓' : '○'}</span>
                              <span>{r.label}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="text-slate-500 dark:text-slate-400 block mb-1 font-medium">
                        {t('perfilSec.confirmarPass')}
                      </label>
                      <input
                        type={verNuevaPassword ? 'text' : 'password'}
                        value={confirmarPassword}
                        onChange={(e) => setConfirmarPassword(e.target.value)}
                        placeholder={t('perfilSec.phRepetirPass')}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#162032] text-slate-800 dark:text-white text-xs"
                      />
                    </div>

                    {errorPassword && (
                      <p className="text-[11px] text-rose-500 font-semibold flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{errorPassword}</span>
                      </p>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        icon={KeyRound}
                        disabled={guardandoPassword || !nuevaPassword || !confirmarPassword}
                        onClick={handleGuardarPassword}
                      >
                        {guardandoPassword
                          ? t('comun.guardando')
                          : tienePasswordLocal
                          ? t('perfilSec.actualizarPass')
                          : t('perfilSec.agregarPass')}
                      </Button>
                      {tienePasswordLocal && mostrarFormPassword && (
                        <button
                          type="button"
                          onClick={() => {
                            setMostrarFormPassword(false);
                            setErrorPassword('');
                            setPasswordActual('');
                            setNuevaPassword('');
                            setConfirmarPassword('');
                          }}
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white"
                        >
                          {t('comun.cancelar')}
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      icon={KeyRound}
                      onClick={() => {
                        setMostrarFormPassword(true);
                        setErrorPassword('');
                        setMensajePasswordOk('');
                      }}
                    >
                      {t('perfilSec.cambiarPass')}
                    </Button>
                  </div>
                )}
              </Card>

              <Card className="p-6 border-rose-500/25 bg-rose-500/5 space-y-3 text-left">
                <h3 className="font-serif font-bold text-sm text-rose-500 flex items-center gap-2">
                  <Trash2 className="w-4 h-4" />
                  <span>{t('perfilSec.eliminarTitulo')}</span>
                </h3>
                <p className="text-[11px] opacity-80 leading-relaxed">
                  {tienePasswordLocal
                    ? t('perfilSec.eliminarDescPass')
                    : t('perfilSec.eliminarDescGoogle', { correo: perfilUsuario.correo })}
                </p>
                {mensajeBaja && (
                  <p className="text-[11px] text-rose-400 font-semibold">{mensajeBaja}</p>
                )}
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type={tienePasswordLocal ? 'password' : 'email'}
                    value={claveBaja}
                    onChange={(e) => setClaveBaja(e.target.value)}
                    placeholder={
                      tienePasswordLocal
                        ? t('perfilSec.phConfirmarPass')
                        : t('perfilSec.phEscribeCorreo', { correo: perfilUsuario.correo || '' })
                    }
                    aria-label={
                      tienePasswordLocal
                        ? tl('Confirma tu contraseña para eliminar cuenta')
                        : tl('Confirma tu correo electrónico para eliminar cuenta')
                    }
                    className="flex-1 px-3 py-2 rounded-xl border border-rose-500/30 bg-transparent text-xs outline-none"
                  />
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    icon={Trash2}
                    disabled={eliminandoCuenta || !claveBaja}
                    onClick={async () => {
                      setMensajeBaja('');
                      setEliminandoCuenta(true);
                      try {
                        const res = await authService.deleteAccount({
                          email: perfilUsuario.correo,
                          ...(tienePasswordLocal ? { password: claveBaja } : { confirmEmail: claveBaja.trim() })
                        });
                        cerrarSesion();
                        navigate('/acceso', {
                          replace: true,
                          state: { cuentaEliminadaRecibo: res.receiptId }
                        });
                      } catch (err) {
                        setMensajeBaja(
                          err?.message
                            ? tl(err.message)
                            : tienePasswordLocal
                              ? tl('Contraseña incorrecta o sesión no válida.')
                              : tl('El correo ingresado no coincide con el de tu cuenta.')
                        );
                      } finally {
                        setEliminandoCuenta(false);
                      }
                    }}
                  >
                    {eliminandoCuenta ? t('perfil.btnProcesando') : t('perfilSec.darDeBaja')}
                  </Button>
                </div>
              </Card>
            </div>
          </form>
        )}

        {/* ============================================================
            2. PREFERENCIAS DE SALIDA
            ============================================================ */}
        {tabPerfil === 'preferencias' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 space-y-6">
              <Card className="p-6 border-slate-200/80 dark:border-white/10 space-y-5">
                <div>
                  <h3 className="font-serif font-bold text-lg text-[#111827] dark:text-white">
                    {t('perfil.presupuestoTitulo')}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t('perfil.presupuestoDesc')}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { id: 'economico', label: t('perfil.tierEconLabel'), desc: t('perfil.tierEconDesc') },
                    { id: 'medio', label: t('perfil.tierModLabel'), desc: t('perfil.tierModDesc') },
                    { id: 'premium', label: t('perfil.tierPremLabel'), desc: t('perfil.tierPremDesc') }
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPerfilUsuario({ ...perfilUsuario, presupuestoHabitual: p.id })}
                      className={`p-4 rounded-2xl border text-left transition-all ${
                        perfilUsuario.presupuestoHabitual === p.id
                          ? 'bg-[#501228]/10 dark:bg-[#55152D]/30 border-[#501228] dark:border-[#F27B91] ring-1 ring-[#501228]'
                          : 'bg-white dark:bg-[#162032] border-slate-200 dark:border-white/10'
                      }`}
                    >
                      <span className="text-sm font-bold block text-slate-800 dark:text-white">{p.label}</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">{p.desc}</span>
                    </button>
                  ))}
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-white/10">
                  <h3 className="font-serif font-bold text-lg text-[#111827] dark:text-white mb-2">
                    {t('perfil.interesesTitulo')}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {interesesCanonicos.map((interes, idx) => {
                      const activo = perfilUsuario.intereses.includes(interes);
                      const etiqueta = (Array.isArray(interesesTraducidos) && interesesTraducidos[idx]) || interes;
                      return (
                        <button
                          key={interes}
                          type="button"
                          onClick={() => toggleInteres(interes)}
                          className={`text-xs px-3 py-1.5 rounded-full border transition-all ${
                            activo
                              ? 'bg-[#501228] text-white border-[#501228] shadow-xs'
                              : 'bg-white dark:bg-[#162032] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-slate-300'
                          }`}
                        >
                          {activo && '✓ '} {etiqueta}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-3">
                  <Button variant="primary" size="sm" disabled={guardando} onClick={handleGuardarCambios}>
                    {guardando ? t('comun.guardando') : t('perfil.guardarPrefsBtn')}
                  </Button>
                </div>
              </Card>
            </div>

            <div className="lg:col-span-4 space-y-6">
              <Card className="p-6 border-slate-200/80 dark:border-white/10 space-y-3">
                <div className="flex items-center gap-2 text-[#501228] dark:text-[#F27B91]">
                  <Sparkles className="w-4 h-4" />
                  <h4 className="font-serif font-bold text-sm text-[#111827] dark:text-white">{t('perfil.sugerenciaTitulo')}</h4>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t('perfil.sugerenciaCuerpo', { presupuesto: presupuestoLabel, zona: perfilUsuario.ubicacionHabitual })}
                </p>
              </Card>
            </div>
          </div>
        )}

        {/* ============================================================
            3. MI MASCOTA (DATOS EDITABLES + CARNET DIGITAL + QR)
            ============================================================ */}
        {tabPerfil === 'mascota' && (
          <div className="space-y-6">
            {!perfilUsuario.tieneMascota ? (
              <Card className="p-8 text-center max-w-xl mx-auto space-y-4 border-slate-200/80 dark:border-white/10">
                <div className="w-12 h-12 rounded-2xl bg-[#55152D]/20 text-[#F27B91] flex items-center justify-center mx-auto">
                  <Dog className="w-6 h-6" />
                </div>
                <h3 className="font-serif font-bold text-xl text-[#111827] dark:text-white">
                  {t('perfil.sinMascotaPerfilTitulo')}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {t('perfil.sinMascotaPerfilDesc')}
                </p>
                <div className="pt-2">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => setPerfilUsuario({ ...perfilUsuario, tieneMascota: true })}
                  >
                    {t('perfil.sinMascotaPerfilBtn')}
                  </Button>
                </div>
              </Card>
            ) : (
              <>
                <div className="flex items-center gap-2 border-b border-slate-200 dark:border-white/10 overflow-x-auto gotox-scrollbar pb-1">
                  <button
                    type="button"
                    onClick={() => setTabMascota('pasaporte')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                      tabMascota === 'pasaporte'
                        ? 'bg-[#501228] text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#162032]'
                    }`}
                  >
                    {t('perfil.subtabCarnet')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTabMascota('collar')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                      tabMascota === 'collar'
                        ? 'bg-[#501228] text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#162032]'
                    }`}
                  >
                    {t('perfil.subtabQr')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTabMascota('vacunacion')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                      tabMascota === 'vacunacion'
                        ? 'bg-[#501228] text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#162032]'
                    }`}
                  >
                    {t('perfil.subtabCartilla')}
                  </button>
                </div>

                {tabMascota === 'pasaporte' && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                    <div className="lg:col-span-5 space-y-4">
                      <CarnetDigital mascota={mascotaActualVista} interactivo={true} />
                      <p className="text-[11px] text-center text-slate-400">
                        {t('perfil.vistaCarnetHint')}
                      </p>
                    </div>

                    <div className="lg:col-span-7">
                      <Card className="p-6 border-slate-200/80 dark:border-white/10 space-y-4">
                        <h3 className="font-serif font-bold text-lg text-[#111827] dark:text-white pb-2 border-b border-slate-100 dark:border-white/10">
                          {t('perfil.editarMascotaTitulo')}
                        </h3>
                        <form onSubmit={handleGuardarCambios} className="space-y-4 text-xs">
                          <SelectorFotoMascota
                            valor={formMascota.foto}
                            onChange={(foto) => setFormMascota((prev) => ({ ...prev, foto }))}
                            nombreMascota={formMascota.nombre || t('accesoExt.tuPerroDefault')}
                            razaActual={formMascota.raza}
                            onSeleccionarPerfilRaza={({ raza, pesoKg, colorManto, foto }) => {
                              setFormMascota((prev) => ({
                                ...prev,
                                raza: raza || prev.raza,
                                pesoKg: pesoKg ? String(pesoKg) : prev.pesoKg,
                                colorManto: colorManto || prev.colorManto,
                                foto: foto || prev.foto
                              }));
                            }}
                          />

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label className="text-slate-500 dark:text-slate-400 block mb-1 font-medium">{t('perfil.lblNombreMascota')}</label>
                              <input
                                type="text"
                                value={formMascota.nombre}
                                onChange={(e) => setFormMascota({ ...formMascota, nombre: e.target.value })}
                                placeholder={t('mascotaPage.phNombre')}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#162032] text-slate-800 dark:text-white"
                              />
                            </div>
                            <div>
                              <label className="text-slate-500 dark:text-slate-400 block mb-1 font-medium">{t('perfil.lblRazaMascota')}</label>
                              <input
                                type="text"
                                value={formMascota.raza}
                                onChange={(e) => setFormMascota({ ...formMascota, raza: e.target.value })}
                                placeholder={t('mascotaPage.phRaza')}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#162032] text-slate-800 dark:text-white"
                              />
                            </div>
                            <div>
                              <label className="text-slate-500 dark:text-slate-400 block mb-1 font-medium">{t('perfil.lblPesoMascota')}</label>
                              <input
                                type="number"
                                step="0.1"
                                value={formMascota.pesoKg}
                                onChange={(e) => setFormMascota({ ...formMascota, pesoKg: e.target.value })}
                                placeholder="15"
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#162032] text-slate-800 dark:text-white"
                              />
                            </div>
                            <div>
                              <label className="text-slate-500 dark:text-slate-400 block mb-1 font-medium">{t('perfil.lblEdadMascota')}</label>
                              <input
                                type="number"
                                value={formMascota.edadAnos}
                                onChange={(e) => setFormMascota({ ...formMascota, edadAnos: e.target.value })}
                                placeholder="3"
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#162032] text-slate-800 dark:text-white"
                              />
                            </div>
                            <div>
                              <label className="text-slate-500 dark:text-slate-400 block mb-1 font-medium">{t('accesoExt.microchipOpc')}</label>
                              <input
                                type="text"
                                value={formMascota.microchipId}
                                onChange={(e) => setFormMascota({ ...formMascota, microchipId: e.target.value })}
                                placeholder="CRC-756-..."
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#162032] text-slate-800 dark:text-white"
                              />
                            </div>
                            <div>
                              <label className="text-slate-500 dark:text-slate-400 block mb-1 font-medium">{t('perfil.lblAlergiasMascota')}</label>
                              <input
                                type="text"
                                value={formMascota.alergias}
                                onChange={(e) => setFormMascota({ ...formMascota, alergias: e.target.value })}
                                placeholder={t('mascotaPage.phAlergias')}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#162032] text-slate-800 dark:text-white"
                              />
                            </div>
                          </div>

                          <div className="pt-2">
                            <Button type="submit" variant="primary" size="sm" disabled={guardando} className="gap-2">
                              <Save className="w-3.5 h-3.5" />
                              <span>{guardando ? t('comun.guardando') : t('perfil.guardarMascotaBtn')}</span>
                            </Button>
                          </div>
                        </form>
                      </Card>
                    </div>
                  </div>
                )}

                {tabMascota === 'collar' && (
                  <div className="max-w-2xl mx-auto">
                    <QrCollar mascota={mascotaActualVista} />
                  </div>
                )}

                {tabMascota === 'vacunacion' && (
                  <div className="space-y-4">
                    <div>
                      <h2 className="font-serif font-bold text-2xl text-[#111827] dark:text-white">
                        {t('perfil.esquemaTitulo')}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {t('perfil.esquemaSub')}
                      </p>
                    </div>

                    <Tabla headers={[t('perfil.thVacuna'), t('perfil.thUltima'), t('perfil.thProxima'), t('perfil.thEstado')]}>
                      {(mascota?.vacunacion || []).map((v, i) => {
                        const vacunaNombre =
                          i === 0
                            ? t('perfil.vacuna1Nombre')
                            : i === 1
                            ? t('perfil.vacuna2Nombre')
                            : i === 2
                            ? t('perfil.vacuna3Nombre')
                            : i === 3
                            ? t('perfil.vacuna4Nombre')
                            : v.nombre;
                        const estadoVac =
                          v.estado && v.estado.toLowerCase().includes('al d')
                            ? t('perfil.vacunaAlDia')
                            : t('perfil.vacunaProxima');
                        return (
                          <Tr key={i}>
                            <Td>
                              <div className="flex items-center gap-2">
                                <Syringe className="w-4 h-4 text-[#501228] dark:text-[#F27B91]" />
                                <span className="font-semibold text-slate-800 dark:text-white">{vacunaNombre}</span>
                              </div>
                            </Td>
                            <Td>
                              <span className="text-xs text-slate-600 dark:text-slate-300">{v.fecha}</span>
                            </Td>
                            <Td>
                              <span className="text-xs font-semibold text-slate-800 dark:text-white">{v.proxima}</span>
                            </Td>
                            <Td>
                              <Badge variant="success">{estadoVac}</Badge>
                            </Td>
                          </Tr>
                        );
                      })}
                    </Tabla>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ============================================================
            4. PRIVACIDAD & NOTIFICACIONES PERSONALES
            ============================================================ */}
        {tabPerfil === 'privacidad' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 space-y-6">
              <Card className="p-6 border-slate-200/80 dark:border-white/10 space-y-4">
                <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-100 dark:border-white/10">
                  <div>
                    <h3 className="font-serif font-bold text-lg text-[#111827] dark:text-white">{tl('Memoria de Argos')}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                      {tl('Argos conserva un resumen de tus preferencias y conversaciones para dar seguimiento. Puedes revisarlo y borrar toda la memoria cuando quieras. Los chats vencidos se eliminan después de un año.')}
                    </p>
                  </div>
                  <Sparkles className="w-5 h-5 text-[#F27B91] shrink-0 mt-1" />
                </div>

                {cargandoMemoriaArgos ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">{tl('Cargando memoria…')}</p>
                ) : errorMemoriaArgos ? (
                  <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">{tl(errorMemoriaArgos)}</p>
                ) : memoriaArgos?.summary ? (
                  <div className="rounded-xl bg-slate-50 dark:bg-[#162032] border border-slate-200/80 dark:border-white/10 p-4 space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{tl('Resumen guardado')}</p>
                    <p className="text-sm text-slate-800 dark:text-slate-100 whitespace-pre-wrap">{memoriaArgos.summary}</p>
                    {memoriaArgos.updated_at && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {tl('Actualizado:')} {new Date(memoriaArgos.updated_at).toLocaleString(idiomaActual.ttsLang)}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {tl('Todavía no hay un resumen guardado. Argos crea uno después de varias conversaciones.')} ({memoriaArgos?.messages_saved || 0})
                  </p>
                )}

                {exitoMemoriaArgos && <p role="status" className="text-xs text-emerald-700 dark:text-emerald-300">{exitoMemoriaArgos}</p>}
                <div>
                  <Button
                    variant="danger"
                    size="sm"
                    icon={Trash2}
                    disabled={cargandoMemoriaArgos || borrandoMemoriaArgos || !memoriaArgos?.messages_saved}
                    onClick={handleBorrarMemoriaArgos}
                  >
                    {borrandoMemoriaArgos ? tl('Borrando memoria…') : tl('Borrar memoria e historial de Argos')}
                  </Button>
                </div>
              </Card>

              <Card className="p-6 border-slate-200/80 dark:border-white/10 space-y-4">
                <h3 className="font-serif font-bold text-lg text-[#111827] dark:text-white pb-2 border-b border-slate-100 dark:border-white/10">
                  {t('perfil.privacidadTitulo')}
                </h3>
                <div className="space-y-4">
                  <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#162032] cursor-pointer">
                    <div>
                      <span className="text-xs font-semibold block text-slate-800 dark:text-white">{t('perfil.priv1Titulo')}</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">{t('perfil.priv1Desc')}</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={perfilUsuario.notificacionesLluvia}
                      onChange={(e) => setPerfilUsuario({ ...perfilUsuario, notificacionesLluvia: e.target.checked })}
                      className="w-4 h-4 rounded accent-[#501228]"
                    />
                  </label>

                  <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#162032] cursor-pointer">
                    <div>
                      <span className="text-xs font-semibold block text-slate-800 dark:text-white">{t('perfil.priv2Titulo')}</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">{t('perfil.priv2Desc')}</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={perfilUsuario.notificacionesAcusticas}
                      onChange={(e) => setPerfilUsuario({ ...perfilUsuario, notificacionesAcusticas: e.target.checked })}
                      className="w-4 h-4 rounded accent-[#501228]"
                    />
                  </label>

                  <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#162032] cursor-pointer">
                    <div>
                      <span className="text-xs font-semibold block text-slate-800 dark:text-white">{t('perfil.priv3Titulo')}</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">{t('perfil.priv3Desc')}</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={perfilUsuario.compartirUbicacion}
                      onChange={(e) => setPerfilUsuario({ ...perfilUsuario, compartirUbicacion: e.target.checked })}
                      className="w-4 h-4 rounded accent-[#501228]"
                    />
                  </label>
                </div>

                <div className="pt-2">
                  <Button variant="primary" size="sm" disabled={guardando} onClick={handleGuardarCambios}>
                    {guardando ? t('comun.guardando') : t('perfil.guardarConfigBtn')}
                  </Button>
                </div>
              </Card>

              {/* BAJA DEL SISTEMA Y ELIMINACIÓN DE DATOS PERSONALES (LEY N.º 8968 CR) */}
              <Card className="p-6 border-rose-300/80 dark:border-rose-800/50 bg-rose-50/30 dark:bg-rose-950/15 space-y-4">
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-rose-200/70 dark:border-rose-800/40">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-300/60 dark:border-rose-800/50 mb-1.5">
                      <Trash2 className="w-3 h-3" />
                      <span>{t('perfil.arcoTag')}</span>
                    </span>
                    <h3 className="font-serif font-bold text-lg text-[#111827] dark:text-white">
                      {t('perfil.arcoTitulo')}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                      {t('perfil.arcoDesc')}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-white dark:bg-[#162032] border border-slate-200/80 dark:border-white/10 space-y-1">
                    <span className="font-bold text-rose-700 dark:text-rose-300 block">
                      {t('perfil.arcoQueEliminaTitulo')}
                    </span>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {t('perfil.arcoQueEliminaDesc')}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white dark:bg-[#162032] border border-slate-200/80 dark:border-white/10 space-y-1">
                    <span className="font-bold text-slate-800 dark:text-white block">
                      {t('perfil.arcoQueConservaTitulo')}
                    </span>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {t('perfil.arcoQueConservaDesc')}
                    </p>
                  </div>
                </div>

                {comprobanteBaja ? (
                  <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 space-y-2 text-xs">
                    <div className="flex items-center gap-2 font-bold text-sm">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                      <span>{t('perfil.arcoProcesadaBadge', { id: comprobanteBaja.receiptId })}</span>
                    </div>
                    <p className="leading-relaxed">{comprobanteBaja.message}</p>
                    <p className="text-[11px] opacity-80">
                      {t('perfil.arcoProcesadaDesc', {
                        email: `${perfilUsuario.correo} (${new Date(comprobanteBaja.processedAt).toLocaleString(idiomaActual.ttsLang)})`
                      })}
                    </p>
                  </div>
                ) : !mostrarFormBaja ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {t('perfil.arcoRequeriraId')}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setMostrarFormBaja(true);
                        setErrorBaja('');
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-700 hover:bg-rose-800 transition-colors shadow-sm"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('perfil.arcoSolicitarBtn')}</span>
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={handleSolicitarEliminacionCuenta}
                    className="p-4 rounded-2xl bg-white dark:bg-[#111827] border border-rose-300 dark:border-rose-800/60 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5" />
                        <span>{t('perfil.arcoConfirmTitulo')}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setMostrarFormBaja(false)}
                        className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-white"
                      >
                        {t('comun.cancelar')}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                          {tienePasswordLocal
                            ? t('perfil.lblPassBaja')
                            : tl('Confirma tu correo electrónico (Cuenta Google)')}
                        </label>
                        <input
                          type={tienePasswordLocal ? 'password' : 'email'}
                          value={passwordBaja}
                          onChange={(e) => setPasswordBaja(e.target.value)}
                          placeholder={
                            tienePasswordLocal
                              ? t('perfil.phPassBaja')
                              : `${tl('Escribe')} ${perfilUsuario.correo || tl('tu correo')}`
                          }
                          required
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#162032] text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                          {t('perfil.lblMotivoBaja')}
                        </label>
                        <select
                          value={motivoBaja}
                          onChange={(e) => setMotivoBaja(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#162032] text-slate-900 dark:text-white"
                        >
                          <option value="Ejercicio de derecho de supresión (Art. 7 Ley N.º 8968)">
                            {t('perfil.motivoOpt1')}
                          </option>
                          <option value="Ya no utilizo la plataforma Synodos">
                            {t('perfil.motivoOpt2')}
                          </option>
                          <option value="Deseo revocar mi consentimiento y anonimizar mi historial">
                            {t('perfil.motivoOpt3')}
                          </option>
                        </select>
                      </div>
                    </div>

                    <label className="flex items-start gap-2.5 text-xs cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={confirmaBajaIrreversible}
                        onChange={(e) => setConfirmaBajaIrreversible(e.target.checked)}
                        className="mt-0.5 w-4 h-4 rounded accent-rose-700 shrink-0"
                      />
                      <span className="text-slate-700 dark:text-slate-300 leading-relaxed">
                        {t('perfil.chkConfirmBaja')} ({perfilUsuario.correo})
                      </span>
                    </label>

                    {errorBaja && (
                      <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{errorBaja}</span>
                      </div>
                    )}

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setMostrarFormBaja(false)}
                        className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-white/15"
                      >
                        {t('perfil.btnConservar')}
                      </button>
                      <button
                        type="submit"
                        disabled={procesandoBaja}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-700 hover:bg-rose-800 disabled:opacity-50 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>
                          {procesandoBaja ? t('perfil.btnProcesando') : t('perfil.btnConfirmarBaja')}
                        </span>
                      </button>
                    </div>
                  </form>
                )}
              </Card>
            </div>

            <div className="lg:col-span-4 space-y-4">
              <Card className="p-6 border-slate-200/80 dark:border-white/10 space-y-3">
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="w-5 h-5" />
                  <h4 className="font-serif font-bold text-sm text-[#111827] dark:text-white">
                    {t('perfil.govTitulo')}
                  </h4>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {t('perfil.govDesc')} (2026.11-CR-8968)
                </p>
                <div className="pt-2 space-y-2 border-t border-slate-100 dark:border-white/10 text-xs">
                  <Link
                    to="/terminos"
                    className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-[#162032] hover:bg-[#FDF2F4] dark:hover:bg-[#55152D]/30 font-semibold text-[#501228] dark:text-[#F27B91] transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <FileCheck2 className="w-4 h-4" />
                      <span>{t('perfil.verTerminosBtn')}</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={abrirConfiguracionCookies}
                    className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-[#162032] hover:bg-slate-100 dark:hover:bg-white/10 font-medium text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Cookie className="w-4 h-4 text-[#F27B91]" />
                      <span>{t('perfil.gestionarCookiesBtn')}</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </Card>
            </div>
          </div>
        )}
      </div>
    </PageWrapper>
  );
}
export default Perfil;
