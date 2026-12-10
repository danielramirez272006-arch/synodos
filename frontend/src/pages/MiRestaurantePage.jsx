import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Store,
  Plus,
  Camera,
  Trash2,
  MapPin,
  PhoneCall,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Edit3,
  Save,
  Eye,
  Dog,
  Sparkles,
  ImagePlus,
  Link2,
  Volume2,
  Utensils,
  X,
  Star,
  Tag,
  Users,
  Power
} from 'lucide-react';
import { PageWrapper } from '../components/PageWrapper';
import { LugarFoto } from '../components/LugarFoto';
import { ModalDetalleLugar } from '../components/ModalDetalleLugar';
import { useTema } from '../context/TemaContext';
import { useIdioma } from '../context/IdiomaContext';
import { useSesion } from '../hooks/useSesion';
import { ownerPlacesService } from '../shared/services/owner-places-service';
import { fileToCompressedDataUrl } from '../shared/services/pet-vision-service';

const CATEGORIAS_LOCAL = [
  'Cafetería & Bistro',
  'Restaurante Familiar',
  'Terraza & Bar',
  'Pastelería & Brunch',
  'Heladería & Café',
  'Gastro-Pub Pet-Friendly'
];

const ZONAS_GAM = [
  'Barrio Escalante',
  'San Pedro',
  'Sabana / Rohrmoser',
  'Curridabat',
  'Escazú',
  'Santa Ana',
  'Heredia',
  'Cartago',
  'Alajuela'
];

const AMENIDADES_SUGERIDAS = [
  'Bowls de agua filtrada',
  'Terraza techada',
  'Sombra natural',
  'Menú para perros',
  'Área sin correa',
  'Estacionamiento'
];

export function MiRestaurantePage() {
  const { esClaro, esMorado } = useTema();
  const { t, tl } = useIdioma();
  const { usuario } = useSesion();
  const fileInputNewRef = useRef(null);
  const fileInputAddPhotoRef = useRef(null);

  const [restaurantes, setRestaurantes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [mostrarFormNuevo, setMostrarFormNuevo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [mensajeOk, setMensajeOk] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Formulario de nuevo restaurante
  const [nuevoLocal, setNuevoLocal] = useState({
    name: '',
    category: 'Cafetería & Bistro',
    district: 'Barrio Escalante',
    address: '',
    phone: '',
    schedule_info: 'Lun - Dom 8:00 a.m. - 9:00 p.m.',
    price_level: '$$',
    pet_friendly: 'si',
    decibelios: '52',
    menu_pet: '',
    descripcion: '',
    photos: []
  });
  const [urlFotoNueva, setUrlFotoNueva] = useState('');

  // Edición de restaurante existente
  const [editandoId, setEditandoId] = useState(null);
  const [formEdit, setFormEdit] = useState({});
  const [targetPhotoPlaceId, setTargetPhotoPlaceId] = useState(null);
  const [lugarPreview, setLugarPreview] = useState(null);
  const [urlExtraPorLugar, setUrlExtraPorLugar] = useState({});
  const [promoEditPorLugar, setPromoEditPorLugar] = useState({});

  const cargarMisRestaurantes = useCallback(async () => {
    setCargando(true);
    try {
      const lista = await ownerPlacesService.getMyPlaces();
      setRestaurantes(lista);
      if (lista.length === 0) setMostrarFormNuevo(true);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarMisRestaurantes();
  }, [cargarMisRestaurantes]);

  const cardBg = esClaro
    ? 'bg-white border-slate-200 text-slate-800'
    : esMorado
      ? 'bg-[#180A14] border-[#F27B91]/25 text-[#FDF2F6]'
      : 'bg-[#111827] border-white/10 text-[#E8EDF5]';

  const inputCls = esClaro
    ? 'bg-slate-50 border-slate-300 text-slate-900'
    : esMorado
      ? 'bg-[#24111E] border-[#F27B91]/25 text-[#FDF2F6]'
      : 'bg-[#162032] border-white/15 text-[#E8EDF5]';

  const handleSubirFotosNuevo = async (e) => {
    const files = Array.from(e.target.files || []).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) return;
    try {
      const urls = await Promise.all(files.slice(0, 6 - nuevoLocal.photos.length).map((f) => fileToCompressedDataUrl(f, 1200, 0.82)));
      setNuevoLocal((prev) => ({ ...prev, photos: [...prev.photos, ...urls].slice(0, 6) }));
    } catch (err) {
      setErrorMsg(err?.message ? tl(err.message) : tl('No se pudieron procesar las imágenes.'));
    } finally {
      if (fileInputNewRef.current) fileInputNewRef.current.value = '';
    }
  };

  const handleAgregarUrlNuevo = () => {
    const clean = urlFotoNueva.trim();
    if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
      setErrorMsg(tl('Ingresa una URL válida que empiece por http:// o https://'));
      return;
    }
    setErrorMsg('');
    setNuevoLocal((prev) => ({ ...prev, photos: [...prev.photos, clean].slice(0, 6) }));
    setUrlFotoNueva('');
  };

  const handleCrearRestaurante = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setMensajeOk('');
    if (!nuevoLocal.name.trim() || !nuevoLocal.address.trim()) {
      setErrorMsg(tl('El nombre y la dirección exacta del restaurante son obligatorios.'));
      return;
    }
    setGuardando(true);
    try {
      await ownerPlacesService.createPlace({
        ...nuevoLocal,
        decibelios: Number(nuevoLocal.decibelios) || 52
      });
      setMensajeOk(`${tl('¡Restaurante agregado y publicado en Synodos!')}: "${nuevoLocal.name}"`);
      setNuevoLocal({
        name: '',
        category: 'Cafetería & Bistro',
        district: 'Barrio Escalante',
        address: '',
        phone: '',
        schedule_info: 'Lun - Dom 8:00 a.m. - 9:00 p.m.',
        price_level: '$$',
        pet_friendly: 'si',
        decibelios: '52',
        menu_pet: '',
        descripcion: '',
        photos: []
      });
      setMostrarFormNuevo(false);
      await cargarMisRestaurantes();
    } catch (err) {
      setErrorMsg(err?.message ? tl(err.message) : tl('No se pudo registrar el restaurante.'));
    } finally {
      setGuardando(false);
    }
  };

  const handleGuardarEdicion = async (e) => {
    e.preventDefault();
    if (!editandoId) return;
    setGuardando(true);
    setErrorMsg('');
    setMensajeOk('');
    try {
      await ownerPlacesService.updatePlace(editandoId, formEdit);
      setMensajeOk(tl('Datos del restaurante actualizados correctamente.'));
      setEditandoId(null);
      await cargarMisRestaurantes();
    } catch (err) {
      setErrorMsg(err?.message ? tl(err.message) : tl('No se pudieron guardar los cambios.'));
    } finally {
      setGuardando(false);
    }
  };

  const handleSubirFotoExistente = async (e) => {
    const files = Array.from(e.target.files || []).filter((f) => f.type.startsWith('image/'));
    if (!targetPhotoPlaceId || files.length === 0) return;
    setErrorMsg('');
    try {
      const urls = await Promise.all(files.slice(0, 4).map((f) => fileToCompressedDataUrl(f, 1200, 0.82)));
      await ownerPlacesService.addPhotos(targetPhotoPlaceId, urls, 'Foto oficial del propietario');
      setMensajeOk(tl('Imágenes agregadas a la galería de tu restaurante.'));
      await cargarMisRestaurantes();
    } catch (err) {
      setErrorMsg(err?.message ? tl(err.message) : tl('No se pudieron subir las fotografías.'));
    } finally {
      setTargetPhotoPlaceId(null);
      if (fileInputAddPhotoRef.current) fileInputAddPhotoRef.current.value = '';
    }
  };

  const handleEliminarFoto = async (placeId, photoId) => {
    await ownerPlacesService.removePhoto(placeId, photoId);
    setMensajeOk(tl('Fotografía eliminada de la galería.'));
    await cargarMisRestaurantes();
  };

  const handleElegirPortada = async (placeId, photoId) => {
    await ownerPlacesService.setCoverPhoto(placeId, photoId);
    setMensajeOk(tl('Foto principal de portada actualizada.'));
    await cargarMisRestaurantes();
  };

  const handleAgregarUrlExistente = async (placeId) => {
    const raw = String(urlExtraPorLugar[placeId] || '').trim();
    if (!raw.startsWith('http://') && !raw.startsWith('https://')) {
      setErrorMsg(tl('Ingresa una URL válida que empiece por http:// o https://'));
      return;
    }
    setErrorMsg('');
    await ownerPlacesService.addPhotos(placeId, [raw], 'Foto del propietario');
    setUrlExtraPorLugar((prev) => ({ ...prev, [placeId]: '' }));
    setMensajeOk(tl('Imagen por URL agregada a la galería.'));
    await cargarMisRestaurantes();
  };

  const handleToggleEstadoAbierto = async (r) => {
    const actual = r.attributes_metadata?.isOpen !== false;
    await ownerPlacesService.updatePlace(r.id, { is_open: !actual });
    setMensajeOk(!actual ? `"${r.name}": ${tl('marcado como Abierto ahora.')}` : `"${r.name}": ${tl('marcado como Cerrado temporalmente.')}`);
    await cargarMisRestaurantes();
  };

  const handleAjustarAforo = async (r, delta) => {
    const meta = r.attributes_metadata || {};
    const max = Number(meta.aforoMax) || 12;
    const actual = Number(meta.aforoActual ?? 4);
    const nuevo = Math.max(0, Math.min(max, actual + delta));
    await ownerPlacesService.updatePlace(r.id, { aforo_actual: nuevo, aforo_max: max });
    await cargarMisRestaurantes();
  };

  const handleToggleAmenidad = async (r, amenidad) => {
    const actuales = Array.isArray(r.attributes_metadata?.amenidades) ? r.attributes_metadata.amenidades : [];
    const siguientes = actuales.includes(amenidad)
      ? actuales.filter((a) => a !== amenidad)
      : [...actuales, amenidad];
    await ownerPlacesService.updatePlace(r.id, { amenidades: siguientes });
    await cargarMisRestaurantes();
  };

  const handleGuardarPromo = async (r) => {
    const texto = String(promoEditPorLugar[r.id] ?? r.attributes_metadata?.promoPet ?? '').trim();
    await ownerPlacesService.updatePlace(r.id, { promo_pet: texto });
    setMensajeOk(texto ? tl('Promoción pet-friendly actualizada.') : tl('Promoción removida.'));
    await cargarMisRestaurantes();
  };

  const convertirAPreviewLugar = (p) => {
    const meta = p.attributes_metadata || {};
    const fotos = (p.owner_photos || []).map((ph) => ph.photo_url).filter(Boolean);
    return {
      id: p.id,
      nombre: p.name,
      categoria: tl(p.category),
      zona: p.district || 'GAM',
      direccion: p.address,
      telefono: p.phone,
      horario: p.schedule_info,
      rangoPrecio: p.price_level || '$$',
      decibelios: meta.decibelios || 52,
      nivelRuido: (meta.decibelios || 52) <= 55 ? tl('Tranquilo') : tl('Moderado'),
      petFriendly: meta.petFriendly || 'si',
      verificado: true,
      insignia: tl('Local del Propietario'),
      descripcion: meta.descripcion || tl('Establecimiento registrado por su propietario en Synodos.'),
      imagen: fotos[0] || p.photo_url || null,
      galeria: fotos,
      lat: p.lat || 9.9333,
      lng: p.lng || -84.0833,
      aforoActual: 4,
      aforoMax: 12,
      tiempoEstimado: '60 - 90 min'
    };
  };

  const totalFotos = restaurantes.reduce((acc, r) => acc + (r.owner_photos?.length || (r.photo_url ? 1 : 0)), 0);

  return (
    <PageWrapper className="space-y-8 pb-24">
      <input
        ref={fileInputAddPhotoRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        onChange={handleSubirFotoExistente}
        className="hidden"
      />

      {/* Cabecera Editorial Portal del Propietario */}
      <div
        className={`synodos-animated-border p-6 sm:p-8 rounded-3xl border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-5 ${
          esClaro
            ? 'bg-gradient-to-br from-[#FDF2F6] via-white to-[#FAF5F9] border-[#E9D3DD]'
            : esMorado
              ? 'bg-gradient-to-br from-[#2B0F1E] via-[#180A14] to-[#12060E] border-[#F27B91]/25'
              : 'bg-gradient-to-br from-[#1A1325] via-[#111827] to-[#0B101B] border-white/10'
        }`}
      >
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#501228] text-white border border-[#F27B91]/35 shadow-xs">
            <Store className="w-3.5 h-3.5 text-[#F27B91]" />
            <span>{t('modulosExt.restPortalBadge')}</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight">
            {tl('Mi Restaurante & Galería Oficial')}
          </h1>
          <p className="text-xs sm:text-sm opacity-80 max-w-2xl leading-relaxed">
            {tl('Administra tus locales, sube fotografías reales de tu restaurante, actualiza horarios y destaca tu política pet-friendly.')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setMostrarFormNuevo((v) => !v)}
          style={{ color: '#FFFFFF' }}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-xs font-bold bg-[#501228] hover:bg-[#6E1E3A] text-white border border-[#F27B91]/40 shadow-md transition-all active:scale-[0.98] self-start sm:self-auto shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{mostrarFormNuevo ? tl('Ocultar formulario') : tl('Agregar Restaurante')}</span>
        </button>
      </div>

      {/* Métricas rápidas */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className={`p-4 rounded-2xl border flex items-center gap-3.5 shadow-2xs hover:-translate-y-0.5 hover:shadow-md transition-all ${cardBg}`}>
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#501228]/20 to-[#F27B91]/20 border border-[#F27B91]/25 text-[#F27B91] flex items-center justify-center shrink-0">
            <Store className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] uppercase tracking-wider opacity-65 block font-semibold">{tl('Restaurantes')}</span>
            <strong className="text-xl font-bold tabular-nums">{restaurantes.length}</strong>
          </div>
        </div>
        <div className={`p-4 rounded-2xl border flex items-center gap-3.5 shadow-2xs hover:-translate-y-0.5 hover:shadow-md transition-all ${cardBg}`}>
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 border border-emerald-500/25 text-emerald-500 flex items-center justify-center shrink-0">
            <Camera className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] uppercase tracking-wider opacity-65 block font-semibold">{tl('Fotos publicadas')}</span>
            <strong className="text-xl font-bold tabular-nums">{totalFotos}</strong>
          </div>
        </div>
        <div className={`p-4 rounded-2xl border flex items-center gap-3.5 shadow-2xs hover:-translate-y-0.5 hover:shadow-md transition-all ${cardBg}`}>
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 border border-amber-500/25 text-amber-500 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[11px] uppercase tracking-wider opacity-65 block font-semibold">{tl('Propietario')}</span>
            <strong className="text-sm font-bold truncate block">{usuario?.nombre || tl('Comercio Verificado')}</strong>
          </div>
        </div>
      </div>

      {mensajeOk && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-600 dark:text-emerald-300 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span className="font-semibold">{mensajeOk}</span>
          </div>
          <button type="button" onClick={() => setMensajeOk('')} className="p-1 rounded-lg hover:bg-emerald-500/20 cursor-pointer" aria-label={tl('Cerrar')}>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-600 dark:text-rose-300 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="font-semibold">{errorMsg}</span>
          </div>
          <button type="button" onClick={() => setErrorMsg('')} className="p-1 rounded-lg hover:bg-rose-500/20 cursor-pointer" aria-label={tl('Cerrar')}>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Formulario para agregar nuevo restaurante */}
      {mostrarFormNuevo && (
        <form onSubmit={handleCrearRestaurante} className={`p-6 sm:p-8 rounded-3xl border shadow-lg space-y-5 ${cardBg}`}>
          <div className="flex items-center justify-between pb-3 border-b border-current/10">
            <div className="flex items-center gap-2">
              <Store className="w-5 h-5 text-[#F27B91]" />
              <h2 className="font-serif font-bold text-xl">{tl('Registrar Nuevo Restaurante')}</h2>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-semibold opacity-75 mb-1">{t('modulosExt.restNombreLbl')}</label>
              <input
                type="text"
                required
                value={nuevoLocal.name}
                onChange={(e) => setNuevoLocal({ ...nuevoLocal, name: e.target.value })}
                placeholder={tl('Ej. Café Jardín Escalante')}
                className={`w-full px-3.5 py-2.5 rounded-xl border outline-none ${inputCls}`}
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">{tl('Categoría')}</label>
              <select
                value={nuevoLocal.category}
                onChange={(e) => setNuevoLocal({ ...nuevoLocal, category: e.target.value })}
                className={`w-full px-3.5 py-2.5 rounded-xl border outline-none ${inputCls}`}
              >
                {CATEGORIAS_LOCAL.map((c) => <option key={c} value={c}>{tl(c)}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">{tl('Zona GAM')}</label>
              <select
                value={nuevoLocal.district}
                onChange={(e) => setNuevoLocal({ ...nuevoLocal, district: e.target.value })}
                className={`w-full px-3.5 py-2.5 rounded-xl border outline-none ${inputCls}`}
              >
                {ZONAS_GAM.map((z) => <option key={z} value={z}>{z}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold opacity-75 mb-1">{tl('Dirección exacta *')}</label>
              <input
                type="text"
                required
                value={nuevoLocal.address}
                onChange={(e) => setNuevoLocal({ ...nuevoLocal, address: e.target.value })}
                placeholder={tl('Ej. Calle 33, 150m norte del Parque Francia')}
                className={`w-full px-3.5 py-2.5 rounded-xl border outline-none ${inputCls}`}
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">{tl('Teléfono del local')}</label>
              <input
                type="text"
                value={nuevoLocal.phone}
                onChange={(e) => setNuevoLocal({ ...nuevoLocal, phone: e.target.value })}
                placeholder="+506 2222-0000"
                className={`w-full px-3.5 py-2.5 rounded-xl border outline-none ${inputCls}`}
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">{tl('Horario')}</label>
              <input
                type="text"
                value={nuevoLocal.schedule_info}
                onChange={(e) => setNuevoLocal({ ...nuevoLocal, schedule_info: e.target.value })}
                className={`w-full px-3.5 py-2.5 rounded-xl border outline-none ${inputCls}`}
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">{tl('Política Pet-Friendly')}</label>
              <select
                value={nuevoLocal.pet_friendly}
                onChange={(e) => setNuevoLocal({ ...nuevoLocal, pet_friendly: e.target.value })}
                className={`w-full px-3.5 py-2.5 rounded-xl border outline-none ${inputCls}`}
              >
                <option value="si">{tl('Pet-Friendly (Terraza y/o salón)')}</option>
                <option value="solo-humanos">{tl('Solo humanos')}</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold opacity-75 mb-1">{tl('Precio')}</label>
                <select
                  value={nuevoLocal.price_level}
                  onChange={(e) => setNuevoLocal({ ...nuevoLocal, price_level: e.target.value })}
                  className={`w-full px-3 py-2.5 rounded-xl border outline-none ${inputCls}`}
                >
                  <option value="$">{tl('$ Económico')}</option>
                  <option value="$$">{tl('$$ Moderado')}</option>
                  <option value="$$$">{tl('$$$ Gourmet')}</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold opacity-75 mb-1">{tl('Ruido (dB)')}</label>
                <input
                  type="number"
                  min="30"
                  max="95"
                  value={nuevoLocal.decibelios}
                  onChange={(e) => setNuevoLocal({ ...nuevoLocal, decibelios: e.target.value })}
                  className={`w-full px-3 py-2.5 rounded-xl border outline-none ${inputCls}`}
                />
              </div>
            </div>
            <div className="sm:col-span-3">
              <label className="block font-semibold opacity-75 mb-1">{tl('Menú o amenidades para mascotas (opcional)')}</label>
              <input
                type="text"
                value={nuevoLocal.menu_pet}
                onChange={(e) => setNuevoLocal({ ...nuevoLocal, menu_pet: e.target.value })}
                placeholder={tl('Ej. Bowls de agua filtrada, puppuccino sin lactosa, sombra natural...')}
                className={`w-full px-3.5 py-2.5 rounded-xl border outline-none ${inputCls}`}
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block font-semibold opacity-75 mb-1">{tl('Descripción del restaurante')}</label>
              <textarea
                rows={2}
                value={nuevoLocal.descripcion}
                onChange={(e) => setNuevoLocal({ ...nuevoLocal, descripcion: e.target.value })}
                placeholder={tl('Describe el ambiente, especialidad culinaria y comodidades para tus clientes...')}
                className={`w-full px-3.5 py-2.5 rounded-xl border outline-none ${inputCls}`}
              />
            </div>
          </div>

          {/* Subida de imágenes del propietario */}
          <div className="p-4 rounded-2xl border border-dashed border-current/20 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-[#F27B91]" />
                <span>{tl('Imágenes oficiales del restaurante')} ({nuevoLocal.photos.length}/6)</span>
              </span>
              <input
                ref={fileInputNewRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleSubirFotosNuevo}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputNewRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#501228] text-white font-semibold hover:bg-[#6E1E3A] cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{tl('Subir fotos desde archivo')}</span>
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="url"
                value={urlFotoNueva}
                onChange={(e) => setUrlFotoNueva(e.target.value)}
                placeholder={tl('O pega un enlace URL de foto (https://...)')}
                className={`flex-1 px-3 py-2 rounded-xl border outline-none ${inputCls}`}
              />
              <button
                type="button"
                onClick={handleAgregarUrlNuevo}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-current/20 font-semibold hover:bg-current/5 cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>{tl('Agregar URL')}</span>
              </button>
            </div>

            {nuevoLocal.photos.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 pt-1">
                {nuevoLocal.photos.map((src, i) => (
                  <div key={i} className="relative aspect-square rounded-xl overflow-hidden border border-current/15">
                    <img src={src} alt={`${tl('Foto')} ${i + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        setNuevoLocal((prev) => ({
                          ...prev,
                          photos: prev.photos.filter((_, idx) => idx !== i)
                        }))
                      }
                      className="absolute top-1 right-1 p-1 rounded-lg bg-black/75 text-white hover:bg-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={guardando}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-[#501228] text-white hover:bg-[#6E1E3A] border border-[#F27B91]/40 shadow-md cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{guardando ? tl('Guardando restaurante...') : tl('Guardar y Publicar Restaurante')}</span>
            </button>
          </div>
        </form>
      )}

      {/* Lista de Restaurantes del Propietario */}
      {cargando ? (
        <div className="p-8 text-center text-xs opacity-70">{tl('Cargando tus restaurantes...')}</div>
      ) : restaurantes.length === 0 ? (
        <div className={`p-8 rounded-3xl border text-center space-y-2 ${cardBg}`}>
          <Store className="w-10 h-10 mx-auto text-[#F27B91] opacity-75" />
          <p className="font-serif font-bold text-lg">{tl('Aún no tienes restaurantes registrados')}</p>
          <p className="text-xs opacity-70">{tl('Completa el formulario superior para publicar tu primer local y subir sus fotos oficiales.')}</p>
        </div>
      ) : (
        <div className="space-y-6">
          {restaurantes.map((r) => {
            const meta = r.attributes_metadata || {};
            const fotos = r.owner_photos || [];
            const enEdicion = editandoId === r.id;

            return (
              <motion.div
                key={r.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className={`synodos-animated-border p-5 sm:p-7 rounded-3xl border shadow-md hover:shadow-xl transition-shadow space-y-5 ${cardBg}`}
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Portada */}
                  <div className="lg:col-span-4 space-y-3">
                    <div className="group relative h-52 rounded-2xl overflow-hidden border border-current/15 bg-slate-900 shadow-sm">
                      <LugarFoto
                        src={fotos[0]?.photo_url || r.photo_url || null}
                        alt={r.name}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-600/95 text-white shadow backdrop-blur-xs">
                        {tl('Propietario Verificado')}
                      </span>
                      {fotos.length > 0 && (
                        <span className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-black/70 text-white backdrop-blur-xs">
                          {fotos.length} {fotos.length === 1 ? tl('foto') : tl('fotos')}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setTargetPhotoPlaceId(r.id);
                        fileInputAddPhotoRef.current?.click();
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold border border-[#F27B91]/40 bg-[#501228]/10 hover:bg-[#501228] hover:text-white transition-all active:scale-[0.98] cursor-pointer"
                    >
                      <ImagePlus className="w-4 h-4" />
                      <span>{tl('Agregar imágenes del restaurante')}</span>
                    </button>
                  </div>

                  {/* Información + Acciones */}
                  <div className="lg:col-span-8 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#F27B91]">
                          {tl(r.category)} • {r.district}
                        </span>
                        <h2 className="font-serif font-bold text-2xl mt-0.5">{r.name}</h2>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleEstadoAbierto(r)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                            meta.isOpen !== false
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-300'
                              : 'bg-rose-500/15 border-rose-500/40 text-rose-600 dark:text-rose-300'
                          }`}
                        >
                          <Power className="w-3.5 h-3.5" />
                          <span>{meta.isOpen !== false ? tl('Abierto ahora') : tl('Cerrado')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setLugarPreview(convertirAPreviewLugar(r))}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-current/20 hover:bg-current/5 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{tl('Ver ficha pública')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (enEdicion) {
                              setEditandoId(null);
                            } else {
                              setEditandoId(r.id);
                              setFormEdit({
                                name: r.name,
                                category: r.category,
                                district: r.district,
                                address: r.address,
                                phone: r.phone || '',
                                schedule_info: r.schedule_info || '',
                                price_level: r.price_level || '$$',
                                pet_friendly: meta.petFriendly || 'si',
                                decibelios: meta.decibelios || 52,
                                menu_pet: meta.menuPet || '',
                                descripcion: meta.descripcion || ''
                              });
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#501228] text-white hover:bg-[#6E1E3A] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{enEdicion ? tl('Cancelar') : tl('Editar local')}</span>
                        </button>
                      </div>
                    </div>

                    {enEdicion ? (
                      <form onSubmit={handleGuardarEdicion} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-current/10">
                        <div>
                          <label className="block opacity-70 mb-1">{tl('Nombre')}</label>
                          <input
                            type="text"
                            value={formEdit.name || ''}
                            onChange={(e) => setFormEdit({ ...formEdit, name: e.target.value })}
                            className={`w-full px-3 py-2 rounded-xl border outline-none ${inputCls}`}
                          />
                        </div>
                        <div>
                          <label className="block opacity-70 mb-1">{tl('Teléfono')}</label>
                          <input
                            type="text"
                            value={formEdit.phone || ''}
                            onChange={(e) => setFormEdit({ ...formEdit, phone: e.target.value })}
                            className={`w-full px-3 py-2 rounded-xl border outline-none ${inputCls}`}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block opacity-70 mb-1">{tl('Dirección')}</label>
                          <input
                            type="text"
                            value={formEdit.address || ''}
                            onChange={(e) => setFormEdit({ ...formEdit, address: e.target.value })}
                            className={`w-full px-3 py-2 rounded-xl border outline-none ${inputCls}`}
                          />
                        </div>
                        <div>
                          <label className="block opacity-70 mb-1">{tl('Horario')}</label>
                          <input
                            type="text"
                            value={formEdit.schedule_info || ''}
                            onChange={(e) => setFormEdit({ ...formEdit, schedule_info: e.target.value })}
                            className={`w-full px-3 py-2 rounded-xl border outline-none ${inputCls}`}
                          />
                        </div>
                        <div>
                          <label className="block opacity-70 mb-1">{tl('Política Pet-Friendly')}</label>
                          <select
                            value={formEdit.pet_friendly || 'si'}
                            onChange={(e) => setFormEdit({ ...formEdit, pet_friendly: e.target.value })}
                            className={`w-full px-3 py-2 rounded-xl border outline-none ${inputCls}`}
                          >
                            <option value="si">{tl('Pet-Friendly')}</option>
                            <option value="solo-humanos">{tl('Solo humanos')}</option>
                          </select>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block opacity-70 mb-1">{tl('Menú / Amenidades para mascotas')}</label>
                          <input
                            type="text"
                            value={formEdit.menu_pet || ''}
                            onChange={(e) => setFormEdit({ ...formEdit, menu_pet: e.target.value })}
                            className={`w-full px-3 py-2 rounded-xl border outline-none ${inputCls}`}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block opacity-70 mb-1">{tl('Descripción')}</label>
                          <textarea
                            rows={2}
                            value={formEdit.descripcion || ''}
                            onChange={(e) => setFormEdit({ ...formEdit, descripcion: e.target.value })}
                            className={`w-full px-3 py-2 rounded-xl border outline-none ${inputCls}`}
                          />
                        </div>
                        <div className="sm:col-span-2 flex justify-end">
                          <button
                            type="submit"
                            disabled={guardando}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>{guardando ? tl('Guardando...') : tl('Guardar cambios')}</span>
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="space-y-3.5 text-xs">
                        {meta.descripcion && (
                          <p className="opacity-85 leading-relaxed text-sm">{meta.descripcion}</p>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="p-2.5 rounded-xl bg-current/[0.04] border border-current/10 flex items-center gap-2">
                            <MapPin className="w-4 h-4 text-[#F27B91] shrink-0" />
                            <span className="truncate font-medium">{r.address}</span>
                          </div>
                          <div className="p-2.5 rounded-xl bg-current/[0.04] border border-current/10 flex items-center gap-2">
                            <Clock className="w-4 h-4 text-[#F27B91] shrink-0" />
                            <span className="truncate font-medium">{r.schedule_info}</span>
                          </div>
                          {r.phone && (
                            <div className="p-2.5 rounded-xl bg-current/[0.04] border border-current/10 flex items-center gap-2">
                              <PhoneCall className="w-4 h-4 text-[#F27B91] shrink-0" />
                              <span className="font-mono font-semibold">{r.phone}</span>
                            </div>
                          )}
                          <div className="p-2.5 rounded-xl bg-current/[0.04] border border-current/10 flex items-center gap-2">
                            <Dog className="w-4 h-4 text-emerald-500 shrink-0" />
                            <span className="font-semibold">
                              {meta.petFriendly === 'solo-humanos' ? tl('Solo humanos') : tl('Pet-Friendly activo')} • {r.price_level || '$$'}
                            </span>
                          </div>
                          {meta.menuPet && (
                            <div className="sm:col-span-2 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2 text-emerald-600 dark:text-emerald-300 font-semibold">
                              <Utensils className="w-4 h-4 shrink-0" />
                              <span>{tl('Menú / Amenidades Pet:')} {meta.menuPet}</span>
                            </div>
                          )}
                          <div className="p-2.5 rounded-xl bg-current/[0.04] border border-current/10 flex items-center gap-2">
                            <Volume2 className="w-4 h-4 text-cyan-500 shrink-0" />
                            <span>{tl('Acústica estimada:')} <strong>{meta.decibelios || 52} dB</strong></span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Panel de Herramientas del Propietario: Aforo en vivo, Amenidades y Promoción */}
                    <div className="pt-3 border-t border-current/10 space-y-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-current/[0.03] border border-current/10">
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4 text-[#F27B91]" />
                          <span>
                            {tl('Aforo de mascotas en vivo:')}{' '}
                            <strong>
                              {meta.aforoActual ?? 4} / {meta.aforoMax ?? 12} {tl('cupos')}
                            </strong>
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleAjustarAforo(r, -1)}
                            className="w-7 h-7 rounded-lg border border-current/20 font-bold hover:bg-current/10 cursor-pointer"
                          >
                            -
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAjustarAforo(r, 1)}
                            className="w-7 h-7 rounded-lg border border-current/20 font-bold hover:bg-current/10 cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      {/* Amenidades Pet-Friendly interactivas */}
                      <div className="space-y-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider opacity-70 block">
                          {tl('Amenidades activas del local (haz clic para activar/desactivar)')}
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {AMENIDADES_SUGERIDAS.map((am) => {
                            const activa = Array.isArray(meta.amenidades) && meta.amenidades.includes(am);
                            return (
                              <button
                                key={am}
                                type="button"
                                onClick={() => handleToggleAmenidad(r, am)}
                                style={activa ? { color: '#FFFFFF' } : undefined}
                                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                                  activa
                                    ? 'bg-[#501228] border-[#F27B91]/50 text-white'
                                    : 'bg-current/[0.04] border-current/15 opacity-75 hover:opacity-100'
                                }`}
                              >
                                {activa ? '✓ ' : '+ '}
                                {tl(am)}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Promoción Pet-Friendly */}
                      <div className="flex flex-col sm:flex-row gap-2">
                        <div className="relative flex-1">
                          <Tag className="w-3.5 h-3.5 text-[#F27B91] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={promoEditPorLugar[r.id] ?? meta.promoPet ?? ''}
                            onChange={(e) => setPromoEditPorLugar((prev) => ({ ...prev, [r.id]: e.target.value }))}
                            placeholder={tl('Promoción pet-friendly (ej. Puppuccino gratis los fines de semana)')}
                            className={`w-full pl-8 pr-3 py-2 rounded-xl border outline-none ${inputCls}`}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleGuardarPromo(r)}
                          style={{ color: '#FFFFFF' }}
                          className="px-3.5 py-2 rounded-xl bg-[#501228] hover:bg-[#6E1E3A] text-white font-bold shrink-0 cursor-pointer"
                        >
                          {tl('Guardar promo')}
                        </button>
                      </div>
                    </div>

                    {/* Galería de fotos del propietario */}
                    <div className="pt-3 border-t border-current/10 space-y-2.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider opacity-70 block">
                        {tl('Galería del propietario')} ({fotos.length})
                      </span>
                      {fotos.length > 0 && (
                        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                          {fotos.map((ph, idx) => (
                            <div
                              key={ph.id}
                              className="group relative aspect-square rounded-2xl overflow-hidden border border-current/15 shadow-xs"
                            >
                              <img
                                src={ph.photo_url}
                                alt={r.name}
                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                              {idx === 0 ? (
                                <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded-md bg-black/70 text-white text-[9px] font-bold">
                                  {tl('Portada')}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleElegirPortada(r.id, ph.id)}
                                  title={tl('Usar como portada')}
                                  className="absolute bottom-1 left-1 p-1 rounded-md bg-black/75 text-amber-300 hover:bg-[#501228] cursor-pointer"
                                >
                                  <Star className="w-3 h-3" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleEliminarFoto(r.id, ph.id)}
                                aria-label={tl('Eliminar foto')}
                                className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-black/75 text-white hover:bg-rose-600 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex gap-2 text-xs pt-1">
                        <input
                          type="url"
                          value={urlExtraPorLugar[r.id] || ''}
                          onChange={(e) => setUrlExtraPorLugar((prev) => ({ ...prev, [r.id]: e.target.value }))}
                          placeholder={tl('Agregar foto por enlace URL (https://...)')}
                          className={`flex-1 px-3 py-2 rounded-xl border outline-none ${inputCls}`}
                        />
                        <button
                          type="button"
                          onClick={() => handleAgregarUrlExistente(r.id)}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-current/20 font-semibold hover:bg-current/5 cursor-pointer"
                        >
                          <Link2 className="w-3.5 h-3.5" />
                          <span>{tl('Agregar URL')}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {lugarPreview && (
        <ModalDetalleLugar lugar={lugarPreview} onClose={() => setLugarPreview(null)} />
      )}
    </PageWrapper>
  );
}

export default MiRestaurantePage;
