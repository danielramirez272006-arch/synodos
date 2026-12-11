import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  MapPin,
  Clock,
  DollarSign,
  Volume2,
  ShieldCheck,
  Heart,
  CalendarPlus,
  Compass,
  Dog,
  ExternalLink,
  Phone,
  CheckCircle2,
  Users,
  LogIn,
  Droplets,
  Sun,
  MessageSquarePlus,
  Flag,
  Send
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTema } from '../context/TemaContext';
import { useSesion } from '../hooks/useSesion';
import { api } from '../shared/services/api-client';
import {
  esFavorito,
  alternarFavorito,
  obtenerPlanes,
  agregarParadaAPlan,
  obtenerCheckinsLugar,
  registrarCheckinLugar
} from '../servicios/almacenamientoCliente';
import { LugarFoto } from './LugarFoto';
import { useIdioma } from '../context/IdiomaContext';

export function ModalDetalleLugar({ lugar, onClose, onFavoritoCambiado }) {
  const { esClaro, esMorado, esOscuro } = useTema();
  const { isLoggedIn, usuario, mascota } = useSesion();
  const { t, tl } = useIdioma();
  const [favorito, setFavorito] = useState(() => (lugar ? esFavorito(lugar.id) : false));
  const [fotoActiva, setFotoActiva] = useState(0);
  const [modalPlanAbierto, setModalPlanAbierto] = useState(false);
  const [mensajeExito, setMensajeExito] = useState('');

  // Estados de Check-in Comunitario en Vivo
  const [checkins, setCheckins] = useState(() => (lugar ? obtenerCheckinsLugar(lugar.id) : []));
  const [formCheckinAbierto, setFormCheckinAbierto] = useState(false);
  const [chkAgua, setChkAgua] = useState(true);
  const [chkRuido, setChkRuido] = useState(true);
  const [chkSombra, setChkSombra] = useState(true);
  const [chkComentario, setChkComentario] = useState('');

  // Estados para reportar corrección de comercio o barrera de accesibilidad al backend
  const [reporteAbierto, setReporteAbierto] = useState(false);
  const [tipoReporte, setTipoReporte] = useState('correccion'); // 'correccion' | 'barrera'
  const [campoCorreccion, setCampoCorreccion] = useState('schedule_info');
  const [estadoPetFriendly, setEstadoPetFriendly] = useState('unknown');
  const [detalleReporte, setDetalleReporte] = useState('');
  const [enviandoReporte, setEnviandoReporte] = useState(false);
  const [estadoReporte, setEstadoReporte] = useState({ tipo: '', texto: '' });

  if (!lugar) return null;

  const handleEnviarReporte = async (e) => {
    e.preventDefault();
    if (!isLoggedIn) {
      setEstadoReporte({ tipo: 'error', texto: tl('Inicia sesión para enviar un reporte o corrección verificada.') });
      return;
    }
    const texto = detalleReporte.trim();
    if ((tipoReporte === 'barrera' || campoCorreccion === 'schedule_info') && texto.length < 5) {
      setEstadoReporte({ tipo: 'error', texto: tl('Describe brevemente el detalle (mínimo 5 caracteres).') });
      return;
    }
    setEnviandoReporte(true);
    setEstadoReporte({ tipo: '', texto: '' });
    try {
      if (tipoReporte === 'correccion') {
        await api.post('/businesses/place-corrections', {
          place_id: lugar.id,
          proposed_data: campoCorreccion === 'schedule_info'
            ? { schedule_info: texto }
            : { attributes_metadata: { pet_policy: { access_status: estadoPetFriendly } } }
        }, { silent: true });
      } else {
        await api.post('/a11y/barrier-report', {
          place_id: lugar.id,
          barrier_type: 'accessibility_issue',
          description: texto,
          lat: lugar.lat ?? 9.9352,
          lng: lugar.lng ?? -84.0695
        }, { silent: true });
      }
      setDetalleReporte('');
      setEstadoReporte({ tipo: 'ok', texto: tl('¡Gracias! Tu reporte fue enviado para revisión administrativa.') });
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        setEstadoReporte({ tipo: 'error', texto: tl('Tu sesión expiró o no tiene permisos. Inicia sesión nuevamente.') });
      } else {
        setEstadoReporte({ tipo: 'error', texto: err?.message ? tl(err.message) : tl('No se pudo enviar el reporte en este momento.') });
      }
    } finally {
      setEnviandoReporte(false);
    }
  };

  const handlePublicarCheckin = (e) => {
    e.preventDefault();
    const nombreMascota =
      mascota?.nombre && mascota.nombre !== 'Sin mascota registrada'
        ? `${mascota.nombre} (${mascota.raza || 'Canino'})`
        : t('detalleLugar.visitaPet');
    const actualizados = registrarCheckinLugar(lugar.id, {
      autor: usuario?.nombre || t('comun.tutorDefault'),
      mascota: nombreMascota,
      aguaFresca: chkAgua,
      ruidoCalmo: chkRuido,
      sombraSegura: chkSombra,
      comentario: chkComentario
    });
    setCheckins(actualizados);
    setChkComentario('');
    setFormCheckinAbierto(false);
    setMensajeExito(t('detalleLugar.checkinOk'));
    setTimeout(() => setMensajeExito(''), 3500);
  };
  const galeria = Array.isArray(lugar.galeria) && lugar.galeria.length > 0
    ? lugar.galeria.filter(Boolean)
    : lugar.imagen
    ? [lugar.imagen]
    : [];

  const handleToggleFavorito = () => {
    const nuevos = alternarFavorito(lugar.id, lugar);
    setFavorito(nuevos.includes(String(lugar.id)));
    if (onFavoritoCambiado) onFavoritoCambiado(lugar.id);
  };

  const handleAgregarAPlan = (planId) => {
    agregarParadaAPlan(planId, {
      lugarId: lugar.id,
      horaEstimada: t('detalleLugar.porDefinir'),
      duracionMinutos: 60,
      nota: t('detalleLugar.paradaEn', { nombre: lugar.nombre })
    });
    setModalPlanAbierto(false);
    setMensajeExito(t('detalleLugar.anadidoPlan'));
    setTimeout(() => setMensajeExito(''), 3000);
  };

  const abrirEnGoogleMaps = () => {
    const url = `https://www.google.com/maps/search/?api=1&query=${lugar.lat},${lugar.lng}`;
    window.open(url, '_blank');
  };

  const planes = obtenerPlanes();

  const contenidoModal = (
    <div className="fixed inset-0 z-[9990] flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className={`relative w-full max-w-3xl max-h-[92vh] overflow-y-auto gotox-scrollbar rounded-3xl border shadow-2xl transition-colors ${
          esClaro
            ? 'bg-white border-slate-200 text-slate-800'
            : esMorado
            ? 'bg-[#180A14] border-[#F27B91]/25 text-[#FDF2F6]'
            : 'bg-[#111827] border-white/10 text-[#E8EDF5]'
        }`}
      >
        {/* Botón Cerrar */}
        <button
          type="button"
          onClick={onClose}
          aria-label={t('detalleLugar.cerrarAria')}
          className="absolute top-4 right-4 z-20 p-2.5 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white backdrop-blur-md shadow-lg transition-all active:scale-95 cursor-pointer"
        >
          <X className="w-5 h-5" style={{ color: '#FFFFFF' }} />
        </button>

        {/* Galería Superior */}
        <div className="relative h-64 sm:h-80 w-full overflow-hidden bg-slate-900 rounded-t-3xl">
          <LugarFoto
            src={galeria[fotoActiva] || null}
            alt={lugar.nombre}
            photoMeta={lugar.photoMeta}
            className="w-full h-full object-cover transition-all duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />

          {/* Badges Flotantes */}
          <div className="absolute top-4 left-4 flex flex-wrap gap-2 z-10">
            {lugar.verificado && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500 text-white shadow-md">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{lugar.insignia ? tl(lugar.insignia) : t('detalleLugar.verificadoSynodos')}</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-white/90 text-slate-900 backdrop-blur-sm">
              <Compass className="w-3.5 h-3.5 text-[#501228]" />
              <span>{lugar.zona}</span>
            </span>
          </div>

          {/* Selector de Fotos si hay más de una */}
          {galeria.length > 1 && (
            <div className="absolute bottom-4 left-4 flex gap-2 z-10">
              {galeria.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setFotoActiva(i)}
                  className={`w-12 h-10 rounded-lg overflow-hidden border-2 transition-all ${
                    fotoActiva === i ? 'border-[#F27B91] scale-105' : 'border-white/50 opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={img} alt={lugar.nombre} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* Botón Favorito Flotante (solo con sesión activa) */}
          {isLoggedIn && (
            <button
              type="button"
              onClick={handleToggleFavorito}
              aria-label={favorito ? t('homeExt.quitarFavoritos') : t('homeExt.guardarFavoritos')}
              title={favorito ? t('homeExt.quitarFavoritos') : t('homeExt.guardarFavoritos')}
              className="absolute bottom-4 right-4 z-10 p-3 rounded-full bg-white/90 dark:bg-black/70 backdrop-blur-md shadow-lg transition-transform active:scale-90"
            >
              <Heart
                className={`w-5 h-5 transition-colors ${
                  favorito ? 'fill-rose-500 text-rose-500' : 'text-slate-600 dark:text-slate-200'
                }`}
              />
            </button>
          )}
        </div>

        {/* Contenido Editorial */}
        <div className="p-6 sm:p-8 space-y-6">
          {mensajeExito && (
            <div className="p-3 bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 rounded-xl text-xs flex items-center gap-2 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4" />
              <span>{mensajeExito}</span>
            </div>
          )}

          {/* Encabezado Principal */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-current/10">
            <div>
              <span className="text-xs uppercase font-bold tracking-wider text-[#501228] dark:text-[#F27B91]">
                {lugar.categoria}
              </span>
              <h2 className="font-serif font-black text-2xl sm:text-3xl mt-0.5 tracking-tight">
                {lugar.nombre}
              </h2>
              <p className="text-xs opacity-75 flex items-center gap-1.5 mt-1">
                <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                <span>{lugar.direccion}</span>
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <span className="px-3 py-1.5 rounded-xl font-bold text-sm bg-current/5 border border-current/10">
                {lugar.rangoPrecio || lugar.precioNivel}
              </span>
            </div>
          </div>

          {/* Descripción */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider opacity-60">{t('detalleLugar.sobreLugar')}</h3>
            <p className="text-sm leading-relaxed opacity-90 font-sans">
              {lugar.descripcion}
            </p>
          </div>

          {/* Métricas y Confort */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-2xl bg-current/5 border border-current/10 space-y-1">
              <div className="flex items-center gap-1 text-[11px] opacity-60">
                <Clock className="w-3.5 h-3.5" />
                <span>{t('detalleLugar.horario')}</span>
              </div>
              <p className="text-xs font-bold truncate">{lugar.horario}</p>
            </div>

            <div className="p-3 rounded-2xl bg-current/5 border border-current/10 space-y-1">
              <div className="flex items-center gap-1 text-[11px] opacity-60">
                <Volume2 className="w-3.5 h-3.5 text-purple-400" />
                <span>{t('detalleLugar.acustica')}</span>
              </div>
              <p className="text-xs font-bold">{lugar.decibelios} dB ({tl(lugar.nivelRuido)})</p>
            </div>

            <div className="p-3 rounded-2xl bg-current/5 border border-current/10 space-y-1">
              <div className="flex items-center gap-1 text-[11px] opacity-60">
                <Users className="w-3.5 h-3.5 text-blue-400" />
                <span>{t('detalleLugar.aforoCanino')}</span>
              </div>
              <p className="text-xs font-bold">{t('detalleLugar.plazasCount', { actual: lugar.aforoActual, max: lugar.aforoMax })}</p>
            </div>

            <div className="p-3 rounded-2xl bg-current/5 border border-current/10 space-y-1">
              <div className="flex items-center gap-1 text-[11px] opacity-60">
                <Compass className="w-3.5 h-3.5 text-emerald-400" />
                <span>{t('detalleLugar.tiempoSugerido')}</span>
              </div>
              <p className="text-xs font-bold">{lugar.tiempoEstimado}</p>
            </div>
          </div>

          {/* Políticas Pet-Friendly vs Solo Humanos */}
          <div className={`p-4 rounded-2xl border space-y-2 ${
            lugar.petFriendly === 'solo-humanos'
              ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
          }`}>
            <div className="flex items-center gap-2">
              <Dog className="w-4 h-4" />
              <span className="font-bold text-xs">
                {lugar.petFriendly === 'solo-humanos' ? t('detalleLugar.soloHumanos') : t('detalleLugar.petVerificada')}
              </span>
            </div>
            <p className="text-xs leading-relaxed opacity-90">
              {lugar.politicaPet}
            </p>
          </div>

          {/* Accesibilidad Confirmada */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider opacity-60">{t('detalleLugar.accesibilidadConfirmada')}</h3>
            <div className="flex flex-wrap gap-2 text-xs">
              {lugar.accesibilidad?.rampa && (
                <span className="px-3 py-1 rounded-full bg-current/5 border border-current/10 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{t('detalleLugar.rampaAcceso')}</span>
                </span>
              )}
              {lugar.accesibilidad?.sillaRuedas && (
                <span className="px-3 py-1 rounded-full bg-current/5 border border-current/10 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{t('detalleLugar.sillaRuedas')}</span>
                </span>
              )}
              {lugar.accesibilidad?.acusticaTranquila && (
                <span className="px-3 py-1 rounded-full bg-current/5 border border-current/10 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{t('detalleLugar.acusticaCalma')}</span>
                </span>
              )}
              {lugar.accesibilidad?.estacionamientoPreferencial && (
                <span className="px-3 py-1 rounded-full bg-current/5 border border-current/10 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{t('detalleLugar.estacionamientoAccesible')}</span>
                </span>
              )}
            </div>
          </div>

          {/* Servicios Destacados */}
          {lugar.servicios && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider opacity-60">{t('detalleLugar.comodidades')}</h3>
              <div className="flex flex-wrap gap-2">
                {lugar.servicios.map((s, i) => (
                  <span key={i} className="text-xs px-2.5 py-1 rounded-lg bg-current/5 border border-current/10">
                    &bull; {s}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Check-in Comunitario en Vivo (Synodos) */}
          <div className="p-4 sm:p-5 rounded-2xl bg-current/5 border border-current/15 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#F27B91] flex items-center gap-1.5">
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span>{t('detalleLugar.checkinTitulo', { n: checkins.length })}</span>
                </h3>
                <p className="text-[11px] opacity-70">
                  {t('detalleLugar.checkinDesc')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormCheckinAbierto(!formCheckinAbierto)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#501228] text-white hover:bg-[#6E1E3A] border border-[#F27B91]/35 transition-all self-start sm:self-auto"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[#F27B91]" />
                <span>{formCheckinAbierto ? t('detalleLugar.cerrarCheckin') : t('detalleLugar.hacerCheckin')}</span>
              </button>
            </div>

            {formCheckinAbierto && (
              <form onSubmit={handlePublicarCheckin} className="p-3.5 rounded-xl bg-current/5 border border-[#F27B91]/30 space-y-3 text-xs">
                <span className="font-bold block">{t('detalleLugar.confirmaEstado')}</span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <label className="flex items-center gap-2 p-2 rounded-lg border border-current/15 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={chkAgua}
                      onChange={(e) => setChkAgua(e.target.checked)}
                      className="accent-[#501228] w-3.5 h-3.5"
                    />
                    <Droplets className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <span>{t('detalleLugar.bowlAgua')}</span>
                  </label>
                  <label className="flex items-center gap-2 p-2 rounded-lg border border-current/15 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={chkRuido}
                      onChange={(e) => setChkRuido(e.target.checked)}
                      className="accent-[#501228] w-3.5 h-3.5"
                    />
                    <Volume2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{t('detalleLugar.acusticaTranquila')}</span>
                  </label>
                  <label className="flex items-center gap-2 p-2 rounded-lg border border-current/15 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={chkSombra}
                      onChange={(e) => setChkSombra(e.target.checked)}
                      className="accent-[#501228] w-3.5 h-3.5"
                    />
                    <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{t('detalleLugar.pisoFresco')}</span>
                  </label>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={chkComentario}
                    onChange={(e) => setChkComentario(e.target.value)}
                    placeholder={t('detalleLugar.checkinPlaceholder')}
                    className="flex-1 px-3 py-2 rounded-xl border border-current/20 bg-transparent outline-none"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl font-bold bg-[#501228] text-white hover:bg-[#6E1E3A] border border-[#F27B91]/40 shrink-0"
                  >
                    {t('detalleLugar.publicarCheckin')}
                  </button>
                </div>
              </form>
            )}

            {checkins.length > 0 && (
              <div className="space-y-2 max-h-44 overflow-y-auto gotox-scrollbar pr-1">
                {checkins.map((c) => (
                  <div key={c.id} className="p-3 rounded-xl bg-current/5 border border-current/10 space-y-1.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="font-bold">
                        {c.autor} <span className="opacity-70 font-normal">&bull; {c.mascota}</span>
                      </span>
                      <span className="text-[10px] opacity-60">{c.fecha}</span>
                    </div>
                    <p className="opacity-90 leading-snug">{c.comentario}</p>
                    <div className="flex flex-wrap gap-1.5 pt-0.5 text-[10px]">
                      {c.aguaFresca && (
                        <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
                          {t('detalleLugar.aguaBadge')}
                        </span>
                      )}
                      {c.ruidoCalmo && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          {t('detalleLugar.ruidoBadge')}
                        </span>
                      )}
                      {c.sombraSegura && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          {t('detalleLugar.pisoBadge')}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Acciones de Pie */}
          <div className="pt-4 border-t border-current/10 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={abrirEnGoogleMaps}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold border border-current/20 hover:bg-current/10 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{t('detalleLugar.comoLlegar')}</span>
              </button>

              {lugar.telefono && (
                <a
                  href={`tel:${lugar.telefono}`}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold border border-current/20 hover:bg-current/10 transition-colors"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>{t('comun.llamar')}</span>
                </a>
              )}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              {isLoggedIn ? (
                <button
                  type="button"
                  onClick={() => setModalPlanAbierto(!modalPlanAbierto)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-[#501228] text-white hover:bg-[#6E1E3A] border border-[#F27B91]/30 transition-all shadow-md active:scale-95"
                >
                  <CalendarPlus className="w-4 h-4 text-[#F27B91]" />
                  <span>{t('detalleLugar.anadirPlanes')}</span>
                </button>
              ) : (
                <Link
                  to="/acceso"
                  onClick={onClose}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-[#501228] text-white hover:bg-[#6E1E3A] border border-[#F27B91]/30 transition-all shadow-md active:scale-95"
                >
                  <LogIn className="w-4 h-4 text-[#F27B91]" />
                  <span>{t('detalleLugar.loginGuardar')}</span>
                </Link>
              )}
            </div>
          </div>

          {/* Selector de Plan si se activa */}
          {isLoggedIn && modalPlanAbierto && (
            <div className="p-4 rounded-2xl bg-current/5 border border-current/15 space-y-3 animate-in fade-in">
              <span className="text-xs font-bold block">{t('detalleLugar.seleccionaPlan')}</span>
              <div className="space-y-2">
                {planes.map(p => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleAgregarAPlan(p.id)}
                    className="w-full text-left p-3 rounded-xl border border-current/10 hover:border-[#F27B91] hover:bg-current/5 flex items-center justify-between text-xs transition-colors"
                  >
                    <div>
                      <p className="font-bold">{p.titulo}</p>
                      <span className="opacity-60 text-[11px]">{t('detalleLugar.paradasProg', { n: p.paradas?.length || 0 })}</span>
                    </div>
                    <span className="text-xs font-bold text-[#F27B91]">{t('detalleLugar.masAnadir')}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Reporte de corrección de datos o barrera de accesibilidad */}
          <div className="pt-2 border-t border-current/10 space-y-2">
            <button
              type="button"
              onClick={() => {
                setReporteAbierto((prev) => !prev);
                setEstadoReporte({ tipo: '', texto: '' });
              }}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold opacity-70 hover:opacity-100 transition-opacity"
            >
              <Flag className="w-3.5 h-3.5 text-[#F27B91]" />
              <span>{reporteAbierto ? tl('Ocultar reporte del local') : tl('¿Datos desactualizados o barrera de acceso? Repórtalo')}</span>
            </button>

            {reporteAbierto && (
              <form onSubmit={handleEnviarReporte} className="p-3.5 rounded-2xl bg-current/5 border border-current/15 space-y-3">
                <div className="flex flex-wrap gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setTipoReporte('correccion')}
                    className={`px-3 py-1 rounded-lg font-semibold border transition-colors ${
                      tipoReporte === 'correccion'
                        ? 'bg-[#501228] text-white border-[#F27B91]/40'
                        : 'border-current/15 opacity-75 hover:opacity-100'
                    }`}
                  >
                    {tl('Corrección de horario / política pet')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTipoReporte('barrera')}
                    className={`px-3 py-1 rounded-lg font-semibold border transition-colors ${
                      tipoReporte === 'barrera'
                        ? 'bg-[#501228] text-white border-[#F27B91]/40'
                        : 'border-current/15 opacity-75 hover:opacity-100'
                    }`}
                  >
                    {tl('Barrera de accesibilidad (Ley 7600)')}
                  </button>
                </div>

                {!isLoggedIn ? (
                  <div className="flex items-center justify-between gap-2 text-xs p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300">
                    <span>{tl('Inicia sesión para enviar un reporte verificado.')}</span>
                    <Link
                      to="/acceso"
                      onClick={onClose}
                      className="px-3 py-1 rounded-lg bg-[#501228] text-white font-semibold shrink-0"
                    >
                      {tl('Iniciar sesión')}
                    </Link>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-2">
                    {tipoReporte === 'correccion' && (
                      <select
                        value={campoCorreccion}
                        onChange={(e) => {
                          setCampoCorreccion(e.target.value);
                          setDetalleReporte('');
                        }}
                        className="px-3 py-2 rounded-xl bg-transparent border border-current/20 text-xs focus:outline-none focus:border-[#F27B91]"
                      >
                        <option value="schedule_info">{tl('Horario')}</option>
                        <option value="pet_policy_access">{tl('Política Pet-Friendly')}</option>
                      </select>
                    )}
                    {tipoReporte === 'correccion' && campoCorreccion === 'pet_policy_access' ? (
                      <select
                        value={estadoPetFriendly}
                        onChange={(e) => setEstadoPetFriendly(e.target.value)}
                        className="flex-1 px-3 py-2 rounded-xl bg-transparent border border-current/20 text-xs focus:outline-none focus:border-[#F27B91]"
                      >
                        <option value="allowed">{tl('Se permiten mascotas')}</option>
                        <option value="not_allowed">{tl('No se permiten mascotas')}</option>
                        <option value="unknown">{tl('No está confirmado')}</option>
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={detalleReporte}
                        onChange={(e) => setDetalleReporte(e.target.value)}
                        maxLength={tipoReporte === 'barrera' ? 500 : 200}
                        placeholder={
                          tipoReporte === 'correccion'
                            ? tl('Ej. Lun a sáb, 9:00 a. m. a 6:00 p. m.')
                            : tl('Ej. Hay un escalón sin rampa en la entrada principal...')
                        }
                        className="flex-1 px-3 py-2 rounded-xl bg-transparent border border-current/20 text-xs focus:outline-none focus:border-[#F27B91]"
                      />
                    )}
                    <button
                      type="submit"
                      disabled={enviandoReporte}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#501228] text-white hover:bg-[#6E1E3A] disabled:opacity-50 transition-colors"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{enviandoReporte ? tl('Enviando...') : tl('Enviar')}</span>
                    </button>
                  </div>
                )}

                {estadoReporte.texto && (
                  <p className={`text-[11px] font-medium ${estadoReporte.tipo === 'ok' ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {estadoReporte.texto}
                  </p>
                )}
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(contenidoModal, document.body) : contenidoModal;
}
