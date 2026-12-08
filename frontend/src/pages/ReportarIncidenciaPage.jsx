import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, LogIn, MapPin, Send, UserPlus } from 'lucide-react';
import { PageWrapper } from '../components/PageWrapper';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { api } from '../shared/services/api-client';
import { useIdioma } from '../context/IdiomaContext';
import { useSesion } from '../hooks/useSesion';

const INITIAL_FORM = { type: '', place_name: '', zone: '', description: '', website: '' };

export function ReportarIncidenciaPage() {
  const { tl } = useIdioma();
  const { isLoggedIn } = useSesion();
  const [form, setForm] = useState(INITIAL_FORM);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [reporteEnviado, setReporteEnviado] = useState(false);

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

            <label className="block space-y-1.5 text-sm font-semibold" htmlFor="incident-place">
              {tl('Lugar o referencia cercana')}
              <span className="relative block">
                <MapPin className="absolute left-3 top-3 h-4 w-4 opacity-45" aria-hidden="true" />
                <input id="incident-place" required maxLength={180} value={form.place_name} onChange={update('place_name')} placeholder={tl("Parque, calle, local o punto de referencia")} className="w-full rounded-xl border border-current/15 bg-transparent py-2.5 pl-9 pr-3 text-sm font-normal" />
              </span>
            </label>

            <label className="block space-y-1.5 text-sm font-semibold" htmlFor="incident-zone">
              {tl('Zona, distrito o cantón')}
              <input id="incident-zone" required maxLength={120} value={form.zone} onChange={update('zone')} placeholder={tl('Ej. Barrio Escalante, San José')} className="w-full rounded-xl border border-current/15 bg-transparent px-3 py-2.5 text-sm font-normal" />
            </label>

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
