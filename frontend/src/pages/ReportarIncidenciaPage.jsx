import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, LogIn, MapPin, Navigation, Send, UserPlus } from 'lucide-react';
import { PageWrapper } from '../components/PageWrapper';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { api } from '../shared/services/api-client';
import { useIdioma } from '../context/IdiomaContext';
import { useSesion } from '../hooks/useSesion';
import { LUGARES_GOTOX } from '../data/lugaresGoToX';

const INITIAL_FORM = { type: '', place_name: '', zone: '', description: '', website: '' };

const PUNTOS_URBANOS_GAM = [
  { nombre: 'Parque Metropolitano La Sabana', categoria: 'Parque urbano', zona: 'Mata Redonda, San José', direccion: 'Paseo Colón oeste, San José' },
  { nombre: 'Paseo Colón', categoria: 'Corredor vial', zona: 'Hospital, San José', direccion: 'Avenida Central - La Sabana, San José' },
  { nombre: 'Avenida Central (Boulevard)', categoria: 'Vía peatonal', zona: 'San José Centro, San José', direccion: 'Distrito Catedral / Merced, San José' },
  { nombre: 'Parque Morazán', categoria: 'Parque urbano', zona: 'El Carmen, San José', direccion: 'Avenida 3, Calle 5-9, San José' },
  { nombre: 'Parque Nacional', categoria: 'Parque urbano', zona: 'Catedral, San José', direccion: 'Avenida 1-3, Calle 15-19, San José' },
  { nombre: 'Parque Francia', categoria: 'Parque pet-friendly', zona: 'Barrio Escalante, San José', direccion: 'Calle 31, Avenida 3, San José' },
  { nombre: 'Parque Okayama', categoria: 'Parque urbano', zona: 'San Francisco de Dos Ríos, San José', direccion: 'Ruta 215, San José' },
  { nombre: 'Parque del Este', categoria: 'Parque recreativo', zona: 'Sabanilla, Montes de Oca', direccion: 'San Rafael, Montes de Oca, San José' },
  { nombre: 'Plaza Roosevelt', categoria: 'Espacio público', zona: 'San Pedro, Montes de Oca', direccion: 'Frente a Iglesia de San Pedro, San José' },
  { nombre: 'Parque Central de San José', categoria: 'Plaza pública', zona: 'San José Centro, San José', direccion: 'Avenida 2-4, Calle 0-2, San José' },
  { nombre: 'Multiplaza Escazú', categoria: 'Centro comercial', zona: 'San Rafael, Escazú', direccion: 'Autopista Próspero Fernández, San José' },
  { nombre: 'Avenida Escazú', categoria: 'Zona comercial', zona: 'San Rafael, Escazú', direccion: 'Contiguo a Hospital CIMA, San José' },
  { nombre: 'Momentum Pinares', categoria: 'Centro comercial', zona: 'Curridabat, San José', direccion: 'Carretera Vieja a Tres Ríos, San José' },
  { nombre: 'Plaza Lincoln', categoria: 'Centro comercial', zona: 'San Vicente, Moravia', direccion: 'Calle principal de Moravia, San José' },
  { nombre: 'Parque Central de Heredia', categoria: 'Parque urbano', zona: 'Heredia Centro, Heredia', direccion: 'Frente a El Fortín, Heredia' },
  { nombre: 'Paseo de las Flores', categoria: 'Centro comercial', zona: 'Heredia Centro, Heredia', direccion: 'Ruta 3, Heredia' },
  { nombre: 'Parque Central de Alajuela', categoria: 'Parque urbano', zona: 'Alajuela Centro, Alajuela', direccion: 'Frente a la Catedral, Alajuela' },
  { nombre: 'Ruinas de Santiago Apóstol', categoria: 'Plaza histórica', zona: 'Cartago Centro, Cartago', direccion: 'Avenida 2, Cartago' },
  { nombre: 'Santa Ana Town Center', categoria: 'Zona comercial', zona: 'Santa Ana, San José', direccion: 'Ruta 121, Santa Ana, San José' }
];

const ZONAS_REFERENCIA_GAM = [
  'San José Centro, San José',
  'Barrio Escalante, San José',
  'Barrio Amón, San José',
  'Barrio Otoya, San José',
  'La Sabana, Mata Redonda, San José',
  'Rohrmoser, Pavas, San José',
  'Los Yoses, Montes de Oca, San José',
  'San Pedro, Montes de Oca, San José',
  'Sabanilla, Montes de Oca, San José',
  'San Francisco de Dos Ríos, San José',
  'Curridabat, San José',
  'San Rafael, Escazú, San José',
  'Santa Ana, San José',
  'Desamparados, San José',
  'San Vicente, Moravia, San José',
  'Tibás, San José',
  'Guadalupe, Goicoechea, San José',
  'Heredia Centro, Heredia',
  'San Antonio, Belén, Heredia',
  'Alajuela Centro, Alajuela',
  'Cartago Centro, Cartago'
];

function normalizarTexto(valor = '') {
  return String(valor)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function ReportarIncidenciaPage() {
  const { tl } = useIdioma();
  const { isLoggedIn } = useSesion();
  const [form, setForm] = useState(INITIAL_FORM);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [reporteEnviado, setReporteEnviado] = useState(false);

  const [lugaresApi, setLugaresApi] = useState([]);
  const [abiertoLugar, setAbiertoLugar] = useState(false);
  const [abiertoZona, setAbiertoZona] = useState(false);
  const blurTimerLugar = useRef(null);
  const blurTimerZona = useRef(null);

  useEffect(() => {
    const q = form.place_name.trim();
    if (q.length < 2) {
      setLugaresApi([]);
      return undefined;
    }
    let activo = true;
    const timer = setTimeout(async () => {
      try {
        const resp = await api.get(`/places?search=${encodeURIComponent(q)}&limit=8`);
        const items = Array.isArray(resp) ? resp : Array.isArray(resp?.places) ? resp.places : Array.isArray(resp?.data) ? resp.data : [];
        if (!activo) return;
        setLugaresApi(items.map((item) => ({
          nombre: item.name || item.nombre || '',
          categoria: item.category || item.categoria || 'Local registrado',
          zona: [item.zone || item.zona, item.canton].filter(Boolean).join(', '),
          direccion: item.address || item.direccion || ''
        })).filter((item) => item.nombre));
      } catch {
        if (activo) setLugaresApi([]);
      }
    }, 220);
    return () => {
      activo = false;
      clearTimeout(timer);
    };
  }, [form.place_name]);

  const catalogoLugares = useMemo(() => {
    const baseLocal = LUGARES_GOTOX.map((l) => ({
      nombre: l.nombre,
      categoria: l.categoria || 'Comercio',
      zona: [l.zona, l.canton].filter(Boolean).join(', '),
      direccion: l.direccion || ''
    }));
    const combinados = [...lugaresApi, ...baseLocal, ...PUNTOS_URBANOS_GAM];
    const vistos = new Set();
    return combinados.filter((item) => {
      const clave = normalizarTexto(item.nombre);
      if (!clave || vistos.has(clave)) return false;
      vistos.add(clave);
      return true;
    });
  }, [lugaresApi]);

  const sugerenciasLugar = useMemo(() => {
    const termino = normalizarTexto(form.place_name);
    if (termino.length < 2) return [];
    const tokens = termino.split(/\s+/).filter(Boolean);
    return catalogoLugares
      .filter((item) => {
        const texto = normalizarTexto(`${item.nombre} ${item.zona} ${item.direccion} ${item.categoria}`);
        return tokens.every((tk) => texto.includes(tk));
      })
      .slice(0, 6);
  }, [catalogoLugares, form.place_name]);

  const catalogoZonas = useMemo(() => {
    const desdeLugares = LUGARES_GOTOX.map((l) => [l.zona, l.canton].filter(Boolean).join(', ')).filter(Boolean);
    return Array.from(new Set([...ZONAS_REFERENCIA_GAM, ...desdeLugares]));
  }, []);

  const sugerenciasZona = useMemo(() => {
    const termino = normalizarTexto(form.zone);
    if (termino.length < 2) return [];
    const tokens = termino.split(/\s+/).filter(Boolean);
    return catalogoZonas
      .filter((z) => {
        const texto = normalizarTexto(z);
        return tokens.every((tk) => texto.includes(tk));
      })
      .slice(0, 6);
  }, [catalogoZonas, form.zone]);

  const seleccionarLugar = (item) => {
    setForm((current) => ({
      ...current,
      place_name: item.nombre,
      zone: item.zona || current.zone
    }));
    setAbiertoLugar(false);
  };

  const seleccionarZona = (zona) => {
    setForm((current) => ({ ...current, zone: zona }));
    setAbiertoZona(false);
  };

  const submit = async (event) => {
    event.preventDefault();
    setEnviando(true);
    setError('');
    setReporteEnviado(false);
    try {
      await api.post('/incidents', form);
      setReporteEnviado(true);
      setForm(INITIAL_FORM);
    } catch (err) {
      setError(err?.message || tl('No se pudo enviar el reporte. Intenta de nuevo más tarde.'));
    } finally {
      setEnviando(false);
    }
  };

  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  if (!isLoggedIn) {
    const accessState = { from: '/reportar-incidencia' };

    return (
      <PageWrapper className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-rose-500/20 bg-rose-500/10 px-3 py-1 text-xs font-semibold text-rose-600 dark:text-rose-300">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              {tl('Reporte comunitario')}
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold">{tl('Reportar una incidencia urbana')}</h1>
          </div>

          <Card className="p-6 sm:p-8">
            <div className="mx-auto max-w-xl space-y-5 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-300">
                <LogIn className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="space-y-2">
                <h2 className="font-serif text-2xl font-bold">{tl('¿Quieres enviar un reporte?')}</h2>
                <p className="text-sm opacity-70">{tl('Inicia sesión o crea una cuenta para continuar. Al terminar, volverás aquí para completar y enviar tu reporte.')}</p>
              </div>
              <div className="flex flex-col justify-center gap-3 sm:flex-row">
                <Link to="/acceso" state={accessState}>
                  <Button type="button" variant="primary" icon={LogIn} className="w-full justify-center sm:w-auto">
                    {tl('Iniciar sesión')}
                  </Button>
                </Link>
                <Link to="/acceso" state={{ ...accessState, modo: 'registro' }}>
                  <Button type="button" variant="secondary" icon={UserPlus} className="w-full justify-center sm:w-auto">
                    {tl('Crear cuenta')}
                  </Button>
                </Link>
              </div>
            </div>
          </Card>
        </div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="space-y-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-rose-500/20 bg-rose-500/10 px-3 py-1 text-xs font-semibold text-rose-600 dark:text-rose-300">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            {tl('Reporte comunitario')}
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold">{tl("Reportar una incidencia urbana")}</h1>
          <p className="max-w-2xl text-sm opacity-70">
            {tl('Avísanos sobre un problema que afecte a tu comunidad en la GAM. El equipo administrativo revisará cada reporte; por ahora, los reportes no se muestran públicamente.')}
          </p>
        </div>

        {reporteEnviado && (
          <div role="status" className="flex gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-bold">{tl("Reporte enviado para revisión.")}</p>
              <p className="text-xs opacity-80">{tl("Gracias por ayudar a mejorar tu comunidad. No hay consulta pública del estado del reporte por ahora.")}</p>
            </div>
          </div>
        )}

        <Card className="p-5 sm:p-7">
          <form onSubmit={submit} className="space-y-4">
            <label className="block space-y-1.5 text-sm font-semibold" htmlFor="incident-type">
              {tl('Tipo de problema')}
              <select id="incident-type" required value={form.type} onChange={update('type')} className="w-full rounded-xl border border-current/15 bg-transparent px-3 py-2.5 text-sm font-normal">
                <option value="">{tl('Selecciona una categoría')}</option>
                <option value="Daño vial">{tl('Daño vial')}</option>
                <option value="Ruido">{tl('Ruido excesivo')}</option>
                <option value="Seguridad">{tl('Seguridad')}</option>
                <option value="Accesibilidad">{tl('Accesibilidad')}</option>
                <option value="Riesgo para mascotas">{tl('Riesgo para mascotas')}</option>
                <option value="Otro">{tl('Otro')}</option>
              </select>
            </label>

            <div className="relative">
              <label className="block space-y-1.5 text-sm font-semibold" htmlFor="incident-place">
                {tl('Lugar o referencia cercana')}
                <span className="relative block">
                  <MapPin className="absolute left-3 top-3 h-4 w-4 opacity-45" aria-hidden="true" />
                  <input
                    id="incident-place"
                    required
                    maxLength={180}
                    autoComplete="off"
                    value={form.place_name}
                    onFocus={() => {
                      if (blurTimerLugar.current) clearTimeout(blurTimerLugar.current);
                      setAbiertoLugar(true);
                    }}
                    onBlur={() => {
                      blurTimerLugar.current = setTimeout(() => setAbiertoLugar(false), 150);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setAbiertoLugar(false);
                    }}
                    onChange={(e) => {
                      update('place_name')(e);
                      setAbiertoLugar(true);
                    }}
                    placeholder={tl("Parque, calle, local o punto de referencia")}
                    className="w-full rounded-xl border border-current/15 bg-transparent py-2.5 pl-9 pr-3 text-sm font-normal"
                  />
                </span>
              </label>

              {abiertoLugar && sugerenciasLugar.length > 0 && (
                <ul
                  role="listbox"
                  aria-label={tl('Sugerencias de lugares cercanos')}
                  className="absolute z-30 mt-1.5 w-full overflow-hidden rounded-xl border border-current/15 bg-white dark:bg-[#1b0e15] shadow-xl divide-y divide-current/10"
                >
                  {sugerenciasLugar.map((item) => (
                    <li key={item.nombre}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          seleccionarLugar(item);
                        }}
                        className="flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left text-sm transition-colors hover:bg-rose-500/10"
                      >
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" aria-hidden="true" />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className="font-semibold truncate">{item.nombre}</span>
                            <span className="shrink-0 rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-300">
                              {item.categoria}
                            </span>
                          </span>
                          {(item.zona || item.direccion) && (
                            <span className="block truncate text-xs opacity-65">
                              {[item.zona, item.direccion].filter(Boolean).join(' · ')}
                            </span>
                          )}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="relative">
              <label className="block space-y-1.5 text-sm font-semibold" htmlFor="incident-zone">
                {tl('Zona, distrito o cantón')}
                <input
                  id="incident-zone"
                  required
                  maxLength={120}
                  autoComplete="off"
                  value={form.zone}
                  onFocus={() => {
                    if (blurTimerZona.current) clearTimeout(blurTimerZona.current);
                    setAbiertoZona(true);
                  }}
                  onBlur={() => {
                    blurTimerZona.current = setTimeout(() => setAbiertoZona(false), 150);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setAbiertoZona(false);
                  }}
                  onChange={(e) => {
                    update('zone')(e);
                    setAbiertoZona(true);
                  }}
                  placeholder={tl('Ej. Barrio Escalante, San José')}
                  className="w-full rounded-xl border border-current/15 bg-transparent px-3 py-2.5 text-sm font-normal"
                />
              </label>

              {abiertoZona && sugerenciasZona.length > 0 && (
                <ul
                  role="listbox"
                  aria-label={tl('Sugerencias de zonas y cantones')}
                  className="absolute z-30 mt-1.5 w-full overflow-hidden rounded-xl border border-current/15 bg-white dark:bg-[#1b0e15] shadow-xl divide-y divide-current/10"
                >
                  {sugerenciasZona.map((zona) => (
                    <li key={zona}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          seleccionarZona(zona);
                        }}
                        className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm transition-colors hover:bg-rose-500/10"
                      >
                        <Navigation className="h-3.5 w-3.5 shrink-0 text-rose-500" aria-hidden="true" />
                        <span className="truncate font-medium">{zona}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <label className="block space-y-1.5 text-sm font-semibold" htmlFor="incident-description">
              {tl('¿Qué está ocurriendo?')}
              <textarea id="incident-description" required minLength={10} maxLength={3000} rows={5} value={form.description} onChange={update('description')} placeholder={tl('Describe el problema y cualquier detalle que ayude a ubicarlo.')} className="w-full resize-y rounded-xl border border-current/15 bg-transparent px-3 py-2.5 text-sm font-normal" />
              <span className="block text-right text-[11px] font-normal opacity-55">{form.description.length}/3000</span>
            </label>

            <div className="absolute -left-[10000px] h-px w-px overflow-hidden" aria-hidden="true">
              <label htmlFor="incident-website">{tl("No completes este campo")}</label>
              <input id="incident-website" tabIndex={-1} autoComplete="off" value={form.website} onChange={update('website')} />
            </div>

            {error && <p role="alert" className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-sm text-rose-600 dark:text-rose-300">{error}</p>}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-current/10 pt-4">
              <p className="text-xs opacity-60">{tl('No incluyas información personal. El reporte solo será visible para el equipo administrativo.')}</p>
              <Button type="submit" variant="primary" icon={Send} disabled={enviando}>
                {enviando ? tl('Enviando…') : tl('Enviar reporte')}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </PageWrapper>
  );
}

export default ReportarIncidenciaPage;
