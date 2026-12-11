import React, { useCallback, useEffect, useState } from 'react';
import { Check, FileText, MapPin, RefreshCw, ShieldAlert, X } from 'lucide-react';
import { api } from '../../shared/services/api-client';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { useIdioma } from '../../context/IdiomaContext';

function parsePropuesta(value) {
  if (value && typeof value === 'object') return value;
  try { return JSON.parse(value || '{}'); } catch { return {}; }
}

function mostrarPropuesta(value, tl = (s) => s) {
  const proposal = parsePropuesta(value);
  if (typeof proposal.schedule_info === 'string') return `${tl('Nuevo horario')}: ${proposal.schedule_info}`;
  const status = proposal.attributes_metadata?.pet_policy?.access_status;
  if (status) {
    const labels = {
      allowed: tl('Se permiten mascotas'),
      not_allowed: tl('No se permiten mascotas'),
      unknown: tl('Sin confirmar')
    };
    return `${tl('Política Pet-Friendly')}: ${labels[status] || status}`;
  }
  return proposal.note ? `${tl('Nota antigua')}: ${proposal.note}` : tl('Propuesta sin campos reconocidos');
}

function propuestaAplicable(value) {
  const proposal = parsePropuesta(value);
  return (typeof proposal.schedule_info === 'string' && proposal.schedule_info.trim().length > 0)
    || ['allowed', 'not_allowed', 'unknown'].includes(proposal.attributes_metadata?.pet_policy?.access_status);
}

export function ModeracionReportesPanel() {
  const { tl } = useIdioma();
  const [correcciones, setCorrecciones] = useState([]);
  const [barreras, setBarreras] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [procesandoId, setProcesandoId] = useState('');
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  const cargarReportes = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const [correctionsData, barriersData] = await Promise.all([
        api.get('/admin/corrections?status=pending&limit=100'),
        api.get('/admin/accessibility/barrier-reports?status=pending&limit=100'),
      ]);
      setCorrecciones((Array.isArray(correctionsData) ? correctionsData : []).filter((item) => item.status === 'pending'));
      setBarreras(Array.isArray(barriersData) ? barriersData : []);
    } catch (err) {
      setError(err?.message || tl('No se pudieron cargar los reportes pendientes.'));
    } finally {
      setCargando(false);
    }
  }, [tl]);

  useEffect(() => { cargarReportes(); }, [cargarReportes]);

  const resolverCorreccion = async (item, decision) => {
    const key = `correction:${item.id}`;
    setProcesandoId(key);
    setError('');
    setMensaje('');
    try {
      await api.post(`/admin/corrections/${encodeURIComponent(item.id)}/decision`, { decision });
      setMensaje(decision === 'approved' ? tl('Corrección aplicada y aprobada.') : tl('Corrección rechazada.'));
      await cargarReportes();
    } catch (err) {
      setError(err?.message || tl('No se pudo resolver la corrección.'));
    } finally {
      setProcesandoId('');
    }
  };

  const resolverBarrera = async (item, status) => {
    const key = `barrier:${item.id}`;
    setProcesandoId(key);
    setError('');
    setMensaje('');
    try {
      await api.patch(`/admin/accessibility/barrier-reports/${encodeURIComponent(item.id)}`, { status });
      setMensaje(status === 'reviewed' ? tl('Reporte marcado como revisado.') : tl('Reporte rechazado.'));
      await cargarReportes();
    } catch (err) {
      setError(err?.message || tl('No se pudo resolver el reporte de accesibilidad.'));
    } finally {
      setProcesandoId('');
    }
  };

  return (
    <div className="space-y-5">
      <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif font-bold text-base">{tl('Revisión de reportes')}</h2>
          <p className="text-xs opacity-70">{tl('Aprueba cambios estructurados y revisa las barreras reportadas por usuarios.')}</p>
        </div>
        <Button size="sm" variant="secondary" icon={RefreshCw} onClick={cargarReportes} disabled={cargando}>
          {cargando ? tl('Cargando…') : tl('Actualizar')}
        </Button>
      </Card>

      {error && <div role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-600">{error}</div>}
      {mensaje && <div role="status" className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-sm text-emerald-700">{mensaje}</div>}

      <section className="space-y-3">
        <h3 className="font-semibold text-sm flex items-center gap-2"><FileText className="w-4 h-4" /> {tl('Correcciones de locales')} ({correcciones.length})</h3>
        {correcciones.length === 0 && !cargando && <p className="text-sm opacity-65">{tl('No hay correcciones pendientes.')}</p>}
        {correcciones.map((item) => {
          const canApprove = propuestaAplicable(item.proposed_data);
          const key = `correction:${item.id}`;
          return (
            <Card key={item.id} className="p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-sm">{item.place_name || item.place_id || tl('Local sin nombre')}</p>
                  <p className="font-mono text-[11px] opacity-60">{tl('Solicitud')} {item.id}</p>
                </div>
                <Badge variant="warning">{tl('Pendiente')}</Badge>
              </div>
              <p className="text-sm">{mostrarPropuesta(item.proposed_data, tl)}</p>
              {!canApprove && <p className="text-xs text-amber-700 dark:text-amber-300">{tl('Esta solicitud antigua no contiene un cambio aplicable. Recházala y pide al usuario que la envíe de nuevo con el formulario actualizado.')}</p>}
              <div className="flex gap-2">
                <Button size="sm" icon={Check} disabled={!canApprove || procesandoId === key} onClick={() => resolverCorreccion(item, 'approved')}>{tl('Aplicar y aprobar')}</Button>
                <Button size="sm" variant="danger" icon={X} disabled={procesandoId === key} onClick={() => resolverCorreccion(item, 'rejected')}>{tl('Rechazar')}</Button>
              </div>
            </Card>
          );
        })}
      </section>

      <section className="space-y-3">
        <h3 className="font-semibold text-sm flex items-center gap-2"><ShieldAlert className="w-4 h-4" /> {tl('Barreras de accesibilidad')} ({barreras.length})</h3>
        {barreras.length === 0 && !cargando && <p className="text-sm opacity-65">{tl('No hay barreras pendientes de revisión.')}</p>}
        {barreras.map((item) => {
          const key = `barrier:${item.id}`;
          return (
            <Card key={item.id} className="p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-sm">{item.description}</p>
                  <p className="text-xs opacity-70">{tl('Tipo')}: {item.barrier_type} · {tl('Local')}: {item.place_id || tl('No asociado')}</p>
                  <p className="text-xs opacity-70 flex items-center gap-1"><MapPin className="w-3 h-3" /> {Number(item.lat).toFixed(5)}, {Number(item.lng).toFixed(5)}</p>
                  <p className="font-mono text-[11px] opacity-60">{tl('Reporte')} {item.id}</p>
                </div>
                <Badge variant="warning">{tl('Pendiente')}</Badge>
              </div>
              <div className="flex gap-2">
                <Button size="sm" icon={Check} disabled={procesandoId === key} onClick={() => resolverBarrera(item, 'reviewed')}>{tl('Marcar revisado')}</Button>
                <Button size="sm" variant="danger" icon={X} disabled={procesandoId === key} onClick={() => resolverBarrera(item, 'rejected')}>{tl('Rechazar')}</Button>
              </div>
            </Card>
          );
        })}
      </section>
    </div>
  );
}
