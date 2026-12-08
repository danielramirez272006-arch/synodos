import React, { useEffect, useRef, useState, Suspense, lazy } from 'react';
import { motion } from 'framer-motion';
import { MIEMBROS_EQUIPO } from '../data/equipo';
import { RobinCat } from '../components/avatares/RobinCat';
import { DeadpoolCat } from '../components/avatares/DeadpoolCat';
import { ChatGptCat } from '../components/avatares/ChatGptCat';
import { ArgosAvatar } from '../components/avatares/ArgosAvatar';
const Argos3D = lazy(() => import('../components/avatares/Argos3D').then((m) => ({ default: m.Argos3D })));
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { PageWrapper } from '../components/PageWrapper';
import { ShieldCheck, Heart, Sparkles, MapPin, Award, CheckCircle2, ArrowRight, Gamepad2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useIdioma } from '../context/IdiomaContext';

export function Nosotros() {
  const { idioma, t } = useIdioma();
  const esIngles = idioma !== 'es';
  const [moodArgosDemo, setMoodArgosDemo] = useState('emocionado');
  const [cargarEscenaArgos, setCargarEscenaArgos] = useState(false);
  const seccionArgosRef = useRef(null);

  useEffect(() => {
    const seccion = seccionArgosRef.current;
    if (!seccion) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setCargarEscenaArgos(true);
      return undefined;
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        setCargarEscenaArgos(true);
        observer.disconnect();
      }
    }, { rootMargin: '280px 0px' });
    observer.observe(seccion);
    return () => observer.disconnect();
  }, []);
  const renderAvatar = (tipoAvatar) => {
    switch (tipoAvatar) {
      case 'robin':
        return <RobinCat className="w-24 h-24 sm:w-28 sm:h-28" />;
      case 'deadpool':
        return <DeadpoolCat className="w-24 h-24 sm:w-28 sm:h-28" />;
      case 'chatgpt':
        return <ChatGptCat className="w-24 h-24 sm:w-28 sm:h-28" />;
      default:
        return <RobinCat className="w-24 h-24" />;
    }
  };

  return (
    <PageWrapper className="py-12 md:py-20">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-16">
        {/* Encabezado Editorial Vibrante */}
        <div className="relative text-center max-w-4xl mx-auto space-y-5">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-80 h-44 rounded-full bg-gradient-to-r from-[#F27B91]/25 via-amber-400/20 to-emerald-400/20 blur-3xl synodos-float-slow"
          />

          <span
            className="relative inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gradient-to-r from-[#501228] via-[#9F1239] to-[#D97706] text-[11px] font-bold uppercase tracking-wider shadow-sm"
            style={{ color: '#FFFFFF' }}
          >
            <Heart className="w-3.5 h-3.5 fill-white" aria-hidden="true" />
            <span>{t('nosotros.badge')}</span>
          </span>

          <h1 className="relative font-serif text-4xl sm:text-5xl font-bold text-[#111827] dark:text-white tracking-tight">
            {t('nosotros.titulo')}{' '}
            <span className="synodos-gradient-text block sm:inline">Synodos Pet OS</span>
          </h1>

          <p className="relative text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl mx-auto">
            {t('nosotros.subtitulo')}
          </p>

          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="synodos-animated-border synodos-sheen synodos-kenburns relative rounded-3xl overflow-hidden border border-slate-200/80 dark:border-white/10 shadow-xl mt-4"
          >
            <img
              src="/imagenes/nosotros-mision-art.svg"
              alt="Comunidad y Comercios Verificados Synodos"
              className="w-full h-52 sm:h-64 object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent pointer-events-none" />
            <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-center justify-between gap-2 text-left">
              <motion.span
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: 0.3 }}
                className="synodos-badge-pulse px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-gradient-to-r from-emerald-600 to-teal-500 shadow-md"
                style={{ color: '#FFFFFF' }}
              >
                Red Pet-Friendly Verificada • Costa Rica
              </motion.span>
              <motion.span
                initial={{ opacity: 0, x: 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: 0.4 }}
                className="px-3 py-1 rounded-full text-[11px] font-semibold bg-black/45 backdrop-blur-md border border-white/20"
                style={{ color: '#FFFFFF' }}
              >
                Telemetría GAM • IA • Pasaporte Digital
              </motion.span>
            </div>
          </motion.div>
        </div>

        {/* Misión y Valores en Grilla */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="p-6 border-slate-200/80 space-y-3">
            <div
              className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-600 to-amber-500 flex items-center justify-center font-bold shadow-md"
              style={{ color: '#FFFFFF' }}
            >
              01
            </div>
            <h3 className="font-serif font-bold text-xl text-[#111827] dark:text-white">
              {t('nosotros.pilar1Titulo')}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {t('nosotrosExt.pilar1Desc')}
            </p>
          </Card>

          <Card className="p-6 border-slate-200/80 space-y-3">
            <div
              className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-600 to-pink-500 flex items-center justify-center font-bold shadow-md"
              style={{ color: '#FFFFFF' }}
            >
              02
            </div>
            <h3 className="font-serif font-bold text-xl text-[#111827] dark:text-white">
              {t('nosotros.pilar2Titulo')}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {t('nosotrosExt.pilar2Desc')}
            </p>
          </Card>

          <Card className="p-6 border-slate-200/80 space-y-3">
            <div
              className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-500 flex items-center justify-center font-bold shadow-md"
              style={{ color: '#FFFFFF' }}
            >
              03
            </div>
            <h3 className="font-serif font-bold text-xl text-[#111827] dark:text-white">
              {t('nosotros.pilar3Titulo')}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {t('nosotrosExt.pilar3Desc')}
            </p>
          </Card>
        </div>

        {/* Sección de Liderazgo y Equipo */}
        <div className="space-y-8 pt-8">
          <div className="text-center max-w-xl mx-auto space-y-2">
            <Badge variant="burdeos">{t('nosotros.equipoBadge')}</Badge>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#111827]">
              {t('nosotros.equipoTitulo')}
            </h2>
            <p className="text-sm text-slate-600">
              {t('nosotrosExt.equipoSub')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {MIEMBROS_EQUIPO.map((miembro) => (
              <Card
                key={miembro.id}
                className="p-6 border-slate-200/80 dark:border-white/10 flex flex-col items-center text-center space-y-4 bg-gradient-to-b from-white to-[#FAF9FE] dark:from-[#111827] dark:to-[#0d131f] gotox-card-hover"
              >
                {/* Ilustración de Avatar de Gato SVG */}
                <div className="relative p-2 rounded-3xl bg-slate-50 dark:bg-[#162032] border border-slate-200/60 dark:border-white/10 shadow-inner">
                  {renderAvatar(miembro.tipoAvatar)}
                </div>

                <div className="space-y-1">
                  <h3 className="font-serif font-bold text-xl text-[#111827] dark:text-[#E8EDF5]">
                    {miembro.nombre}
                  </h3>
                  <p className="text-xs font-semibold text-[#501228] dark:text-[#F27B91] uppercase tracking-wide">
                    {esIngles && miembro.rolEn ? miembro.rolEn : miembro.rol}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {esIngles && miembro.subtituloEn ? miembro.subtituloEn : miembro.subtitulo}
                  </p>
                </div>

                <p className="text-xs text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                  {esIngles && miembro.bioEn ? miembro.bioEn : miembro.bio}
                </p>

                <div className="pt-3 border-t border-slate-100 dark:border-white/10 w-full text-left">
                  <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-400 uppercase block mb-1">
                    {t('nosotrosExt.enfoqueOperativo')}
                  </span>
                  <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-tight">
                    {esIngles && miembro.enfoqueEn ? miembro.enfoqueEn : miembro.enfoque}
                  </p>
                </div>
              </Card>
            ))}
          </div>
        </div>

        {/* Mascota Oficial ARGOS — Tu compañero en Synodos */}
        <div ref={seccionArgosRef} className="rounded-3xl bg-[#071927] border border-cyan-400/35 p-6 sm:p-8 text-white shadow-xl space-y-6">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
            <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
              <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-3xl bg-[#0B253A] border-2 border-cyan-400/45 flex items-center justify-center p-2 shrink-0 shadow-[0_0_30px_rgba(34,211,238,0.28)]">
                <ArgosAvatar mood={moodArgosDemo} className="w-full h-full" size={116} conFondo={false} />
              </div>

              <div className="space-y-2.5 max-w-xl">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-400/15 border border-cyan-300/35 text-cyan-200 text-xs font-bold">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Mascota Oficial Synodos Pet OS</span>
                </div>
                <h2 className="font-serif text-2xl sm:text-3xl font-black tracking-tight text-cyan-50">
                  ARGOS: Tu compañero en Synodos
                </h2>
                <p className="text-xs sm:text-sm text-cyan-100/80 leading-relaxed">
                  Con 28 cm de estatura, antenas bioluminiscentes para detectar riesgos térmicos, alitas iridiscentes y su pañuelo oficial de Synodos, ARGOS conecta mascotas, tutores y veterinarias en toda la GAM. Pasa el cursor sobre su modelo 3D para interactuar con sus gestos en vivo.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 shrink-0">
              <Link to="/copiloto">
                <Button variant="primary" icon={Sparkles}>
                  Hablar con ARGOS
                </Button>
              </Link>
              <Link to="/minijuego">
                <Button
                  variant="outline"
                  icon={Gamepad2}
                  className="!bg-[#0E2F47] hover:!bg-[#133D5C] !text-cyan-100 !border-cyan-400/45"
                  style={{ color: '#E0F2FE' }}
                >
                  Jugar con ARGOS
                </Button>
              </Link>
            </div>
          </div>

          {cargarEscenaArgos ? (
            <Suspense fallback={<div className="h-[430px] rounded-3xl bg-[#082238] animate-pulse" />}>
              <Argos3D altura={430} moodExterno={moodArgosDemo} onMoodChange={setMoodArgosDemo} />
            </Suspense>
          ) : (
            <div aria-hidden="true" className="h-[430px] rounded-3xl bg-[#082238]" />
          )}
        </div>

        {/* Alianza con el Gran Área Metropolitana */}
        <div className="p-8 rounded-3xl bg-[#FAF9FE] dark:bg-[#111827] border border-slate-200/80 dark:border-white/10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h3 className="font-serif text-2xl font-bold text-[#111827] dark:text-[#E8EDF5]">
              {t('nosotros.ctaTitulo')}
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-[#94A3B8]">
              {t('nosotrosExt.ctaDesc')}
            </p>
          </div>
          <Link to="/terrazas">
            <Button variant="primary" icon={ArrowRight}>
              {t('nosotros.ctaBtn')}
            </Button>
          </Link>
        </div>
      </div>
    </PageWrapper>
  );
}

export default Nosotros;

