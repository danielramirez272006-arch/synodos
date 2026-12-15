import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { LayoutPanel } from '../layouts/LayoutPanel';
import { PageWrapper } from '../components/PageWrapper';
import { UNIDADES_FLOTA } from '../data/flota';
import { ConsolaIA } from '../components/ConsolaIA';
import { GraficoBarrasTelemetria } from '../components/GraficoBarrasTelemetria';
import { AdminGobernanzaIA } from '../components/AdminGobernanzaIA';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Tabla, Tr, Td } from '../components/ui/Tabla';
import { ModeracionFotosPanel } from '../features/admin/ModeracionFotosPanel';
import { ModeracionReportesPanel } from '../features/admin/ModeracionReportesPanel';
import { ModalPoliticaPetAdmin } from '../features/admin/ModalPoliticaPetAdmin';
import {
  PanelVideosAdmin,
  PanelCorreccionesYCola,
  PanelEventosAdmin
} from '../features/admin/AdminOperacionesExtra';
import { AnimacionCierreSesion } from '../components/AnimacionCierreSesion';
import { ModalConfirmarCierre } from '../components/ModalConfirmarCierre';
import { useTelemetria } from '../hooks/useTelemetria';
import { useSesion } from '../hooks/useSesion';
import { useTema } from '../context/TemaContext';
import { useIdioma } from '../context/IdiomaContext';
import { api } from '../shared/services/api-client';
import {
  Activity,
  Building2,
  Ambulance,
  Sliders,
  Search,
  ArrowUpDown,
  ShieldCheck,
  ShieldAlert,
  Thermometer,
  Volume2,
  Users,
  CheckCircle2,
  AlertTriangle,
  Download,
  Battery,
  PhoneCall,
  Save,
  LogOut,
  UserCheck,
  Clock,
  Lock,
  Filter,
  Check,
  XCircle,
  FileText,
  Radio,
  Sparkles,
  Camera,
  RefreshCw,
  Bot,
  Bell,
  Play,
  Video,
  GitMerge,
  Calendar,
  Plus,
  History
} from 'lucide-react';

const INCIDENT_STATUS_LABELS = {
  pending: 'Pendiente',
  investigating: 'En investigación',
  resolved: 'Resuelta'
};
const INCIDENT_SEVERITY_LABELS = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
  critical: 'Crítica'
};
export function Panel() {
  const navigate = useNavigate();
  const { esClaro, esMorado, esOscuro } = useTema();
  const { t, tl } = useIdioma();
  const [tabActiva, setTabActiva] = useState('vitals');
  const [modoGraficoTelemetria, setModoGraficoTelemetria] = useState('general');
  const [platformOverview, setPlatformOverview] = useState(null);
  const [modalConfirmacionAbierto, setModalConfirmacionAbierto] = useState(false);
  const [animandoSalida, setAnimandoSalida] = useState(false);
  const telemetria = useTelemetria();
  const { ajustes, actualizarAjustes, usuario, cerrarSesion, isLoggedIn, esAdmin } = useSesion();

  // Estados interactivos administrativos
  const [locales, setLocales] = useState([]);
  const [cargandoLocales, setCargandoLocales] = useState(true);
  const [errorLocales, setErrorLocales] = useState('');
  const [estadoLocalActualizando, setEstadoLocalActualizando] = useState('');
  const [mensajeLocales, setMensajeLocales] = useState('');
  const [localEditandoPolitica, setLocalEditandoPolitica] = useState(null);
  const [localEditandoTelemetria, setLocalEditandoTelemetria] = useState(null);
  const [telemetriaForm, setTelemetriaForm] = useState({
    aforo_actual: '0',
    aforo_maximo: '12',
    ruido_db: '52',
    sensor_label: 'Estación Local'
  });
  const [guardandoTelemetria, setGuardandoTelemetria] = useState(false);
  const [usuarios, setUsuarios] = useState([]);
  const [cargandoUsuarios, setCargandoUsuarios] = useState(true);
  const [errorUsuarios, setErrorUsuarios] = useState('');
  const [incidencias, setIncidencias] = useState([]);
  const [incidenciasCargando, setIncidenciasCargando] = useState(false);
  const [incidenciasError, setIncidenciasError] = useState('');
  const [incidenciasMensaje, setIncidenciasMensaje] = useState('');
  const [incidenciaCreando, setIncidenciaCreando] = useState(false);
  const [incidenciaGuardando, setIncidenciaGuardando] = useState('');
  const [incidenciaFormAbierto, setIncidenciaFormAbierto] = useState(false);
  const [incidenciaForm, setIncidenciaForm] = useState({ type: '', place_name: '', zone: '', severity: 'medium', description: '' });
  const [filtroIncidenciaEstado, setFiltroIncidenciaEstado] = useState('');
  const [filtroIncidenciaSeveridad, setFiltroIncidenciaSeveridad] = useState('');
  const [filtroIncidenciaZona, setFiltroIncidenciaZona] = useState('');
  const [busquedaIncidencia, setBusquedaIncidencia] = useState('');
  const [incidenciaHistorial, setIncidenciaHistorial] = useState({});
  const [historialAbiertoId, setHistorialAbiertoId] = useState('');
  const [auditoria, setAuditoria] = useState([]);
  const [flotaUnidades, setFlotaUnidades] = useState([]);
  const [flotaConectada, setFlotaConectada] = useState(false);
  const [despachandoUnidadId, setDespachandoUnidadId] = useState('');
  const [mensajeFlota, setMensajeFlota] = useState('');
  const [errorFlota, setErrorFlota] = useState('');

  // Filtros y paginación de locales
  const LOCALES_POR_PAGINA = 10;
  const [busquedaLocal, setBusquedaLocal] = useState('');
  const [filtroEstadoLocal, setFiltroEstadoLocal] = useState('todos');
  const [ordenCampo, setOrdenCampo] = useState('nombre');
  const [ordenAsc, setOrdenAsc] = useState(true);
  const [paginaLocales, setPaginaLocales] = useState(1);

  // Estado para ajustes
  const [ajustesLocales, setAjustesLocales] = useState(ajustes);
  const [guardadoAjustes, setGuardadoAjustes] = useState(false);

  // Estados reales de auditoría, seguridad (malandros), agentes autónomos y cola de notificaciones
  const [auditoriaBackend, setAuditoriaBackend] = useState([]);
  const [incidentesSeguridad, setIncidentesSeguridad] = useState([]);
  const [malandrosDetectados, setMalandrosDetectados] = useState([]);
  const [resumenSeguridad, setResumenSeguridad] = useState({
    total_incidents: 0,
    unique_offenders: 0,
    pending_incidents: 0,
    critical_incidents: 0
  });
  const [busquedaMalandro, setBusquedaMalandro] = useState('');
  const [actualizandoIncidenteId, setActualizandoIncidenteId] = useState('');
  const [cargandoAuditoria, setCargandoAuditoria] = useState(false);
  const [errorAuditoria, setErrorAuditoria] = useState('');
  const AUDITORIA_POR_PAGINA = 10;
  const [paginaAuditoria, setPaginaAuditoria] = useState(1);

  const [agentesEstado, setAgentesEstado] = useState(null);
  const [cargandoAgentes, setCargandoAgentes] = useState(false);
  const [errorAgentes, setErrorAgentes] = useState('');
  const [ejecutandoJob, setEjecutandoJob] = useState('');
  const [ultimoResultadoJob, setUltimoResultadoJob] = useState(null);

  const [notificacionesData, setNotificacionesData] = useState(null);
  const [cargandoNotificaciones, setCargandoNotificaciones] = useState(false);
  const [errorNotificaciones, setErrorNotificaciones] = useState('');
  const [reintentandoNotifId, setReintentandoNotifId] = useState('');
  const [ultimoResultadoRetry, setUltimoResultadoRetry] = useState(null);

  // Protección estricta: solo cuentas exclusivas con role === 'admin'
  React.useEffect(() => {
    if (!isLoggedIn) {
      navigate('/acceso', { replace: true });
    } else if (!esAdmin) {
      navigate('/usuario?tab=cuenta', { replace: true, state: { accesoDenegadoAdmin: true } });
    }
  }, [isLoggedIn, esAdmin, navigate]);

  // Cargar usuarios reales del backend si la sesión es administrativa
  React.useEffect(() => {
    if (!esAdmin) return undefined;
    let activo = true;
    setCargandoUsuarios(true);
    setErrorUsuarios('');
    api.get('/admin/users')
      .then((resp) => {
        const list = Array.isArray(resp) ? resp : Array.isArray(resp?.users) ? resp.users : [];
        const mapRolLabel = (role) => {
          if (role === 'admin') return 'Administrador General';
          if (role === 'organizer') return 'Organizador';
          if (role === 'merchant' || role === 'business_owner') return 'Comercio Aliado';
          return 'Usuario Synodos';
        };
        if (!activo) return;
        const activos = list.filter((u) => {
          const em = String(u.email || '').toLowerCase();
          const nm = String(u.name || '').toLowerCase();
          return !em.startsWith('deleted_') && !em.includes('@anonymized.') && !nm.startsWith('usuario eliminado');
        });
        setUsuarios(activos.map((u) => ({
          id: u.id,
          nombre: u.name,
          email: u.email,
          rolRaw: u.role,
          rol: mapRolLabel(u.role),
          estado: u.suspended ? 'Suspendido' : u.role === 'guest' ? 'Eliminado' : 'Activo',
          sesion: u.id === usuario?.id ? 'En línea' : 'Registrado'
        })));
      })
      .catch((err) => {
        if (!activo) return;
        setUsuarios([]);
        setErrorUsuarios(err?.message || tl('No se pudo cargar la lista de usuarios.'));
      })
      .finally(() => {
        if (activo) setCargandoUsuarios(false);
      });
    return () => { activo = false; };
  }, [esAdmin, usuario?.id]);

  const cargarFlota = useCallback(async (mostrarAviso = false) => {
    if (!esAdmin) return;
    setErrorFlota('');
    try {
      const resp = await api.get('/admin/fleet');
      const list = Array.isArray(resp?.units) ? resp.units : Array.isArray(resp) ? resp : [];
      setFlotaUnidades(list);
      setFlotaConectada(true);
      if (mostrarAviso) {
        setMensajeFlota(tl('Flota conectada en vivo con el servidor.'));
        setTimeout(() => setMensajeFlota(''), 3500);
      }
    } catch {
      setFlotaUnidades(UNIDADES_FLOTA);
      setFlotaConectada(false);
    }
  }, [esAdmin]);

  React.useEffect(() => {
    cargarFlota(true);
  }, [cargarFlota]);

  const toggleDespachoUnidad = async (unidad) => {
    if (!flotaConectada || !unidad?.id) return;
    setDespachandoUnidadId(unidad.id);
    setMensajeFlota('');
    setErrorFlota('');
    const action = unidad.estado === 'Despachada' ? 'release' : 'dispatch';
    try {
      const resp = await api.patch(`/admin/fleet/${encodeURIComponent(unidad.id)}/dispatch`, { action });
      const updated = resp?.unit;
      if (updated) {
        setFlotaUnidades((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      }
      const msg = action === 'dispatch'
        ? `${unidad.nombre}: ${tl('despachada en vivo.')}`
        : `${unidad.nombre}: ${tl('marcada como Disponible.')}`;
      setMensajeFlota(msg);
      registrarAuditoria(action === 'dispatch' ? 'FLEET_DISPATCH' : 'FLEET_RELEASE', unidad.id);
    } catch (err) {
      setErrorFlota(err?.message || tl('No se pudo actualizar el estado de la unidad.'));
    } finally {
      setDespachandoUnidadId('');
    }
  };
  React.useEffect(() => {
    if (!esAdmin) return undefined;
    let activo = true;
    setCargandoLocales(true);
    setErrorLocales('');
    api.get('/admin/places?limit=500')
      .then((places) => {
        if (!activo) return;
        const list = Array.isArray(places) ? places : Array.isArray(places?.items) ? places.items : [];
        const statusLabels = {
          optimal: 'Óptimo',
          moderate: 'Moderado',
          capacity_alert: 'Alerta Aforo',
          noise_alert: 'Ruido Elevado',
        };
        setLocales(list.map((place) => {
          const backendStatus = place.attributes_metadata?.operational_status?.status || null;
          const tel = place.attributes_metadata?.telemetry || null;
          return {
            id: place.id,
            nombre: place.name || tl('Lugar sin nombre'),
            categoria: place.category || tl('Sin categoría'),
            zona: place.district || place.canton || place.address || tl('Sin zona registrada'),
            estado: statusLabels[backendStatus] || 'Sin revisar',
            aforoActual: Number.isFinite(Number(tel?.aforo_actual)) ? Number(tel.aforo_actual) : null,
            aforoMaximo: Number.isFinite(Number(tel?.aforo_maximo)) ? Number(tel.aforo_maximo) : null,
            ruidoDb: Number.isFinite(Number(tel?.ruido_db)) ? Number(tel.ruido_db) : null,
            sensorLabel: tel?.sensor_label || '',
            telemetriaActualizada: tel?.updated_at || null,
          };
        }));
      })
      .catch((err) => {
        if (activo) {
          setLocales([]);
          setErrorLocales(err?.message || tl('No se pudo cargar el catálogo de locales.'));
        }
      })
      .finally(() => { if (activo) setCargandoLocales(false); });
    return () => { activo = false; };
  }, [esAdmin]);

  React.useEffect(() => {
    if (!esAdmin) return undefined;
    let activo = true;
    api.get('/admin/platform-overview')
      .then((data) => {
        if (activo && data) setPlatformOverview(data);
      })
      .catch(() => {});
    return () => { activo = false; };
  }, [esAdmin]);

  const cargarAuditoria = useCallback(async () => {
    if (!esAdmin) return;
    setCargandoAuditoria(true);
    setErrorAuditoria('');
    try {
      const [logs, secData] = await Promise.all([
        api.get('/admin/audit-logs'),
        api.get('/admin/security-incidents?limit=150').catch(() => null)
      ]);
      setAuditoriaBackend(Array.isArray(logs) ? logs : []);
      if (secData) {
        setIncidentesSeguridad(Array.isArray(secData.incidents) ? secData.incidents : []);
        setMalandrosDetectados(Array.isArray(secData.offenders) ? secData.offenders : []);
        setResumenSeguridad(
          secData.summary || {
            total_incidents: 0,
            unique_offenders: 0,
            pending_incidents: 0,
            critical_incidents: 0
          }
        );
      }
    } catch (err) {
      setErrorAuditoria(err?.message || tl('No se pudieron cargar los registros de /api/admin/audit-logs.'));
    } finally {
      setCargandoAuditoria(false);
    }
  }, [esAdmin, tl]);

  const actualizarEstadoIncidente = async (incidentId, nuevoEstado) => {
    setActualizandoIncidenteId(incidentId);
    try {
      await api.patch(`/admin/security-incidents/${encodeURIComponent(incidentId)}`, {
        status: nuevoEstado
      });
      await cargarAuditoria();
    } catch (err) {
      setErrorAuditoria(err?.message || tl('No se pudo actualizar el estado del incidente.'));
    } finally {
      setActualizandoIncidenteId('');
    }
  };

  const cargarAgentes = useCallback(async () => {
    if (!esAdmin) return;
    setCargandoAgentes(true);
    setErrorAgentes('');
    try {
      const data = await api.get('/admin/agents/status');
      setAgentesEstado(data);
    } catch (err) {
      setErrorAgentes(err?.message || tl('No se pudo cargar /api/admin/agents/status.'));
    } finally {
      setCargandoAgentes(false);
    }
  }, [esAdmin, tl]);

  const cargarNotificaciones = useCallback(async () => {
    if (!esAdmin) return;
    setCargandoNotificaciones(true);
    setErrorNotificaciones('');
    try {
      const data = await api.get('/admin/notifications');
      setNotificacionesData(data);
    } catch (err) {
      setErrorNotificaciones(err?.message || tl('No se pudo cargar /api/admin/notifications.'));
    } finally {
      setCargandoNotificaciones(false);
    }
  }, [esAdmin, tl]);

  const cargarIncidencias = useCallback(async () => {
    if (!esAdmin) return;
    setIncidenciasCargando(true);
    setIncidenciasError('');
    try {
      const result = await api.get('/admin/incidents?limit=200');
      setIncidencias(Array.isArray(result) ? result : Array.isArray(result?.incidents) ? result.incidents : []);
    } catch (err) {
      setIncidenciasError(err?.message || tl('No se pudieron cargar las incidencias.'));
    } finally {
      setIncidenciasCargando(false);
    }
  }, [esAdmin, tl]);

  const crearIncidencia = async (event) => {
    event.preventDefault();
    setIncidenciaCreando(true);
    setIncidenciasError('');
    setIncidenciasMensaje('');
    try {
      await api.post('/admin/incidents', incidenciaForm);
      setIncidenciaForm({ type: '', place_name: '', zone: '', severity: 'medium', description: '' });
      setIncidenciaFormAbierto(false);
      setIncidenciasMensaje(tl('Incidencia registrada.'));
      await cargarIncidencias();
    } catch (err) {
      setIncidenciasError(err?.message || tl('No se pudo registrar la incidencia.'));
    } finally {
      setIncidenciaCreando(false);
    }
  };

  const cambiarEstadoIncidencia = async (incidentId, status) => {
    setIncidenciaGuardando(incidentId);
    setIncidenciasError('');
    try {
      await api.patch(`/admin/incidents/${encodeURIComponent(incidentId)}/status`, { status });
      await cargarIncidencias();
      setIncidenciasMensaje(tl('Estado actualizado y agregado al historial.'));
    } catch (err) {
      setIncidenciasError(err?.message || tl('No se pudo actualizar la incidencia.'));
    } finally {
      setIncidenciaGuardando('');
    }
  };

  const alternarHistorialIncidencia = async (incidentId) => {
    if (historialAbiertoId === incidentId) {
      setHistorialAbiertoId('');
      return;
    }
    setHistorialAbiertoId(incidentId);
    if (incidenciaHistorial[incidentId]) return;
    try {
      const rows = await api.get(`/admin/incidents/${encodeURIComponent(incidentId)}/history`);
      setIncidenciaHistorial((prev) => ({ ...prev, [incidentId]: Array.isArray(rows) ? rows : [] }));
    } catch (err) {
      setIncidenciasError(err?.message || tl('No se pudo cargar el historial de la incidencia.'));
    }
  };

  const zonasIncidencias = useMemo(
    () => [...new Set(incidencias.map((item) => item.zone).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [incidencias]
  );
  const incidenciasFiltradas = useMemo(() => {
    const term = busquedaIncidencia.trim().toLocaleLowerCase();
    return incidencias.filter((item) => {
      if (filtroIncidenciaEstado && item.status !== filtroIncidenciaEstado) return false;
      if (filtroIncidenciaSeveridad && item.severity !== filtroIncidenciaSeveridad) return false;
      if (filtroIncidenciaZona && item.zone !== filtroIncidenciaZona) return false;
      if (term && ![item.type, item.place_name, item.zone, item.description].some((value) => String(value || '').toLocaleLowerCase().includes(term))) return false;
      return true;
    });
  }, [incidencias, filtroIncidenciaEstado, filtroIncidenciaSeveridad, filtroIncidenciaZona, busquedaIncidencia]);

  useEffect(() => {
    if (esAdmin) cargarIncidencias();
  }, [esAdmin, cargarIncidencias]);

  useEffect(() => {
    if (!esAdmin) return;
    if (tabActiva === 'auditoria') {
      cargarAuditoria();
    } else if (tabActiva === 'operaciones') {
      cargarAgentes();
      cargarNotificaciones();
    }
  }, [esAdmin, tabActiva, cargarAuditoria, cargarAgentes, cargarNotificaciones, cargarIncidencias]);

  const ejecutarJobAgente = async (jobName) => {
    setEjecutandoJob(jobName);
    setErrorAgentes('');
    setUltimoResultadoJob(null);
    try {
      const res = await api.post(`/admin/agents/${encodeURIComponent(jobName)}/run`, {});
      setUltimoResultadoJob(res);
      await cargarAgentes();
    } catch (err) {
      setErrorAgentes(err?.message || `${tl('Error al ejecutar el job')} ${jobName}.`);
    } finally {
      setEjecutandoJob('');
    }
  };

  const reintentarNotificacion = async (id) => {
    setReintentandoNotifId(id);
    setErrorNotificaciones('');
    setUltimoResultadoRetry(null);
    try {
      const res = await api.post(`/admin/notifications/${encodeURIComponent(id)}/retry`, {});
      setUltimoResultadoRetry({ id, res });
      await cargarNotificaciones();
    } catch (err) {
      setErrorNotificaciones(err?.message || `${tl('No se pudo reintentar la notificación')} ${id}.`);
    } finally {
      setReintentandoNotifId('');
    }
  };

  const handleSolicitarCierre = () => setModalConfirmacionAbierto(true);
  const handleConfirmarSalida = () => {
    setModalConfirmacionAbierto(false);
    setAnimandoSalida(true);
  };
  const handleCompletarSalida = () => {
    cerrarSesion();
    setAnimandoSalida(false);
    navigate('/acceso');
  };

  const tabsConfig = [
    { id: 'vitals', label: t('panel.vitals'), icon: Activity, badge: t('panelExt.enVivo') },
    { id: 'locales', label: t('panel.locales'), icon: Building2, badge: `${locales.length}` },
    { id: 'fotos', label: t('panel.fotos'), icon: Camera, badge: t('panelExt.moderacionBadge') },
    { id: 'reportes', label: tl('Reportes'), icon: FileText },
    { id: 'videos', label: tl('Videos Vet IA'), icon: Video, badge: tl('YT + IA') },
    { id: 'correcciones', label: tl('Correcciones & Cola'), icon: GitMerge, badge: tl('Revisión') },
    { id: 'eventos', label: tl('Eventos Urbanos'), icon: Calendar, badge: tl('Plan B') },
    { id: 'usuarios', label: t('panel.usuarios'), icon: Users, badge: `${usuarios.length}` },
    { id: 'incidencias', label: t('panel.incidencias'), icon: AlertTriangle, badge: `${incidencias.filter((i) => i.status !== 'resolved').length}` },
    { id: 'auditoria', label: t('panel.auditoria'), icon: ShieldCheck, badge: auditoriaBackend.length ? `${auditoriaBackend.length}` : t('panelExt.inmutableBadge') },
    { id: 'operaciones', label: tl('Agentes & Cola'), icon: Bot, badge: agentesEstado?.jobs?.length ? `${agentesEstado.jobs.length}` : undefined },
    { id: 'flota', label: t('panel.flota'), icon: Ambulance, badge: t('panelExt.unidadesBadge') },
    { id: 'ajustes', label: t('panel.ajustes'), icon: Sliders }
  ];

  const registrarAuditoria = (accion, entidad) => {
    const entrada = {
      id: `AUD-${Math.floor(Math.random() * 9000 + 1000)}`,
      fecha: new Date().toISOString().replace('T', ' ').substring(0, 19),
      operador: usuario?.nombre || 'Mariana Rojas',
      accion,
      entidad,
      hash: Math.random().toString(16).substring(2, 34)
    };
    setAuditoria((a) => [entrada, ...a]);
  };

  const traducirEstadoLocal = (estado) => estado === 'Sin revisar' ? tl('Sin revisar') : (t(`panelExt.estadoNombres.${estado}`) || estado);
  const varianteEstadoLocal = (estado) => estado === 'Óptimo'
    ? 'success'
    : estado === 'Alerta Aforo' || estado === 'Moderado'
      ? 'warning'
      : estado === 'Ruido Elevado'
        ? 'danger'
        : 'neutral';
  const traducirRolUsuario = (rol) => {
    if (rol === 'Administrador General') return t('panelExt.rolesLista.admin');
    if (rol === 'Usuario GoToX' || rol === 'Usuario Synodos') return t('panelExt.rolesLista.usuario');
    if (rol === 'Inspector Ambiental') return t('panelExt.rolesLista.inspector');
    if (rol === 'Coordinadora Veterinaria') return t('panelExt.rolesLista.vet');
    if (rol === 'Tutor Certificado') return t('panelExt.rolesLista.tutor');
    return rol;
  };

  // Filtrado de locales
  const localesProcesados = useMemo(() => {
    return locales.filter(l => {
      if (filtroEstadoLocal !== 'todos' && l.estado !== filtroEstadoLocal) return false;
      if (busquedaLocal.trim()) {
        const q = busquedaLocal.toLowerCase();
        return l.nombre.toLowerCase().includes(q) || l.zona.toLowerCase().includes(q) || l.categoria.toLowerCase().includes(q);
      }
      return true;
    }).sort((a, b) => {
      let valA = a[ordenCampo];
      let valB = b[ordenCampo];
      if (typeof valA === 'string') {
        return ordenAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return ordenAsc ? valA - valB : valB - valA;
    });
  }, [locales, busquedaLocal, filtroEstadoLocal, ordenCampo, ordenAsc]);

  const totalPaginasLocales = Math.max(1, Math.ceil(localesProcesados.length / LOCALES_POR_PAGINA));
  const paginaLocalesSegura = Math.min(paginaLocales, totalPaginasLocales);
  const inicioLocales = (paginaLocalesSegura - 1) * LOCALES_POR_PAGINA;
  const localesPaginados = useMemo(
    () => localesProcesados.slice(inicioLocales, inicioLocales + LOCALES_POR_PAGINA),
    [localesProcesados, inicioLocales]
  );

  const toggleOrden = (campo) => {
    if (ordenCampo === campo) {
      setOrdenAsc(!ordenAsc);
    } else {
      setOrdenCampo(campo);
      setOrdenAsc(true);
    }
  };

  const cambiarEstadoLocal = async (id, estado) => {
    setEstadoLocalActualizando(id);
    setErrorLocales('');
    setMensajeLocales('');
    try {
      const result = await api.patch(`/admin/places/${encodeURIComponent(id)}/operational-status`, { status: estado });
      const savedStatus = result?.operational_status?.status || estado;
      const labels = { optimal: 'Óptimo', moderate: 'Moderado', capacity_alert: 'Alerta Aforo', noise_alert: 'Ruido Elevado' };
      setLocales((current) => current.map((place) => place.id === id
        ? { ...place, estado: labels[savedStatus] || 'Sin revisar' }
        : place));
      setMensajeLocales(result?.audit_recorded
        ? tl('Estado operativo guardado y auditado.')
        : tl('Estado operativo guardado; el registro de auditoría no está disponible.'));
      await cargarAuditoria();
    } catch (err) {
      setErrorLocales(err?.message || tl('No se pudo guardar el estado operativo.'));
    } finally {
      setEstadoLocalActualizando('');
    }
  };

  const abrirModalTelemetria = (local) => {
    setLocalEditandoTelemetria(local);
    setTelemetriaForm({
      aforo_actual: String(local.aforoActual ?? 0),
      aforo_maximo: String(local.aforoMaximo ?? 12),
      ruido_db: String(local.ruidoDb ?? 52),
      sensor_label: local.sensorLabel || 'Estación Local',
    });
  };

  const guardarTelemetriaLocal = async (e) => {
    e.preventDefault();
    if (!localEditandoTelemetria) return;
    setGuardandoTelemetria(true);
    setErrorLocales('');
    setMensajeLocales('');
    try {
      const payload = {
        aforo_actual: Number.parseInt(telemetriaForm.aforo_actual, 10),
        aforo_maximo: Number.parseInt(telemetriaForm.aforo_maximo, 10),
        ruido_db: Number(telemetriaForm.ruido_db),
        sensor_label: telemetriaForm.sensor_label.trim() || 'Estación Local',
      };
      const result = await api.patch(
        `/admin/places/${encodeURIComponent(localEditandoTelemetria.id)}/telemetry`,
        payload
      );
      const saved = result?.telemetry || payload;
      setLocales((current) =>
        current.map((place) =>
          place.id === localEditandoTelemetria.id
            ? {
                ...place,
                aforoActual: saved.aforo_actual,
                aforoMaximo: saved.aforo_maximo,
                ruidoDb: saved.ruido_db,
                sensorLabel: saved.sensor_label || 'Estación Local',
                telemetriaActualizada: saved.updated_at || new Date().toISOString(),
              }
            : place
        )
      );
      setMensajeLocales(
        result?.audit_recorded
          ? tl('Telemetría del local guardada en PostgreSQL y auditada.')
          : tl('Telemetría del local guardada en PostgreSQL.')
      );
      setLocalEditandoTelemetria(null);
      await cargarAuditoria();
    } catch (err) {
      setErrorLocales(err?.message || tl('No se pudo guardar la telemetría del local.'));
    } finally {
      setGuardandoTelemetria(false);
    }
  };

  const [mensajeRolUsuario, setMensajeRolUsuario] = useState('');

  const cambiarRolUsuario = async (userId, nuevoRol) => {
    const mapLabelToBackendRole = (label) => {
      if (label === 'Administrador General') return 'admin';
      if (label === 'Organizador') return 'organizer';
      if (label === 'Comercio Aliado') return 'business_owner';
      return 'client';
    };

    const previo = usuarios.find((u) => u.id === userId);
    setMensajeRolUsuario('');
    setUsuarios((prev) => prev.map((u) => (u.id === userId ? { ...u, rol: nuevoRol } : u)));

    try {
      const backendRole = mapLabelToBackendRole(nuevoRol);
      await api.patch(`/admin/users/${encodeURIComponent(userId)}/role`, { role: backendRole });
      setMensajeRolUsuario(`${tl('Rol actualizado en Supabase para')} ${previo?.email || userId} (${backendRole}).`);
      setTimeout(() => setMensajeRolUsuario(''), 3500);
    } catch (err) {
      if (previo) {
        setUsuarios((prev) => prev.map((u) => (u.id === userId ? { ...u, rol: previo.rol } : u)));
      }
      setMensajeRolUsuario(err?.message || tl('No se pudo guardar el cambio de rol en el servidor.'));
    }
  };

  const alternarEstadoUsuario = async (userId) => {
    const previo = usuarios.find((u) => u.id === userId);
    if (!previo) return;
    const nuevoSuspendido = previo.estado === 'Activo';
    const nuevoEstado = nuevoSuspendido ? 'Suspendido' : 'Activo';

    setMensajeRolUsuario('');
    setUsuarios((prev) => prev.map((u) => (u.id === userId ? { ...u, estado: nuevoEstado } : u)));

    try {
      await api.patch(`/admin/users/${encodeURIComponent(userId)}/status`, { suspended: nuevoSuspendido });
      setMensajeRolUsuario(
        nuevoSuspendido
          ? `${tl('Cuenta suspendida en Supabase')} (${previo.email}). ${tl('Sus sesiones activas fueron revocadas.')}`
          : `${tl('Cuenta reactivada en Supabase')} (${previo.email}).`
      );
      setTimeout(() => setMensajeRolUsuario(''), 3500);
    } catch (err) {
      setUsuarios((prev) => prev.map((u) => (u.id === userId ? { ...u, estado: previo.estado } : u)));
      setMensajeRolUsuario(err?.message || tl('No se pudo actualizar el estado de la cuenta.'));
    }
  };

  const handleGuardarAjustes = (e) => {
    e.preventDefault();
    actualizarAjustes(ajustesLocales);
    setGuardadoAjustes(true);
    setTimeout(() => setGuardadoAjustes(false), 2000);
  };

  return (
    <LayoutPanel tabs={tabsConfig} tabActiva={tabActiva} onTabChange={setTabActiva}>
      <ModalConfirmarCierre
        isOpen={modalConfirmacionAbierto}
        onClose={() => setModalConfirmacionAbierto(false)}
        onConfirmar={handleConfirmarSalida}
        nombreUsuario={usuario?.nombre}
      />

      <AnimacionCierreSesion
        visible={animandoSalida}
        nombreUsuario={usuario?.nombre}
        onCompletado={handleCompletarSalida}
      />

      <PageWrapper>
        <div className="space-y-6">
          {/* Banner Superior del Módulo Activo */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-slate-200/60 dark:border-white/10">
            <div>
              <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#111827] dark:text-white tracking-tight">
                {tabActiva === 'vitals' && t('panelExt.tabTitulos.vitals')}
                {tabActiva === 'locales' && t('panelExt.tabTitulos.locales')}
                {tabActiva === 'fotos' && t('panelExt.tabTitulos.fotos')}
                {tabActiva === 'reportes' && tl('Reportes y correcciones')}
                {tabActiva === 'videos' && tl('Gestión de Videos Veterinarios (YouTube + IA)')}
                {tabActiva === 'correcciones' && tl('Correcciones, Duplicados & Cola Pet-Friendly')}
                {tabActiva === 'eventos' && tl('Gestión de Eventos Urbanos GAM')}
                {tabActiva === 'usuarios' && t('panelExt.tabTitulos.usuarios')}
                {tabActiva === 'incidencias' && t('panelExt.tabTitulos.incidencias')}
                {tabActiva === 'auditoria' && t('panelExt.tabTitulos.auditoria')}
                {tabActiva === 'operaciones' && tl('Agentes Autónomos y Cola de Notificaciones')}
                {tabActiva === 'flota' && t('panelExt.tabTitulos.flota')}
                {tabActiva === 'ajustes' && t('panelExt.tabTitulos.ajustes')}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-sans mt-0.5">
                {t('panelExt.centroMandoTag')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              {(tabActiva === 'vitals' || tabActiva === 'auditoria') && (
                <button
                  type="button"
                  onClick={() => {
                    const filas = [
                      ['Tipo', 'ID', 'Nombre / Acción', 'Detalle / Estado'],
                      ...locales.map((l) => ['Local', l.id, l.nombre, l.zona || 'GAM']),
                      ...usuarios.map((u) => ['Usuario', u.id, u.nombre || u.email, u.rol || 'usuario']),
                      ...incidencias.map((i) => ['Incidencia', i.id, i.type, INCIDENT_STATUS_LABELS[i.status] || i.status]),
                      ...auditoriaBackend.map((a) => ['Auditoría', a.id, a.action || a.event_type, a.created_at || '']),
                    ];
                    const csv = filas
                      .map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(','))
                      .join('\n');
                    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `synodos-reporte-admin-${new Date().toISOString().slice(0, 10)}.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#55152D] hover:bg-[#6E1E3A] text-white text-xs font-semibold border border-[#F27B91]/40 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{tl("Exportar CSV")}</span>
                </button>
              )}
              {cargandoLocales ? (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/40 text-xs font-semibold">
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                  <span>{tl("Sincronizando telemetría de locales…")}</span>
                </div>
              ) : errorLocales ? (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200/70 dark:border-rose-800/40 text-xs font-semibold">
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                  <span>{tl("Error de conexión con locales")}</span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/40 text-xs font-semibold">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{tl("Telemetría de locales conectada")} ({locales.length})</span>
                </div>
              )}
            </div>
          </div>

          {/* ============================================================
              PESTAÑA 1: RESUMEN EJECUTIVO & VITALS
              ============================================================ */}
          {tabActiva === 'vitals' && (
            <div className="space-y-6">
              {(() => {
                const localesConAforo = locales.filter((l) => l.aforoActual !== null && l.aforoMaximo !== null);
                const totalAforoActual = localesConAforo.reduce((acc, l) => acc + l.aforoActual, 0);
                const totalAforoMax = localesConAforo.reduce((acc, l) => acc + l.aforoMaximo, 0);
                const localesConRuido = locales.filter((l) => l.ruidoDb !== null);
                const localesConTelemetria = locales.filter(
                  (l) => l.ruidoDb !== null || (l.aforoActual !== null && l.aforoMaximo !== null)
                ).length;
                const promedioRuidoDb =
                  localesConRuido.length > 0
                    ? Math.round(
                        (localesConRuido.reduce((acc, l) => acc + l.ruidoDb, 0) / localesConRuido.length) * 10
                      ) / 10
                    : null;

                const ruidoBarraValor = promedioRuidoDb !== null
                  ? promedioRuidoDb
                  : Number(telemetria.aforoAcusticoDb || 0);

                const barrasAmbientales = [
                  {
                    id: 'asfalto',
                    label: tl('Asfalto'),
                    valor: Number(telemetria.temperaturaAsfalto || 0),
                    unidad: '°C',
                    max: 45,
                    critica: Number(telemetria.temperaturaAsfalto || 0) >= 28,
                    meta: 'Máx 45 °C',
                    barCls:
                      Number(telemetria.temperaturaAsfalto || 0) >= 28
                        ? 'from-rose-600 to-amber-400'
                        : 'from-[#501228] via-[#9F1239] to-[#F27B91]'
                  },
                  {
                    id: 'ambiente',
                    label: tl('Ambiente'),
                    valor: Number(telemetria.temperaturaAmbiente || 0),
                    unidad: '°C',
                    max: 45,
                    meta: 'Máx 45 °C',
                    barCls: 'from-emerald-600 to-teal-400'
                  },
                  {
                    id: 'ruido',
                    label: tl('Ruido'),
                    valor: ruidoBarraValor,
                    unidad: 'dB',
                    max: 90,
                    critica: ruidoBarraValor >= 65,
                    meta: promedioRuidoDb !== null ? `${localesConRuido.length} est. BD` : 'Máx 90 dB',
                    barCls: 'from-purple-700 to-fuchsia-400'
                  },
                  {
                    id: 'humedad',
                    label: tl('Humedad'),
                    valor: Number(telemetria.humedadRelativa || 0),
                    unidad: '%',
                    max: 100,
                    meta: '0–100 %',
                    barCls: 'from-sky-600 to-cyan-400'
                  },
                  {
                    id: 'ica',
                    label: tl('Aire (ICA)'),
                    valor: Number(telemetria.calidadAireIca || 0),
                    unidad: 'ICA',
                    max: 100,
                    meta: 'Óptimo < 50',
                    barCls: 'from-teal-600 to-emerald-400'
                  },
                  {
                    id: 'ventana',
                    label: tl('Ventana Seca'),
                    valor: Number(telemetria.ventanaSecaMinutos || 0),
                    unidad: 'min',
                    max: 60,
                    meta: '0–60 min',
                    barCls: 'from-amber-600 to-yellow-400'
                  },
                  {
                    id: 'uv',
                    label: tl('Índice UV'),
                    valor: Number(telemetria.indiceUv || 0),
                    unidad: 'UV',
                    max: 11,
                    critica: Number(telemetria.indiceUv || 0) >= 8,
                    meta: 'Escala 0–11',
                    barCls: 'from-orange-600 to-amber-300'
                  }
                ];

                const conteoEstados = ['Óptimo', 'Moderado', 'Alerta Aforo', 'Ruido Elevado', 'Sin revisar'].map((st) => ({
                  st,
                  count: locales.filter((l) => l.estado === st).length
                }));
                const totalCatalogo = Math.max(1, locales.length);
                const coloresEstado = {
                  'Óptimo': 'from-emerald-600 to-emerald-400',
                  'Moderado': 'from-sky-600 to-cyan-400',
                  'Alerta Aforo': 'from-amber-600 to-yellow-400',
                  'Ruido Elevado': 'from-rose-600 to-pink-400',
                  'Sin revisar': 'from-slate-600 to-slate-400'
                };
                const barrasLocales = conteoEstados.map((item) => {
                  const pctReal = locales.length > 0 ? (item.count / totalCatalogo) * 100 : 0;
                  const pctTxt = pctReal > 0 && pctReal < 1 ? '<1%' : `${Math.round(pctReal)}%`;
                  return {
                    id: item.st,
                    estadoFiltro: item.st,
                    label: traducirEstadoLocal(item.st),
                    valor: item.count,
                    unidad: '',
                    max: totalCatalogo,
                    critica: item.st === 'Alerta Aforo' || item.st === 'Ruido Elevado',
                    meta: `${pctTxt} ${tl('del catálogo')}`,
                    barCls: coloresEstado[item.st] || 'from-[#501228] to-[#F27B91]'
                  };
                });

                const ov = platformOverview || {};
                const placesTotalOv = Number(ov.places?.total ?? locales.length);
                const placesVerifiedOv = Number(ov.places?.verified ?? 0);
                const usersTotalOv = Number(ov.users?.total ?? usuarios.length);
                const petsTotalOv = Number(ov.pets?.total ?? 0);
                const plansTotalOv = Number(ov.plans?.total ?? 0);
                const eventsTotalOv = Number(ov.events?.total ?? 0);
                const eventsPubOv = Number(ov.events?.published ?? 0);
                const photosTotalOv = Number(ov.photos?.total ?? 0);
                const photosApprovedOv = Number(ov.photos?.approved ?? 0);
                const incidentsTotalOv = Number(ov.incidents?.total ?? incidencias.length);
                const incidentsOpenOv = Number(
                  ov.incidents?.open ?? incidencias.filter((i) => i.status !== 'resolved').length
                );
                const maxGeneral = Math.max(
                  1,
                  placesTotalOv,
                  usersTotalOv,
                  petsTotalOv,
                  plansTotalOv,
                  eventsTotalOv,
                  photosTotalOv,
                  incidentsTotalOv
                );

                const barrasGeneral = [
                  {
                    id: 'places',
                    targetTab: 'locales',
                    label: tl('Locales'),
                    valor: placesTotalOv,
                    max: maxGeneral,
                    tag: `${placesVerifiedOv} ${tl('verif.')}`,
                    meta: tl('Catálogo GAM'),
                    barCls: 'from-[#501228] via-[#89284B] to-[#F27B91]'
                  },
                  {
                    id: 'users',
                    targetTab: 'usuarios',
                    label: tl('Usuarios'),
                    valor: usersTotalOv,
                    max: maxGeneral,
                    tag: `${usuarios.filter((u) => u.estado === 'Activo').length || usersTotalOv} ${tl('activos')}`,
                    meta: tl('Cuentas'),
                    barCls: 'from-sky-600 to-cyan-400'
                  },
                  {
                    id: 'pets',
                    targetTab: 'usuarios',
                    label: tl('Mascotas'),
                    valor: petsTotalOv,
                    max: maxGeneral,
                    tag: tl('Bóveda 3D'),
                    meta: tl('Perfiles'),
                    barCls: 'from-emerald-600 to-teal-400'
                  },
                  {
                    id: 'plans',
                    targetTab: 'auditoria',
                    label: tl('Planes'),
                    valor: plansTotalOv,
                    max: maxGeneral,
                    tag: tl('Itinerarios'),
                    meta: tl('Grupales'),
                    barCls: 'from-indigo-600 to-violet-400'
                  },
                  {
                    id: 'events',
                    targetTab: 'eventos',
                    label: tl('Eventos'),
                    valor: eventsTotalOv,
                    max: maxGeneral,
                    tag: `${eventsPubOv} ${tl('publ.')}`,
                    meta: tl('Agenda GAM'),
                    barCls: 'from-amber-600 to-yellow-400'
                  },
                  {
                    id: 'photos',
                    targetTab: 'fotos',
                    label: tl('Fotos'),
                    valor: photosTotalOv,
                    max: maxGeneral,
                    tag: `${photosApprovedOv} ${tl('aprob.')}`,
                    meta: tl('Galería'),
                    barCls: 'from-purple-700 to-fuchsia-400'
                  },
                  {
                    id: 'incidents',
                    targetTab: 'incidencias',
                    label: tl('Incidencias'),
                    valor: incidentsTotalOv,
                    max: maxGeneral,
                    critica: incidentsOpenOv > 0,
                    tag: `${incidentsOpenOv} ${tl('abiertas')}`,
                    meta: tl('Reportes'),
                    barCls: incidentsOpenOv > 0 ? 'from-rose-600 to-amber-400' : 'from-slate-600 to-slate-400'
                  }
                ];

                const rolesMap = ov.users?.by_role || {};
                const clientesCount = Number(rolesMap.client ?? usuarios.filter((u) => u.rolRaw === 'client').length);
                const comerciosCount =
                  Number(rolesMap.business_owner ?? 0) + Number(rolesMap.merchant ?? 0) ||
                  usuarios.filter((u) => u.rolRaw === 'business_owner' || u.rolRaw === 'merchant').length;
                const organizadoresCount = Number(
                  rolesMap.organizer ?? usuarios.filter((u) => u.rolRaw === 'organizer').length
                );
                const adminsCount = Number(rolesMap.admin ?? usuarios.filter((u) => u.rolRaw === 'admin').length);
                const flotaTotalOv = Number(ov.fleet?.total ?? flotaUnidades.length);
                const flotaDispOv = Number(
                  ov.fleet?.available ?? flotaUnidades.filter((u) => u.estado !== 'Despachada').length
                );
                const videosTotalOv = Number(ov.videos?.total ?? 0);
                const ragDocsOv = Number(ov.rag?.active_docs ?? 0);
                const maxOperacion = Math.max(
                  1,
                  clientesCount,
                  comerciosCount,
                  organizadoresCount,
                  adminsCount,
                  flotaTotalOv,
                  videosTotalOv,
                  ragDocsOv
                );

                const barrasOperacion = [
                  {
                    id: 'role-client',
                    targetTab: 'usuarios',
                    label: tl('Clientes'),
                    valor: clientesCount,
                    max: maxOperacion,
                    tag: tl('Rol client'),
                    meta: tl('Comunidad'),
                    barCls: 'from-sky-600 to-cyan-400'
                  },
                  {
                    id: 'role-merchant',
                    targetTab: 'usuarios',
                    label: tl('Comercios'),
                    valor: comerciosCount,
                    max: maxOperacion,
                    tag: tl('Aliados'),
                    meta: tl('Locales'),
                    barCls: 'from-emerald-600 to-teal-400'
                  },
                  {
                    id: 'role-org',
                    targetTab: 'eventos',
                    label: tl('Organizadores'),
                    valor: organizadoresCount,
                    max: maxOperacion,
                    tag: tl('Rol org'),
                    meta: tl('Eventos'),
                    barCls: 'from-amber-600 to-yellow-400'
                  },
                  {
                    id: 'role-admin',
                    targetTab: 'usuarios',
                    label: tl('Admins'),
                    valor: adminsCount,
                    max: maxOperacion,
                    tag: tl('Control'),
                    meta: tl('Mando'),
                    barCls: 'from-[#501228] to-[#F27B91]'
                  },
                  {
                    id: 'op-fleet',
                    targetTab: 'flota',
                    label: tl('Flota SOS'),
                    valor: flotaTotalOv,
                    max: maxOperacion,
                    tag: `${flotaDispOv} ${tl('disp.')}`,
                    meta: tl('Unidades'),
                    barCls: 'from-rose-600 to-pink-400'
                  },
                  {
                    id: 'op-videos',
                    targetTab: 'videos',
                    label: tl('Videos Vet'),
                    valor: videosTotalOv,
                    max: maxOperacion,
                    tag: tl('YouTube + IA'),
                    meta: tl('Catálogo'),
                    barCls: 'from-purple-700 to-fuchsia-400'
                  },
                  {
                    id: 'op-rag',
                    targetTab: 'auditoria',
                    label: tl('Docs RAG'),
                    valor: ragDocsOv,
                    max: maxOperacion,
                    tag: tl('Activos'),
                    meta: tl('Base IA'),
                    barCls: 'from-indigo-600 to-blue-400'
                  }
                ];

                const barrasActivas =
                  modoGraficoTelemetria === 'general'
                    ? barrasGeneral
                    : modoGraficoTelemetria === 'operacion'
                      ? barrasOperacion
                      : modoGraficoTelemetria === 'locales'
                        ? barrasLocales
                        : barrasAmbientales;

                const totalRegistrosGeneral =
                  placesTotalOv +
                  usersTotalOv +
                  petsTotalOv +
                  plansTotalOv +
                  eventsTotalOv +
                  photosTotalOv +
                  incidentsTotalOv;

                return (
                  <>
                    {/* KPIs Globales */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <Card className="p-4 border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#111827] shadow-sm space-y-1">
                        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                          <span className="uppercase font-semibold tracking-wider">{t('panelExt.kpiAforo')}</span>
                          <Users className="w-4 h-4 text-[#501228] dark:text-[#F27B91]" />
                        </div>
                        <div className="flex items-baseline gap-2">
                          <span className="font-serif font-black text-3xl text-[#111827] dark:text-white tabular-nums">
                            {localesConAforo.length > 0 ? `${totalAforoActual}/${totalAforoMax}` : locales.length}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {localesConAforo.length > 0
                              ? `${localesConAforo.length} ${tl("locales con medición")}`
                              : tl("Locales sincronizados en vivo")}
                          </span>
                        </div>
                      </Card>

                      <Card className="p-4 border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#111827] shadow-sm space-y-1">
                        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                          <span className="uppercase font-semibold tracking-wider">{t('panelExt.kpiAsfalto')}</span>
                          <Thermometer className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        </div>
                        <div className="flex items-baseline gap-2">
                          <span className="font-serif font-black text-3xl text-[#111827] dark:text-white tabular-nums">
                            {telemetria.temperaturaAsfalto} °C
                          </span>
                          <Badge variant={telemetria.nivelRiesgoAsfalto === 'Crítico' ? 'danger' : telemetria.nivelRiesgoAsfalto === 'Precaución' ? 'warning' : 'success'} className="text-[10px]">
                            {telemetria.nivelRiesgoAsfalto === 'Seguro' ? t('panelExt.kpiAlmohadillasSeguras') : tl(telemetria.nivelRiesgoAsfalto)}
                          </Badge>
                        </div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                          {t('panelExt.kpiSensorSub', { temp: telemetria.temperaturaAmbiente })}
                        </span>
                      </Card>

                      <Card className="p-4 border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#111827] shadow-sm space-y-1">
                        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                          <span className="uppercase font-semibold tracking-wider">{t('panelExt.kpiRuido')}</span>
                          <Volume2 className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                        </div>
                        <div className="flex items-baseline gap-2">
                          <span className="font-serif font-black text-3xl text-[#111827] dark:text-white tabular-nums">
                            {promedioRuidoDb !== null ? `${promedioRuidoDb} dB` : '—'}
                          </span>
                          <span className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded font-medium">
                            {localesConRuido.length > 0
                              ? `${localesConRuido.length} ${tl("estaciones activas")}`
                              : tl("Sin mediciones aún")}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                          {localesConRuido.length > 0
                            ? tl("Promedio acústico real guardado en PostgreSQL.")
                            : tl("Registra dB por local en Control de Locales.")}
                        </span>
                      </Card>

                      <Card className="p-4 border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#111827] shadow-sm space-y-1">
                        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                          <span className="uppercase font-semibold tracking-wider">{t('panelExt.kpiFlota')}</span>
                          <Ambulance className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                        </div>
                        <div className="flex items-baseline gap-2">
                          <span className="font-serif font-black text-3xl text-[#111827] dark:text-white tabular-nums">
                            {flotaConectada
                              ? `${flotaUnidades.filter((u) => u.estado !== 'Despachada').length}/${flotaUnidades.length}`
                              : '—'}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                            {flotaConectada ? tl('Unidades conectadas en vivo') : tl('Sin unidades conectadas')}
                          </span>
                        </div>
                        <span className="text-[11px] text-emerald-600 dark:text-emerald-400 block font-semibold">
                          {t('panelExt.kpiTriageSub')}
                        </span>
                      </Card>
                    </div>

                    {/* Gráfico General de la Plataforma & Telemetría */}
                    <GraficoBarrasTelemetria
                      barras={barrasActivas}
                      modo={modoGraficoTelemetria}
                      onCambiarModo={setModoGraficoTelemetria}
                      totalLocales={locales.length}
                      ultimaActualizacion={telemetria.ultimaActualizacion}
                      conectadoBackend={Boolean(telemetria.conectadoBackend)}
                      fuenteDatos={telemetria.fuenteDatos || 'local_fallback'}
                      resumen={{
                        totalRegistrosGeneral,
                        correccionesPendientes: Number(ov.corrections?.pending ?? 0),
                        totalUsuarios: usersTotalOv,
                        totalAgentes: agentesEstado?.jobs?.length ?? 4,
                        estacionesRuido: localesConRuido.length,
                        promedioRuidoDb,
                        riesgoAsfalto: telemetria.nivelRiesgoAsfalto,
                        localesConTelemetria,
                        totalAforoActual,
                        totalAforoMax
                      }}
                      onSeleccionarBarra={(barra) => {
                        if (barra?.estadoFiltro) {
                          setFiltroEstadoLocal(barra.estadoFiltro);
                          setPaginaLocales(1);
                          setTabActiva('locales');
                        } else if (barra?.targetTab) {
                          setTabActiva(barra.targetTab);
                        }
                      }}
                    />
                  </>
                );
              })()}

              {/* Consola IA Urbana */}
              <ConsolaIA />

              {/* Registro de Actividad Reciente */}
              <div className={`p-6 rounded-3xl border shadow-sm space-y-4 ${
                esClaro ? 'bg-white border-slate-200' : 'bg-[#111827] border-white/10'
              }`}>
                <div className="flex items-center justify-between pb-3 border-b border-current/10">
                  <span className="font-serif font-bold text-base flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#F27B91]" />
                    <span>{t('panelExt.actividadTitulo')}</span>
                  </span>
                  <span className="text-xs opacity-60">{t('panelExt.actividadSub')}</span>
                </div>

                <div className="space-y-2.5 text-xs">
                  {auditoria.slice(0, 4).map(a => (
                    <div key={a.id} className="p-3 rounded-xl bg-current/5 border border-current/10 flex items-center justify-between">
                      <div className="space-y-0.5">
                        <span className="font-bold">{a.accion} &bull; <span className="opacity-70">{a.entidad}</span></span>
                        <p className="text-[11px] opacity-60">{t('panelExt.operadorLabel')} {a.operador} &bull; {a.fecha}</p>
                      </div>
                      <span className="font-mono text-[10px] opacity-50 bg-current/5 px-2 py-0.5 rounded">
                        {a.id}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ============================================================
              PESTAÑA 2: GESTIÓN DE ESTABLECIMIENTOS
              ============================================================ */}
          {tabActiva === 'locales' && (
            <div className="space-y-4">
              <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200">
                {tl("Catálogo, estados operativos y telemetría (aforo y ruido dB) conectados en tiempo real con PostgreSQL.")}
              </div>
              {cargandoLocales && <p role="status" className="text-sm text-slate-500">{tl("Cargando locales del servidor…")}</p>}
              {errorLocales && <p role="alert" className="text-sm text-rose-600 dark:text-rose-300">{errorLocales}</p>}
              {mensajeLocales && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">{mensajeLocales}</p>}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold opacity-60 mr-1">{t('panelExt.filtrarPorEstado')}</span>
                  {['todos', 'Óptimo', 'Moderado', 'Alerta Aforo', 'Ruido Elevado', 'Sin revisar'].map(st => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setFiltroEstadoLocal(st);
                        setPaginaLocales(1);
                      }}
                      className={`text-xs px-3 py-1 rounded-full border transition-all ${
                        filtroEstadoLocal === st
                          ? 'bg-[#501228] text-white font-bold border-[#F27B91]/40'
                          : 'opacity-70 hover:opacity-100 border-current/15'
                      }`}
                    >
                      {st === 'todos' ? t('panelExt.filtroTodos') : traducirEstadoLocal(st)}
                    </button>
                  ))}
                </div>

                <div className="w-full sm:w-72">
                  <Input
                    icon={Search}
                    placeholder={t('panelExt.buscarLocalPh')}
                    value={busquedaLocal}
                    onChange={(e) => {
                      setBusquedaLocal(e.target.value);
                      setPaginaLocales(1);
                    }}
                  />
                </div>
              </div>

              {/* Vista móvil en tarjetas (sin scroll horizontal) */}
              <div className="md:hidden space-y-3">
                {localesPaginados.map((local) => {
                  return (
                    <Card key={local.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-bold text-sm text-[#111827] dark:text-white block truncate">{local.nombre}</span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 block">{local.categoria} · {local.zona}</span>
                        </div>
                        <Badge variant={varianteEstadoLocal(local.estado)}>
                          {traducirEstadoLocal(local.estado)}
                        </Badge>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                        <span className="font-medium tabular-nums">
                          {local.aforoActual !== null && local.aforoMaximo !== null
                            ? `${tl("Aforo:")} ${local.aforoActual}/${local.aforoMaximo}`
                            : tl("Aforo: sin medición")}
                        </span>
                        <div className="flex items-center justify-end gap-1.5">
                          <Volume2 className="w-3.5 h-3.5 text-[#501228] dark:text-[#F27B91]" />
                          <span className="font-bold tabular-nums">
                            {local.ruidoDb !== null ? `${local.ruidoDb} dB` : tl("Ruido: —")}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-current/10">
                        <button
                          type="button"
                          onClick={() => cambiarEstadoLocal(local.id, 'optimal')}
                          disabled={Boolean(estadoLocalActualizando)}
                          aria-label={tl("Marcar estado óptimo")}
                          title={t('panelExt.titleOptimo')}
                          className="p-2 rounded-lg bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/30 transition-colors"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => cambiarEstadoLocal(local.id, 'moderate')}
                          disabled={Boolean(estadoLocalActualizando)}
                          aria-label={tl("Marcar estado moderado")}
                          title={tl("Marcar moderado")}
                          className="p-2 rounded-lg bg-slate-500/15 text-slate-500 hover:bg-slate-500/30 transition-colors"
                        >
                          <Radio className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => cambiarEstadoLocal(local.id, 'capacity_alert')}
                          disabled={Boolean(estadoLocalActualizando)}
                          title={t('panelExt.titleAlertaAforo')}
                          className="p-2 rounded-lg bg-amber-500/15 text-amber-500 hover:bg-amber-500/30 transition-colors"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => cambiarEstadoLocal(local.id, 'noise_alert')}
                          disabled={Boolean(estadoLocalActualizando)}
                          title={t('panelExt.titleRuido')}
                          className="p-2 rounded-lg bg-rose-500/15 text-rose-500 hover:bg-rose-500/30 transition-colors"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => abrirModalTelemetria(local)}
                          title={tl('Registrar aforo y ruido real')}
                          className="ml-auto px-2.5 py-1.5 rounded-lg bg-sky-500/15 text-sky-500 hover:bg-sky-500/30 text-xs font-bold transition-colors flex items-center gap-1"
                        >
                          <Activity className="w-3.5 h-3.5" />
                          <span>{tl('Telemetría')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setLocalEditandoPolitica(local)}
                          title={t('panelExt.titlePolitica')}
                          className="px-3 py-1.5 rounded-lg bg-[#501228]/20 text-[#F27B91] hover:bg-[#501228]/40 text-xs font-bold transition-colors flex items-center gap-1"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>{t('panelExt.btnPoliticaPet')}</span>
                        </button>
                      </div>
                    </Card>
                  );
                })}
                {!cargandoLocales && !errorLocales && localesProcesados.length === 0 && (
                  <p className="rounded-lg border border-current/10 p-4 text-sm text-slate-500">{tl("No hay locales registrados para mostrar.")}</p>
                )}
              </div>

              {/* Tabla de Locales con Acciones Administrativas (Escritorio) */}
              <div className="hidden md:block">
              <Tabla
                headers={[
                  t('panelExt.thLocalCat'),
                  t('panelExt.thZonaGam'),
                  t('panelExt.thAforoActual'),
                  t('panelExt.thAcustica'),
                  t('panelExt.thEstadoOp'),
                  t('panelExt.thAccionesRapidas')
                ]}
              >
                {localesPaginados.map((local) => {
                  return (
                    <Tr key={local.id}>
                      <Td>
                        <div>
                          <span className="font-bold text-[#111827] dark:text-white block">{local.nombre}</span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">{local.categoria}</span>
                        </div>
                      </Td>
                      <Td>
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{local.zona}</span>
                      </Td>
                      <Td>
                        {local.aforoActual !== null && local.aforoMaximo !== null ? (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-xs font-bold tabular-nums">
                              <span>{local.aforoActual} / {local.aforoMaximo}</span>
                            </div>
                            <span className="text-[10px] text-emerald-600 dark:text-emerald-400">
                              {local.sensorLabel || tl('Estación Local')}
                            </span>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-xs font-medium">
                              <span>{tl("Sin medición")}</span>
                            </div>
                            <span className="text-[10px] text-slate-400">{tl("Listo para registrar")}</span>
                          </div>
                        )}
                      </Td>
                      <Td>
                        <div className="flex items-center gap-1.5">
                          <Volume2 className="w-3.5 h-3.5 text-[#501228] dark:text-[#F27B91]" />
                          <span className="font-bold text-xs tabular-nums text-slate-800 dark:text-slate-200">
                            {local.ruidoDb !== null ? `${local.ruidoDb} dB` : tl("Ruido: —")}
                          </span>
                        </div>
                      </Td>
                      <Td>
                        <Badge variant={varianteEstadoLocal(local.estado)}>
                          {traducirEstadoLocal(local.estado)}
                        </Badge>
                      </Td>
                      <Td>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => cambiarEstadoLocal(local.id, 'optimal')}
                            disabled={Boolean(estadoLocalActualizando)}
                            aria-label={tl("Marcar estado óptimo")}
                            title={t('panelExt.titleOptimo')}
                            className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/30 transition-colors"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => cambiarEstadoLocal(local.id, 'moderate')}
                            disabled={Boolean(estadoLocalActualizando)}
                            aria-label={tl("Marcar estado moderado")}
                            title={tl("Marcar moderado")}
                            className="p-1.5 rounded-lg bg-slate-500/15 text-slate-400 hover:bg-slate-500/30 transition-colors"
                          >
                            <Radio className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => cambiarEstadoLocal(local.id, 'capacity_alert')}
                            disabled={Boolean(estadoLocalActualizando)}
                            title={t('panelExt.titleAlertaAforo')}
                            className="p-1.5 rounded-lg bg-amber-500/15 text-amber-400 hover:bg-amber-500/30 transition-colors"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => cambiarEstadoLocal(local.id, 'noise_alert')}
                            disabled={Boolean(estadoLocalActualizando)}
                            title={t('panelExt.titleRuido')}
                            className="p-1.5 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/30 transition-colors"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => abrirModalTelemetria(local)}
                            title={tl('Registrar aforo y ruido real')}
                            className="px-2 py-1 rounded-lg bg-sky-500/15 text-sky-400 hover:bg-sky-500/30 text-[11px] font-bold transition-colors flex items-center gap-1 cursor-pointer"
                          >
                            <Activity className="w-3.5 h-3.5" />
                            <span>{tl('Telemetría')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setLocalEditandoPolitica(local)}
                            title={t('panelExt.titlePolitica')}
                            className="px-2 py-1 rounded-lg bg-[#501228]/20 text-[#F27B91] hover:bg-[#501228]/40 text-[11px] font-bold transition-colors flex items-center gap-1 cursor-pointer"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{t('panelExt.btnPoliticaPet')}</span>
                          </button>
                        </div>
                      </Td>
                    </Tr>
                  );
                })}
                {!cargandoLocales && !errorLocales && localesProcesados.length === 0 && (
                  <Tr><Td>{tl("No hay locales registrados para mostrar.")}</Td></Tr>
                )}
              </Tabla>
              </div>

              {localesProcesados.length > LOCALES_POR_PAGINA && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 pb-16 md:pr-44 border-t border-current/10 text-xs">
                  <span className="opacity-75 tabular-nums">
                    {tl('Página')} <strong>{paginaLocalesSegura}</strong> / <strong>{totalPaginasLocales}</strong> &bull;{' '}
                    <strong>{inicioLocales + 1}-{Math.min(inicioLocales + LOCALES_POR_PAGINA, localesProcesados.length)}</strong> / {localesProcesados.length}
                  </span>

                  <div className="flex items-center gap-1.5 flex-wrap justify-center">
                    <button
                      type="button"
                      disabled={paginaLocalesSegura <= 1}
                      onClick={() => setPaginaLocales((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 rounded-xl border border-current/15 font-semibold disabled:opacity-40 hover:border-[#F27B91]/50 transition-colors cursor-pointer"
                    >
                      {tl('Anterior')}
                    </button>

                    {Array.from({ length: totalPaginasLocales }, (_, i) => i + 1)
                      .filter((p) => p === 1 || p === totalPaginasLocales || Math.abs(p - paginaLocalesSegura) <= 2)
                      .map((p, idx, arr) => {
                        const prev = arr[idx - 1];
                        return (
                          <React.Fragment key={p}>
                            {prev && p - prev > 1 && <span className="px-1 opacity-50">…</span>}
                            <button
                              type="button"
                              onClick={() => setPaginaLocales(p)}
                              className={`w-8 h-8 rounded-xl font-bold transition-all cursor-pointer ${
                                paginaLocalesSegura === p
                                  ? 'bg-[#501228] text-white border border-[#F27B91]/50'
                                  : 'border border-current/15 opacity-75 hover:opacity-100'
                              }`}
                            >
                              {p}
                            </button>
                          </React.Fragment>
                        );
                      })}

                    <button
                      type="button"
                      disabled={paginaLocalesSegura >= totalPaginasLocales}
                      onClick={() => setPaginaLocales((p) => Math.min(totalPaginasLocales, p + 1))}
                      className="px-3 py-1.5 rounded-xl border border-current/15 font-semibold disabled:opacity-40 hover:border-[#F27B91]/50 transition-colors cursor-pointer"
                    >
                      {tl('Siguiente')}
                    </button>
                  </div>
                </div>
              )}

              {localEditandoPolitica && (
                <ModalPoliticaPetAdmin
                  local={localEditandoPolitica}
                  onCerrar={() => setLocalEditandoPolitica(null)}
                  onActualizado={(placeId) => {
                    registrarAuditoria(t('panelExt.auditPoliticaAccion'), `${localEditandoPolitica.nombre} (${placeId})`);
                  }}
                />
              )}

              {localEditandoTelemetria && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
                  <form
                    onSubmit={guardarTelemetriaLocal}
                    className="w-full max-w-md rounded-2xl border border-[#F27B91]/30 bg-[#111827] text-white p-6 shadow-2xl space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-serif font-bold text-lg flex items-center gap-2">
                          <Activity className="w-5 h-5 text-sky-400" />
                          <span>{tl('Telemetría del Local')}</span>
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">{localEditandoTelemetria.nombre}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setLocalEditandoTelemetria(null)}
                        className="text-slate-400 hover:text-white text-sm px-2 py-1"
                      >
                        ✕
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1">
                          {tl('Aforo actual (perros)')}
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="500"
                          required
                          value={telemetriaForm.aforo_actual}
                          onChange={(e) => setTelemetriaForm((f) => ({ ...f, aforo_actual: e.target.value }))}
                          className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1">
                          {tl('Capacidad máxima')}
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="500"
                          required
                          value={telemetriaForm.aforo_maximo}
                          onChange={(e) => setTelemetriaForm((f) => ({ ...f, aforo_maximo: e.target.value }))}
                          className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-sm text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1">
                          {tl('Ruido acústico (dB)')}
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="140"
                          step="0.5"
                          required
                          value={telemetriaForm.ruido_db}
                          onChange={(e) => setTelemetriaForm((f) => ({ ...f, ruido_db: e.target.value }))}
                          className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1">
                          {tl('Estación / Sensor')}
                        </label>
                        <input
                          type="text"
                          maxLength={80}
                          value={telemetriaForm.sensor_label}
                          onChange={(e) => setTelemetriaForm((f) => ({ ...f, sensor_label: e.target.value }))}
                          className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-sm text-white"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setLocalEditandoTelemetria(null)}
                        className="px-4 py-2 rounded-xl border border-white/15 text-xs font-semibold hover:bg-white/10"
                      >
                        {tl('Cancelar')}
                      </button>
                      <button
                        type="submit"
                        disabled={guardandoTelemetria}
                        className="px-4 py-2 rounded-xl bg-[#501228] hover:bg-[#6E1E3A] border border-[#F27B91]/40 text-xs font-bold text-white flex items-center gap-1.5"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{guardandoTelemetria ? tl('Guardando…') : tl('Guardar telemetría')}</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* ============================================================
              PESTAÑA 3: GESTIÓN DE USUARIOS Y ROLES
              ============================================================ */}
          {tabActiva === 'usuarios' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-current/5 border border-current/10 text-xs flex items-center justify-between gap-2 flex-wrap">
                <span>
                  {t('panelExt.operadoresTotalTxt')} <strong>{cargandoUsuarios ? tl('Cargando…') : errorUsuarios ? tl('No disponible') : t('panelExt.cuentasAutorizadas', { n: usuarios.length })}</strong>.
                </span>
                <span className="text-emerald-500 font-semibold">{t('panelExt.cuentasPbkdf2')}</span>
              </div>

              {mensajeRolUsuario && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-500 text-xs font-medium">
                  {mensajeRolUsuario}
                </div>
              )}

              {errorUsuarios && <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-500">{errorUsuarios}</div>}
              {!cargandoUsuarios && !errorUsuarios && usuarios.length === 0 && <Card className="p-5 text-center text-xs opacity-70">{tl("No hay usuarios para mostrar.")}</Card>}

              {/* Vista móvil de Usuarios en tarjetas (sin scroll horizontal) */}
              <div className="md:hidden space-y-3">
                {usuarios.map((u) => (
                  <Card key={u.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-bold text-sm block truncate">{u.nombre}</span>
                        <span className="text-xs opacity-75 block break-all">{u.email}</span>
                        <span className="text-[10px] opacity-55 font-mono block truncate">{u.id}</span>
                      </div>
                      <Badge variant={u.estado === 'Activo' ? 'success' : 'danger'}>
                        {u.estado === 'Activo' ? t('panelExt.estadoActivo') : t('panelExt.estadoSuspendido')}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-current/10">
                      <select
                        value={u.rol}
                        aria-label={t('panelExt.thRol')}
                        disabled={u.id === usuario?.id}
                        onChange={(e) => cambiarRolUsuario(u.id, e.target.value)}
                        className="text-xs p-1.5 rounded-lg border border-current/20 bg-transparent outline-none font-semibold disabled:opacity-60 flex-1 min-w-[140px]"
                      >
                        <option value="Administrador General">{t('panelExt.rolesLista.admin')}</option>
                        <option value="Usuario Synodos">{t('panelExt.rolesLista.usuario')}</option>
                        <option value="Organizador">{tl("Organizador")}</option>
                        <option value="Comercio Aliado">{tl("Comercio Aliado")}</option>
                        <option value="Inspector Ambiental">{t('panelExt.rolesLista.inspector')}</option>
                        <option value="Coordinadora Veterinaria">{t('panelExt.rolesLista.vet')}</option>
                        <option value="Tutor Certificado">{t('panelExt.rolesLista.tutor')}</option>
                      </select>

                      <button
                        type="button"
                        disabled={u.id === usuario?.id}
                        onClick={() => alternarEstadoUsuario(u.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors disabled:opacity-50 ${
                          u.estado === 'Activo'
                            ? 'text-rose-400 border-rose-500/30 hover:bg-rose-500/10'
                            : 'text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10'
                        }`}
                      >
                        {u.estado === 'Activo' ? t('panelExt.btnSuspender') : t('panelExt.btnReactivar')}
                      </button>
                    </div>
                  </Card>
                ))}
              </div>

              <div className="hidden md:block">
              <Tabla
                headers={[
                  t('panelExt.thUsuario'),
                  t('panelExt.thCorreo'),
                  t('panelExt.thRol'),
                  t('panelExt.thEstadoUser'),
                  t('panelExt.thSesionActiva'),
                  t('panelExt.thGestion')
                ]}
              >
                {usuarios.map(u => (
                  <Tr key={u.id}>
                    <Td>
                      <span className="font-bold block">{u.nombre}</span>
                      <span className="text-[10px] opacity-60 font-mono">{u.id}</span>
                    </Td>
                    <Td>
                      <span className="text-xs">{u.email}</span>
                    </Td>
                    <Td>
                      <select
                        value={u.rol}
                        aria-label={t('panelExt.thRol')}
                        disabled={u.id === usuario?.id}
                        title={u.id === usuario?.id ? tl('No puedes cambiar tu propio rol administrativo') : tl('Cambiar rol en Supabase')}
                        onChange={(e) => cambiarRolUsuario(u.id, e.target.value)}
                        className="text-xs p-1.5 rounded-lg border border-current/20 bg-transparent outline-none font-semibold disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        <option value="Administrador General">{t('panelExt.rolesLista.admin')}</option>
                        <option value="Usuario Synodos">{t('panelExt.rolesLista.usuario')}</option>
                        <option value="Organizador">{tl("Organizador")}</option>
                        <option value="Comercio Aliado">{tl("Comercio Aliado")}</option>
                        <option value="Inspector Ambiental">{t('panelExt.rolesLista.inspector')}</option>
                        <option value="Coordinadora Veterinaria">{t('panelExt.rolesLista.vet')}</option>
                        <option value="Tutor Certificado">{t('panelExt.rolesLista.tutor')}</option>
                      </select>
                    </Td>
                    <Td>
                      <Badge variant={u.estado === 'Activo' ? 'success' : 'danger'}>
                        {u.estado === 'Activo' ? t('panelExt.estadoActivo') : t('panelExt.estadoSuspendido')}
                      </Badge>
                    </Td>
                    <Td>
                      <span className="text-xs opacity-80">
                        {u.sesion === 'En línea'
                          ? t('panelExt.sesionEnLinea')
                          : u.sesion === 'Registrado'
                          ? t('panelExt.sesionRegistrado')
                          : traducirRolUsuario(u.sesion)}
                      </span>
                    </Td>
                    <Td>
                      <button
                        type="button"
                        disabled={u.id === usuario?.id}
                        title={u.id === usuario?.id ? tl('No puedes suspender tu propia cuenta administrativa') : tl('Suspender o reactivar cuenta en Supabase')}
                        onClick={() => alternarEstadoUsuario(u.id)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold border transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                          u.estado === 'Activo'
                            ? 'text-rose-400 border-rose-500/30 hover:bg-rose-500/10'
                            : 'text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10'
                        }`}
                      >
                        {u.estado === 'Activo' ? t('panelExt.btnSuspender') : t('panelExt.btnReactivar')}
                      </button>
                    </Td>
                  </Tr>
                ))}
              </Tabla>
              </div>
            </div>
          )}

          {/* ============================================================
              PESTAÑA 4: BANDEJA DE INCIDENCIAS & ALERTAS
              ============================================================ */}
          {tabActiva === 'incidencias' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="font-serif font-bold text-xl">{t('panelExt.incidenciasTitulo')}</h2>
                  <p className="text-xs opacity-60">{tl('Reportes urbanos persistentes con seguimiento e historial de atención.')}</p>
                </div>
                <div className="flex gap-2">
                  <Button type="button" variant="secondary" size="sm" icon={RefreshCw} onClick={cargarIncidencias} disabled={incidenciasCargando}>
                    {incidenciasCargando ? tl('Cargando…') : tl('Actualizar')}
                  </Button>
                  <Button type="button" variant="primary" size="sm" icon={Plus} onClick={() => setIncidenciaFormAbierto((open) => !open)}>{" "}{tl("Registrar incidencia")}{" "}</Button>
                </div>
              </div>

              {incidenciasError && <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-500">{incidenciasError}</div>}
              {incidenciasMensaje && <div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-600">{incidenciasMensaje}</div>}

              {incidenciaFormAbierto && (
                <Card className="p-4 sm:p-5">
                  <form className="grid grid-cols-1 sm:grid-cols-2 gap-3" onSubmit={crearIncidencia}>
                    <label className="space-y-1 text-xs">{tl("Tipo de incidencia")}{" "}<input required maxLength={100} value={incidenciaForm.type} onChange={(e) => setIncidenciaForm((f) => ({ ...f, type: e.target.value }))} placeholder={tl('Ej. Daño vial')} className="w-full rounded-xl border border-current/15 bg-transparent px-3 py-2 text-sm" />
                    </label>
                    <label className="space-y-1 text-xs">{tl("Lugar o referencia")}{" "}<input required maxLength={180} value={incidenciaForm.place_name} onChange={(e) => setIncidenciaForm((f) => ({ ...f, place_name: e.target.value }))} placeholder={tl('Parque, local o dirección')} className="w-full rounded-xl border border-current/15 bg-transparent px-3 py-2 text-sm" />
                    </label>
                    <label className="space-y-1 text-xs">{tl("Zona")}{" "}<input required maxLength={120} value={incidenciaForm.zone} onChange={(e) => setIncidenciaForm((f) => ({ ...f, zone: e.target.value }))} placeholder={tl('Cantón o distrito')} className="w-full rounded-xl border border-current/15 bg-transparent px-3 py-2 text-sm" />
                    </label>
                    <label className="space-y-1 text-xs">{tl("Gravedad")}{" "}<select value={incidenciaForm.severity} onChange={(e) => setIncidenciaForm((f) => ({ ...f, severity: e.target.value }))} className="w-full rounded-xl border border-current/15 bg-transparent px-3 py-2 text-sm">
                        {Object.entries(INCIDENT_SEVERITY_LABELS).map(([value, label]) => <option key={value} value={value}>{tl(label)}</option>)}
                      </select>
                    </label>
                    <label className="space-y-1 text-xs sm:col-span-2">{tl("Descripción")}{" "}<textarea required maxLength={3000} rows={3} value={incidenciaForm.description} onChange={(e) => setIncidenciaForm((f) => ({ ...f, description: e.target.value }))} className="w-full rounded-xl border border-current/15 bg-transparent px-3 py-2 text-sm" />
                    </label>
                    <div className="sm:col-span-2 flex justify-end gap-2">
                      <Button type="button" variant="secondary" size="sm" onClick={() => setIncidenciaFormAbierto(false)}>{tl("Cancelar")}</Button>
                      <Button type="submit" variant="primary" size="sm" disabled={incidenciaCreando}>{incidenciaCreando ? tl('Guardando…') : tl('Guardar reporte')}</Button>
                    </div>
                  </form>
                </Card>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  ['Pendientes', incidencias.filter((i) => i.status === 'pending').length],
                  ['En investigación', incidencias.filter((i) => i.status === 'investigating').length],
                  ['Resueltas', incidencias.filter((i) => i.status === 'resolved').length]
                ].map(([label, value]) => <Card key={label} className="p-3"><p className="text-[11px] opacity-65">{tl(label)}</p><p className="text-xl font-bold">{value}</p></Card>)}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                <input value={busquedaIncidencia} onChange={(e) => setBusquedaIncidencia(e.target.value)} placeholder={tl("Buscar tipo, lugar o descripción")} className="rounded-xl border border-current/15 bg-transparent px-3 py-2 text-xs" />
                <select value={filtroIncidenciaEstado} onChange={(e) => setFiltroIncidenciaEstado(e.target.value)} className="rounded-xl border border-current/15 bg-transparent px-3 py-2 text-xs">
                  <option value="">{tl("Todos los estados")}</option>{Object.entries(INCIDENT_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{tl(label)}</option>)}
                </select>
                <select value={filtroIncidenciaSeveridad} onChange={(e) => setFiltroIncidenciaSeveridad(e.target.value)} className="rounded-xl border border-current/15 bg-transparent px-3 py-2 text-xs">
                  <option value="">{tl("Todas las gravedades")}</option>{Object.entries(INCIDENT_SEVERITY_LABELS).map(([value, label]) => <option key={value} value={value}>{tl(label)}</option>)}
                </select>
                <select value={filtroIncidenciaZona} onChange={(e) => setFiltroIncidenciaZona(e.target.value)} className="rounded-xl border border-current/15 bg-transparent px-3 py-2 text-xs">
                  <option value="">{tl("Todas las zonas")}</option>{zonasIncidencias.map((zone) => <option key={zone} value={zone}>{zone}</option>)}
                </select>
              </div>

              {incidenciasCargando ? <Card className="p-5 text-center text-xs opacity-70">{tl("Cargando incidencias…")}</Card> : incidenciasFiltradas.length === 0 ? (
                <Card className="p-5 text-center text-xs opacity-70">{incidencias.length ? tl('No hay incidencias que coincidan con estos filtros.') : tl('Todavía no hay incidencias registradas.')}</Card>
              ) : (
                <div className="space-y-3">
                  {incidenciasFiltradas.map((inc) => (
                    <Card key={inc.id} className="p-4 sm:p-5 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-current/10">{inc.id}</span>
                            <span className="text-xs font-bold text-[#F27B91]">{inc.type}</span>
                            <Badge variant={inc.origin === 'public' ? 'success' : 'neutral'}>{inc.origin === 'public' ? tl('Comunidad') : tl('Admin')}</Badge>
                            <Badge variant={inc.severity === 'critical' || inc.severity === 'high' ? 'danger' : inc.severity === 'medium' ? 'warning' : 'neutral'}>{tl(INCIDENT_SEVERITY_LABELS[inc.severity] || inc.severity)}</Badge>
                            <span className="text-[11px] opacity-60">{inc.reported_at ? new Date(inc.reported_at).toLocaleString() : ''}</span>
                          </div>
                          <h3 className="font-bold text-sm">{inc.place_name} · {inc.zone}</h3>
                          <p className="text-xs opacity-75 whitespace-pre-wrap">{inc.description}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <select value={inc.status} aria-label={`${tl('Estado')} ${inc.id}`} disabled={incidenciaGuardando === inc.id} onChange={(e) => cambiarEstadoIncidencia(inc.id, e.target.value)} className="text-xs p-2 rounded-xl font-bold border border-current/15 bg-transparent">
                            {Object.entries(INCIDENT_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{tl(label)}</option>)}
                          </select>
                          <Button type="button" variant="secondary" size="sm" icon={History} onClick={() => alternarHistorialIncidencia(inc.id)}>{tl("Historial")}</Button>
                        </div>
                      </div>
                      {historialAbiertoId === inc.id && (
                        <div className="border-t border-current/10 pt-3 space-y-2">
                          {(incidenciaHistorial[inc.id] || []).length === 0 ? <p className="text-xs opacity-60">{tl("Todavía no hay cambios registrados.")}</p> : incidenciaHistorial[inc.id].map((entry) => (
                            <div key={entry.id} className="flex flex-col sm:flex-row sm:justify-between gap-1 text-xs">
                              <span>{entry.actor_name || entry.actor_user_id || (inc.origin === 'public' ? tl('Comunidad') : tl('Administrador'))} · {entry.action === 'created' ? (inc.origin === 'public' ? tl('envió el reporte') : tl('registró la incidencia')) : `${tl(INCIDENT_STATUS_LABELS[entry.previous_status] || entry.previous_status)} → ${tl(INCIDENT_STATUS_LABELS[entry.new_status] || entry.new_status)}`}{entry.note ? ` · ${entry.note}` : ''}</span>
                              <time className="opacity-60">{new Date(entry.created_at).toLocaleString()}</time>
                            </div>
                          ))}
                        </div>
                      )}
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ============================================================
              PESTAÑA 5: AUDITORÍA DE SEGURIDAD (MALANDROS) Y BITÁCORA
              ============================================================ */}
          {tabActiva === 'auditoria' && (
            <div className="space-y-6">
              {/* BLOQUE DE SEGURIDAD: INTENTOS DE SALTO Y MALANDROS */}
              <Card className="p-5 sm:p-6 border border-rose-500/30 bg-rose-500/[0.03] space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-current/10">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-rose-600/15 text-rose-500 flex items-center justify-center shrink-0">
                      <ShieldAlert className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-serif font-bold text-lg">
                        {tl('Auditoría de Seguridad • Intentos de Salto y Malandros')}
                      </h3>
                      <p className="text-xs opacity-70">
                        {tl('Registro persistente de usuarios que intentaron acceder sin permisos, usar tokens manipulados o saltar rutas protegidas.')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={busquedaMalandro}
                      onChange={(e) => setBusquedaMalandro(e.target.value)}
                      placeholder={tl('Buscar nombre, correo o ruta...')}
                      className="px-3 py-1.5 rounded-xl border border-current/20 bg-transparent text-xs outline-none focus:border-rose-500 w-52"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      icon={RefreshCw}
                      onClick={cargarAuditoria}
                      disabled={cargandoAuditoria}
                    >
                      {cargandoAuditoria ? tl('Cargando...') : tl('Actualizar')}
                    </Button>
                  </div>
                </div>

                {/* KPIs de Seguridad */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-2xl border border-current/10 bg-current/[0.03]">
                    <span className="text-[10px] uppercase font-bold opacity-60 block">{tl('Intentos Bloqueados')}</span>
                    <strong className="font-serif text-2xl text-rose-500">{resumenSeguridad.total_incidents}</strong>
                  </div>
                  <div className="p-3.5 rounded-2xl border border-current/10 bg-current/[0.03]">
                    <span className="text-[10px] uppercase font-bold opacity-60 block">{tl('Malandros Detectados')}</span>
                    <strong className="font-serif text-2xl text-amber-500">{resumenSeguridad.unique_offenders}</strong>
                  </div>
                  <div className="p-3.5 rounded-2xl border border-current/10 bg-current/[0.03]">
                    <span className="text-[10px] uppercase font-bold opacity-60 block">{tl('Pendientes de Revisión')}</span>
                    <strong className="font-serif text-2xl">{resumenSeguridad.pending_incidents}</strong>
                  </div>
                  <div className="p-3.5 rounded-2xl border border-current/10 bg-current/[0.03]">
                    <span className="text-[10px] uppercase font-bold opacity-60 block">{tl('Críticos')}</span>
                    <strong className="font-serif text-2xl text-rose-600">{resumenSeguridad.critical_incidents}</strong>
                  </div>
                </div>

                {/* Ranking de Malandros Detectados */}
                {malandrosDetectados.length > 0 && (
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider opacity-75">
                      {tl('Lista de Malandros Detectados')} ({malandrosDetectados.length})
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {malandrosDetectados
                        .filter((m) => {
                          if (!busquedaMalandro.trim()) return true;
                          const q = busquedaMalandro.toLowerCase();
                          return (
                            String(m.user_name || '').toLowerCase().includes(q) ||
                            String(m.user_email || '').toLowerCase().includes(q) ||
                            String(m.ip_address || '').toLowerCase().includes(q)
                          );
                        })
                        .map((m) => (
                          <div
                            key={m.key}
                            className="p-3.5 rounded-2xl border border-rose-500/25 bg-rose-500/[0.04] flex items-start justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <p className="font-bold text-sm truncate">{m.user_name}</p>
                              <p className="text-[11px] opacity-70 truncate">{m.user_email || tl('Sin correo (Anónimo)')}</p>
                              <p className="text-[10px] font-mono opacity-60">
                                {tl('Rol')}: {m.user_role || '—'} &bull; IP: {m.ip_address || '—'}
                              </p>
                              <p className="text-[10px] text-rose-500 font-semibold truncate">
                                {tl('Último')}: {m.latest_attempt_type}
                              </p>
                            </div>
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-600 text-white shrink-0">
                              {m.total_attempts} {m.total_attempts === 1 ? tl('intento') : tl('intentos')}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {/* Tabla Detallada de Intentos */}
                {incidentesSeguridad.length === 0 ? (
                  <div className="p-5 rounded-2xl border border-dashed border-current/15 text-xs text-center opacity-75">
                    {tl('Sin intentos de intrusión o salto de seguridad registrados todavía.')}
                  </div>
                ) : (
                  <Tabla
                    headers={[
                      tl('Fecha / Hora'),
                      tl('Nombre del Malandro'),
                      tl('Tipo de Salto'),
                      tl('Ruta Atacada'),
                      tl('Detalle / IP'),
                      tl('Estado & Acción')
                    ]}
                  >
                    {incidentesSeguridad
                      .filter((inc) => {
                        if (!busquedaMalandro.trim()) return true;
                        const q = busquedaMalandro.toLowerCase();
                        return (
                          String(inc.user_name || '').toLowerCase().includes(q) ||
                          String(inc.user_email || '').toLowerCase().includes(q) ||
                          String(inc.endpoint || '').toLowerCase().includes(q) ||
                          String(inc.attempt_type || '').toLowerCase().includes(q)
                        );
                      })
                      .map((inc) => (
                        <Tr key={inc.id}>
                          <Td>
                            <span className="text-[11px] opacity-80 whitespace-nowrap">
                              {inc.created_at ? new Date(inc.created_at).toLocaleString() : '—'}
                            </span>
                          </Td>
                          <Td>
                            <div className="text-xs">
                              <strong className="block">{inc.user_name}</strong>
                              <span className="text-[10px] opacity-70">{inc.user_email || tl('Sin correo')}</span>
                            </div>
                          </Td>
                          <Td>
                            <Badge variant={inc.severity === 'critical' ? 'danger' : 'warning'}>
                              {inc.attempt_type}
                            </Badge>
                          </Td>
                          <Td>
                            <span className="font-mono text-[11px] break-all">{inc.endpoint}</span>
                          </Td>
                          <Td>
                            <div className="text-[11px] max-w-[240px]">
                              <p className="opacity-85 line-clamp-2">{inc.details || '—'}</p>
                              <span className="font-mono text-[10px] opacity-60">IP: {inc.ip_address || '—'}</span>
                            </div>
                          </Td>
                          <Td>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge
                                variant={
                                  inc.status === 'bloqueado'
                                    ? 'danger'
                                    : inc.status === 'revisado'
                                    ? 'success'
                                    : 'warning'
                                }
                              >
                                {tl(inc.status)}
                              </Badge>
                              {inc.status !== 'revisado' && (
                                <button
                                  type="button"
                                  disabled={actualizandoIncidenteId === inc.id}
                                  onClick={() => actualizarEstadoIncidente(inc.id, 'revisado')}
                                  className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-emerald-600/15 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-600/25 cursor-pointer"
                                >
                                  {tl('Revisado')}
                                </button>
                              )}
                              {inc.status !== 'bloqueado' && (
                                <button
                                  type="button"
                                  disabled={actualizandoIncidenteId === inc.id}
                                  onClick={() => actualizarEstadoIncidente(inc.id, 'bloqueado')}
                                  className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-rose-600/15 text-rose-600 dark:text-rose-300 hover:bg-rose-600/25 cursor-pointer"
                                >
                                  {tl('Bloquear')}
                                </button>
                              )}
                            </div>
                          </Td>
                        </Tr>
                      ))}
                  </Tabla>
                )}
              </Card>

              <div className="p-4 rounded-2xl bg-current/5 border border-current/10 text-xs flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-emerald-500" />
                  <span>{t('panelExt.auditoriaBanner')}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[11px] opacity-60">GET /api/admin/audit-logs</span>
                </div>
              </div>

              {errorAuditoria && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{errorAuditoria}</span>
                </div>
              )}

              {cargandoAuditoria && auditoriaBackend.length === 0 ? (
                <Card className="p-6 text-xs text-center opacity-75">
                  {tl('Consultando bitácora persistente del backend...')}
                </Card>
              ) : auditoriaBackend.length === 0 ? (
                <Card className="p-6 text-xs text-center opacity-75">
                  {tl('No hay registros en /api/admin/audit-logs todavía.')}
                </Card>
              ) : (
                <>
                  <div className="md:hidden space-y-3">
                    {auditoriaBackend
                      .slice((Math.min(paginaAuditoria, Math.max(1, Math.ceil(auditoriaBackend.length / AUDITORIA_POR_PAGINA))) - 1) * AUDITORIA_POR_PAGINA, Math.min(paginaAuditoria, Math.max(1, Math.ceil(auditoriaBackend.length / AUDITORIA_POR_PAGINA))) * AUDITORIA_POR_PAGINA)
                      .map((a) => (
                      <Card key={a.id} className="p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-[#F27B91] break-all">{a.id}</span>
                          <Badge variant="info">{a.change_type || tl('cambio')}</Badge>
                        </div>
                        <div className="text-[11px] opacity-80 space-y-0.5">
                          <p><strong>{tl('Fecha')}:</strong> {a.created_at ? new Date(a.created_at).toLocaleString() : '—'}</p>
                          <p className="break-all"><strong>{tl('Actor')}:</strong> <span className="font-mono">{a.actor_id || tl('sistema')}</span></p>
                          <p><strong>{tl('Plan')}:</strong> <span className="font-mono">{a.plan_id || '—'} {a.revision != null ? `(rev ${a.revision})` : ''}</span></p>
                          {a.snapshot && (
                            <p className="font-mono text-[10px] opacity-70 break-all pt-1">{JSON.stringify(a.snapshot)}</p>
                          )}
                        </div>
                      </Card>
                    ))}
                  </div>
                  <div className="hidden md:block">
                <Tabla
                  headers={[
                    t('panelExt.thIdEvento'),
                    t('panelExt.thFechaHora'),
                    tl('Actor'),
                    t('panelExt.thAccionEjec'),
                    tl('Plan / Rev.'),
                    tl('Snapshot')
                  ]}
                >
                  {auditoriaBackend
                    .slice((Math.min(paginaAuditoria, Math.max(1, Math.ceil(auditoriaBackend.length / AUDITORIA_POR_PAGINA))) - 1) * AUDITORIA_POR_PAGINA, Math.min(paginaAuditoria, Math.max(1, Math.ceil(auditoriaBackend.length / AUDITORIA_POR_PAGINA))) * AUDITORIA_POR_PAGINA)
                    .map((a) => (
                    <Tr key={a.id}>
                      <Td><span className="font-mono text-xs font-bold text-[#F27B91]">{a.id}</span></Td>
                      <Td>
                        <span className="text-xs opacity-80">
                          {a.created_at ? new Date(a.created_at).toLocaleString() : '—'}
                        </span>
                      </Td>
                      <Td><span className="font-mono text-xs font-semibold">{a.actor_id || tl('sistema')}</span></Td>
                      <Td><Badge variant="info">{a.change_type || tl('cambio')}</Badge></Td>
                      <Td>
                        <span className="font-mono text-xs">
                          {a.plan_id || '—'} {a.revision != null ? `(rev ${a.revision})` : ''}
                        </span>
                      </Td>
                      <Td>
                        <span className="font-mono text-[10px] opacity-70 truncate max-w-[200px] block">
                          {a.snapshot ? JSON.stringify(a.snapshot) : '—'}
                        </span>
                      </Td>
                    </Tr>
                  ))}
                </Tabla>
                  </div>
                  {auditoriaBackend.length > AUDITORIA_POR_PAGINA && (() => {
                    const totalPagsAud = Math.max(1, Math.ceil(auditoriaBackend.length / AUDITORIA_POR_PAGINA));
                    const pagAudSegura = Math.min(paginaAuditoria, totalPagsAud);
                    const inicioAud = (pagAudSegura - 1) * AUDITORIA_POR_PAGINA;
                    return (
                      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 pb-16 md:pr-44 border-t border-current/10 text-xs">
                        <span className="opacity-75 tabular-nums">
                          {tl('Página')} <strong>{pagAudSegura}</strong> / <strong>{totalPagsAud}</strong> &bull;{' '}
                          <strong>{inicioAud + 1}-{Math.min(inicioAud + AUDITORIA_POR_PAGINA, auditoriaBackend.length)}</strong> / {auditoriaBackend.length}
                        </span>
                        <div className="flex items-center gap-1.5 flex-wrap justify-center">
                          <button
                            type="button"
                            disabled={pagAudSegura <= 1}
                            onClick={() => setPaginaAuditoria((p) => Math.max(1, p - 1))}
                            className="px-3 py-1.5 rounded-xl border border-current/15 font-semibold disabled:opacity-40 hover:border-[#F27B91]/50 transition-colors cursor-pointer"
                          >
                            {tl('Anterior')}
                          </button>
                          {Array.from({ length: totalPagsAud }, (_, i) => i + 1)
                            .filter((p) => p === 1 || p === totalPagsAud || Math.abs(p - pagAudSegura) <= 2)
                            .map((p, idx, arr) => {
                              const prev = arr[idx - 1];
                              return (
                                <React.Fragment key={p}>
                                  {prev && p - prev > 1 && <span className="px-1 opacity-50">…</span>}
                                  <button
                                    type="button"
                                    onClick={() => setPaginaAuditoria(p)}
                                    className={`w-8 h-8 rounded-xl font-bold transition-all cursor-pointer ${
                                      pagAudSegura === p
                                        ? 'bg-[#501228] text-white border border-[#F27B91]/50'
                                        : 'border border-current/15 opacity-75 hover:opacity-100'
                                    }`}
                                  >
                                    {p}
                                  </button>
                                </React.Fragment>
                              );
                            })}
                          <button
                            type="button"
                            disabled={pagAudSegura >= totalPagsAud}
                            onClick={() => setPaginaAuditoria((p) => Math.min(totalPagsAud, p + 1))}
                            className="px-3 py-1.5 rounded-xl border border-current/15 font-semibold disabled:opacity-40 hover:border-[#F27B91]/50 transition-colors cursor-pointer"
                          >
                            {tl('Siguiente')}
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                </>
              )}

              {auditoria.length > 0 && (
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-semibold opacity-70">
                    {tl('Eventos locales de esta sesión UI (no persistidos en bitácora del servidor)')}
                  </p>
                  <div className="md:hidden space-y-3">
                    {auditoria.map((a) => (
                      <Card key={a.id} className="p-4 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-[#F27B91]">{a.id}</span>
                          <span className="text-[11px] opacity-75">{a.fecha}</span>
                        </div>
                        <p className="font-bold">{a.accion}</p>
                        <p className="text-[11px] opacity-80">{a.operador} · {a.entidad}</p>
                        <p className="font-mono text-[10px] opacity-60 break-all">{a.hash}</p>
                      </Card>
                    ))}
                  </div>
                  <div className="hidden md:block">
                  <Tabla
                    headers={[
                      t('panelExt.thIdEvento'),
                      t('panelExt.thFechaHora'),
                      t('panelExt.thOpResp'),
                      t('panelExt.thAccionEjec'),
                      t('panelExt.thEntidadAfec'),
                      t('panelExt.thHash')
                    ]}
                  >
                    {auditoria.map(a => (
                      <Tr key={a.id}>
                        <Td><span className="font-mono text-xs font-bold text-[#F27B91]">{a.id}</span></Td>
                        <Td><span className="text-xs opacity-80">{a.fecha}</span></Td>
                        <Td><span className="text-xs font-semibold">{a.operador}</span></Td>
                        <Td><span className="text-xs font-bold">{a.accion}</span></Td>
                        <Td><span className="text-xs">{a.entidad}</span></Td>
                        <Td><span className="font-mono text-[10px] opacity-60 truncate max-w-[120px] block">{a.hash}</span></Td>
                      </Tr>
                    ))}
                  </Tabla>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ============================================================
              PESTAÑA 6: FLOTA SOS GAM
              ============================================================ */}
          {tabActiva === 'flota' && (
            <div className="space-y-6">
              {!flotaConectada && (
                <div role="status" className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
                  {tl('Flota de demostración. No hay unidades conectadas al servidor; el despacho está deshabilitado.')}
                </div>
              )}
              {mensajeFlota && (
                <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  {mensajeFlota}
                </div>
              )}
              {errorFlota && (
                <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-300">{errorFlota}</p>
              )}
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="space-y-1">
                  <h2 className="font-serif font-bold text-2xl text-[#111827] dark:text-white">
                    {t('panelExt.flotaTitulo')}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t('panelExt.flotaSub')}
                  </p>
                </div>
                <Button size="sm" variant="secondary" icon={RefreshCw} onClick={() => cargarFlota(true)}>
                  {tl('Actualizar')}
                </Button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5">
                {(flotaUnidades.length > 0 ? flotaUnidades : UNIDADES_FLOTA).map((u) => {
                  const despachada = u.estado === 'Despachada';
                  return (
                  <Card key={u.id} className="p-6 border-slate-200/80 dark:border-white/10 space-y-4 bg-white dark:bg-[#111827] shadow-sm flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <span className="text-[10px] font-mono font-bold text-[#501228] dark:text-[#F27B91] block uppercase">
                            {u.id}
                          </span>
                          <h3 className="font-serif font-bold text-lg text-[#111827] dark:text-white">
                            {u.nombre}
                          </h3>
                        </div>
                        <Badge variant={despachada ? 'warning' : 'success'}>{u.estado}</Badge>
                      </div>

                      <p className="text-xs text-slate-500 dark:text-slate-400">{u.tipo}</p>

                      <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-white/10 text-xs text-slate-600 dark:text-slate-400">
                        <div className="flex justify-between">
                          <span>{t('panelExt.flotaBase')}</span>
                          <strong className="text-slate-800 dark:text-white">{u.base}</strong>
                        </div>
                        <div className="flex justify-between">
                          <span>{t('panelExt.flotaRespuesta')}</span>
                          <strong className="text-[#501228] dark:text-[#F27B91]">{u.tiempoRespuestaEst}</strong>
                        </div>
                        <div className="flex justify-between items-center">
                          <span>{t('panelExt.flotaBateria')}</span>
                          <div className="flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                            <Battery className="w-3.5 h-3.5" />
                            <span>{u.bateria}%</span>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1 pt-2">
                        <span className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 block">{t('panelExt.flotaEquip')}</span>
                        <div className="flex flex-wrap gap-1">
                          {u.equipamiento.map((eq, i) => (
                            <span key={i} className="text-[10px] bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded">
                              {eq}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-100 dark:border-white/10 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">{t('panelExt.flotaMedico')} {u.veterinario}</span>
                      <Button
                        size="sm"
                        variant={despachada ? 'secondary' : 'primary'}
                        icon={PhoneCall}
                        disabled={!flotaConectada || despachandoUnidadId === u.id}
                        onClick={() => toggleDespachoUnidad(u)}
                      >
                        {despachandoUnidadId === u.id
                          ? tl('Enviando...')
                          : despachada
                            ? tl('Liberar')
                            : t('panelExt.flotaDespachar')}
                      </Button>
                    </div>
                  </Card>
                  );
                })}
              </div>
            </div>
          )}

          {/* ============================================================
              PESTAÑA 7: AJUSTES & UMBRALES
              ============================================================ */}
          {tabActiva === 'ajustes' && (
            <div className="max-w-2xl mx-auto space-y-6">
              <div className="space-y-1">
                <h2 className="font-serif font-bold text-2xl text-[#111827] dark:text-white">
                  {t('panelExt.ajustesTitulo')}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t('panelExt.ajustesSub')}
                </p>
              </div>

              <Card className="p-6 border-slate-200/80 dark:border-white/10 space-y-5 bg-white dark:bg-[#111827] shadow-sm">
                <form onSubmit={handleGuardarAjustes} className="space-y-5">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/10">
                    <div className="space-y-0.5">
                      <span className="text-sm font-semibold text-slate-800 dark:text-white block">
                        {t('panelExt.alertaAsfaltoTitulo')}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {t('panelExt.alertaAsfaltoDesc')}
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      aria-label={t('panelExt.alertaAsfaltoTitulo')}
                      checked={ajustesLocales.alertasAsfaltoCaliente}
                      onChange={(e) => setAjustesLocales({ ...ajustesLocales, alertasAsfaltoCaliente: e.target.checked })}
                      className="w-4 h-4 accent-[#501228] cursor-pointer"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">{t('panelExt.umbralMaxLabel')}</span>
                      <span className="font-bold text-[#501228] dark:text-[#F27B91]">{ajustesLocales.umbralTemperaturaAsfalto} °C</span>
                    </div>
                    <input
                      type="range"
                      aria-label={t('panelExt.umbralMaxLabel')}
                      min="24"
                      max="35"
                      step="1"
                      value={ajustesLocales.umbralTemperaturaAsfalto}
                      onChange={(e) => setAjustesLocales({ ...ajustesLocales, umbralTemperaturaAsfalto: Number(e.target.value) })}
                      className="w-full accent-[#501228] cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/10">
                    <div className="space-y-0.5">
                      <span className="text-sm font-semibold text-slate-800 dark:text-white block">
                        {t('panelExt.avisoAforoTitulo')}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {t('panelExt.avisoAforoDesc')}
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      aria-label={t('panelExt.avisoAforoTitulo')}
                      checked={ajustesLocales.notificarAforoTerrazas}
                      onChange={(e) => setAjustesLocales({ ...ajustesLocales, notificarAforoTerrazas: e.target.checked })}
                      className="w-4 h-4 accent-[#501228] cursor-pointer"
                    />
                  </div>

                  {guardadoAjustes && (
                    <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 rounded-xl text-xs flex items-center gap-2 border border-emerald-200 dark:border-emerald-800/40">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>{t('panelExt.msgAjustesOk')}</span>
                    </div>
                  )}

                  <Button type="submit" variant="primary" icon={Save}>
                    {t('panelExt.btnGuardarPrefs')}
                  </Button>
                </form>
              </Card>

              {/* Gestión de Sesión */}
              <Card className="p-6 border-slate-200/80 dark:border-white/10 space-y-4 bg-white dark:bg-[#111827] shadow-sm">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/10">
                  <div className="space-y-0.5">
                    <span className="text-sm font-semibold text-slate-800 dark:text-white block">
                      {t('panelExt.sesionOpTitulo')}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {t('panelExt.autenticadoComo', {
                        nombre: usuario?.nombre || t('panelExt.rolesLista.admin'),
                        email: usuario?.correo || 'mariana.rojas@gotox.cr'
                      })}
                    </span>
                  </div>
                  <Badge variant="success">{t('panelExt.estadoActivo')}</Badge>
                </div>

                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t('panelExt.sesionNotaTerminal')}
                  </p>
                  <Button
                    variant="danger"
                    size="sm"
                    icon={LogOut}
                    onClick={handleSolicitarCierre}
                    className="shrink-0"
                  >
                    {t('panelExt.btnCerrarSesion')}
                  </Button>
                </div>
              </Card>
            </div>
          )}

          {tabActiva === 'fotos' && <ModeracionFotosPanel />}
          {tabActiva === 'reportes' && <ModeracionReportesPanel />}

          {tabActiva === 'operaciones' && (
            <div className="space-y-6">
              {/* Gestor RAG, Memoria IA y Aprobación de Dueños */}
              <AdminGobernanzaIA />

              {/* Agentes Autónomos */}
              <Card className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#501228] flex items-center justify-center text-white">
                      <Bot className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-serif font-bold text-base">{tl('Agentes Autónomos (/api/admin/agents/*)')}</h3>
                      <p className="text-xs opacity-70">
                        {tl('Estado del scheduler, historial de ejecución y disparo manual por job')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {agentesEstado && (
                      <Badge variant={agentesEstado.scheduler_running ? 'success' : 'warning'}>
                        {agentesEstado.scheduler_running ? tl('Scheduler Activo') : tl('Scheduler Detenido')}
                      </Badge>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      icon={RefreshCw}
                      onClick={cargarAgentes}
                      disabled={cargandoAgentes}
                    >
                      {cargandoAgentes ? tl('Actualizando...') : tl('Actualizar agentes')}
                    </Button>
                  </div>
                </div>

                {errorAgentes && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{errorAgentes}</span>
                  </div>
                )}

                {ultimoResultadoJob && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs space-y-1">
                    <div className="flex items-center gap-2 font-bold">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        {tl('Job ejecutado')}: {ultimoResultadoJob.job} ({ultimoResultadoJob.duration_ms} ms)
                      </span>
                    </div>
                    <pre className="p-2 rounded bg-black/20 text-[11px] overflow-x-auto">
                      {JSON.stringify(ultimoResultadoJob.result, null, 2)}
                    </pre>
                  </div>
                )}

                {cargandoAgentes && !agentesEstado ? (
                  <p className="text-xs opacity-70">{tl('Cargando estado de agentes autónomos...')}</p>
                ) : !agentesEstado?.jobs?.length ? (
                  <p className="text-xs opacity-70">{tl('No se encontraron jobs registrados.')}</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {agentesEstado.jobs.map((job) => (
                      <div
                        key={job.name}
                        className="p-4 rounded-2xl border border-current/15 bg-current/[0.03] flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold">{job.name}</span>
                            <Badge variant={job.active ? 'success' : 'info'}>
                              {job.active ? tl('Programado') : tl('Manual')}
                            </Badge>
                          </div>
                          {job.description && (
                            <p className="text-xs opacity-80">{job.description}</p>
                          )}
                          <div className="flex flex-wrap gap-3 text-[11px] opacity-70 pt-1">
                            <span>{tl('Intervalo')}: {job.interval_seconds ?? '—'} s</span>
                            <span>{tl('Ejecuciones')}: {job.run_count ?? 0}</span>
                            <span>{tl('Duración')}: {job.duration_ms ?? 0} ms</span>
                          </div>
                          <p className="text-[11px] opacity-65">
                            {tl('Última ejecución')}: {job.last_run ? new Date(job.last_run).toLocaleString() : tl('Nunca')}
                          </p>
                          {job.last_result && (
                            <pre className="p-2 rounded-lg bg-slate-900 text-slate-100 text-[10px] overflow-x-auto max-h-24">
                              {JSON.stringify(job.last_result, null, 2)}
                            </pre>
                          )}
                        </div>

                        <div className="flex justify-end">
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            icon={Play}
                            disabled={ejecutandoJob === job.name}
                            onClick={() => ejecutarJobAgente(job.name)}
                          >
                            {ejecutandoJob === job.name ? tl('Ejecutando...') : tl('Ejecutar ahora')}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              {/* Cola de Notificaciones Outbox */}
              <Card className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#501228] flex items-center justify-center text-white">
                      <Bell className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-serif font-bold text-base">{tl('Cola de Notificaciones (/api/admin/notifications*)')}</h3>
                      <p className="text-xs opacity-70">
                        {tl('Estado de entregas Outbox y reintento manual para envíos fallidos o pendientes')}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    icon={RefreshCw}
                    onClick={cargarNotificaciones}
                    disabled={cargandoNotificaciones}
                  >
                    {cargandoNotificaciones ? tl('Actualizando...') : tl('Actualizar cola')}
                  </Button>
                </div>

                {errorNotificaciones && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{errorNotificaciones}</span>
                  </div>
                )}

                {ultimoResultadoRetry && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs space-y-1">
                    <div className="flex items-center gap-2 font-bold">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{tl('Reintento procesado para notificación')} {ultimoResultadoRetry.id}</span>
                    </div>
                    <pre className="p-2 rounded bg-black/20 text-[11px] overflow-x-auto">
                      {JSON.stringify(ultimoResultadoRetry.res, null, 2)}
                    </pre>
                  </div>
                )}

                {notificacionesData?.stats && (
                  <div className="flex flex-wrap gap-2">
                    {Array.isArray(notificacionesData.stats)
                      ? notificacionesData.stats.map((row, idx) => (
                          <div
                            key={row.status || idx}
                            className="px-3 py-1.5 rounded-xl bg-current/5 border border-current/10 text-xs flex items-center gap-2"
                          >
                            <span className="font-semibold uppercase">{row.status ? tl(row.status) : tl('estado')}:</span>
                            <span className="font-mono font-bold">{row.count ?? row.total ?? 0}</span>
                          </div>
                        ))
                      : Object.entries(notificacionesData.stats).map(([clave, valor]) => (
                          <div
                            key={clave}
                            className="px-3 py-1.5 rounded-xl bg-current/5 border border-current/10 text-xs flex items-center gap-2"
                          >
                            <span className="font-semibold uppercase">{tl(clave)}:</span>
                            <span className="font-mono font-bold">{String(valor ?? 0)}</span>
                          </div>
                        ))}
                  </div>
                )}

                {cargandoNotificaciones && !notificacionesData ? (
                  <p className="text-xs opacity-70">{tl('Cargando cola de notificaciones...')}</p>
                ) : !notificacionesData?.recent?.length ? (
                  <p className="text-xs opacity-70">{tl('No hay notificaciones recientes en la cola Outbox.')}</p>
                ) : (
                  <Tabla
                    headers={[
                      'ID',
                      tl('Destinatario'),
                      tl('Tipo'),
                      tl('Estado'),
                      tl('Intentos'),
                      tl('Último error'),
                      tl('Acción')
                    ]}
                  >
                    {notificacionesData.recent.map((notif) => {
                      const puedeReintentar = notif.status !== 'sent';
                      return (
                        <Tr key={notif.id}>
                          <Td><span className="font-mono text-xs">{notif.id}</span></Td>
                          <Td><span className="text-xs font-medium">{notif.recipient || '—'}</span></Td>
                          <Td><span className="font-mono text-xs">{notif.type || '—'}</span></Td>
                          <Td>
                            <Badge
                              variant={
                                notif.status === 'sent'
                                  ? 'success'
                                  : notif.status === 'failed'
                                    ? 'danger'
                                    : 'warning'
                              }
                            >
                              {notif.status}
                            </Badge>
                          </Td>
                          <Td>
                            <span className="font-mono text-xs">
                              {notif.attempts ?? 0}{notif.max_attempts ? `/${notif.max_attempts}` : ''}
                            </span>
                          </Td>
                          <Td>
                            <span className="text-xs text-rose-500 max-w-[200px] truncate block">
                              {notif.last_error || '—'}
                            </span>
                          </Td>
                          <Td>
                            {puedeReintentar ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                disabled={reintentandoNotifId === notif.id}
                                onClick={() => reintentarNotificacion(notif.id)}
                              >
                                {reintentandoNotifId === notif.id ? tl('Reintentando...') : tl('Reintentar')}
                              </Button>
                            ) : (
                              <span className="text-[11px] opacity-60">{tl('Enviada')}</span>
                            )}
                          </Td>
                        </Tr>
                      );
                    })}
                  </Tabla>
                )}
              </Card>
            </div>
          )}

          {tabActiva === 'videos' && <PanelVideosAdmin />}
          {tabActiva === 'correcciones' && <PanelCorreccionesYCola />}
          {tabActiva === 'eventos' && <PanelEventosAdmin />}
        </div>
      </PageWrapper>
    </LayoutPanel>
  );
}
export default Panel;
