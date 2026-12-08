import React, { Suspense, lazy } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Sparkles,
  ArrowRight,
  Bot,
  Camera,
  MapPin,
  Gamepad2,
  ShieldCheck,
  Navigation,
  Store
} from 'lucide-react';
const TelemetriaHero = lazy(() => import('../components/TelemetriaHero').then((m) => ({ default: m.TelemetriaHero })));
const BuscadorIARestaurantes = lazy(() => import('../components/BuscadorIARestaurantes').then((m) => ({ default: m.BuscadorIARestaurantes })));
const CopilotoBruno = lazy(() => import('../components/CopilotoBruno').then((m) => ({ default: m.CopilotoBruno })));
const RuletaVideos = lazy(() => import('../components/RuletaVideos').then((m) => ({ default: m.RuletaVideos })));
import { PageWrapper } from '../components/PageWrapper';
import { Button } from '../components/ui/Button';
import { useTema } from '../context/TemaContext';
import { useSesion } from '../hooks/useSesion';
import { useIdioma } from '../context/IdiomaContext';

export function Home() {
  const navigate = useNavigate();
  const { esClaro, esMorado } = useTema();
  const { isLoggedIn } = useSesion();
  const { t } = useIdioma();

  const cardSurface = esClaro
    ? 'bg-white/95 border-[#E9D3DD] hover:border-[#55152D]/40 text-[#351324]'
    : esMorado
    ? 'bg-[#260D1A]/85 border-[#F27B91]/20 hover:border-[#F27B91]/50 text-[#FDF2F6]'
    : 'bg-[#0F172A]/85 border-white/10 hover:border-[#F27B91]/45 text-[#F1F5F9]';

  const bentoHerramientas = [
    {
      id: 'copiloto',
      to: '/copiloto',
      icono: Bot,
      etiqueta: 'Gemini + ElevenLabs',
      titulo: 'Copiloto Argos con Voz',
      descripcion: 'Pregunta sobre cuidados, paseos, clima y restaurantes pet-friendly en 10 idiomas con voz natural.',
      pastel: 'syn-pastel-vino',
      iconoBg: 'bg-gradient-to-br from-[#55152D] to-[#89284B]'
    },
    {
      id: 'vision',
      to: '/copiloto',
      icono: Camera,
      etiqueta: 'Gemini Vision IA',
      titulo: 'Detector Visual de Mascotas',
      descripcion: 'Sube 1 a 3 fotos para identificar especie/raza, recibir orientación rápida y ubicar veterinarias 24/7.',
      pastel: 'syn-pastel-menta',
      iconoBg: 'bg-gradient-to-br from-emerald-600 to-teal-700'
    },
    {
      id: 'mapa',
      to: '/mapa',
      icono: MapPin,
      etiqueta: 'Clima & Rutas GAM',
      titulo: 'Mapa Interactivo en Vivo',
      descripcion: 'Explora el Gran Área Metropolitana con radar climático, temperatura del asfalto y modo nocturno.',
      pastel: 'syn-pastel-cielo',
      iconoBg: 'bg-gradient-to-br from-sky-600 to-indigo-700'
    },
    {
      id: 'minijuego',
      to: '/minijuego',
      icono: Gamepad2,
      etiqueta: '8 Logros en Vivo',
      titulo: 'ARGOS Runner',
      descripcion: 'Juega con Argos, esquiva obstáculos urbanos y desbloquea los 8 logros oficiales en tu perfil.',
      pastel: 'syn-pastel-ambar',
      iconoBg: 'bg-gradient-to-br from-amber-600 to-rose-700'
    }
  ];

  return (
    <PageWrapper className="space-y-0 pb-20">
      {/* 1. HERO CON TELEMETRÍA EN VIVO (ASFALTO Y CLIMA GAM) */}
      <Suspense fallback={<div className="h-72 animate-pulse rounded-3xl bg-current/5" />}>
        <TelemetriaHero />
      </Suspense>

      {/* 2. BUSCADOR IA DE RESTAURANTES PROTAGONISTA */}
      <section className="max-w-[1240px] mx-auto px-4 sm:px-6 -mt-4 pb-10 relative z-10">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-current/5" />}>
          <BuscadorIARestaurantes />
        </Suspense>
      </section>

      {/* 3. BENTO GRID: LAS 4 HERRAMIENTAS ESTRELLA DE SYNODOS */}
      <section className="max-w-[1240px] mx-auto px-4 sm:px-6 py-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F27B91]">
              <Sparkles className="w-3.5 h-3.5" />
              Ecosistema Synodos Pet OS
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight">
              Todo lo que necesitas para salir con tu mascota
            </h2>
          </div>
          <Link
            to="/mapa"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F27B91] hover:underline"
          >
            <Navigation className="w-3.5 h-3.5" />
            Explorar mapa completo
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {bentoHerramientas.map((item, idx) => {
            const Icono = item.icono;
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: idx * 0.06 }}
                className="flex"
              >
                <Link
                  to={item.to}
                  className={`synodos-animated-border group relative w-full rounded-3xl border p-5 flex flex-col justify-between gap-4 shadow-md hover:shadow-xl transition-all duration-300 hover:-translate-y-1.5 overflow-hidden ${item.pastel} ${
                    esClaro ? 'text-[#351324]' : 'text-[#F1F5F9]'
                  }`}
                >
                  <div className="relative space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className={`w-11 h-11 rounded-2xl ${item.iconoBg} text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform`}>
                        <Icono className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-black/15 border border-current/15">
                        {item.etiqueta}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <h3 className="font-serif font-bold text-lg leading-snug">{item.titulo}</h3>
                      <p className="text-xs opacity-80 leading-relaxed">{item.descripcion}</p>
                    </div>
                  </div>

                  <div className="relative flex items-center gap-1.5 text-xs font-bold text-[#F27B91]">
                    <span>Abrir herramienta</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* 3.5 GALERÍA VISUAL CON ILUSTRACIONES Y COLORES VIBRANTES */}
      <section className="max-w-[1240px] mx-auto px-4 sm:px-6 py-8 space-y-6 relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-6 left-1/4 w-72 h-72 rounded-full bg-gradient-to-tr from-[#F27B91]/20 via-amber-400/15 to-emerald-400/15 blur-3xl synodos-float-slow"
        />
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 relative z-10">
          <div>
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-gradient-to-r from-[#501228] via-[#6E1E3A] to-[#89284B] shadow-sm mb-2"
              style={{ color: '#FFFFFF' }}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#F27B91]" />
              Experiencia Visual Costa Rica
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight">
              Vive la ciudad con{' '}
              <span className="text-[#F27B91]">energía pet-friendly</span>
            </h2>
          </div>
          <Link
            to="/explorar"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#501228] hover:bg-[#6E1E3A] transition-colors shadow-sm self-start sm:self-auto"
            style={{ color: '#FFFFFF' }}
          >
            <span>Explorar catálogo</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 relative z-10">
          {[
            {
              img: '/imagenes/experiencia-terrazas.svg',
              badge: 'Terrazas & Café',
              badgeBg: 'from-[#501228] to-[#89284B]',
              titulo: 'Cafeterías y Patios al Sol',
              desc: 'Descubre espacios con sombra, hidratación y ambiente acústico agradable para disfrutar sin estrés.',
              to: '/explorar'
            },
            {
              img: '/imagenes/pasaporte-digital-art.svg',
              badge: 'Identidad Digital',
              badgeBg: 'from-[#55152D] to-[#B8325E]',
              titulo: 'Pasaporte & Collar QR',
              desc: 'Lleva el carnet de vacunación, alergias y placa QR inteligente de tu mascota siempre a mano.',
              to: isLoggedIn ? '/usuario?tab=mascota' : '/acceso'
            },
            {
              img: '/imagenes/comunidad-gam-vibe.svg',
              badge: 'Ruta Nocturna GAM',
              badgeBg: 'from-[#111827] to-[#501228]',
              titulo: 'Atardeceres en Escalante',
              desc: 'Planes sociales, clima en vivo y locales verificados por sus propios dueños en todo el GAM.',
              to: '/mapa'
            }
          ].map((card, i) => (
            <motion.div
              key={card.titulo}
              initial={{ opacity: 0, y: 36, scale: 0.94, rotateX: 8 }}
              whileInView={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.65, delay: i * 0.14, ease: [0.22, 1, 0.36, 1] }}
              whileHover={{ y: -10, scale: 1.015 }}
              className="flex"
            >
              <Link
                to={card.to}
                className={`synodos-animated-border synodos-sheen group w-full rounded-3xl border overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-300 flex flex-col ${cardSurface}`}
              >
                <div className="relative h-48 sm:h-52 overflow-hidden synodos-kenburns">
                  <img
                    src={card.img}
                    alt={card.titulo}
                    loading="lazy"
                    decoding="async"
                    fetchPriority="low"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                  <span
                    className={`synodos-badge-pulse absolute top-3 left-3 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-gradient-to-r ${card.badgeBg} shadow-md`}
                    style={{ color: '#FFFFFF' }}
                  >
                    {card.badge}
                  </span>
                </div>
                <div className="p-5 space-y-1.5 flex-1 flex flex-col justify-between">
                  <div className="space-y-1">
                    <h3 className="font-serif font-bold text-lg leading-snug">{card.titulo}</h3>
                    <p className="text-xs opacity-80 leading-relaxed">{card.desc}</p>
                  </div>
                  <div className="pt-2 flex items-center gap-1.5 text-xs font-bold text-[#F27B91]">
                    <span>Descubrir ahora</span>
                    <ArrowRight className="synodos-arrow-nudge w-3.5 h-3.5" />
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 4. RULETA DE VIDEOS EDUCATIVOS + COPILOTO ARGOS */}
      <Suspense fallback={<div className="h-80 rounded-3xl bg-white/5 animate-pulse" />}>
        <RuletaVideos />
      </Suspense>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-current/5" />}>
        <CopilotoBruno />
      </Suspense>

      {/* 5. BANNER CTA COMPACTO Y RESPONSIVO */}
      <section className="py-8 sm:py-10 relative overflow-hidden">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6">
          <div className="gotox-banner-cta relative rounded-3xl p-5 sm:p-8 lg:p-10 overflow-hidden shadow-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-6 text-left">
            <div className="max-w-xl space-y-2.5">
              <span className="cta-badge inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold tracking-wide uppercase">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{t('homeExt.ctaBadge')}</span>
              </span>
              <h2 className="cta-titulo font-serif text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight leading-snug">
                {t('homeExt.ctaTitulo')}
              </h2>
              <p className="cta-subtitulo text-xs sm:text-sm leading-relaxed">
                {t('homeExt.ctaSubtitulo')}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0 w-full lg:w-auto">
              <button
                type="button"
                onClick={() => navigate(isLoggedIn ? '/usuario?tab=restaurante' : '/acceso')}
                className="cta-btn-secondary h-11 px-5 rounded-2xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-all active:scale-[0.98] shadow-sm w-full sm:w-auto"
              >
                <Store className="w-4 h-4 shrink-0" />
                <span>{isLoggedIn ? 'Mi Restaurante' : '¿Tienes un restaurante?'}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate(isLoggedIn ? '/mi-espacio' : '/acceso')}
                className="cta-btn-primary h-11 px-6 rounded-2xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-all active:scale-[0.98] shadow-md w-full sm:w-auto"
              >
                <span>{isLoggedIn ? 'Ir a Mi Espacio' : 'Crear cuenta gratis'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </PageWrapper>
  );
}
