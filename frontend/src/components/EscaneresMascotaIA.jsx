import React, { useState } from 'react';
import { Utensils, FileText, Upload, Sparkles, Loader2, ShieldAlert, CheckCircle2, AlertTriangle, Map, Search, Receipt, CalendarPlus } from 'lucide-react';

function descargarEventoICS({ titulo, descripcion = '', ubicacion = 'Costa Rica', fechaISO = null }) {
  const base = fechaISO && /^\d{4}-\d{2}-\d{2}/.test(fechaISO) ? new Date(`${fechaISO.slice(0, 10)}T10:00:00`) : new Date(Date.now() + 86400000);
  const fmt = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const fin = new Date(base.getTime() + 60 * 60 * 1000);
  const esc = (s) => String(s || '').replace(/\n/g, '\\n').replace(/,/g, '\\,');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Synodos Pet OS//ES',
    'BEGIN:VEVENT',
    `DTSTART:${fmt(base)}`,
    `DTEND:${fmt(fin)}`,
    `SUMMARY:${esc(titulo)}`,
    `DESCRIPTION:${esc(descripcion)}`,
    `LOCATION:${esc(ubicacion)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `synodos-${String(titulo).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32)}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}
import { api } from '../shared/services/api-client';
import { useTema } from '../context/TemaContext';
import { useIdioma } from '../context/IdiomaContext';

function leerArchivoBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function EscaneresMascotaIA({ especieInicial = 'perro' }) {
  const { esClaro, esMorado } = useTema();
  const { idioma, t, tl } = useIdioma();
  const [modo, setModo] = useState('comida'); // 'comida' | 'vacuna'
  const [especie, setEspecie] = useState(/gato/i.test(String(especieInicial)) ? 'gato' : 'perro');

  // Estado Semáforo de Comida
  const [textoComida, setTextoComida] = useState('');
  const [fotoComida, setFotoComida] = useState('');
  const [cargandoComida, setCargandoComida] = useState(false);
  const [resultadoComida, setResultadoComida] = useState(null);

  // Estado Escáner de Vacunas
  const [fotoVacuna, setFotoVacuna] = useState('');
  const [cargandoVacuna, setCargandoVacuna] = useState(false);
  const [resultadoVacuna, setResultadoVacuna] = useState(null);

  // Estado Generador de Plan
  const [zonaPlan, setZonaPlan] = useState('Barrio Escalante');
  const [horaPlan, setHoraPlan] = useState('Tarde (3:30 PM)');
  const [presupuestoPlan, setPresupuestoPlan] = useState('₡15.000');
  const [cargandoPlan, setCargandoPlan] = useState(false);
  const [resultadoPlan, setResultadoPlan] = useState(null);

  // Estado Emparejador Mascota Perdida
  const [fotoPerdida, setFotoPerdida] = useState('');
  const [descPerdida, setDescPerdida] = useState('');
  const [cargandoPerdida, setCargandoPerdida] = useState(false);
  const [resultadoPerdida, setResultadoPerdida] = useState(null);

  // Estado Escáner de Facturas
  const [fotoFactura, setFotoFactura] = useState('');
  const [cargandoFactura, setCargandoFactura] = useState(false);
  const [resultadoFactura, setResultadoFactura] = useState(null);

  const [error, setError] = useState('');

  const analizarComida = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setCargandoComida(true);
    try {
      const data = await api.post('/pets/scan-food', {
        image_base64: fotoComida,
        food_text: textoComida,
        species: especie,
        lang: idioma,
      });
      setResultadoComida(data);
    } catch (err) {
      setError(err?.message ? tl(err.message) : tl('No se pudo analizar el alimento.'));
    } finally {
      setCargandoComida(false);
    }
  };

  const analizarVacuna = async () => {
    setError('');
    setCargandoVacuna(true);
    try {
      const data = await api.post('/pets/scan-vaccine', {
        image_base64: fotoVacuna,
        species: especie,
        lang: idioma,
      });
      setResultadoVacuna(data);
    } catch (err) {
      setError(err?.message ? tl(err.message) : tl('No se pudo leer el carnet de vacunas.'));
    } finally {
      setCargandoVacuna(false);
    }
  };

  const generarPlanIA = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setCargandoPlan(true);
    try {
      const data = await api.post('/pets/generate-plan', {
        zone: zonaPlan,
        time_slot: horaPlan,
        budget_crc: presupuestoPlan,
        species: especie,
        lang: idioma,
      });
      setResultadoPlan(data);
    } catch (err) {
      setError(err?.message ? tl(err.message) : tl('No se pudo generar el plan de salida.'));
    } finally {
      setCargandoPlan(false);
    }
  };

  const analizarMascotaPerdida = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setCargandoPerdida(true);
    try {
      const data = await api.post('/pets/match-lost-pet', {
        image_base64: fotoPerdida,
        description: descPerdida,
        zone: zonaPlan,
      });
      setResultadoPerdida(data);
    } catch (err) {
      setError(err?.message ? tl(err.message) : tl('No se pudo analizar la mascota encontrada.'));
    } finally {
      setCargandoPerdida(false);
    }
  };

  const escanearFacturaIA = async () => {
    setError('');
    setCargandoFactura(true);
    try {
      const data = await api.post('/pets/scan-receipt', {
        image_base64: fotoFactura,
      });
      setResultadoFactura(data);
    } catch (err) {
      setError(err?.message ? tl(err.message) : tl('No se pudo leer la factura.'));
    } finally {
      setCargandoFactura(false);
    }
  };

  const superficie = esClaro
    ? 'bg-white border-slate-200 text-slate-900'
    : esMorado
      ? 'bg-[#180A14] border-[#F27B91]/25 text-white'
      : 'bg-[#080B12] border-white/10 text-white';

  const estiloVeredicto = (v) => {
    if (v === 'seguro') return 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400';
    if (v === 'toxico') return 'bg-rose-500/15 border-rose-500/40 text-rose-400';
    return 'bg-amber-500/15 border-amber-500/40 text-amber-400';
  };

  return (
    <section className={`rounded-3xl border p-5 sm:p-6 shadow-lg space-y-4 ${superficie}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F27B91]">
            <Sparkles className="w-3.5 h-3.5" />
            {tl('Herramientas IA sin Chat • 1 Clic')}
          </span>
          <h3 className="font-serif font-bold text-lg sm:text-xl">
            {t('modulosExt.iaTitulo')}
          </h3>
        </div>

        <div className="flex items-center gap-1.5">
          {['perro', 'gato'].map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => setEspecie(sp)}
              className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                especie === sp
                  ? 'bg-[#55152D] text-white border-[#F27B91]/50'
                  : 'border-current/15 opacity-70 hover:opacity-100'
              }`}
            >
              {sp === 'perro' ? `🐶 ${tl('Perro')}` : `🐱 ${tl('Gato')}`}
            </button>
          ))}
        </div>
      </div>

      {/* Selector de herramienta */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => { setModo('comida'); setError(''); }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
            modo === 'comida'
              ? 'bg-[#55152D] text-white border-[#F27B91]/50 shadow-sm'
              : 'border-current/15 opacity-75 hover:opacity-100'
          }`}
        >
          <Utensils className="w-3.5 h-3.5" />
          {t('modulosExt.iaTabAlimento')}
        </button>
        <button
          type="button"
          onClick={() => { setModo('vacuna'); setError(''); }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
            modo === 'vacuna'
              ? 'bg-[#55152D] text-white border-[#F27B91]/50 shadow-sm'
              : 'border-current/15 opacity-75 hover:opacity-100'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          {t('modulosExt.iaTabVacuna')}
        </button>
        <button
          type="button"
          onClick={() => { setModo('plan'); setError(''); }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
            modo === 'plan'
              ? 'bg-[#55152D] text-white border-[#F27B91]/50 shadow-sm'
              : 'border-current/15 opacity-75 hover:opacity-100'
          }`}
        >
          <Map className="w-3.5 h-3.5" />
          {t('modulosExt.iaTabPlan')}
        </button>
        <button
          type="button"
          onClick={() => { setModo('perdida'); setError(''); }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
            modo === 'perdida'
              ? 'bg-[#55152D] text-white border-[#F27B91]/50 shadow-sm'
              : 'border-current/15 opacity-75 hover:opacity-100'
          }`}
        >
          <Search className="w-3.5 h-3.5" />
          {t('modulosExt.iaTabPerdida')}
        </button>
        <button
          type="button"
          onClick={() => { setModo('factura'); setError(''); }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
            modo === 'factura'
              ? 'bg-[#55152D] text-white border-[#F27B91]/50 shadow-sm'
              : 'border-current/15 opacity-75 hover:opacity-100'
          }`}
        >
          <Receipt className="w-3.5 h-3.5" />
          {t('modulosExt.iaTabRecibo')}
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-400 font-medium">
          {error}
        </div>
      )}

      {/* MODO 1: SEMÁFORO DE COMIDA */}
      {modo === 'comida' && (
        <form onSubmit={analizarComida} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={textoComida}
              onChange={(e) => setTextoComida(e.target.value)}
              placeholder={tl('Ej. Chocolate, manzana, pollo sin sal, uvas...')}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs"
            />
            <label className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-current/25 text-xs font-semibold cursor-pointer hover:border-[#F27B91]">
              <Upload className="w-4 h-4 text-[#F27B91]" />
              <span>{fotoComida ? tl('Foto cargada (cambiar)') : tl('O subir foto del alimento / etiqueta')}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setFotoComida(await leerArchivoBase64(f));
                }}
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={cargandoComida || (!textoComida.trim() && !fotoComida)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold bg-[#55152D] hover:bg-[#6E1E3A] text-white border border-[#F27B91]/40 disabled:opacity-50 cursor-pointer"
          >
            {cargandoComida ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{cargandoComida ? tl('Verificando seguridad...') : tl('Verificar con IA')}</span>
          </button>

          {resultadoComida && (
            <div className={`p-4 rounded-2xl border space-y-2 ${estiloVeredicto(resultadoComida.verdict)}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold text-sm uppercase">
                  {resultadoComida.verdict === 'seguro' && <CheckCircle2 className="w-4 h-4" />}
                  {resultadoComida.verdict === 'moderacion' && <AlertTriangle className="w-4 h-4" />}
                  {resultadoComida.verdict === 'toxico' && <ShieldAlert className="w-4 h-4" />}
                  {resultadoComida.verdict === 'seguro' ? `🟢 ${tl('Seguro')}` : resultadoComida.verdict === 'toxico' ? `🔴 ${tl('Tóxico / Evitar')}` : `🟡 ${tl('Con moderación')}`} — {resultadoComida.food_detected}
                </span>
                <span className="text-[10px] opacity-80">{resultadoComida.provider}</span>
              </div>
              <p className="text-xs opacity-95">{resultadoComida.summary}</p>
              <p className="text-[11px] font-semibold">{tl('Porción:')} {resultadoComida.safe_portion}</p>
            </div>
          )}
        </form>
      )}

      {/* MODO 2: ESCÁNER OCR DE CARNET DE VACUNAS */}
      {modo === 'vacuna' && (
        <div className="space-y-3">
          <label className="flex items-center justify-center gap-2 px-4 py-5 rounded-2xl border-2 border-dashed border-current/25 text-xs font-semibold cursor-pointer hover:border-[#F27B91]">
            <Upload className="w-5 h-5 text-[#F27B91]" />
            <span>{fotoVacuna ? tl('Foto del carnet lista (clic para cambiar)') : tl('Subir foto del carnet de vacunas o receta veterinaria')}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setFotoVacuna(await leerArchivoBase64(f));
              }}
            />
          </label>

          <button
            type="button"
            onClick={analizarVacuna}
            disabled={cargandoVacuna || !fotoVacuna}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold bg-[#55152D] hover:bg-[#6E1E3A] text-white border border-[#F27B91]/40 disabled:opacity-50 cursor-pointer"
          >
            {cargandoVacuna ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
            <span>{cargandoVacuna ? tl('Extrayendo datos con OCR...') : tl('Leer carnet con IA')}</span>
          </button>

          {resultadoVacuna && (
            <div className="p-4 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <strong className="text-sm text-emerald-400">{resultadoVacuna.vaccine_name}</strong>
                <span className="text-[10px] opacity-75">{resultadoVacuna.provider} • {tl('Confianza')} {resultadoVacuna.confidence}</span>
              </div>
              <p><strong>{tl('Fecha aplicada:')}</strong> {resultadoVacuna.date_applied}</p>
              <p><strong>{tl('Próxima dosis:')}</strong> {resultadoVacuna.next_due_date}</p>
              <p><strong>{tl('Clínica:')}</strong> {resultadoVacuna.vet_clinic}</p>
              <p className="opacity-85">{resultadoVacuna.notes}</p>
              <button
                type="button"
                onClick={() =>
                  descargarEventoICS({
                    titulo: `${tl('Vacuna')} ${resultadoVacuna.vaccine_name} (Synodos)`,
                    descripcion: `${resultadoVacuna.notes} • ${tl('Clínica:')} ${resultadoVacuna.vet_clinic}`,
                    ubicacion: resultadoVacuna.vet_clinic || tl('Veterinaria Costa Rica'),
                    fechaISO: resultadoVacuna.next_due_date,
                  })
                }
                className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#55152D] hover:bg-[#6E1E3A] text-white text-[11px] font-bold cursor-pointer"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                {tl('Agregar próxima dosis al Calendario (.ics)')}
              </button>
            </div>
          )}
        </div>
      )}

      {/* MODO 3: GENERADOR AUTOMÁTICO DE PLAN DE SALIDA */}
      {modo === 'plan' && (
        <form onSubmit={generarPlanIA} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              value={zonaPlan}
              onChange={(e) => setZonaPlan(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-xs"
            >
              {['Barrio Escalante', 'Escazú', 'Santa Ana', 'Heredia', 'Curridabat', 'Cartago', 'Alajuela'].map((z) => (
                <option key={z} value={z}>{z}</option>
              ))}
            </select>
            <select
              value={horaPlan}
              onChange={(e) => setHoraPlan(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-xs"
            >
              <option value="Mañana (8:30 AM)">{tl('Mañana (8:30 AM)')}</option>
              <option value="Tarde (3:30 PM)">{tl('Tarde (3:30 PM)')}</option>
              <option value="Atardecer (5:00 PM)">{tl('Atardecer (5:00 PM)')}</option>
            </select>
            <select
              value={presupuestoPlan}
              onChange={(e) => setPresupuestoPlan(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-xs"
            >
              <option value="₡10.000">₡10.000</option>
              <option value="₡15.000">₡15.000</option>
              <option value="₡25.000">₡25.000</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={cargandoPlan}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold bg-[#55152D] hover:bg-[#6E1E3A] text-white border border-[#F27B91]/40 disabled:opacity-50 cursor-pointer"
          >
            {cargandoPlan ? <Loader2 className="w-4 h-4 animate-spin" /> : <Map className="w-4 h-4" />}
            <span>{cargandoPlan ? tl('Armando itinerario...') : tl('Generar Plan en 1 Clic')}</span>
          </button>

          {resultadoPlan && (
            <div className="p-4 rounded-2xl border border-sky-500/35 bg-sky-500/10 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-sm text-sky-400">{resultadoPlan.title}</strong>
                <span className="text-[10px] opacity-80">{resultadoPlan.estimated_total_crc}</span>
              </div>
              <ol className="space-y-1.5">
                {(resultadoPlan.steps || []).map((st, idx) => (
                  <li key={idx}>
                    <strong>{st.time} — {st.place}:</strong> {st.activity} <span className="opacity-75">({st.tip})</span>
                  </li>
                ))}
              </ol>
              <button
                type="button"
                onClick={() =>
                  descargarEventoICS({
                    titulo: resultadoPlan.title || `${tl('Plan Pet-Friendly en')} ${zonaPlan}`,
                    descripcion: (resultadoPlan.steps || []).map((s) => `${s.time} - ${s.place}: ${s.activity}`).join(' | '),
                    ubicacion: `${zonaPlan}, Costa Rica`,
                  })
                }
                className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#55152D] hover:bg-[#6E1E3A] text-white text-[11px] font-bold cursor-pointer"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                {tl('Guardar Plan en mi Calendario (.ics)')}
              </button>
            </div>
          )}
        </form>
      )}

      {/* MODO 4: EMPAREJADOR VISUAL DE MASCOTA PERDIDA */}
      {modo === 'perdida' && (
        <form onSubmit={analizarMascotaPerdida} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={descPerdida}
              onChange={(e) => setDescPerdida(e.target.value)}
              placeholder={tl('Ej. Perro mediano café con collar rojo en Heredia...')}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs"
            />
            <label className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-current/25 text-xs font-semibold cursor-pointer hover:border-[#F27B91]">
              <Upload className="w-4 h-4 text-[#F27B91]" />
              <span>{fotoPerdida ? tl('Foto cargada (cambiar)') : tl('Subir foto de mascota encontrada')}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setFotoPerdida(await leerArchivoBase64(f));
                }}
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={cargandoPerdida || (!fotoPerdida && !descPerdida.trim())}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold bg-[#55152D] hover:bg-[#6E1E3A] text-white border border-[#F27B91]/40 disabled:opacity-50 cursor-pointer"
          >
            {cargandoPerdida ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            <span>{cargandoPerdida ? tl('Analizando rasgos...') : tl('Analizar y Emparejar')}</span>
          </button>

          {resultadoPerdida && (
            <div className="p-4 rounded-2xl border border-amber-500/35 bg-amber-500/10 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <strong className="text-sm text-amber-400">
                  {resultadoPerdida.species} • {resultadoPerdida.estimated_breed} ({resultadoPerdida.size})
                </strong>
                <span className="font-bold text-amber-300">{resultadoPerdida.match_confidence}% {tl('precisión')}</span>
              </div>
              <p><strong>{tl('Colores:')}</strong> {(resultadoPerdida.coat_colors || []).join(', ')}</p>
              <p><strong>{tl('Señas:')}</strong> {resultadoPerdida.distinctive_marks}</p>
              <p className="opacity-90">{resultadoPerdida.recommended_action}</p>
            </div>
          )}
        </form>
      )}

      {/* MODO 5: ESCÁNER OCR DE FACTURAS */}
      {modo === 'factura' && (
        <div className="space-y-3">
          <label className="flex items-center justify-center gap-2 px-4 py-5 rounded-2xl border-2 border-dashed border-current/25 text-xs font-semibold cursor-pointer hover:border-[#F27B91]">
            <Upload className="w-5 h-5 text-[#F27B91]" />
            <span>{fotoFactura ? tl('Factura cargada (clic para cambiar)') : tl('Subir foto de factura veterinaria o restaurante')}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setFotoFactura(await leerArchivoBase64(f));
              }}
            />
          </label>
          <button
            type="button"
            onClick={escanearFacturaIA}
            disabled={cargandoFactura || !fotoFactura}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold bg-[#55152D] hover:bg-[#6E1E3A] text-white border border-[#F27B91]/40 disabled:opacity-50 cursor-pointer"
          >
            {cargandoFactura ? <Loader2 className="w-4 h-4 animate-spin" /> : <Receipt className="w-4 h-4" />}
            <span>{cargandoFactura ? tl('Extrayendo monto...') : tl('Leer Factura con IA')}</span>
          </button>

          {resultadoFactura && (
            <div className="p-4 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <strong className="text-sm text-emerald-400">{resultadoFactura.merchant}</strong>
                <span className="font-bold text-sm">₡{Number(resultadoFactura.total_crc || 0).toLocaleString('es-CR')}</span>
              </div>
              <p><strong>{tl('Categoría:')}</strong> {resultadoFactura.category} • <strong>{tl('Fecha:')}</strong> {resultadoFactura.date}</p>
              <p className="opacity-85">{resultadoFactura.items_summary}</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default EscaneresMascotaIA;
