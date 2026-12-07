import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Sparkles,
  MapPin,
  ExternalLink,
  Clock,
  PawPrint,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  Globe,
  Heart,
  CalendarPlus,
  LocateFixed,
  Mic,
  MicOff,
  Navigation,
  Award,
  Thermometer,
} from 'lucide-react';
import { api } from '../shared/services/api-client';
import { useIdioma } from '../context/IdiomaContext';
import { useTema } from '../context/TemaContext';
import { useSesion } from '../hooks/useSesion';
import { useTelemetria } from '../hooks/useTelemetria';
import { Button } from './ui/Button';
import { esFavorito, alternarFavorito } from '../servicios/almacenamientoCliente';

const TEXTOS_BUSCADOR = {
  es: {
    badge: 'Buscador IA · Verificado en Google',
    titulo: 'Encuentra restaurantes reales y abiertos en Costa Rica',
    subtitulo: 'Pregunta en lenguaje natural y la IA verificará opciones reales con enlace directo a fotos y mapa.',
    petOnly: 'Priorizar pet-friendly',
    placeholder: 'Ej. Café tranquilo con terraza techada en Barrio Escalante para ir con mi perro...',
    buscar: 'Buscar con IA',
    buscando: 'Buscando...',
    verMaps: 'Ver en Google Maps',
    favorito: 'Favorito',
    guardado: 'Guardado',
    crearPlan: 'Crear plan',
    fuentes: 'Fuentes verificadas:',
    sinResultados: 'No se encontraron lugares para esa consulta. Intenta con otra zona o tipo de restaurante.',
    chips: [
      'Café pet-friendly con terraza en Barrio Escalante',
      'Restaurante tranquilo con jardín en Escazú para perro grande',
      'Brunch o cafetería en Heredia o Santo Domingo',
      'Restaurante familiar con terraza techada en Curridabat',
    ],
  },
  en: {
    badge: 'AI Search · Verified on Google',
    titulo: 'Find real, open restaurants in Costa Rica',
    subtitulo: 'Ask in natural language and AI will recommend real options with direct Google Maps links.',
    petOnly: 'Prioritize pet-friendly',
    placeholder: 'E.g. Quiet pet-friendly cafe with covered terrace in Barrio Escalante...',
    buscar: 'Search with AI',
    buscando: 'Searching...',
    verMaps: 'Open in Google Maps',
    favorito: 'Favorite',
    guardado: 'Saved',
    crearPlan: 'Plan visit',
    fuentes: 'Verified sources:',
    sinResultados: 'No places found for that query. Try another zone or cuisine.',
    chips: [
      'Pet-friendly cafe with terrace in Barrio Escalante',
      'Quiet garden restaurant in Escazu for a large dog',
      'Brunch or coffee shop in Heredia',
      'Family restaurant with covered terrace in Curridabat',
    ],
  },
  fr: {
    badge: 'Recherche IA · Vérifié sur Google',
    titulo: 'Trouvez des restaurants réels et ouverts au Costa Rica',
    subtitulo: 'Demandez en langage naturel pour obtenir des options réelles avec lien Google Maps.',
    petOnly: 'Priorité pet-friendly',
    placeholder: 'Ex. Café calme avec terrasse couverte à Barrio Escalante...',
    buscar: 'Rechercher',
    buscando: 'Recherche...',
    verMaps: 'Voir sur Google Maps',
    favorito: 'Favori',
    guardado: 'Enregistré',
    crearPlan: 'Planifier',
    fuentes: 'Sources vérifiées :',
    sinResultados: 'Aucun lieu trouvé. Essayez une autre zone.',
    chips: [
      'Café pet-friendly avec terrasse à Barrio Escalante',
      'Restaurant avec jardin à Escazú',
    ],
  },
  de: {
    badge: 'KI-Suche · Über Google geprüft',
    titulo: 'Echte, geöffnete Restaurants in Costa Rica finden',
    subtitulo: 'Frage in natürlicher Sprache nach echten Lokalen mit direktem Google-Maps-Link.',
    petOnly: 'Tierfreundlich bevorzugen',
    placeholder: 'Z. B. Ruhiges Café mit Terrasse in Barrio Escalante...',
    buscar: 'Mit KI suchen',
    buscando: 'Suche...',
    verMaps: 'In Google Maps öffnen',
    favorito: 'Favorit',
    guardado: 'Gespeichert',
    crearPlan: 'Planen',
    fuentes: 'Geprüfte Quellen:',
    sinResultados: 'Keine Orte gefunden. Versuche eine andere Gegend.',
    chips: [
      'Hundefreundliches Café mit Terrasse in Barrio Escalante',
      'Restaurant mit Garten in Escazú',
    ],
  },
  pt: {
    badge: 'Busca IA · Verificado no Google',
    titulo: 'Encontre restaurantes reais e abertos na Costa Rica',
    subtitulo: 'Pergunte em linguagem natural para receber opções reais com link direto para o Google Maps.',
    petOnly: 'Priorizar pet-friendly',
    placeholder: 'Ex. Café tranquilo com terraço em Barrio Escalante...',
    buscar: 'Buscar com IA',
    buscando: 'Buscando...',
    verMaps: 'Ver no Google Maps',
    favorito: 'Favorito',
    guardado: 'Salvo',
    crearPlan: 'Criar plano',
    fuentes: 'Fontes verificadas:',
    sinResultados: 'Nenhum local encontrado. Tente outra região.',
    chips: [
      'Café pet-friendly com terraço em Barrio Escalante',
      'Restaurante com jardim em Escazú',
    ],
  },
  it: {
    badge: 'Ricerca IA · Verificato su Google',
    titulo: 'Trova ristoranti reali e aperti in Costa Rica',
    subtitulo: 'Chiedi in linguaggio naturale per trovare locali reali con link diretto a Google Maps.',
    petOnly: 'Priorità pet-friendly',
    placeholder: 'Es. Caffè tranquillo con terrazza a Barrio Escalante...',
    buscar: 'Cerca con IA',
    buscando: 'Ricerca...',
    verMaps: 'Apri su Google Maps',
    favorito: 'Preferito',
    guardado: 'Salvato',
    crearPlan: 'Crea piano',
    fuentes: 'Fonti verificate:',
    sinResultados: 'Nessun locale trovato. Prova un’altra zona.',
    chips: [
      'Caffè pet-friendly con terrazza a Barrio Escalante',
      'Ristorante con giardino a Escazú',
    ],
  },
  zh: {
    badge: 'AI 搜索 · Google 验证',
    titulo: '查找哥斯达黎加真实营业的餐厅',
    subtitulo: '用自然语言提问，AI 将推荐真实餐厅并提供 Google Maps 链接。',
    petOnly: '优先宠物友好',
    placeholder: '例如：Barrio Escalante 带露台的宠物友好咖啡馆...',
    buscar: 'AI 搜索',
    buscando: '搜索中...',
    verMaps: '在 Google Maps 查看',
    favorito: '收藏',
    guardado: '已收藏',
    crearPlan: '创建行程',
    fuentes: '已验证来源：',
    sinResultados: '未找到相关地点，请尝试其他区域。',
    chips: ['Barrio Escalante 宠物友好咖啡馆', 'Escazú 花园餐厅'],
  },
  ja: {
    badge: 'AI 検索 · Google 検証済み',
    titulo: 'コスタリカで営業中の実在レストランを探す',
    subtitulo: '自然な言葉で質問すると、Google Maps リンク付きで実在するお店を提案します。',
    petOnly: 'ペット同伴可を優先',
    placeholder: '例：Barrio Escalante のテラス付きペット可カフェ...',
    buscar: 'AI で検索',
    buscando: '検索中...',
    verMaps: 'Google Maps で見る',
    favorito: 'お気に入り',
    guardado: '保存済み',
    crearPlan: 'プラン作成',
    fuentes: '参照元:',
    sinResultados: '該当するお店が見つかりませんでした。',
    chips: ['Barrio Escalante のペット可カフェ', 'Escazú のテラス付きレストラン'],
  },
  ko: {
    badge: 'AI 검색 · Google 검증',
    titulo: '코스타리카의 실제 영업 중인 레스토랑 찾기',
    subtitulo: '자연어로 질문하면 Google Maps 링크와 함께 실제 장소를 추천합니다.',
    petOnly: '반려동물 동반 우선',
    placeholder: '예: Barrio Escalante 테라스가 있는 반려동물 동반 카페...',
    buscar: 'AI 검색',
    buscando: '검색 중...',
    verMaps: 'Google Maps에서 보기',
    favorito: '즐겨찾기',
    guardado: '저장됨',
    crearPlan: '일정 만들기',
    fuentes: '검증된 출처:',
    sinResultados: '검색 결과가 없습니다. 다른 지역으로 시도해 보세요.',
    chips: ['Barrio Escalante 반려동물 동반 카페', 'Escazú 정원 레스토랑'],
  },
  ru: {
    badge: 'ИИ-поиск · Проверено в Google',
    titulo: 'Найдите реальные открытые рестораны в Коста-Рике',
    subtitulo: 'Спросите обычными словами — ИИ подберёт реальные места со ссылкой на Google Maps.',
    petOnly: 'Приоритет pet-friendly',
    placeholder: 'Напр.: тихое кафе с террасой в Barrio Escalante...',
    buscar: 'Искать с ИИ',
    buscando: 'Поиск...',
    verMaps: 'Открыть в Google Maps',
    favorito: 'В избранное',
    guardado: 'Сохранено',
    crearPlan: 'Создать план',
    fuentes: 'Проверенные источники:',
    sinResultados: 'Места не найдены. Попробуйте другой район.',
    chips: ['Pet-friendly кафе с террасой в Barrio Escalante', 'Ресторан с садом в Escazú'],
  },
};

const PALETA_PASTEL = ['syn-pastel-vino', 'syn-pastel-menta', 'syn-pastel-cielo', 'syn-pastel-ambar'];

function calcularDistanciaKm(lat1, lng1, lat2, lng2) {
  if (![lat1, lng1, lat2, lng2].every((v) => Number.isFinite(Number(v)))) return null;
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
}

export function BuscadorIARestaurantes({ onResultsChange = null } = {}) {
  const { idioma } = useIdioma();
  const { esClaro, esMorado } = useTema();
  const { telemetria } = useTelemetria();
  const tx = TEXTOS_BUSCADOR[idioma] || TEXTOS_BUSCADOR.es;

  const [consulta, setConsulta] = useState('');
  const [soloPetFriendly, setSoloPetFriendly] = useState(true);
  const [buscando, setBuscando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState('');
  const [, setFavTick] = useState(0);
  const [coordsUsuario, setCoordsUsuario] = useState(null);
  const [buscandoGps, setBuscandoGps] = useState(false);
  const [escuchandoVoz, setEscuchandoVoz] = useState(false);

  const asfaltoCaliente = Number(telemetria?.temperaturaAsfalto || 0) >= 38;
  const climaAdverso = asfaltoCaliente || /lluvia|aguacero|tormenta/i.test(String(telemetria?.estadoClima || ''));

  const ejecutarBusqueda = async (texto) => {
    const q = String(texto ?? consulta).trim();
    if (!q) return;
    setConsulta(q);
    setError('');
    setBuscando(true);
    try {
      const contextoClima = climaAdverso ? ' (priorizar terraza techada o sombra por clima/asfalto)' : '';
      const data = await api.post('/places/ai-search', {
        query: `${q}${contextoClima}`,
        pet_friendly: soloPetFriendly,
        language: idioma,
        limit: 5,
      });
      setResultado(data);
      if (typeof onResultsChange === 'function' && Array.isArray(data?.places)) {
        onResultsChange(data.places);
      }
    } catch (err) {
      setError(err?.message || 'No se pudo completar la búsqueda inteligente.');
    } finally {
      setBuscando(false);
    }
  };

  const buscarCercaDeMi = () => {
    if (!navigator.geolocation) {
      setError('Tu navegador no soporta geolocalización GPS.');
      return;
    }
    setBuscandoGps(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setCoordsUsuario({ lat, lng });
        setBuscandoGps(false);
        ejecutarBusqueda(`Restaurantes pet-friendly cerca de coordenadas ${lat}, ${lng} en Costa Rica`);
      },
      () => {
        setBuscandoGps(false);
        setError('No se pudo obtener tu ubicación GPS. Verifica los permisos del navegador.');
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const iniciarBusquedaVoz = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setError('La búsqueda por voz no está disponible en este navegador.');
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = idioma === 'en' ? 'en-US' : 'es-CR';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setEscuchandoVoz(true);
      setError('');
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        setEscuchandoVoz(false);
        if (transcript.trim()) {
          setConsulta(transcript.trim());
          ejecutarBusqueda(transcript.trim());
        }
      };
      rec.onerror = () => setEscuchandoVoz(false);
      rec.onend = () => setEscuchandoVoz(false);
      rec.start();
    } catch {
      setEscuchandoVoz(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    ejecutarBusqueda(consulta);
  };

  const { isLoggedIn } = useSesion();
  const [avisoSesion, setAvisoSesion] = useState('');

  const toggleFavoritoLugar = (lugar) => {
    if (!isLoggedIn) {
      setAvisoSesion('Necesitas iniciar sesión para guardar lugares en favoritos o agregarlos al calendario.');
      return;
    }
    setAvisoSesion('');
    alternarFavorito({
      id: lugar.id || `ai_${lugar.name.toLowerCase().replace(/\s+/g, '_')}`,
      nombre: lugar.name,
      zona: lugar.zone,
      categoria: lugar.category,
      rangoPrecio: lugar.estimated_budget_crc,
      horario: lugar.schedule_hint,
      descripcion: lugar.why_recommended,
      imagen: null,
    });
    setFavTick((n) => n + 1);
  };

  const contenedorClase = esClaro
    ? 'bg-white/95 border-[#E9D3DD] text-[#351324]'
    : esMorado
    ? 'bg-[#260D1A]/90 border-[#F27B91]/20 text-[#FDF2F6]'
    : 'bg-[#0F172A]/90 border-white/10 text-[#F1F5F9]';

  const cardClase = esClaro
    ? 'bg-[#FDF7FA] border-[#E9D3DD] hover:border-[#55152D]/40'
    : esMorado
    ? 'bg-[#351324]/70 border-[#F27B91]/20 hover:border-[#F27B91]/45'
    : 'bg-[#162032]/85 border-white/10 hover:border-[#F27B91]/40';

  return (
    <section className={`rounded-3xl border p-5 sm:p-6 shadow-xl backdrop-blur-md space-y-5 ${contenedorClase}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#55152D]/20 text-[#F27B91] border border-[#F27B91]/30">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{tx.badge}</span>
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold">{tx.titulo}</h2>
          <p className="text-xs sm:text-sm opacity-75">{tx.subtitulo}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {telemetria?.temperaturaAsfalto != null && (
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                climaAdverso
                  ? 'bg-amber-500/15 text-amber-400 border-amber-400/30'
                  : esClaro
                    ? 'bg-slate-100 text-slate-700 border-slate-200'
                    : 'bg-white/5 text-slate-300 border-white/10'
              }`}
              title="El agente adapta recomendaciones según el clima y temperatura del asfalto"
            >
              <Thermometer className="w-3 h-3 text-[#F27B91]" />
              {climaAdverso ? `Asfalto ${telemetria.temperaturaAsfalto}°C • Techado` : `Asfalto ${telemetria.temperaturaAsfalto}°C`}
            </span>
          )}
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={soloPetFriendly}
              onChange={(e) => setSoloPetFriendly(e.target.checked)}
              className="rounded accent-[#55152D]"
            />
            <PawPrint className="w-3.5 h-3.5 text-[#F27B91]" />
            <span>{tx.petOnly}</span>
          </label>
        </div>
      </div>

      <form onSubmit={handleSubmit} className={`syn-pill-search ${buscando ? 'syn-pill-search--loading' : ''}`}>
        <Search className={`w-4 h-4 shrink-0 pointer-events-none transition-colors ${buscando ? 'text-[#F27B91] animate-pulse' : 'opacity-55'}`} />
        <input
          type="text"
          value={consulta}
          onChange={(e) => setConsulta(e.target.value)}
          placeholder={escuchandoVoz ? 'Escuchando tu voz...' : tx.placeholder}
          className={`syn-pill-search__input ${
            esClaro
              ? 'text-[#351324] placeholder:text-[#8E6D7D]'
              : 'text-white placeholder:text-[#94A3B8]'
          }`}
        />
        <button
          type="button"
          onClick={buscarCercaDeMi}
          disabled={buscando || buscandoGps}
          title="Buscar cerca de mi ubicación GPS"
          className={`p-2 rounded-full transition-colors cursor-pointer shrink-0 ${
            coordsUsuario
              ? 'text-emerald-400 bg-emerald-500/15'
              : esClaro
                ? 'text-[#55152D]/70 hover:bg-[#55152D]/10'
                : 'text-slate-300 hover:bg-white/10'
          }`}
        >
          {buscandoGps ? <Loader2 className="w-4 h-4 animate-spin" /> : <LocateFixed className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={iniciarBusquedaVoz}
          disabled={buscando}
          title="Buscar por voz"
          className={`p-2 rounded-full transition-colors cursor-pointer shrink-0 ${
            escuchandoVoz
              ? 'text-rose-400 bg-rose-500/20 animate-pulse'
              : esClaro
                ? 'text-[#55152D]/70 hover:bg-[#55152D]/10'
                : 'text-slate-300 hover:bg-white/10'
          }`}
        >
          {escuchandoVoz ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>
        <Button
          type="submit"
          disabled={buscando || !consulta.trim()}
          className="syn-pill-search__btn bg-[#55152D] hover:bg-[#6E1E3A] text-white"
        >
          {buscando ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : <Sparkles className="w-4 h-4 shrink-0" />}
          <span>{buscando ? tx.buscando : tx.buscar}</span>
        </Button>
      </form>

      <div className="flex flex-wrap gap-2">
        {tx.chips.map((chip) => (
          <button
            key={chip}
            type="button"
            disabled={buscando}
            onClick={() => ejecutarBusqueda(chip)}
            className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
              esClaro
                ? 'bg-[#FDF2F6] border-[#E9D3DD] text-[#55152D] hover:bg-[#F7DCE8]'
                : 'bg-white/5 border-white/10 text-[#E2E8F0] hover:bg-white/10'
            }`}
          >
            {chip}
          </button>
        ))}
      </div>

      {buscando && (
        <div className="space-y-3 pt-2">
          <div className="syn-ai-loading-bar w-full" />
          <div className="flex items-center gap-2 text-xs font-medium text-[#F27B91]">
            <Sparkles className="w-3.5 h-3.5 animate-spin" />
            <span>{tx.buscando}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-current/10 p-4 space-y-3 animate-pulse bg-current/5"
              >
                <div className="h-3 w-20 rounded-full bg-current/15" />
                <div className="h-4 w-3/4 rounded-full bg-current/20" />
                <div className="h-3 w-full rounded-full bg-current/10" />
                <div className="h-3 w-2/3 rounded-full bg-current/10" />
                <div className="h-8 w-full rounded-xl bg-current/15 mt-2" />
              </div>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {resultado && (
        <div className="space-y-4 pt-2 border-t border-white/10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">{resultado.summary}</p>
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                esClaro
                  ? 'bg-emerald-600/10 text-emerald-800 border-emerald-600/25'
                  : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {resultado.provider}
            </span>
          </div>

          {Array.isArray(resultado.agent_trace) && resultado.agent_trace.length > 0 && (
            <details
              className={`rounded-2xl border px-3.5 py-2 text-xs ${
                esClaro
                  ? 'bg-slate-50 border-slate-200 text-slate-700'
                  : 'bg-white/5 border-white/10 text-slate-300'
              }`}
            >
              <summary className="cursor-pointer font-semibold select-none list-none flex items-center justify-between gap-2">
                <span>
                  🧠 Agente Autónomo ({resultado.agent_trace.length} pasos
                  {resultado.memory_used ? ' • Memoria activa' : ''})
                </span>
                <span className="text-[10px] opacity-70">Ver razonamiento ▾</span>
              </summary>
              <ol className="mt-2 pt-2 border-t border-current/10 space-y-1 text-[11px]">
                {resultado.agent_trace.map((tr) => (
                  <li key={tr.step} className="flex items-start justify-between gap-2">
                    <span>
                      <strong className="text-[#F27B91]">{tr.step}. [{tr.tool}]</strong> {tr.detail}
                    </span>
                    <span className="opacity-60 tabular-nums shrink-0">{tr.ms} ms</span>
                  </li>
                ))}
              </ol>
            </details>
          )}

          {Array.isArray(resultado.places) && resultado.places.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {resultado.places.map((lugar, idx) => {
                const favId = lugar.id || `ai_${lugar.name.toLowerCase().replace(/\s+/g, '_')}`;
                const guardado = esFavorito(favId);
                const pastelClase = PALETA_PASTEL[idx % PALETA_PASTEL.length];
                const distKm = coordsUsuario
                  ? calcularDistanciaKm(coordsUsuario.lat, coordsUsuario.lng, lugar.lat, lugar.lng)
                  : null;
                const wazeUrl =
                  lugar.lat && lugar.lng
                    ? `https://waze.com/ul?ll=${lugar.lat},${lugar.lng}&navigate=yes`
                    : `https://waze.com/ul?q=${encodeURIComponent(`${lugar.name} ${lugar.zone || 'Costa Rica'}`)}`;
                return (
                  <article
                    key={favId}
                    className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 shadow-sm hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 overflow-hidden min-w-0 ${pastelClase} ${
                      idx === 0 ? 'ring-2 ring-[#F27B91]/55' : ''
                    }`}
                  >
                    <div className="space-y-2 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {idx === 0 && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#55152D] text-white shadow-sm shrink-0">
                            <Award className="w-3 h-3 text-[#FDE047]" />
                            <span>Mejor Match #1</span>
                          </span>
                        )}
                        <span
                          title={lugar.pet_friendly_status}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border max-w-full min-w-0 ${
                            esClaro
                              ? 'bg-emerald-600/10 text-emerald-800 border-emerald-600/25'
                              : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          }`}
                        >
                          <PawPrint className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">{lugar.pet_friendly_status}</span>
                        </span>
                      </div>

                      <div className="min-w-0">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#F27B91] truncate">
                          {lugar.category}{distKm != null ? ` • ~${distKm} km` : ''}
                        </span>
                        <h3 className="font-serif font-bold text-base leading-snug break-words">{lugar.name}</h3>
                      </div>

                      <p className="text-xs opacity-80 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#F27B91] shrink-0" />
                        <span>{lugar.zone}</span>
                      </p>

                      <p className="text-xs leading-relaxed opacity-90">{lugar.why_recommended}</p>
                    </div>

                    <div className="pt-2.5 border-t border-white/10 space-y-2">
                      <div className="flex items-center justify-between text-[11px] opacity-75">
                        <span className="flex items-center gap-1 truncate">
                          <Clock className="w-3 h-3 shrink-0" />
                          <span className="truncate">{lugar.schedule_hint}</span>
                        </span>
                        <span className="font-semibold shrink-0">{lugar.estimated_budget_crc}</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <a
                          href={lugar.google_maps_url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#55152D] hover:bg-[#6E1E3A] text-white transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{tx.verMaps}</span>
                        </a>
                        <a
                          href={wazeUrl}
                          target="_blank"
                          rel="noreferrer"
                          title="Ir con Waze"
                          className="px-2.5 py-2 rounded-xl border border-sky-400/35 bg-sky-500/15 hover:bg-sky-500/25 text-sky-400 text-xs font-semibold transition-colors inline-flex items-center justify-center"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => toggleFavoritoLugar(lugar)}
                          title={guardado ? tx.guardado : tx.favorito}
                          className={`px-2.5 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                            guardado
                              ? 'bg-[#F27B91]/20 border-[#F27B91] text-[#F27B91]'
                              : 'border-white/15 hover:bg-white/10'
                          }`}
                        >
                          <Heart className={`w-3.5 h-3.5 ${guardado ? 'fill-current' : ''}`} />
                        </button>
                        {isLoggedIn ? (
                          <Link
                            to="/mi-espacio?tab=planes"
                            title={tx.crearPlan}
                            className="px-2.5 py-2 rounded-xl border border-white/15 hover:bg-white/10 text-xs font-semibold transition-colors"
                          >
                            <CalendarPlus className="w-3.5 h-3.5" />
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setAvisoSesion('Necesitas iniciar sesión para guardar lugares en favoritos o agregarlos al calendario.')}
                            title={tx.crearPlan}
                            className="px-2.5 py-2 rounded-xl border border-white/15 hover:bg-white/10 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <CalendarPlus className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="text-xs opacity-75">{tx.sinResultados}</p>
          )}

          {avisoSesion && (
            <div className="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-xs flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                <span>{avisoSesion}</span>
              </span>
              <Link
                to="/acceso"
                className="px-3 py-1.5 rounded-xl bg-[#501228] text-white font-bold hover:bg-[#6E1E3A] transition-colors"
              >
                Iniciar sesión
              </Link>
            </div>
          )}

          {Array.isArray(resultado.sources) && resultado.sources.length > 0 && (
            <div className="pt-2 flex flex-wrap items-center gap-2 text-[11px] opacity-75">
              <span className="inline-flex items-center gap-1 font-semibold">
                <Globe className="w-3 h-3" />
                {tx.fuentes}
              </span>
              {resultado.sources.slice(0, 4).map((src) => (
                <a
                  key={src.uri}
                  href={src.uri}
                  target="_blank"
                  rel="noreferrer"
                  className="underline hover:text-[#F27B91] truncate max-w-[200px]"
                >
                  {src.title}
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
