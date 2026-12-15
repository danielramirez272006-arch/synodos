import React, { useEffect, useRef, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { Card } from './ui/Card';
import { useIdioma } from '../context/IdiomaContext';

/** Contador animado: interpola suavemente hasta el valor objetivo. */
function useCountUp(objetivo, duracion = 900) {
  const [valor, setValor] = useState(0);
  const previo = useRef(0);

  useEffect(() => {
    const reducir =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const destino = Number(objetivo) || 0;
    if (reducir) {
      setValor(destino);
      previo.current = destino;
      return undefined;
    }
    const inicio = previo.current;
    const t0 = performance.now();
    let raf;
    const paso = (ahora) => {
      const p = Math.min(1, (ahora - t0) / duracion);
      const ease = 1 - Math.pow(1 - p, 3);
      setValor(inicio + (destino - inicio) * ease);
      if (p < 1) raf = requestAnimationFrame(paso);
      else previo.current = destino;
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [objetivo, duracion]);

  return valor;
}

function Barra({ barra, indice }) {
  const animado = useCountUp(barra.valor);
  const decimales = Number.isInteger(barra.valor) ? 0 : 1;
  const pctRaw = barra.max > 0 ? (barra.valor / barra.max) * 100 : 0;
  const pct = barra.valor > 0 ? Math.min(100, Math.max(8, Math.round(pctRaw))) : 3;
  const critica = Boolean(barra.critica);

  return (
    <div
      className="syn-chart-col h-full flex flex-col items-center justify-end group relative"
      style={{ '--i': indice }}
    >
      {/* Tooltip flotante con el porcentaje real sobre el umbral */}
      <div className="syn-chart-tip pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 -translate-y-full z-20 px-2 py-1 rounded-lg bg-[#111827] text-white text-[10px] font-semibold whitespace-nowrap shadow-lg border border-white/10 opacity-0 group-hover:opacity-100 transition-all duration-200">
        {Math.round(pctRaw)}% · {barra.meta}
      </div>

      <div className="mb-1.5 text-center syn-chart-label">
        <span className="block text-[11px] sm:text-xs font-black tabular-nums text-[#111827] dark:text-white">
          {animado.toFixed(decimales)}
          {barra.unidad ? ` ${barra.unidad}` : ''}
        </span>
        <span className="hidden sm:block text-[9px] font-mono opacity-55">{barra.meta}</span>
      </div>

      <div className="w-full max-w-[46px] flex-1 flex items-end justify-center bg-slate-100/80 dark:bg-white/[0.04] rounded-t-xl overflow-hidden p-0.5 border border-current/10 transition-transform duration-300 group-hover:-translate-y-1">
        <div
          style={{ height: `${pct}%` }}
          className={`syn-chart-bar relative w-full rounded-t-lg bg-gradient-to-t ${barra.barCls} shadow-sm transition-[height,filter] duration-700 ease-out group-hover:brightness-125 ${
            critica ? 'syn-chart-bar--alerta' : ''
          }`}
        >
          {/* Brillo que recorre la barra */}
          <span className="syn-chart-shine absolute inset-0 rounded-t-lg pointer-events-none" />
          {/* Punto luminoso en la cima */}
          <span className="syn-chart-cap absolute -top-0.5 left-1/2 -translate-x-1/2 w-2.5 h-1 rounded-full bg-white/80 blur-[1px]" />
        </div>
      </div>

      <span
        className="mt-2 text-[10px] sm:text-xs font-semibold text-center leading-tight truncate w-full text-slate-700 dark:text-slate-300 transition-colors group-hover:text-[#501228] dark:group-hover:text-[#F27B91]"
        title={barra.label}
      >
        {barra.label}
      </span>
    </div>
  );
}

export function GraficoBarrasTelemetria({
  barras,
  modo,
  onCambiarModo,
  totalLocales,
  ultimaActualizacion
}) {
  const { tl } = useIdioma();

  return (
    <Card className="syn-chart-card p-5 sm:p-6 border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#111827] shadow-sm space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-current/10">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#501228] dark:text-[#F27B91]" />
            <h3 className="font-serif font-bold text-base sm:text-lg text-[#111827] dark:text-white">
              {tl('Gráfico de Barras — Telemetría Ambiental & Red GAM')}
            </h3>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 text-[10px] font-bold border border-emerald-500/30">
              <span className="relative flex w-1.5 h-1.5">
                <span className="syn-chart-ping absolute inline-flex w-full h-full rounded-full bg-emerald-400" />
                <span className="relative inline-flex w-1.5 h-1.5 rounded-full bg-emerald-500" />
              </span>
              LIVE
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {tl('Visualización comparativa en vivo de microclima urbano y estado operativo de establecimientos.')}
          </p>
        </div>

        <div className="relative inline-grid grid-cols-2 items-center p-1 rounded-xl bg-slate-200/80 dark:bg-white/10 border border-slate-300/80 dark:border-white/15 self-start sm:self-auto">
          {/* Píldora deslizante del selector */}
          <span
            aria-hidden="true"
            className="absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-[#501228] shadow-sm transition-transform duration-300 ease-out"
            style={{ transform: modo === 'ambiental' ? 'translateX(0)' : 'translateX(100%)' }}
          />
          <button
            type="button"
            onClick={() => onCambiarModo('ambiental')}
            style={modo === 'ambiental' ? { color: '#FFFFFF' } : undefined}
            className={`relative z-10 px-3 py-1.5 rounded-lg text-xs font-bold text-center whitespace-nowrap transition-colors cursor-pointer ${
              modo === 'ambiental'
                ? 'text-white'
                : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {tl('Índices Ambientales')}
          </button>
          <button
            type="button"
            onClick={() => onCambiarModo('locales')}
            style={modo === 'locales' ? { color: '#FFFFFF' } : undefined}
            className={`relative z-10 px-3 py-1.5 rounded-lg text-xs font-bold text-center whitespace-nowrap transition-colors cursor-pointer ${
              modo === 'locales'
                ? 'text-white'
                : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {tl('Estados de Locales')} ({totalLocales})
          </button>
        </div>
      </div>

      <div className="relative pt-4 pb-1 px-1 sm:px-3">
        <div className="pointer-events-none absolute inset-x-2 top-4 bottom-12 flex flex-col justify-between">
          {[100, 75, 50, 25, 0].map((nivel, i) => (
            <div
              key={nivel}
              className="syn-chart-guide w-full border-b border-dashed border-slate-200/80 dark:border-white/10 flex items-center"
              style={{ '--g': i }}
            >
              <span className="text-[9px] font-mono opacity-40 -mt-3">{nivel}%</span>
            </div>
          ))}
        </div>

        {/* key={modo}: al alternar la vista las barras vuelven a crecer desde cero */}
        <div
          key={modo}
          className={`relative z-10 grid gap-2.5 sm:gap-4 items-end h-56 pt-4 pl-6 ${
            barras.length === 7 ? 'grid-cols-7' : 'grid-cols-5'
          }`}
          role="img"
          aria-label={tl('Gráfico de Barras — Telemetría Ambiental & Red GAM')}
        >
          {barras.map((b, i) => (
            <Barra key={b.id} barra={b} indice={i} />
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-current/10 text-[11px] text-slate-500 dark:text-slate-400">
        <span>
          {modo === 'ambiental'
            ? `${tl('Escala normalizada (% del umbral máximo por sensor) • Actualización:')} ${ultimaActualizacion}`
            : `${tl('Distribución sobre el catálogo sincronizado')} (${totalLocales})`}
        </span>
        <span className="font-mono text-[10px] opacity-75">
          {modo === 'ambiental' ? 'GET /api/weather/indices' : 'GET /api/admin/places'}
        </span>
      </div>
    </Card>
  );
}

export default GraficoBarrasTelemetria;
