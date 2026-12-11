import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { api } from '../../shared/services/api-client';
import { useIdioma } from '../../context/IdiomaContext';
import {
  Video,
  Sparkles,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Search,
  Plus,
  GitMerge,
  ShieldCheck,
  Calendar,
  ExternalLink,
  Check,
  Clock,
  Eye,
  MapPin,
  Phone,
  Globe,
  X,
  ArrowLeftRight
} from 'lucide-react';

/* ============================================================
   1. GESTIÓN DE VIDEOS VETERINARIOS (YOUTUBE + ANÁLISIS IA)
   ============================================================ */
export function PanelVideosAdmin() {
  const { tl } = useIdioma();
  const [videos, setVideos] = useState([]);
  const [rotos, setRotos] = useState([]);
  const [resultadosYt, setResultadosYt] = useState([]);
  const [busquedaYt, setBusquedaYt] = useState('');
  const [urlRegistro, setUrlRegistro] = useState('');
  const [cargando, setCargando] = useState(true);
  const [procesandoId, setProcesandoId] = useState(null);
  const [buscandoYt, setBuscandoYt] = useState(false);
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });

  const cargarTodo = useCallback(async () => {
    setCargando(true);
    try {
      const [lista, broken] = await Promise.all([
        api.get('/admin/pet-videos?limit=50', { silent: true }).catch(() => []),
        api.get('/admin/pet-videos/broken-reports', { silent: true }).catch(() => [])
      ]);
      setVideos(Array.isArray(lista) ? lista : lista?.videos || []);
      setRotos(Array.isArray(broken) ? broken : []);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarTodo();
  }, [cargarTodo]);

  const buscarEnYouTube = async (e) => {
    e.preventDefault();
    if (!busquedaYt.trim()) return;
    setBuscandoYt(true);
    setMensaje({ tipo: '', texto: '' });
    try {
      const res = await api.get(`/admin/pet-videos/search-youtube?q=${encodeURIComponent(busquedaYt.trim())}&max_results=6`);
      setResultadosYt(Array.isArray(res) ? res : []);
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err?.message || tl('No se pudo buscar en YouTube.') });
    } finally {
      setBuscandoYt(false);
    }
  };

  const registrarVideo = async (urlOId) => {
    const limpio = String(urlOId || urlRegistro).trim();
    if (!limpio) return;
    setProcesandoId('register');
    setMensaje({ tipo: '', texto: '' });
    try {
      const payload = limpio.startsWith('http') ? { url: limpio } : { youtube_id: limpio };
      await api.post('/admin/pet-videos/register', payload);
      setUrlRegistro('');
      setMensaje({ tipo: 'ok', texto: tl('Video registrado en el catálogo (estado borrador).') });
      await cargarTodo();
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err?.message || tl('Error registrando el video.') });
    } finally {
      setProcesandoId(null);
    }
  };

  const ejecutarAccionVideo = async (id, accion) => {
    setProcesandoId(`${id}:${accion}`);
    setMensaje({ tipo: '', texto: '' });
    try {
      if (accion === 'analyze') {
        await api.post(`/admin/pet-videos/${encodeURIComponent(id)}/analyze`, { force_reanalyze: true });
        setMensaje({ tipo: 'ok', texto: tl('Video analizado con Gemini IA y fragmentos generados.') });
      } else if (accion === 'approve') {
        await api.post(`/admin/pet-videos/${encodeURIComponent(id)}/approve`, {});
        setMensaje({ tipo: 'ok', texto: tl('Video aprobado y visible en el catálogo público.') });
      } else if (accion === 'retire') {
        await api.post(`/admin/pet-videos/${encodeURIComponent(id)}/retire`, {});
        setMensaje({ tipo: 'ok', texto: tl('Video retirado del catálogo público.') });
      }
      await cargarTodo();
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err?.message || tl('No se pudo completar la acción.') });
    } finally {
      setProcesandoId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-serif font-bold text-2xl text-[#111827] dark:text-white">
            {tl('Gestión de Videos Veterinarios (YouTube + IA)')}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {tl('Registra videos verificados, extrae marcas de tiempo con Gemini y modera reportes de enlaces rotos.')}
          </p>
        </div>
        <Button variant="secondary" size="sm" icon={RefreshCw} onClick={cargarTodo} disabled={cargando}>{" "}{tl("Actualizar")}{" "}</Button>
      </div>

      {mensaje.texto && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
            mensaje.tipo === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
          }`}
        >
          {mensaje.tipo === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{mensaje.texto}</span>
        </div>
      )}

      {/* Registrar URL directa o buscar en YouTube */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F27B91]">
            <Plus className="w-4 h-4" />
            <span>{tl('Registrar por URL de YouTube')}</span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              value={urlRegistro}
              onChange={(e) => setUrlRegistro(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="flex-1 px-3 py-2 rounded-xl border border-current/20 bg-transparent text-xs outline-none focus:border-[#F27B91]"
            />
            <Button
              variant="primary"
              size="sm"
              disabled={procesandoId === 'register' || !urlRegistro.trim()}
              onClick={() => registrarVideo(urlRegistro)}
            >
              {procesandoId === 'register' ? tl('Registrando...') : tl('Registrar')}
            </Button>
          </div>
        </Card>

        <Card className="p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F27B91]">
            <Video className="w-4 h-4" />
            <span>{tl('Buscar en YouTube Data API')}</span>
          </div>
          <form onSubmit={buscarEnYouTube} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={busquedaYt}
              onChange={(e) => setBusquedaYt(e.target.value)}
              placeholder={tl('Ej. primeros auxilios perros golpe de calor')}
              className="flex-1 px-3 py-2 rounded-xl border border-current/20 bg-transparent text-xs outline-none focus:border-[#F27B91]"
            />
            <Button type="submit" variant="primary" size="sm" icon={Search} disabled={buscandoYt}>
              {buscandoYt ? tl('Buscando...') : tl('Buscar')}
            </Button>
          </form>
        </Card>
      </div>

      {/* Resultados de búsqueda YouTube */}
      {resultadosYt.length > 0 && (
        <Card className="p-4 sm:p-5 space-y-3">
          <h3 className="font-serif font-bold text-sm">{tl('Resultados de YouTube')} ({resultadosYt.length})</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {resultadosYt.map((yt) => (
              <div key={yt.youtube_id || yt.url} className="p-3 rounded-xl border border-current/10 bg-current/[0.02] flex flex-col justify-between gap-2">
                <div>
                  <p className="text-xs font-bold line-clamp-2">{yt.title}</p>
                  <p className="text-[11px] opacity-65 mt-0.5">{yt.channel_title || 'YouTube'}</p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => registrarVideo(yt.url || yt.youtube_id)}
                  disabled={procesandoId === 'register'}
                >
                  {tl('Agregar al catálogo')}
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Reportes de enlaces rotos */}
      {rotos.length > 0 && (
        <Card className="p-4 sm:p-5 space-y-3 border-amber-500/35">
          <div className="flex items-center gap-2 text-amber-500 font-bold text-xs uppercase tracking-wider">
            <AlertTriangle className="w-4 h-4" />
            <span>{tl('Enlaces rotos reportados')} ({rotos.length})</span>
          </div>
          <div className="space-y-2">
            {rotos.map((r, i) => (
              <div key={r.id || i} className="p-3 rounded-xl border border-current/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-bold truncate">{r.video_title || r.video_id}</p>
                  <p className="opacity-70">{r.reason || tl('Enlace no disponible')} · {r.created_at ? new Date(r.created_at).toLocaleString() : ''}</p>
                </div>
                {r.video_id && (
                  <Button variant="danger" size="sm" onClick={() => ejecutarAccionVideo(r.video_id, 'retire')}>
                    {tl('Retirar video')}
                  </Button>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Catálogo administrativo */}
      <div className="space-y-3">
        <h3 className="font-serif font-bold text-lg">{tl('Catálogo registrado')} ({videos.length})</h3>
        {cargando ? (
          <Card className="p-6 text-center text-xs opacity-70">{tl('Cargando videos...')}</Card>
        ) : videos.length === 0 ? (
          <Card className="p-6 text-center text-xs opacity-70">{tl('No hay videos registrados todavía.')}</Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {videos.map((v) => {
              const st = String(v.status || 'draft').toLowerCase();
              const isApproved = st === 'approved' || st === 'published';
              const isRetired = st === 'retired';
              return (
                <Card key={v.id} className="p-4 space-y-3 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-bold text-sm leading-snug">{v.title || v.youtube_id}</h4>
                      <Badge variant={isApproved ? 'success' : isRetired ? 'danger' : 'warning'}>
                        {isApproved ? tl('Aprobado') : isRetired ? tl('Retirado') : tl('Borrador')}
                      </Badge>
                    </div>
                    <p className="text-[11px] opacity-70">
                      ID: <span className="font-mono">{v.youtube_id || v.id}</span> · {tl('Especie')}: {v.species || tl('general')} · {tl('Tema')}: {v.topic || tl('cuidado')}
                    </p>
                    {v.summary && <p className="text-xs opacity-80 line-clamp-2">{v.summary}</p>}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-current/10">
                    <Button
                      variant="outline"
                      size="sm"
                      icon={Sparkles}
                      disabled={procesandoId === `${v.id}:analyze`}
                      onClick={() => ejecutarAccionVideo(v.id, 'analyze')}
                    >
                      {procesandoId === `${v.id}:analyze` ? tl('Analizando...') : tl('Analizar IA')}
                    </Button>
                    {!isApproved && (
                      <Button
                        variant="primary"
                        size="sm"
                        icon={Check}
                        disabled={procesandoId === `${v.id}:approve`}
                        onClick={() => ejecutarAccionVideo(v.id, 'approve')}
                      >{" "}{tl("Aprobar")}{" "}</Button>
                    )}
                    {!isRetired && (
                      <Button
                        variant="danger"
                        size="sm"
                        icon={XCircle}
                        disabled={procesandoId === `${v.id}:retire`}
                        onClick={() => ejecutarAccionVideo(v.id, 'retire')}
                      >
                        {tl('Retirar')}
                      </Button>
                    )}
                    {v.canonical_url && (
                      <a
                        href={v.canonical_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-[#F27B91] hover:underline"
                      >
                        <span>{tl('Ver')}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================
   2. CORRECCIONES, DUPLICADOS Y COLA DE REVISIÓN PET-FRIENDLY
   ============================================================ */
export function PanelCorreccionesYCola() {
  const { tl } = useIdioma();
  const [correcciones, setCorrecciones] = useState([]);
  const [duplicados, setDuplicados] = useState([]);
  const [colaPet, setColaPet] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(null);
  const [duplicadoEnRevision, setDuplicadoEnRevision] = useState(null);
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const [corr, dup, queue] = await Promise.all([
        api.get('/admin/corrections', { silent: true }).catch(() => []),
        api.get('/admin/duplicates', { silent: true }).catch(() => []),
        api.get('/admin/pet-automation/review-queue?limit=30', { silent: true }).catch(() => ({ events: [] }))
      ]);
      setCorrecciones(Array.isArray(corr) ? corr : []);
      setDuplicados(Array.isArray(dup) ? dup : dup?.candidates || []);
      setColaPet(Array.isArray(queue) ? queue : queue?.events || queue?.queue || []);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const decidirCorreccion = async (id, decision) => {
    setProcesando(`corr:${id}`);
    try {
      await api.post(`/admin/corrections/${encodeURIComponent(id)}/decision`, { decision });
      setMensaje({
        tipo: 'ok',
        texto: decision === 'approved' ? tl('Corrección aprobada correctamente.') : tl('Corrección rechazada correctamente.')
      });
      await cargar();
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err?.message || tl('Error al procesar corrección.') });
    } finally {
      setProcesando(null);
    }
  };

  const fusionarDuplicado = async (primaryId, duplicateId) => {
    setProcesando(`dup:${primaryId}:${duplicateId}`);
    try {
      await api.post('/admin/merge-duplicates', { primary_id: primaryId, duplicate_id: duplicateId });
      setMensaje({ tipo: 'ok', texto: tl('Locales duplicados fusionados.') });
      await cargar();
      return true;
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err?.message || tl('Error al fusionar duplicados.') });
      return false;
    } finally {
      setProcesando(null);
    }
  };

  const ejecutarDeteccionPet = async () => {
    setProcesando('detect-hints');
    try {
      const res = await api.post('/admin/pet-automation/detect-hints', { limit: 20, expiring_within_days: 14 });
      setMensaje({
        tipo: 'ok',
        texto: `${tl('Escaneo completado')}: ${res?.scanned ?? res?.processed ?? 0} ${tl('locales revisados.')}`
      });
      await cargar();
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err?.message || tl('Error ejecutando detección de políticas pet.') });
    } finally {
      setProcesando(null);
    }
  };

  const confirmarPoliticaDesdeCola = async (item) => {
    setProcesando(`queue:${item.id}`);
    try {
      if (item.place_id) {
        await api.post(`/admin/places/${encodeURIComponent(item.place_id)}/pet-confirm`, {});
      }
      if (item.id) {
        await api.post(`/admin/pet-automation/events/${encodeURIComponent(item.id)}/acknowledge`, {}).catch(() => {});
      }
      setMensaje({ tipo: 'ok', texto: tl('Política pet-friendly confirmada y evento atendido.') });
      await cargar();
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err?.message || tl('Error al confirmar desde la cola.') });
    } finally {
      setProcesando(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-serif font-bold text-2xl text-[#111827] dark:text-white">
            {tl('Correcciones, Duplicados & Cola Pet-Friendly')}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {tl('Revisa reportes ciudadanos, fusiona comercios duplicados y atiende la cola automática de políticas pet-friendly.')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" size="sm" icon={Sparkles} onClick={ejecutarDeteccionPet} disabled={procesando === 'detect-hints'}>
            {procesando === 'detect-hints' ? tl('Escaneando...') : tl('Escanear políticas Pet')}
          </Button>
          <Button variant="secondary" size="sm" icon={RefreshCw} onClick={cargar} disabled={cargando}>{" "}{tl("Actualizar")}{" "}</Button>
        </div>
      </div>

      {mensaje.texto && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
            mensaje.tipo === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
          }`}
        >
          {mensaje.tipo === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{mensaje.texto}</span>
        </div>
      )}

      {/* A. Bandeja de Correcciones de Comercios */}
      <div className="space-y-3">
        <h3 className="font-serif font-bold text-lg flex items-center gap-2">
          <span>{tl('Bandeja de Correcciones de Comercios')}</span>
          <Badge variant="info">{correcciones.length}</Badge>
        </h3>
        {correcciones.length === 0 ? (
          <Card className="p-5 text-xs opacity-70">{tl('No hay correcciones de comercios pendientes o registradas.')}</Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {correcciones.map((c) => {
              let datos = c.proposed_data;
              if (typeof datos === 'string') {
                try { datos = JSON.parse(datos); } catch {}
              }
              return (
                <Card key={c.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-sm truncate">{c.place_name || datos?.place_name || c.place_id}</p>
                      <p className="text-[11px] opacity-65">{tl('Por')}: {c.submitted_by || tl('usuario')} · {c.created_at ? new Date(c.created_at).toLocaleString() : ''}</p>
                    </div>
                    <Badge variant={c.status === 'approved' ? 'success' : c.status === 'rejected' ? 'danger' : 'warning'}>
                      {tl(c.status || 'pending')}
                    </Badge>
                  </div>
                  <p className="text-xs opacity-85 bg-current/[0.04] p-2.5 rounded-xl break-words">
                    {datos?.note || (typeof datos === 'object' ? JSON.stringify(datos) : String(datos || ''))}
                  </p>
                  {(!c.status || c.status === 'pending') && (
                    <div className="flex items-center gap-2 pt-1">
                      <Button
                        variant="primary"
                        size="sm"
                        icon={Check}
                        disabled={procesando === `corr:${c.id}`}
                        onClick={() => decidirCorreccion(c.id, 'approved')}
                      >{" "}{tl("Aprobar")}{" "}</Button>
                      <Button
                        variant="danger"
                        size="sm"
                        icon={XCircle}
                        disabled={procesando === `corr:${c.id}`}
                        onClick={() => decidirCorreccion(c.id, 'rejected')}
                      >{" "}{tl("Rechazar")}{" "}</Button>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* B. Cola de Revisión Automática Pet-Friendly */}
      <div className="space-y-3">
        <h3 className="font-serif font-bold text-lg flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[#F27B91]" />
          <span>{tl('Cola de Revisión Automática Pet-Friendly')}</span>
          <Badge variant="warning">{colaPet.length}</Badge>
        </h3>
        {colaPet.length === 0 ? (
          <Card className="p-5 text-xs opacity-70">{tl('La cola de revisión automática está al día.')}</Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {colaPet.map((item, idx) => (
              <Card key={item.id || idx} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-sm truncate">{item.place_name || item.place_id}</p>
                    <p className="text-[11px] opacity-65 font-mono">{item.event_type || item.reason || 'REVIEW_REQUIRED'}</p>
                  </div>
                  <Badge variant="warning">{tl(item.status || 'pending')}</Badge>
                </div>
                {item.details && <p className="text-xs opacity-80">{typeof item.details === 'string' ? item.details : JSON.stringify(item.details)}</p>}
                <div className="pt-1">
                  <Button
                    variant="primary"
                    size="sm"
                    icon={CheckCircle2}
                    disabled={procesando === `queue:${item.id}`}
                    onClick={() => confirmarPoliticaDesdeCola(item)}
                  >
                    {tl('Confirmar vigencia (180 días)')}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* C. Candidatos Duplicados */}
      <div className="space-y-3">
        <h3 className="font-serif font-bold text-lg flex items-center gap-2">
          <GitMerge className="w-5 h-5 text-[#F27B91]" />
          <span>{tl('Comercios Posiblemente Duplicados')}</span>
          <Badge variant="info">{duplicados.length}</Badge>
        </h3>
        {duplicados.length === 0 ? (
          <Card className="p-5 text-xs opacity-70">{tl('No se detectaron locales duplicados en el catálogo.')}</Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {duplicados.map((d, idx) => {
              const p1 = d.primary || {};
              const p2 = d.duplicate || {};
              const primaryId = d.primary_id || d.id1 || p1.id;
              const duplicateId = d.duplicate_id || d.id2 || p2.id;
              const simPct = typeof d.similarity === 'number' ? Math.round(d.similarity * 100) : null;
              return (
                <Card key={`${primaryId}-${duplicateId}-${idx}`} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-bold leading-snug">
                      {d.primary_name || p1.name || primaryId} ↔ {d.duplicate_name || p2.name || duplicateId}
                    </p>
                    {simPct !== null && (
                      <Badge variant={simPct >= 90 ? 'danger' : 'warning'}>{simPct}% {tl('similar')}</Badge>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] opacity-80">
                    <div className="p-2 rounded-lg bg-current/[0.04]">
                      <span className="font-bold block truncate">{p1.name || primaryId}</span>
                      <span className="opacity-75 block truncate">{p1.zone || p1.address || tl('Sin dirección')}</span>
                      <span className="font-mono text-[10px] opacity-60 block truncate">{primaryId}</span>
                    </div>
                    <div className="p-2 rounded-lg bg-current/[0.04]">
                      <span className="font-bold block truncate">{p2.name || duplicateId}</span>
                      <span className="opacity-75 block truncate">{p2.zone || p2.address || tl('Sin dirección')}</span>
                      <span className="font-mono text-[10px] opacity-60 block truncate">{duplicateId}</span>
                    </div>
                  </div>
                  {primaryId && duplicateId && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={Eye}
                        onClick={() => setDuplicadoEnRevision({ ...d, primaryId, duplicateId, p1, p2, simPct })}
                      >
                        {tl('Ver y comparar')}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        icon={GitMerge}
                        disabled={procesando === `dup:${primaryId}:${duplicateId}`}
                        onClick={() => fusionarDuplicado(primaryId, duplicateId)}
                      >
                        {tl('Fusionar en principal')}
                      </Button>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal comparativo lado a lado de posibles duplicados */}
      {duplicadoEnRevision && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9995] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={tl('Comparar locales duplicados')}
        >
          <div className="fixed inset-0" onClick={() => setDuplicadoEnRevision(null)} aria-hidden="true" />
          <div className="relative z-10 w-full max-w-3xl max-h-[90dvh] overflow-y-auto gotox-scrollbar rounded-3xl border border-white/15 bg-[#111827] text-[#E8EDF5] p-5 sm:p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-serif text-lg sm:text-xl font-bold">{tl('Comparar posibles duplicados')}</h3>
                  {duplicadoEnRevision.simPct !== null && (
                    <Badge variant={duplicadoEnRevision.simPct >= 90 ? 'danger' : 'warning'}>
                      {duplicadoEnRevision.simPct}% {tl('similitud')}
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  {tl('Revisa dirección, coordenadas y contacto para confirmar si se trata del mismo establecimiento.')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDuplicadoEnRevision(null)}
                aria-label={tl('Cerrar comparación')}
                className="p-2 rounded-xl border border-white/15 hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { titulo: 'Local Principal (se conserva)', local: duplicadoEnRevision.p1, id: duplicadoEnRevision.primaryId, tono: 'border-emerald-500/40 bg-emerald-950/15' },
                { titulo: 'Posible Duplicado (se fusiona)', local: duplicadoEnRevision.p2, id: duplicadoEnRevision.duplicateId, tono: 'border-amber-500/40 bg-amber-950/15' }
              ].map((lado) => {
                const l = lado.local || {};
                const tieneCoords = l.lat != null && l.lng != null;
                return (
                  <div key={lado.titulo} className={`rounded-2xl border p-4 space-y-3 ${lado.tono}`}>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#F27B91] block">
                      {tl(lado.titulo)}
                    </span>
                    <div>
                      <h4 className="font-serif font-bold text-base text-white">{l.name || lado.id}</h4>
                      <p className="text-[11px] font-mono text-slate-400 break-all">ID: {lado.id}</p>
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-300">
                      <p><strong>{tl('Categoría')}:</strong> {l.category || tl('Sin categoría')}</p>
                      <p className="flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#F27B91] shrink-0 mt-0.5" />
                        <span>{l.address || l.zone || tl('Sin dirección registrada')}</span>
                      </p>
                      {l.phone && (
                        <p className="flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>{l.phone}</span>
                        </p>
                      )}
                      {l.website && (
                        <p className="flex items-center gap-1.5 break-all">
                          <Globe className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          <a href={l.website} target="_blank" rel="noopener noreferrer" className="underline hover:text-white">
                            {l.website}
                          </a>
                        </p>
                      )}
                      <p>
                        <strong>Pet-Friendly:</strong>{' '}
                        {l.pet_friendly === true || l.pet_friendly === 1 ? tl('Sí') : l.pet_friendly === false || l.pet_friendly === 0 ? tl('No') : tl('Por confirmar')}
                      </p>
                      {tieneCoords && (
                        <div className="pt-1">
                          <a
                            href={`https://www.google.com/maps?q=${l.lat},${l.lng}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#F27B91] hover:underline"
                          >
                            <span>{tl('Ver ubicación en Google Maps')} ({Number(l.lat).toFixed(4)}, {Number(l.lng).toFixed(4)})</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-white/10">
              <Button variant="secondary" size="sm" onClick={() => setDuplicadoEnRevision(null)}>
                {tl('No es duplicado / Cerrar')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                icon={ArrowLeftRight}
                disabled={Boolean(procesando)}
                onClick={async () => {
                  const merged = await fusionarDuplicado(duplicadoEnRevision.duplicateId, duplicadoEnRevision.primaryId);
                  if (merged) setDuplicadoEnRevision(null);
                }}
              >
                {tl('Conservar el 2.º y fusionar')}
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={GitMerge}
                disabled={Boolean(procesando)}
                onClick={async () => {
                  const merged = await fusionarDuplicado(duplicadoEnRevision.primaryId, duplicadoEnRevision.duplicateId);
                  if (merged) setDuplicadoEnRevision(null);
                }}
              >
                {tl('Conservar el 1.º y fusionar')}
              </Button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

/* ============================================================
   3. GESTIÓN DE EVENTOS URBANOS (REPROGRAMACIÓN / PLAN B)
   ============================================================ */
export function PanelEventosAdmin() {
  const { tl } = useIdioma();
  const [eventos, setEventos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [procesandoId, setProcesandoId] = useState(null);
  const [errorCarga, setErrorCarga] = useState('');
  const [reprogramandoId, setReprogramandoId] = useState('');
  const [horarioNuevo, setHorarioNuevo] = useState({ start_time: '', end_time: '' });
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });

  const cargarEventos = useCallback(async () => {
    setCargando(true);
    setErrorCarga('');
    try {
      const lista = await api.get('/events?limit=50', { silent: true });
      setEventos(Array.isArray(lista) ? lista : []);
    } catch (err) {
      setEventos([]);
      setErrorCarga(err?.message || tl('No se pudieron cargar los eventos.'));
    } finally {
      setCargando(false);
    }
  }, [tl]);

  useEffect(() => {
    cargarEventos();
  }, [cargarEventos]);

  const cambiarEstadoEvento = async (id, status, schedule = null) => {
    setProcesandoId(`${id}:${status}`);
    setMensaje({ tipo: '', texto: '' });
    try {
      await api.patch(`/admin/events/${encodeURIComponent(id)}`, {
        status,
        ...(schedule || {}),
      });
      setMensaje({
        tipo: 'ok',
        texto:
          status === 'cancelled'
            ? tl('Evento cancelado. Los planes grupales afectados recibirán propuesta automática de Plan B.')
            : status === 'rescheduled'
              ? tl('Evento reprogramado con el nuevo horario.')
            : `${tl('Estado del evento actualizado a')} "${status}".`
      });
      setReprogramandoId('');
      await cargarEventos();
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err?.message || tl('No se pudo actualizar el evento.') });
    } finally {
      setProcesandoId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-serif font-bold text-2xl text-[#111827] dark:text-white">{" "}{tl("Gestión de Eventos Urbanos")}{" "}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {tl('Publica, reprograma o cancela eventos del GAM. Cancelar un evento activa propuestas automáticas de Plan B.')}
          </p>
        </div>
        <Button variant="secondary" size="sm" icon={RefreshCw} onClick={cargarEventos} disabled={cargando}>{" "}{tl("Actualizar")}{" "}</Button>
      </div>

      {mensaje.texto && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
            mensaje.tipo === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
          }`}
        >
          {mensaje.tipo === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{mensaje.texto}</span>
        </div>
      )}

      {cargando ? (
        <Card className="p-6 text-center text-xs opacity-70">{tl("Cargando eventos urbanos...")}</Card>
      ) : errorCarga ? (
        <Card role="alert" className="p-6 text-center text-xs text-rose-500">{errorCarga}</Card>
      ) : eventos.length === 0 ? (
        <Card className="p-6 text-center text-xs opacity-70">{tl("No hay eventos registrados en el catálogo.")}</Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {eventos.map((ev) => {
            const st = String(ev.status || 'published').toLowerCase();
            return (
              <Card key={ev.id} className="p-4 space-y-3 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-sm leading-snug">{ev.title || ev.name || ev.id}</h3>
                    <Badge variant={st === 'published' ? 'success' : st === 'cancelled' ? 'danger' : 'warning'}>
                      {st === 'published' ? tl('Publicado') : st === 'cancelled' ? tl('Cancelado') : tl('Reprogramado')}
                    </Badge>
                  </div>
                  <p className="text-[11px] opacity-70 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#F27B91]" />
                    <span>{ev.start_time ? new Date(ev.start_time).toLocaleString() : tl('Horario por confirmar')}</span>
                  </p>
                  {ev.category && <p className="text-[11px] opacity-65">{tl('Categoría')}: {ev.category}</p>}
                </div>

                {reprogramandoId === ev.id && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-current/10 p-3">
                    <label className="space-y-1 text-xs">
                      <span className="block font-semibold">{tl("Nuevo inicio")}</span>
                      <input
                        type="datetime-local"
                        value={horarioNuevo.start_time}
                        onChange={(event) => setHorarioNuevo((current) => ({ ...current, start_time: event.target.value }))}
                        className="w-full rounded-lg border border-current/15 bg-transparent px-2 py-2"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="block font-semibold">{tl("Nuevo fin")}</span>
                      <input
                        type="datetime-local"
                        value={horarioNuevo.end_time}
                        onChange={(event) => setHorarioNuevo((current) => ({ ...current, end_time: event.target.value }))}
                        className="w-full rounded-lg border border-current/15 bg-transparent px-2 py-2"
                      />
                    </label>
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={!horarioNuevo.start_time || !horarioNuevo.end_time || new Date(horarioNuevo.end_time) <= new Date(horarioNuevo.start_time) || Boolean(procesandoId)}
                      onClick={() => cambiarEstadoEvento(ev.id, 'rescheduled', {
                        start_time: new Date(horarioNuevo.start_time).toISOString(),
                        end_time: new Date(horarioNuevo.end_time).toISOString(),
                      })}
                    >{" "}{tl("Guardar nuevo horario")}{" "}</Button>
                    <Button variant="secondary" size="sm" onClick={() => setReprogramandoId('')}>{" "}{tl("Cancelar")}{" "}</Button>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-current/10">
                  {st !== 'published' && (
                    <Button
                      variant="primary"
                      size="sm"
                      icon={Check}
                      disabled={procesandoId === `${ev.id}:published`}
                      onClick={() => cambiarEstadoEvento(ev.id, 'published')}
                    >{" "}{tl("Publicar")}{" "}</Button>
                  )}
                  {st !== 'cancelled' && (
                    <Button
                      variant="outline"
                      size="sm"
                      icon={Clock}
                      disabled={Boolean(procesandoId)}
                      onClick={() => {
                        setReprogramandoId(ev.id);
                        const toLocalInput = (value) => {
                          const date = new Date(value);
                          return Number.isNaN(date.getTime()) ? '' : new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
                        };
                        setHorarioNuevo({ start_time: toLocalInput(ev.start_time), end_time: toLocalInput(ev.end_time) });
                      }}
                    >{" "}{tl("Reprogramar")}{" "}</Button>
                  )}
                  {st !== 'cancelled' && (
                    <Button
                      variant="danger"
                      size="sm"
                      icon={XCircle}
                      disabled={procesandoId === `${ev.id}:cancelled`}
                      onClick={() => cambiarEstadoEvento(ev.id, 'cancelled')}
                    >{" "}{tl("Cancelar (Plan B)")}{" "}</Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
