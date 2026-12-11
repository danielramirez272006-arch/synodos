import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { CarnetDigital } from '../components/CarnetDigital';
import { SelectorFotoMascota } from '../components/SelectorFotoMascota';
import { ModalRecuperarClave } from '../components/ModalRecuperarClave';
import { BotonGoogleAcceso } from '../components/BotonGoogleAcceso';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { PageWrapper } from '../components/PageWrapper';
import { useSesion } from '../hooks/useSesion';
import { useTelemetria } from '../hooks/useTelemetria';
import { useTema } from '../context/TemaContext';
import { useIdioma } from '../context/IdiomaContext';
import { authService } from '../shared/services/auth-service';
import { ownerPlacesService } from '../shared/services/owner-places-service';
import { fileToCompressedDataUrl } from '../shared/services/pet-vision-service';
import {
  Dog,
  Store,
  Camera,
  ImagePlus,
  Trash2,
  Mail,
  Lock,
  CheckCircle2,
  ShieldCheck,
  Thermometer,
  LogIn,
  UserPlus,
  Shield,
  User,
  Phone,
  MapPin,
  AlertTriangle,
  KeyRound,
  ArrowLeft
} from 'lucide-react';

function evaluarFuerzaClave(clave) {
  const val = String(clave || '');
  const reglas = {
    longitud: val.length >= 8,
    mayuscula: /[A-Z]/.test(val),
    numero: /\d/.test(val),
    simbolo: /[^A-Za-z0-9]/.test(val)
  };
  const puntaje = Object.values(reglas).filter(Boolean).length;
  const nivel =
    puntaje <= 1 ? 'Débil' : puntaje === 2 ? 'Media' : puntaje === 3 ? 'Segura' : 'Muy segura';
  const color =
    puntaje <= 1 ? 'bg-rose-500' : puntaje === 2 ? 'bg-amber-500' : puntaje === 3 ? 'bg-sky-500' : 'bg-emerald-500';
  return { puntaje, nivel, color, reglas };
}

export function Acceso() {
  const navigate = useNavigate();
  const location = useLocation();
  const rutaDestino = location.state?.from || null;
  const moduloSolicitadoRaw = location.state?.modulo || null;
  const { loginConBackend, loginConGoogle, registrarConBackend, mascota } = useSesion();
  const telemetria = useTelemetria();
  const { esClaro, esMorado } = useTema();
  const { t, tl } = useIdioma();
  const moduloSolicitado = moduloSolicitadoRaw ? t(moduloSolicitadoRaw, moduloSolicitadoRaw) : null;

  const [modo, setModo] = useState(location.state?.modo === 'registro' ? 'registro' : 'login'); // 'login' | 'registro' | 'recuperar'

  // Estado de Inicio de Sesión
  const [correoLogin, setCorreoLogin] = useState('');
  const [claveLogin, setClaveLogin] = useState('');

  // Estado de Recuperación de Contraseña
  const [pasoRecuperacion, setPasoRecuperacion] = useState(1); // 1: solicitar código | 2: ingresar código y nueva clave
  const [correoRecuperar, setCorreoRecuperar] = useState('');
  const [codigoRecuperar, setCodigoRecuperar] = useState('');
  const [nuevaClaveRecuperar, setNuevaClaveRecuperar] = useState('');
  const [confirmarClaveRecuperar, setConfirmarClaveRecuperar] = useState('');

  // Estado de Registrar Usuario (arriba)
  const [nombreUsuario, setNombreUsuario] = useState('');
  const [correoRegistro, setCorreoRegistro] = useState('');
  const [claveRegistro, setClaveRegistro] = useState('');
  const [telefonoRegistro, setTelefonoRegistro] = useState('');
  const [ubicacionRegistro, setUbicacionRegistro] = useState(() => t('accesoExt.zonaDefault'));
  const [aceptaTerminosPrivacidad, setAceptaTerminosPrivacidad] = useState(false);

  // Estado de Información de Mascota (abajo de usuario)
  const [incluirMascota, setIncluirMascota] = useState(true);
  const [nombrePerro, setNombrePerro] = useState('');
  const [razaPerro, setRazaPerro] = useState('');
  const [pesoPerro, setPesoPerro] = useState('');
  const [microchipPerro, setMicrochipPerro] = useState('');
  const [fotoPerro, setFotoPerro] = useState(null);

  // Estado de Restaurante del Propietario (1 clic en Registro)
  const [incluirRestaurante, setIncluirRestaurante] = useState(false);
  const [restNombre, setRestNombre] = useState('');
  const [restCategoria, setRestCategoria] = useState('Cafetería & Bistro');
  const [restZona, setRestZona] = useState('Barrio Escalante');
  const [restDireccion, setRestDireccion] = useState('');
  const [restTelefono, setRestTelefono] = useState('');
  const [restHorario, setRestHorario] = useState('Lun - Dom 8:00 a.m. - 9:00 p.m.');
  const [restPrecio, setRestPrecio] = useState('$$');
  const [restPetFriendly, setRestPetFriendly] = useState('si');
  const [restDescripcion, setRestDescripcion] = useState('');
  const [restFotos, setRestFotos] = useState([]);
  const restFileInputRef = React.useRef(null);

  const [errores, setErrores] = useState({});
  const [errorBackend, setErrorBackend] = useState('');
  const [cuentaYaExiste, setCuentaYaExiste] = useState(false);
  const [exitoMensaje, setExitoMensaje] = useState('');
  const [modalRecuperarAbierto, setModalRecuperarAbierto] = useState(false);
  const [cargando, setCargando] = useState(false);

  // Soportar enlaces de recuperación enviados por Brevo (?reset_token=...&email=...)
  useEffect(() => {
    const searchStr = location.search || (typeof window !== 'undefined' ? window.location.search : '');
    if (!searchStr) return;
    const params = new URLSearchParams(searchStr);
    const resetTokenParam = params.get('reset_token');
    const emailParam = params.get('email');
    if (resetTokenParam) {
      setModo('recuperar');
      setPasoRecuperacion(2);
      setCodigoRecuperar(resetTokenParam);
      if (emailParam) {
        setCorreoRecuperar(emailParam);
        setCorreoLogin(emailParam);
      }
      setExitoMensaje(tl('Código cargado desde tu correo. Ingresa y confirma tu nueva contraseña para completar la recuperación.'));
      navigate('/acceso', { replace: true });
    }
  }, [location.search, navigate, tl]);

  const redirigirSegunRol = (role) => {
    if (role === 'admin') {
      const destinoAdmin = rutaDestino && rutaDestino !== '/acceso' ? rutaDestino : '/panel';
      navigate(destinoAdmin, { replace: true });
      return;
    }

    if (role === 'business_owner') {
      const destinoNegocio =
        rutaDestino && rutaDestino !== '/acceso'
          ? rutaDestino
          : '/usuario?tab=restaurante';
      navigate(destinoNegocio, { replace: true });
      return;
    }

    const destinoUsuario =
      rutaDestino && rutaDestino !== '/panel' && rutaDestino !== '/acceso'
        ? rutaDestino
        : '/usuario';
    navigate(destinoUsuario, { replace: true });
  };

  const validarLogin = () => {
    const err = {};
    const faltantes = [];
    if (!correoLogin.includes('@') || !correoLogin.includes('.')) {
      err.correoLogin = t('accesoExt.errCorreoValido');
      faltantes.push(tl('Correo electrónico válido'));
    }
    if (!claveLogin || claveLogin.length < 4) {
      err.claveLogin = t('accesoExt.errIngresaClave');
      faltantes.push(tl('Contraseña'));
    }
    setErrores(err);
    if (faltantes.length > 0) {
      setErrorBackend(`${tl('Falta información necesaria:')} ${faltantes.join(', ')}.`);
    }
    return Object.keys(err).length === 0;
  };

  const validarRegistro = () => {
    const err = {};
    const faltantes = [];
    if (!nombreUsuario.trim()) {
      err.nombreUsuario = t('accesoExt.errNombreReq');
      faltantes.push(tl('Nombre completo'));
    }
    if (!correoRegistro.includes('@') || !correoRegistro.includes('.')) {
      err.correoRegistro = t('accesoExt.errCorreoValido');
      faltantes.push(tl('Correo electrónico válido'));
    }
    if (!claveRegistro || claveRegistro.length < 8 || !/[a-zA-Z]/.test(claveRegistro) || !/\d/.test(claveRegistro)) {
      err.claveRegistro = tl('Mínimo 8 caracteres, incluyendo al menos una letra y un número.');
      faltantes.push(tl('Contraseña (mín. 8 caracteres, letra y número)'));
    }
    if (incluirMascota) {
      if (!nombrePerro.trim()) {
        err.nombrePerro = t('accesoExt.errNombreMascota');
        faltantes.push(tl('Nombre de tu mascota'));
      }
      if (!razaPerro.trim()) {
        err.razaPerro = t('accesoExt.errRazaReq');
        faltantes.push(tl('Raza o especie de tu mascota'));
      }
      if (pesoPerro && Number(pesoPerro) <= 0) {
        err.pesoPerro = t('accesoExt.errPesoValido');
        faltantes.push(tl('Peso válido de tu mascota'));
      }
    }
    if (incluirRestaurante) {
      if (!restNombre.trim()) {
        err.restNombre = tl('Ingresa el nombre de tu restaurante o comercio.');
        faltantes.push(tl('Nombre del restaurante'));
      }
      if (!restDireccion.trim()) {
        err.restDireccion = tl('Ingresa la dirección exacta del restaurante.');
        faltantes.push(tl('Dirección del restaurante'));
      }
    }
    if (!aceptaTerminosPrivacidad) {
      err.aceptaTerminosPrivacidad = t('accesoExt.errAceptarTerminos');
      faltantes.push(tl('Aceptar términos y privacidad'));
    }
    setErrores(err);
    if (faltantes.length > 0) {
      setErrorBackend(`${tl('Falta información necesaria para crear tu cuenta:')} ${faltantes.join(' · ')}.`);
    }
    return Object.keys(err).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorBackend('');
    setCuentaYaExiste(false);
    setExitoMensaje('');

    if (modo === 'recuperar') {
      if (pasoRecuperacion === 1) {
        if (!correoRecuperar.includes('@') || !correoRecuperar.includes('.')) {
          setErrores({ correoRecuperar: t('accesoExt.errCorreoRec') });
          return;
        }
        setErrores({});
        setCargando(true);
        try {
          const res = await authService.forgotPassword({ email: correoRecuperar.trim() });
          setExitoMensaje(
            res.message
              ? tl(res.message)
              : tl('Si el correo está registrado, revisa tu bandeja de entrada para obtener el código temporal.')
          );
          if (!import.meta.env?.PROD && res.demoToken) {
            setCodigoRecuperar(res.demoToken);
          }
          setPasoRecuperacion(2);
        } catch (err) {
          setErrorBackend(err?.message || t('accesoExt.errNoPudoRec'));
        } finally {
          setCargando(false);
        }
        return;
      }

      // Paso 2: validar código y nueva contraseña
      const errRec = {};
      if (!codigoRecuperar.trim()) errRec.codigoRecuperar = t('accesoExt.errCodigoRec');
      if (!nuevaClaveRecuperar || nuevaClaveRecuperar.length < 8 || !/[a-zA-Z]/.test(nuevaClaveRecuperar) || !/\d/.test(nuevaClaveRecuperar)) {
        errRec.nuevaClaveRecuperar = tl('Mínimo 8 caracteres, incluyendo al menos una letra y un número.');
      }
      if (nuevaClaveRecuperar !== confirmarClaveRecuperar) {
        errRec.confirmarClaveRecuperar = t('accesoExt.errClavesNoCoinciden');
      }
      if (Object.keys(errRec).length > 0) {
        setErrores(errRec);
        return;
      }
      setErrores({});
      setCargando(true);
      try {
        const res = await authService.resetPassword({
          email: correoRecuperar.trim(),
          token: codigoRecuperar.trim(),
          newPassword: nuevaClaveRecuperar
        });
        setExitoMensaje(res.message);
        setCorreoLogin(correoRecuperar.trim());
        setTimeout(() => {
          setModo('login');
          setPasoRecuperacion(1);
          setNuevaClaveRecuperar('');
          setConfirmarClaveRecuperar('');
        }, 1100);
      } catch (err) {
        setErrorBackend(err?.message || t('accesoExt.errNoPudoRest'));
      } finally {
        setCargando(false);
      }
      return;
    }
    if (modo === 'login') {
      if (!validarLogin()) return;
      setCargando(true);
      try {
        const data = await loginConBackend({
          email: correoLogin.trim(),
          password: claveLogin
        });
        const rol = data?.user?.role || 'client';
        setExitoMensaje(
          rol === 'admin'
            ? t('accesoExt.okAdmin')
            : t('accesoExt.okUser')
        );
        setTimeout(() => {
          setCargando(false);
          redirigirSegunRol(rol);
        }, 400);
      } catch (err) {
        setCargando(false);
        setErrorBackend(
          err?.message || t('accesoExt.errLoginFallback')
        );
      }
      return;
    }

    // Modo Registrar Usuario (+ info mascota opcional abajo)
    if (!validarRegistro()) return;
    setCargando(true);
    try {
      const petPayload = incluirMascota
        ? {
            nombre: nombrePerro.trim(),
            especie: t('accesoExt.especieCanino'),
            raza: razaPerro.trim() || t('carnet.mestizo'),
            pesoKg: pesoPerro ? Number(pesoPerro) : 15,
            microchipId: microchipPerro.trim() || '',
            foto: fotoPerro
          }
        : null;

      const data = await registrarConBackend({
        name: nombreUsuario.trim(),
        email: correoRegistro.trim(),
        password: claveRegistro,
        phone: telefonoRegistro.trim() || null,
        zone: ubicacionRegistro.trim() || t('accesoExt.zonaDefault'),
        hasPet: incluirMascota,
        pet: petPayload,
        hasRestaurant: incluirRestaurante,
        role: incluirRestaurante ? 'business_owner' : 'client',
        acceptTerms: true,
        acceptPrivacy: true,
        termsVersion: '2026.11-CR-8968'
      });

      if (incluirRestaurante) {
        await ownerPlacesService.createPlace({
          name: restNombre.trim(),
          category: restCategoria,
          district: restZona,
          address: restDireccion.trim(),
          phone: restTelefono.trim() || telefonoRegistro.trim() || '',
          schedule_info: restHorario.trim() || 'Lun - Dom 8:00 a.m. - 9:00 p.m.',
          price_level: restPrecio,
          pet_friendly: restPetFriendly,
          descripcion: restDescripcion.trim(),
          photos: restFotos
        });
      }

      setExitoMensaje(t('accesoExt.okRegistro'));
      setTimeout(() => {
        setCargando(false);
        redirigirSegunRol(incluirRestaurante ? 'business_owner' : (data?.user?.role || 'client'));
      }, 450);
    } catch (err) {
      setCargando(false);
      const msg = String(err?.message || '');
      const esDuplicado =
        err?.status === 409 ||
        /ya se encuentra registrado|ya existente|already_registered/i.test(msg);
      if (esDuplicado) {
        setCuentaYaExiste(true);
        setErrorBackend(
          tl('Cuenta o usuario ya existente con este correo electrónico. Inicia sesión para acceder a tu cuenta.')
        );
      } else {
        setErrorBackend(msg ? tl(msg) : t('accesoExt.errRegistroFallback'));
      }
    }
  };

  const handleGoogleCredential = React.useCallback(async (credential) => {
    if (modo === 'registro' && !aceptaTerminosPrivacidad) {
      setErrores((prev) => ({ ...prev, aceptaTerminosPrivacidad: t('accesoExt.errAceptarTerminos') }));
      setErrorBackend(tl('Debes aceptar los Términos, Condiciones y Política de Privacidad antes de registrarte con Google.'));
      return;
    }
    setErrorBackend('');
    setCuentaYaExiste(false);
    setExitoMensaje('');
    setCargando(true);
    try {
      const data = await loginConGoogle({ credential });
      const rol = data?.user?.role || 'client';
      const yaExistia = data?.is_new_user === false;
      setExitoMensaje(
        yaExistia
          ? tl('Cuenta o usuario ya existente — Iniciando sesión con tu cuenta registrada...')
          : rol === 'admin'
          ? t('accesoExt.okAdmin')
          : t('accesoExt.okUser')
      );
      setTimeout(() => {
        setCargando(false);
        redirigirSegunRol(rol);
      }, yaExistia ? 750 : 350);
    } catch (err) {
      setCargando(false);
      setErrorBackend(err?.message ? tl(err.message) : tl('No se pudo iniciar sesión con Google.'));
    }
  }, [aceptaTerminosPrivacidad, loginConGoogle, modo, t, tl]);

  const mascotaPreview =
    modo === 'registro'
      ? {
          ...mascota,
          nombre: incluirMascota ? nombrePerro || t('accesoExt.tuMascota') : t('accesoExt.exploradorSinMascota'),
          raza: incluirMascota ? razaPerro || t('accesoExt.razaOespecie') : t('accesoExt.perfilPersonal'),
          pesoKg: incluirMascota && pesoPerro ? Number(pesoPerro) : 15,
          microchipId: microchipPerro || 'CRC-PENDIENTE',
          foto: incluirMascota ? fotoPerro : null,
          tutor: {
            ...mascota.tutor,
            nombre: nombreUsuario || t('accesoExt.nuevoUsuario'),
            correo: correoRegistro || 'usuario@synodos.cr',
            telefono: telefonoRegistro || '+506 0000-0000'
          }
        }
      : {
          ...mascota,
          nombre: mascota?.nombre && mascota.nombre !== 'Sin mascota registrada' ? mascota.nombre : 'Bruno',
          raza: mascota?.raza && mascota.raza !== 'Sin especificar' ? mascota.raza : 'Golden Retriever',
          pesoKg: mascota?.pesoKg > 0 ? mascota.pesoKg : 29.4,
          microchipId: mascota?.microchipId || 'CRC-756-092-882',
          tutor: {
            ...mascota.tutor,
            nombre: correoLogin || tl('Usuario Synodos')
          }
        };

  return (
    <PageWrapper className="min-h-[calc(100vh-140px)] py-10 md:py-16 flex items-center">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-start">
          {/* LADO IZQUIERDO: Login & Registrar Usuario */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FDF2F4] dark:bg-[#55152D]/30 text-[#501228] dark:text-[#F27B91] border border-[#F9E2E8] dark:border-[#55152D]/50 text-xs font-semibold">
                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('acceso.badge')}</span>
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-[#111827] dark:text-[#E8EDF5] tracking-tight leading-tight">
                {modo === 'login' ? t('acceso.tituloLogin') : t('acceso.tituloRegistro')}
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-[#94A3B8] font-sans leading-relaxed">
                {modo === 'login'
                  ? t('accesoExt.subtituloLogin')
                  : t('accesoExt.subtituloRegistro')}
              </p>
              {moduloSolicitado && (
                <div
                  className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                    esClaro
                      ? 'bg-[#FDF2F4] border-[#F9E2E8] text-[#501228]'
                      : 'bg-[#55152D]/30 border-[#F27B91]/30 text-[#F27B91]'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {t('accesoExt.iniciaParaAcceder', { modulo: moduloSolicitado })}
                  </span>
                </div>
              )}
            </div>

            {/* Alternador de Modo: Iniciar Sesión | Registrar Usuario */}
            <div
              className={`segmented-control-modo p-1 rounded-2xl border flex items-center gap-1 shadow-2xs transition-colors ${
                esClaro
                  ? 'bg-slate-100/90 border-slate-200/80'
                  : esMorado
                  ? 'bg-[#1C0D17] border-[#F27B91]/25'
                  : 'bg-[#111827] border-white/10'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setModo('login');
                  setErrores({});
                  setErrorBackend('');
                }}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  modo === 'login'
                    ? esClaro
                      ? 'bg-white text-[#501228] shadow-sm font-bold border border-slate-200/70'
                      : esMorado
                      ? 'bg-[#501228] text-white shadow-sm font-bold border border-[#F27B91]/40'
                      : 'bg-[#1E293B] text-white shadow-sm font-bold border border-white/20'
                    : esClaro
                    ? 'text-slate-600 hover:text-slate-900'
                    : esMorado
                    ? 'text-[#D8C3CC] hover:text-[#FDF2F6]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('acceso.tabLogin')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setModo('registro');
                  setErrores({});
                  setErrorBackend('');
                }}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  modo === 'registro'
                    ? esClaro
                      ? 'bg-white text-[#501228] shadow-sm font-bold border border-slate-200/70'
                      : esMorado
                      ? 'bg-[#501228] text-white shadow-sm font-bold border border-[#F27B91]/40'
                      : 'bg-[#1E293B] text-white shadow-sm font-bold border border-white/20'
                    : esClaro
                    ? 'text-slate-600 hover:text-slate-900'
                    : esMorado
                    ? 'text-[#D8C3CC] hover:text-[#FDF2F6]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('acceso.tabRegistro')}</span>
              </button>
            </div>

            {/* Aceptación obligatoria de Términos y Condiciones (solo al registrarse) */}
            {modo === 'registro' && (
              <div
                className={`p-3.5 rounded-2xl border space-y-1.5 ${
                  errores.aceptaTerminosPrivacidad
                    ? 'border-rose-400 bg-rose-50/80 dark:bg-rose-950/35'
                    : esClaro
                    ? 'bg-slate-50 border-slate-200/80'
                    : esMorado
                    ? 'bg-[#180A14] border-[#F27B91]/25'
                    : 'bg-[#111827] border-white/10'
                }`}
              >
                <label className="flex items-start gap-2.5 text-xs cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={aceptaTerminosPrivacidad}
                    onChange={(e) => {
                      setAceptaTerminosPrivacidad(e.target.checked);
                      if (e.target.checked && errores.aceptaTerminosPrivacidad) {
                        setErrores((prev) => ({ ...prev, aceptaTerminosPrivacidad: undefined }));
                        setErrorBackend('');
                      }
                    }}
                    className="mt-0.5 w-4 h-4 rounded accent-[#501228] shrink-0"
                  />
                  <span className="leading-relaxed text-pretty text-slate-700 dark:text-slate-200">
                    {t('accesoExt.aceptoPrefix')}
                    <a
                      href="#/terminos"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate('/terminos');
                      }}
                      className="font-bold underline text-[#501228] dark:text-[#F27B91]"
                    >
                      {t('accesoExt.aceptoLink')}
                    </a>
                    {t('accesoExt.aceptoSuffix')}
                  </span>
                </label>
                {errores.aceptaTerminosPrivacidad && (
                  <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 pl-6">
                    {errores.aceptaTerminosPrivacidad}
                  </p>
                )}
              </div>
            )}

            {/* Botón oficial Continuar con Google */}
            {modo !== 'recuperar' && (
              <BotonGoogleAcceso
                onCredential={handleGoogleCredential}
                onError={(msg) => setErrorBackend(msg)}
                esClaro={esClaro}
                esMorado={esMorado}
                disabled={cargando}
                requiresTerms={modo === 'registro' && !aceptaTerminosPrivacidad}
                onRequireTerms={() => {
                  setErrores((prev) => ({
                    ...prev,
                    aceptaTerminosPrivacidad: t('accesoExt.errAceptarTerminos')
                  }));
                  setErrorBackend(
                    tl('Debes aceptar los Términos, Condiciones y Política de Privacidad antes de registrarte con Google.')
                  );
                }}
              />
            )}

            {/* Separador */}
            {modo === 'login' && (
              <div className="relative flex items-center justify-center">
                <div className="border-t border-slate-200/80 dark:border-white/10 w-full" />
                <span
                  className={`px-3 text-[11px] font-semibold text-slate-400 uppercase tracking-wider absolute ${
                    esClaro ? 'bg-[#FBF8FF]' : esMorado ? 'bg-[#0E070C]' : 'bg-[#090D14]'
                  }`}
                >
                  {t('accesoExt.separador')}
                </span>
              </div>
            )}

            {/* Formulario Principal */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {modo === 'recuperar' ? (
                <div
                  className={`p-4 sm:p-5 rounded-2xl border space-y-4 shadow-2xs ${
                    esClaro
                      ? 'bg-white border-slate-200/80'
                      : esMorado
                      ? 'bg-[#180A14] border-[#F27B91]/20'
                      : 'bg-[#111827] border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-white/10">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#501228] dark:text-[#F27B91]">
                      <KeyRound className="w-4 h-4" />
                      <span>
                        {pasoRecuperacion === 1
                          ? t('accesoExt.recuperarPaso1')
                          : t('accesoExt.recuperarPaso2')}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setModo('login');
                        setPasoRecuperacion(1);
                        setErrores({});
                        setErrorBackend('');
                        setExitoMensaje('');
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#501228] dark:hover:text-white"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>{t('accesoExt.volverLogin')}</span>
                    </button>
                  </div>

                  {pasoRecuperacion === 1 ? (
                    <>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        {t('accesoExt.recuperarDesc1')}
                      </p>
                      <Input
                        label={t('accesoExt.correoRegistrado')}
                        type="email"
                        icon={Mail}
                        value={correoRecuperar}
                        onChange={(e) => setCorreoRecuperar(e.target.value)}
                        error={errores.correoRecuperar}
                        placeholder={t('accesoExt.correoPlaceholder')}
                        required
                      />
                    </>
                  ) : (
                    <>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        {t('accesoExt.recuperarDesc2', { correo: correoRecuperar })}
                      </p>
                      <Input
                        label={t('accesoExt.codigoVerif')}
                        icon={KeyRound}
                        value={codigoRecuperar}
                        onChange={(e) => setCodigoRecuperar(e.target.value)}
                        error={errores.codigoRecuperar}
                        placeholder={t('accesoExt.codigoPlaceholder')}
                        required
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <Input
                          label={t('accesoExt.nuevaClave')}
                          type="password"
                          icon={Lock}
                          autoComplete="new-password"
                           value={nuevaClaveRecuperar}
                          onChange={(e) => setNuevaClaveRecuperar(e.target.value)}
                          error={errores.nuevaClaveRecuperar}
                          placeholder="••••••••••"
                          required
                        />
                        <Input
                          label={t('accesoExt.confirmarClave')}
                          type="password"
                          icon={Lock}
                          autoComplete="new-password"
                           value={confirmarClaveRecuperar}
                          onChange={(e) => setConfirmarClaveRecuperar(e.target.value)}
                          error={errores.confirmarClaveRecuperar}
                          placeholder="••••••••••"
                          required
                        />
                      </div>
                    </>
                  )}
                </div>
              ) : modo === 'login' ? (
                <>
                  <Input
                    label={t('accesoExt.correoLabel')}
                    type="email"
                    icon={Mail}
                    value={correoLogin}
                    onChange={(e) => setCorreoLogin(e.target.value)}
                    error={errores.correoLogin}
                    placeholder={t('accesoExt.loginCorreoPh')}
                    required
                  />

                  <div className="space-y-1.5">
                    <Input
                      label={t('accesoExt.claveLabel')}
                      type="password"
                      icon={Lock}
                      autoComplete="current-password"
                       value={claveLogin}
                      onChange={(e) => setClaveLogin(e.target.value)}
                      error={errores.claveLogin}
                      placeholder="••••••••••"
                      required
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setModo('recuperar');
                          setPasoRecuperacion(1);
                          setCorreoRecuperar(correoLogin || '');
                          setErrores({});
                          setErrorBackend('');
                          setExitoMensaje('');
                        }}
                        className="text-xs font-semibold text-[#501228] dark:text-[#F27B91] hover:underline"
                      >
                        {t('accesoExt.olvidoClave')}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* SECCIÓN 1 (ARRIBA): INFORMACIÓN DEL USUARIO */}
                  <div
                    className={`p-4 sm:p-5 rounded-2xl border space-y-3.5 shadow-2xs ${
                      esClaro
                        ? 'bg-white border-slate-200/80'
                        : esMorado
                        ? 'bg-[#180A14] border-[#F27B91]/20'
                        : 'bg-[#111827] border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-bold text-[#501228] dark:text-[#F27B91] pb-2 border-b border-slate-100 dark:border-white/10">
                      <User className="w-4 h-4" />
                      <span>{t('accesoExt.seccion1Titulo')}</span>
                    </div>

                    <Input
                      label={t('accesoExt.nombreCompleto')}
                      icon={User}
                      autoComplete="name"
                       value={nombreUsuario}
                      onChange={(e) => setNombreUsuario(e.target.value)}
                      error={errores.nombreUsuario}
                      placeholder={t('accesoExt.nombrePlaceholder')}
                      required
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        label={t('accesoExt.correoLabel')}
                        type="email"
                        icon={Mail}
                        value={correoRegistro}
                        onChange={(e) => setCorreoRegistro(e.target.value)}
                        error={errores.correoRegistro}
                        placeholder={t('accesoExt.correoPlaceholder')}
                        required
                      />
                      <Input
                        label={tl('Contraseña (mín. 8 caracteres)')}
                        type="password"
                        icon={Lock}
                        autoComplete="new-password"
                         value={claveRegistro}
                        onChange={(e) => setClaveRegistro(e.target.value)}
                        error={errores.claveRegistro}
                        placeholder={tl('Ej: MiClave2026!')}
                        required
                      />
                    </div>

                    {claveRegistro && (() => {
                      const { puntaje, nivel, color, reglas } = evaluarFuerzaClave(claveRegistro);
                      return (
                        <div className="space-y-1.5 pt-0.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="opacity-75">{tl('Seguridad de la contraseña (bcrypt + pepper)')}</span>
                            <span className="font-semibold">{tl(nivel)}</span>
                          </div>
                          <div className="grid grid-cols-4 gap-1.5">
                            {[1, 2, 3, 4].map((idx) => (
                              <div
                                key={idx}
                                className={`h-1.5 rounded-full transition-colors ${idx <= puntaje ? color : 'bg-slate-200 dark:bg-white/10'}`}
                              />
                            ))}
                          </div>
                          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] opacity-80">
                            <span className={reglas.longitud ? 'text-emerald-600 dark:text-emerald-400 font-medium' : ''}>
                              {reglas.longitud ? '✓' : '○'} {tl('8+ caracteres')}
                            </span>
                            <span className={reglas.mayuscula ? 'text-emerald-600 dark:text-emerald-400 font-medium' : ''}>
                              {reglas.mayuscula ? '✓' : '○'} {tl('Mayúscula')}
                            </span>
                            <span className={reglas.numero ? 'text-emerald-600 dark:text-emerald-400 font-medium' : ''}>
                              {reglas.numero ? '✓' : '○'} {tl('Número')}
                            </span>
                            <span className={reglas.simbolo ? 'text-emerald-600 dark:text-emerald-400 font-medium' : ''}>
                              {reglas.simbolo ? '✓' : '○'} {tl('Símbolo (!@#)')}
                            </span>
                          </div>
                        </div>
                      );
                    })()}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        label={t('accesoExt.telefonoOpc')}
                        icon={Phone}
                        value={telefonoRegistro}
                        onChange={(e) => setTelefonoRegistro(e.target.value)}
                        placeholder={t('accesoExt.telefonoPlaceholder')}
                      />
                      <Input
                        label={t('accesoExt.zonaOpc')}
                        icon={MapPin}
                        value={ubicacionRegistro}
                        onChange={(e) => setUbicacionRegistro(e.target.value)}
                        placeholder={t('accesoExt.zonaPlaceholder')}
                      />
                    </div>
                  </div>

                  {/* SECCIÓN 2 (ABAJO DEL USUARIO): INFORMACIÓN DE LA MASCOTA */}
                  <div
                    className={`p-4 sm:p-5 rounded-2xl border space-y-3.5 shadow-2xs ${
                      esClaro
                        ? 'bg-white border-slate-200/80'
                        : esMorado
                        ? 'bg-[#180A14] border-[#F27B91]/20'
                        : 'bg-[#111827] border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-white/10">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#501228] dark:text-[#F27B91]">
                        <Dog className="w-4 h-4" />
                        <span>{t('accesoExt.seccion2Titulo')}</span>
                      </div>

                      <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={incluirMascota}
                          onChange={(e) => setIncluirMascota(e.target.checked)}
                          className="w-4 h-4 rounded accent-[#501228]"
                        />
                        <span>{t('accesoExt.tengoMascota')}</span>
                      </label>
                    </div>

                    {incluirMascota ? (
                      <div className="space-y-3 animate-in fade-in duration-200">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <Input
                            label={t('accesoExt.nombreMascota')}
                            value={nombrePerro}
                            onChange={(e) => setNombrePerro(e.target.value)}
                            error={errores.nombrePerro}
                            placeholder={t('accesoExt.nombreMascotaPh')}
                          />
                          <Input
                            label={t('accesoExt.razaEspecie')}
                            value={razaPerro}
                            onChange={(e) => setRazaPerro(e.target.value)}
                            error={errores.razaPerro}
                            placeholder={t('accesoExt.razaPh')}
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <Input
                            label={t('accesoExt.pesoKg')}
                            type="number"
                            step="0.1"
                            value={pesoPerro}
                            onChange={(e) => setPesoPerro(e.target.value)}
                            error={errores.pesoPerro}
                            placeholder="14.5"
                          />
                          <Input
                            label={t('accesoExt.microchipOpc')}
                            value={microchipPerro}
                            onChange={(e) => setMicrochipPerro(e.target.value)}
                            placeholder="CRC-756-000-001"
                          />
                        </div>

                        <SelectorFotoMascota
                          valor={fotoPerro}
                          onChange={setFotoPerro}
                          nombreMascota={nombrePerro || t('accesoExt.tuPerroDefault')}
                          razaActual={razaPerro}
                          onSeleccionarPerfilRaza={({ raza, pesoKg, foto }) => {
                            if (raza) setRazaPerro(raza);
                            if (pesoKg) setPesoPerro(String(pesoKg));
                            if (foto) setFotoPerro(foto);
                          }}
                        />
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {t('accesoExt.sinMascotaNota')}
                      </p>
                    )}
                  </div>

                  {/* SECCIÓN 3 (OPCIONAL - 1 CLIC): ¿TIENES UN RESTAURANTE O CAFÉ? */}
                  <div
                    className={`p-4 sm:p-5 rounded-2xl border space-y-3.5 shadow-2xs ${
                      esClaro
                        ? 'bg-white border-slate-200/80'
                        : esMorado
                        ? 'bg-[#180A14] border-[#F27B91]/20'
                        : 'bg-[#111827] border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-white/10">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#501228] dark:text-[#F27B91]">
                        <Store className="w-4 h-4" />
                        <span>{tl('3. Portal de Restaurante / Comercio (Opcional)')}</span>
                      </div>

                      <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={incluirRestaurante}
                          onChange={(e) => setIncluirRestaurante(e.target.checked)}
                          className="w-4 h-4 rounded accent-[#501228]"
                        />
                        <span>{tl('Tengo un restaurante')}</span>
                      </label>
                    </div>

                    {incluirRestaurante ? (
                      <div className="space-y-3 animate-in fade-in duration-200 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <Input
                            label={tl('Nombre del restaurante *')}
                            value={restNombre}
                            onChange={(e) => setRestNombre(e.target.value)}
                            error={errores.restNombre}
                            placeholder={tl('Ej. Café Jardín Escalante')}
                          />
                          <div>
                            <label className="block font-semibold opacity-75 mb-1">{tl('Categoría')}</label>
                            <select
                              value={restCategoria}
                              onChange={(e) => setRestCategoria(e.target.value)}
                              className="w-full px-3 py-2.5 rounded-xl border border-current/15 bg-transparent outline-none"
                            >
                              <option value="Cafetería & Bistro">{tl('Cafetería & Bistro')}</option>
                              <option value="Restaurante Familiar">{tl('Restaurante Familiar')}</option>
                              <option value="Terraza & Bar">{tl('Terraza & Bar')}</option>
                              <option value="Pastelería & Brunch">{tl('Pastelería & Brunch')}</option>
                              <option value="Heladería & Café">{tl('Heladería & Café')}</option>
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block font-semibold opacity-75 mb-1">{tl('Zona GAM')}</label>
                            <select
                              value={restZona}
                              onChange={(e) => setRestZona(e.target.value)}
                              className="w-full px-3 py-2.5 rounded-xl border border-current/15 bg-transparent outline-none"
                            >
                              <option value="Barrio Escalante">Barrio Escalante</option>
                              <option value="San Pedro">San Pedro</option>
                              <option value="Sabana / Rohrmoser">Sabana / Rohrmoser</option>
                              <option value="Curridabat">Curridabat</option>
                              <option value="Escazú">Escazú</option>
                              <option value="Santa Ana">Santa Ana</option>
                              <option value="Heredia">Heredia</option>
                              <option value="Cartago">Cartago</option>
                              <option value="Alajuela">Alajuela</option>
                            </select>
                          </div>
                          <Input
                            label={tl('Teléfono del local')}
                            value={restTelefono}
                            onChange={(e) => setRestTelefono(e.target.value)}
                            placeholder="+506 2222-0000"
                          />
                        </div>

                        <Input
                          label={tl('Dirección exacta *')}
                          value={restDireccion}
                          onChange={(e) => setRestDireccion(e.target.value)}
                          error={errores.restDireccion}
                          placeholder={tl('Ej. Calle 33, 150m norte del Parque Francia')}
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <Input
                            label={tl('Horario')}
                            value={restHorario}
                            onChange={(e) => setRestHorario(e.target.value)}
                          />
                          <div>
                            <label className="block font-semibold opacity-75 mb-1">{tl('Rango de precio')}</label>
                            <select
                              value={restPrecio}
                              onChange={(e) => setRestPrecio(e.target.value)}
                              className="w-full px-3 py-2.5 rounded-xl border border-current/15 bg-transparent outline-none"
                            >
                              <option value="$">{tl('$ Económico')}</option>
                              <option value="$$">{tl('$$ Moderado')}</option>
                              <option value="$$$">{tl('$$$ Gourmet')}</option>
                            </select>
                          </div>
                          <div>
                            <label className="block font-semibold opacity-75 mb-1">{tl('Política Pet-Friendly')}</label>
                            <select
                              value={restPetFriendly}
                              onChange={(e) => setRestPetFriendly(e.target.value)}
                              className="w-full px-3 py-2.5 rounded-xl border border-current/15 bg-transparent outline-none"
                            >
                              <option value="si">{tl('Pet-Friendly')}</option>
                              <option value="solo-humanos">{tl('Solo humanos')}</option>
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="block font-semibold opacity-75 mb-1">{tl('Descripción breve')}</label>
                          <textarea
                            rows={2}
                            value={restDescripcion}
                            onChange={(e) => setRestDescripcion(e.target.value)}
                            placeholder={tl('Ambiente, especialidad de la casa y comodidades para mascotas...')}
                            className="w-full px-3 py-2 rounded-xl border border-current/15 bg-transparent outline-none"
                          />
                        </div>

                        {/* Subida de imágenes del restaurante */}
                        <div className="p-3 rounded-xl border border-dashed border-current/20 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold flex items-center gap-1.5">
                              <Camera className="w-3.5 h-3.5 text-[#F27B91]" />
                              <span>{tl('Imágenes del restaurante')} ({restFotos.length}/6)</span>
                            </span>
                            <input
                              ref={restFileInputRef}
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              multiple
                              onChange={async (e) => {
                                const files = Array.from(e.target.files || []).filter((f) => f.type.startsWith('image/'));
                                if (files.length === 0) return;
                                const urls = await Promise.all(
                                  files.slice(0, 6 - restFotos.length).map((f) => fileToCompressedDataUrl(f, 1200, 0.82))
                                );
                                setRestFotos((prev) => [...prev, ...urls].slice(0, 6));
                                if (restFileInputRef.current) restFileInputRef.current.value = '';
                              }}
                              className="hidden"
                            />
                            <button
                              type="button"
                              onClick={() => restFileInputRef.current?.click()}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#501228] text-white font-semibold hover:bg-[#6E1E3A] cursor-pointer"
                            >
                              <ImagePlus className="w-3.5 h-3.5" />
                              <span>{tl('Subir fotos')}</span>
                            </button>
                          </div>

                          {restFotos.length > 0 && (
                            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                              {restFotos.map((src, idx) => (
                                <div key={idx} className="relative aspect-square rounded-lg overflow-hidden border border-current/15">
                                  <img src={src} alt={`${tl('Restaurante')} ${idx + 1}`} className="w-full h-full object-cover" />
                                  <button
                                    type="button"
                                    onClick={() => setRestFotos((prev) => prev.filter((_, i) => i !== idx))}
                                    className="absolute top-1 right-1 p-1 rounded bg-black/75 text-white hover:bg-rose-600 cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {tl('Si eres dueño de un restaurante o cafetería, activa esta casilla para registrarlo y subir sus fotografías oficiales.')}
                      </p>
                    )}
                  </div>
                </>
              )}

              {errorBackend && (
                <div className="p-4 bg-rose-50 dark:bg-rose-950/45 text-rose-900 dark:text-rose-200 rounded-2xl border border-rose-300 dark:border-rose-800/70 text-xs space-y-3">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
                    <div className="space-y-1">
                      {cuentaYaExiste && (
                        <span className="inline-block px-2 py-0.5 rounded-md bg-rose-200/80 dark:bg-rose-900/70 text-rose-950 dark:text-rose-100 text-[10px] font-extrabold uppercase tracking-wider">
                          {tl('Cuenta o usuario ya existente')}
                        </span>
                      )}
                      <p className="font-semibold leading-relaxed">{errorBackend}</p>
                    </div>
                  </div>

                  {cuentaYaExiste && modo === 'registro' && (
                    <div className="pt-1 flex flex-wrap items-center justify-between gap-2 border-t border-rose-200/80 dark:border-rose-800/50">
                      <span className="text-[11px] opacity-85">
                        {tl('¿Ya tienes cuenta con')} <strong>{correoRegistro}</strong>?
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setCorreoLogin(correoRegistro.trim());
                          setModo('login');
                          setErrores({});
                          setErrorBackend('');
                          setCuentaYaExiste(false);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#501228] hover:bg-[#6E1E3A] text-white font-bold text-xs shadow-sm transition-all active:scale-95"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        <span>{tl('Iniciar sesión ahora')}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {exitoMensaje && (
                <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 rounded-xl border border-emerald-200 dark:border-emerald-800/50 text-xs flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span className="font-semibold">{exitoMensaje}</span>
                </div>
              )}

              {/* Botón Prominente de Acción */}
              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={cargando}
                icon={modo === 'recuperar' ? KeyRound : modo === 'login' ? LogIn : UserPlus}
                className="w-full justify-center shadow-md text-sm sm:text-base font-semibold py-3"
              >
                {cargando
                  ? t('accesoExt.procesando')
                  : modo === 'recuperar'
                  ? pasoRecuperacion === 1
                    ? t('accesoExt.enviarCodigo')
                    : t('accesoExt.restablecerBtn')
                  : modo === 'login'
                  ? t('acceso.btnLogin')
                  : t('acceso.btnRegistro')}
              </Button>

              {modo === 'login' && (
                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => setModalRecuperarAbierto(true)}
                    className="text-xs font-semibold underline text-[#501228] dark:text-[#F27B91] hover:opacity-80"
                  >
                    {tl('¿Olvidaste tu contraseña? Recuperar acceso')}
                  </button>
                </div>
              )}
            </form>

            <ModalRecuperarClave
              abierto={modalRecuperarAbierto}
              correoInicial={correoLogin}
              onCerrar={() => setModalRecuperarAbierto(false)}
            />
          </div>

          {/* LADO DERECHO: Tarjeta Translúcida con Carnet 3D y Telemetría */}
          <div className="lg:col-span-6 space-y-6">
            <div
              className={`relative p-6 sm:p-8 rounded-3xl backdrop-blur-xl border shadow-xl space-y-6 transition-colors ${
                esClaro
                  ? 'bg-white/80 border-slate-200/90 text-slate-800'
                  : esMorado
                  ? 'bg-[#180A14]/95 border-[#F27B91]/25 text-[#FDF2F6]'
                  : 'bg-[#111827]/95 border-white/10 text-[#E8EDF5]'
              }`}
            >
              <div
                className={`flex items-center justify-between pb-4 border-b ${
                  esClaro ? 'border-slate-200/60' : esMorado ? 'border-[#F27B91]/20' : 'border-white/10'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 gotox-radar-dot" />
                  <span className={`text-xs font-semibold ${esClaro ? 'text-slate-700' : 'text-white'}`}>
                    {t('accesoExt.telemetriaEste')}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span
                    className={`flex items-center gap-1 font-bold tabular-nums ${
                      esClaro ? 'text-[#501228]' : 'text-[#F27B91]'
                    }`}
                  >
                    <Thermometer className="w-3.5 h-3.5" />
                    {telemetria.temperaturaAsfalto} °C
                  </span>
                  <span className="opacity-40">&bull;</span>
                  <span className={`tabular-nums ${esClaro ? 'text-slate-600' : 'text-slate-300'}`}>
                    {t('accesoExt.minSecos', { min: telemetria.ventanaSecaMinutos })}
                  </span>
                </div>
              </div>

              <div>
                <span className="text-[11px] opacity-60 block mb-2 uppercase tracking-wider font-semibold text-center">
                  {t('accesoExt.previewLabel')}
                </span>
                <CarnetDigital mascota={mascotaPreview} interactivo={true} />
              </div>

              <div
                className={`p-3 rounded-xl border flex items-center gap-2.5 text-xs transition-colors ${
                  esClaro
                    ? 'bg-[#FDF2F4] text-[#501228] border-[#F9E2E8]'
                    : esMorado
                    ? 'bg-[#2D1222] text-[#FDF2F6] border-[#F27B91]/30'
                    : 'bg-[#162032] text-[#E8EDF5] border-white/10'
                }`}
              >
                <ShieldCheck className={`w-4 h-4 shrink-0 ${esClaro ? 'text-[#501228]' : 'text-[#F27B91]'}`} />
                <span className="leading-snug">
                  {t('accesoExt.notaJwt')}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}
export default Acceso;
