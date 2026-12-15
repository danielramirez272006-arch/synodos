import React, { useEffect, useRef, useState } from 'react';
import { BarChart3, Database, Layers, Radio, Users, Wifi, WifiOff } from 'lucide-react';
import { Card } from './ui/Card';
import { useIdioma } from '../context/IdiomaContext';

/** Contador animado: interpola suavemente hasta el valor objetivo sin perder continuidad. */
function useCountUp(objetivo, duracion = 650) {
  const destino = Number(objetivo) || 0;
  const [valor, setValor] = useState(destino);
  const actualRef = useRef(destino);

  useEffect(() => {
    const reducir =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducir) {
      actualRef.current = destino;
      setValor(destino);
      return undefined;
    }

    const inicio = actualRef.current;
    if (inicio === destino) return undefined;

    const t0 = performance.now();
    let raf;
    const paso = (ahora) => {
      const p = Math.min(1, (ahora - t0) / duracion);
      const ease = 1 - Math.pow(1 - p, 3);
      const siguiente = inicio + (destino - inicio) * ease;
      actualRef.current = siguiente;
      setValor(siguiente);
      if (p < 1) {
        raf = requestAnimationFrame(paso);
      } else {
        actualRef.current = destino;
        setValor(destino);
      }
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [destino, duracion]);

  return valor;
}

function formatearPct(pctRaw) {
  if (pctRaw > 0 && pctRaw < 1) return '<1%';
  return `${Math.round(pctRaw)}%`;
}

function calcularAlturaVisual(barra, escalaModo) {
  const val = Math.max(0, Number(barra.valor) || 0);
  const max = Math.max(1, Number(barra.max) || 1);
  if (val <= 0) return 0;
  if (escalaModo === 'conteo') {
    const ratio = Math.sqrt(val) / Math.sqrt(max);
    return Math.min(100, Math.max(10, ratio * 100));
  }
  return Math.min(100, Math.max(0, (val / max) * 100));
}

function CabeceraBarra({ barra, escalaModo }) {
  const animado = useCountUp(barra.valor);
  const decimales = Number.isInteger(barra.valor) ? 0 : 1;
  const pctRaw = barra.max > 0 ? Math.min(100, Math.max(0, (barra.valor / barra.max) * 100)) : 0;
  const badgeText = escalaModo === 'conteo' ? (barra.tag || barra.meta) : formatearPct(pctRaw);

  return (
    <div className="flex flex-col items-center text-center min-w-0 px-0.5 syn-chart-label">
      {badgeText && (
        <span
          className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold tabular-nums mb-1 border max-w-full truncate ${
            barra.critica
              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
              : 'bg-slate-100/90 dark:bg-white/10 text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-white/10'
          }`}
          title={badgeText}
        >
          {badgeText}
        </span>
      )}
      <span className="block text-xs sm:text-sm font-black tabular-nums text-[#111827] dark:text-white leading-tight truncate max-w-full">
        {animado.toFixed(decimales)}
        {barra.unidad ? ` ${barra.unidad}` : ''}
      </span>
      <span
        className="hidden sm:block text-[9px] font-mono text-slate-500 dark:text-slate-400 truncate max-w-full mt-0.5"
        title={barra.meta}
      >
        {barra.meta}
      </span>
    </div>
  );
}

function PistaBarra({
  barra,
  indice,
  totalBarras,
  escalaModo,
  activa,
  onHover,
  onLeave,
  onSelect
}) {
  const pctReal = barra.max > 0 ? Math.min(100, Math.max(0, (barra.valor / barra.max) * 100)) : 0;
  const alturaPct = calcularAlturaVisual(barra, escalaModo);
  const critica = Boolean(barra.critica);
  const interactiva = typeof onSelect === 'function' && Boolean(barra.estadoFiltro || barra.targetTab);

  const posTooltipCls =
    indice === 0
      ? 'left-0 translate-x-0'
      : indice === totalBarras - 1
        ? 'right-0 translate-x-0'
        : 'left-1/2 -translate-x-1/2';

  const contenidoPista = (
    <div
      className={`w-full max-w-[44px] h-full flex items-end justify-center bg-slate-100/75 dark:bg-white/[0.04] rounded-t-xl overflow-hidden p-0.5 border transition-all duration-200 ${
        activa
          ? 'border-[#501228]/50 dark:border-[#F27B91]/60 -translate-y-0.5 shadow-sm'
          : 'border-slate-200/80 dark:border-white/10'
      }`}
    >
      <div
        style={{
          height: `${alturaPct}%`,
          minHeight: barra.valor > 0 ? '5px' : '0px'
        }}
        className={`syn-chart-bar relative w-full rounded-t-lg bg-gradient-to-t ${barra.barCls} shadow-sm transition-[height,filter] duration-700 ease-out ${
          activa ? 'brightness-110' : ''
        } ${critica ? 'syn-chart-bar--alerta' : ''}`}
      >
        <span className="syn-chart-shine absolute inset-0 rounded-t-lg pointer-events-none" />
        {barra.valor > 0 && (
          <span className="syn-chart-cap absolute -top-0.5 left-1/2 -translate-x-1/2 w-2.5 h-1 rounded-full bg-white/80 blur-[1px]" />
        )}
      </div>
    </div>
  );

  return (
    <div
      className="syn-chart-col h-full flex flex-col items-center justify-end relative"
      style={{ '--i': indice }}
      onMouseEnter={() => onHover(indice)}
      onMouseLeave={onLeave}
    >
      {/* Tooltip único: solo visible para la barra actualmente enfocada o bajo el cursor */}
      {activa && (
        <div
          role="tooltip"
          className={`syn-chart-tip pointer-events-none absolute -top-2 ${posTooltipCls} -translate-y-full z-40 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-semibold whitespace-nowrap shadow-xl border border-white/15`}
        >
          <span className="block font-bold">{barra.label}</span>
          <span className="block opacity-90">
            {barra.valor}
            {barra.unidad ? ` ${barra.unidad}` : ''}
            {escalaModo === 'porcentaje' ? ` (${formatearPct(pctReal)})` : ''}
            {barra.tag ? ` · ${barra.tag}` : ''}
            {barra.meta ? ` · ${barra.meta}` : ''}
          </span>
        </div>
      )}

      {interactiva ? (
        <button
          type="button"
          onClick={() => onSelect(barra)}
          onFocus={() => onHover(indice)}
          onBlur={onLeave}
          aria-label={`${barra.label}: ${barra.valor}${barra.meta ? ` (${barra.meta})` : ''}`}
          className="w-full h-full flex items-end justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F27B91] rounded-t-xl"
        >
          {contenidoPista}
        </button>
      ) : (
        contenidoPista
      )}
    </div>
  );
}

export function GraficoBarrasTelemetria({
  barras,
  modo,
  onCambiarModo,
  totalLocales,
  ultimaActualizacion,
  conectadoBackend = false,
  fuenteDatos = 'local_fallback',
  resumen = {},
  onSeleccionarBarra
}) {
  const { tl } = useIdioma();
  const [hoveredIndex, setHoveredIndex] = useState(null);
  useEffect(() => {
    setHoveredIndex(null);
  }, [modo]);
  const colsCls =
    barras.length >= 7
      ? 'grid-cols-7'
      : barras.length === 6
        ? 'grid-cols-6'
        : 'grid-cols-5';
  const escalaModo = modo === 'general' || modo === 'operacion' ? 'conteo' : 'porcentaje';
  const esOpenMeteoReal = conectadoBackend && fuenteDatos === 'open_meteo_live';

  const tabs = [
    { id: 'general', label: tl('Vista General') },
    { id: 'operacion', label: tl('Operación & Roles') },
    { id: 'locales', label: `${tl('Locales GAM')} (${totalLocales})` },
    { id: 'ambiental', label: tl('Clima & Sensores') }
  ];

  const nivelesGuia =
    escalaModo === 'porcentaje'
      ? [
          { pos: 0, label: '100%' },
          { pos: 25, label: '75%' },
          { pos: 50, label: '50%' },
          { pos: 75, label: '25%' },
          { pos: 100, label: '0%' }
        ]
      : [
          { pos: 0, label: tl('Máx') },
          { pos: 25, label: '75%' },
          { pos: 50, label: '50%' },
          { pos: 75, label: '25%' },
          { pos: 100, label: '0' }
        ];

  const endpointPie =
    modo === 'ambiental'
      ? 'GET /api/weather/indices'
      : modo === 'locales'
        ? 'GET /api/admin/places?limit=500'
        : 'GET /api/admin/platform-overview';

  const etiquetaFuente =
    modo === 'ambiental'
      ? esOpenMeteoReal
        ? tl('Backend + Open-Meteo en vivo')
        : conectadoBackend
          ? tl('Backend activo (respaldo heurístico)')
          : tl('Sin conexión al backend (respaldo local)')
      : tl('Base de datos PostgreSQL en vivo');

  return (
    <Card
      hover={false}
      beam={false}
      className="syn-chart-card p-5 sm:p-6 border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#111827] shadow-sm space-y-4"
    >
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pb-3 border-b border-current/10">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#501228] dark:text-[#F27B91]" />
            <h3 className="font-serif font-bold text-base sm:text-lg text-[#111827] dark:text-white">
              {tl('Gráfico General de la Plataforma — Synodos GAM')}
            </h3>
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                modo !== 'ambiental' || conectadoBackend
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                  : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30'
              }`}
            >
              <span className="relative flex w-1.5 h-1.5">
                {(modo !== 'ambiental' || conectadoBackend) && (
                  <span className="syn-chart-ping absolute inline-flex w-full h-full rounded-full bg-emerald-400" />
                )}
                <span
                  className={`relative inline-flex w-1.5 h-1.5 rounded-full ${
                    modo !== 'ambiental' || conectadoBackend ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
              </span>
              {modo === 'ambiental'
                ? esOpenMeteoReal
                  ? 'LIVE'
                  : conectadoBackend
                    ? 'BACKEND'
                    : 'LOCAL'
                : 'POSTGRESQL'}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {tl('Panorama integral de módulos, comunidad, operación urbana, locales verificados y telemetría en vivo.')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-200/80 dark:bg-white/10 border border-slate-300/80 dark:border-white/15 self-start xl:self-auto">
          {tabs.map((tab) => {
            const activo = modo === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onCambiarModo(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  activo
                    ? 'bg-[#501228] shadow-sm syn-chart-tab--active'
                    : 'hover:bg-black/5 dark:hover:bg-white/10 syn-chart-tab--inactive'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Cinta contextual de métricas y fuente real */}
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-medium ${
            modo !== 'ambiental' || conectadoBackend
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
              : 'bg-amber-500/10 border-amber-500/25 text-amber-700 dark:text-amber-300'
          }`}
        >
          {modo !== 'ambiental' ? (
            <Database className="w-3.5 h-3.5" />
          ) : conectadoBackend ? (
            <Wifi className="w-3.5 h-3.5" />
          ) : (
            <WifiOff className="w-3.5 h-3.5" />
          )}
          {etiquetaFuente}
        </span>

        {modo === 'general' && (
          <>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200/80 dark:border-white/10 bg-slate-100/70 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 font-medium">
              <Layers className="w-3.5 h-3.5 text-[#501228] dark:text-[#F27B91]" />
              {tl('Registros totales en módulos:')} <strong>{resumen.totalRegistrosGeneral ?? 0}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200/80 dark:border-white/10 bg-slate-100/70 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 font-medium">
              {tl('Correcciones pendientes:')} <strong>{resumen.correccionesPendientes ?? 0}</strong>
            </span>
          </>
        )}

        {modo === 'operacion' && (
          <>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200/80 dark:border-white/10 bg-slate-100/70 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 font-medium">
              <Users className="w-3.5 h-3.5 text-[#501228] dark:text-[#F27B91]" />
              {tl('Cuentas activas:')} <strong>{resumen.totalUsuarios ?? 0}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200/80 dark:border-white/10 bg-slate-100/70 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 font-medium">
              {tl('Agentes autónomos:')} <strong>{resumen.totalAgentes ?? 0}</strong>
            </span>
          </>
        )}

        {modo === 'locales' && (
          <>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200/80 dark:border-white/10 bg-slate-100/70 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 font-medium">
              {tl('Con telemetría registrada:')} <strong>{resumen.localesConTelemetria || 0}</strong>
            </span>
            {resumen.totalAforoMax > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200/80 dark:border-white/10 bg-slate-100/70 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 font-medium">
                {tl('Aforo agregado:')} <strong>{resumen.totalAforoActual}/{resumen.totalAforoMax}</strong>
              </span>
            )}
          </>
        )}

        {modo === 'ambiental' && (
          <>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200/80 dark:border-white/10 bg-slate-100/70 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 font-medium">
              <Radio className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
              {resumen.estacionesRuido > 0
                ? `${tl('Ruido real PostgreSQL:')} ${resumen.promedioRuidoDb} dB (${resumen.estacionesRuido} ${tl('est.')})`
                : tl('Ruido ambiental base (sin mediciones de locales aún)')}
            </span>
            {resumen.riesgoAsfalto && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200/80 dark:border-white/10 bg-slate-100/70 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 font-medium">
                {tl('Riesgo térmico asfalto:')} <strong>{resumen.riesgoAsfalto}</strong>
              </span>
            )}
          </>
        )}

        {modo !== 'ambiental' && typeof onSeleccionarBarra === 'function' && (
          <span className="text-slate-500 dark:text-slate-400 italic">
            {tl('Haz clic en una barra para abrir su módulo')}
          </span>
        )}
      </div>

      {/* Área del gráfico con bandas separadas */}
      <div className="pt-2 pb-1 px-1 sm:px-2 space-y-2">
        <div className={`grid gap-2 sm:gap-3 pl-9 sm:pl-10 ${colsCls}`}>
          {barras.map((b) => (
            <CabeceraBarra key={`${modo}-hdr-${b.id}`} barra={b} escalaModo={escalaModo} />
          ))}
        </div>

        <div className="relative h-44 sm:h-48">
          <div className="pointer-events-none absolute inset-0">
            {nivelesGuia.map((nivel, i) => (
              <div
                key={nivel.label}
                style={{ top: `${nivel.pos}%`, '--g': i }}
                className="syn-chart-guide absolute inset-x-0 flex items-center"
              >
                <span className="w-8 sm:w-9 pr-1.5 text-right text-[9px] font-mono text-slate-400 dark:text-slate-500 -translate-y-1/2 select-none">
                  {nivel.label}
                </span>
                <div className="flex-1 border-b border-dashed border-slate-200/90 dark:border-white/10" />
              </div>
            ))}
          </div>

          <div
            key={modo}
            className={`relative z-10 h-full grid gap-2 sm:gap-3 pl-9 sm:pl-10 ${colsCls}`}
            role="img"
            aria-label={tl('Gráfico General de la Plataforma — Synodos GAM')}
          >
            {barras.map((b, i) => (
              <PistaBarra
                key={`${modo}-bar-${b.id}`}
                barra={b}
                indice={i}
                totalBarras={barras.length}
                escalaModo={escalaModo}
                activa={hoveredIndex === i}
                onHover={setHoveredIndex}
                onLeave={() => setHoveredIndex((curr) => (curr === i ? null : curr))}
                onSelect={modo !== 'ambiental' ? onSeleccionarBarra : undefined}
              />
            ))}
          </div>
        </div>

        <div className={`grid gap-2 sm:gap-3 pl-9 sm:pl-10 pt-1 ${colsCls}`}>
          {barras.map((b) => (
            <span
              key={`${modo}-lbl-${b.id}`}
              className="text-[10px] sm:text-xs font-semibold text-center leading-tight truncate text-slate-700 dark:text-slate-300"
              title={b.label}
            >
              {b.label}
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-current/10 text-[11px] text-slate-500 dark:text-slate-400">
        <span>
          {modo === 'ambiental'
            ? `${tl('Escala normalizada (% del umbral máximo por sensor) • Actualización:')} ${ultimaActualizacion}`
            : modo === 'locales'
              ? `${tl('Porcentaje real sobre el catálogo sincronizado')} (${totalLocales})`
              : `${tl('Escala proporcional sobre conteos reales en PostgreSQL • Actualización:')} ${ultimaActualizacion}`}
        </span>
        <span className="font-mono text-[10px] opacity-75">{endpointPie}</span>
      </div>
    </Card>
  );
}

export default GraficoBarrasTelemetria;
