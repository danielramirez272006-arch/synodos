import React, { useState } from 'react';
import { Utensils, FileText, Upload, Sparkles, Loader2, ShieldAlert, CheckCircle2, AlertTriangle } from 'lucide-react';
import { api } from '../shared/services/api-client';
import { useTema } from '../context/TemaContext';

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
      });
      setResultadoComida(data);
    } catch (err) {
      setError(err?.message || 'No se pudo analizar el alimento.');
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
      });
      setResultadoVacuna(data);
    } catch (err) {
      setError(err?.message || 'No se pudo leer el carnet de vacunas.');
    } finally {
      setCargandoVacuna(false);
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
            Herramientas IA sin Chat • 1 Clic
          </span>
          <h3 className="font-serif font-bold text-lg sm:text-xl">
            Escáner de Alimentos y Carnet de Vacunas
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
              {sp === 'perro' ? '🐶 Perro' : '🐱 Gato'}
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
          ¿Puede comer esto?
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
          Escáner Carnet de Vacunas (OCR)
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
              placeholder="Ej. Chocolate, manzana, pollo sin sal, uvas..."
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 text-xs"
            />
            <label className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-current/25 text-xs font-semibold cursor-pointer hover:border-[#F27B91]">
              <Upload className="w-4 h-4 text-[#F27B91]" />
              <span>{fotoComida ? 'Foto cargada (cambiar)' : 'O subir foto del alimento / etiqueta'}</span>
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
            <span>{cargandoComida ? 'Verificando seguridad...' : 'Verificar con IA'}</span>
          </button>

          {resultadoComida && (
            <div className={`p-4 rounded-2xl border space-y-2 ${estiloVeredicto(resultadoComida.verdict)}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold text-sm uppercase">
                  {resultadoComida.verdict === 'seguro' && <CheckCircle2 className="w-4 h-4" />}
                  {resultadoComida.verdict === 'moderacion' && <AlertTriangle className="w-4 h-4" />}
                  {resultadoComida.verdict === 'toxico' && <ShieldAlert className="w-4 h-4" />}
                  {resultadoComida.verdict === 'seguro' ? '🟢 Seguro' : resultadoComida.verdict === 'toxico' ? '🔴 Tóxico / Evitar' : '🟡 Con moderación'} — {resultadoComida.food_detected}
                </span>
                <span className="text-[10px] opacity-80">{resultadoComida.provider}</span>
              </div>
              <p className="text-xs opacity-95">{resultadoComida.summary}</p>
              <p className="text-[11px] font-semibold">Porción: {resultadoComida.safe_portion}</p>
            </div>
          )}
        </form>
      )}

      {/* MODO 2: ESCÁNER OCR DE CARNET DE VACUNAS */}
      {modo === 'vacuna' && (
        <div className="space-y-3">
          <label className="flex items-center justify-center gap-2 px-4 py-5 rounded-2xl border-2 border-dashed border-current/25 text-xs font-semibold cursor-pointer hover:border-[#F27B91]">
            <Upload className="w-5 h-5 text-[#F27B91]" />
            <span>{fotoVacuna ? 'Foto del carnet lista (clic para cambiar)' : 'Subir foto del carnet de vacunas o receta veterinaria'}</span>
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
            <span>{cargandoVacuna ? 'Extrayendo datos con OCR...' : 'Leer carnet con IA'}</span>
          </button>

          {resultadoVacuna && (
            <div className="p-4 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <strong className="text-sm text-emerald-400">{resultadoVacuna.vaccine_name}</strong>
                <span className="text-[10px] opacity-75">{resultadoVacuna.provider} • Confianza {resultadoVacuna.confidence}</span>
              </div>
              <p><strong>Fecha aplicada:</strong> {resultadoVacuna.date_applied}</p>
              <p><strong>Próxima dosis:</strong> {resultadoVacuna.next_due_date}</p>
              <p><strong>Clínica:</strong> {resultadoVacuna.vet_clinic}</p>
              <p className="opacity-85">{resultadoVacuna.notes}</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default EscaneresMascotaIA;
