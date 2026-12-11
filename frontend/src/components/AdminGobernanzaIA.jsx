import React, { useEffect, useState } from 'react';
import { Database, Brain, Plus, CheckCircle2, XCircle, Building2, RefreshCw, Trash2, AlertTriangle } from 'lucide-react';
import { api } from '../shared/services/api-client';
import { Card } from './ui/Card';
import { Button } from './ui/Button';
import { useIdioma } from '../context/IdiomaContext';

export function AdminGobernanzaIA() {
  const { t, tl } = useIdioma();
  const [docs, setDocs] = useState([]);
  const [memoryStats, setMemoryStats] = useState([]);
  const [owners, setOwners] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [creandoDoc, setCreandoDoc] = useState(false);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [nuevoDoc, setNuevoDoc] = useState({ title: '', category: 'terrazas_pet_friendly', tags: '', content: '' });
  const [mensaje, setMensaje] = useState('');
  const [docEliminar, setDocEliminar] = useState(null); // { id, title, paso: 1 | 2, confirmadoCheck: false }
  const [eliminandoDoc, setEliminandoDoc] = useState(false);

  const cargarTodo = async () => {
    setCargando(true);
    try {
      const [ragRes, ownersRes] = await Promise.all([
        api.get('/admin/rag-memory-overview').catch(() => ({ docs: [], memory_stats: [] })),
        api.get('/admin/place-owners').catch(() => ({ owners: [] })),
      ]);
      setDocs(Array.isArray(ragRes?.docs) ? ragRes.docs : []);
      setMemoryStats(Array.isArray(ragRes?.memory_stats) ? ragRes.memory_stats : []);
      setOwners(Array.isArray(ownersRes?.owners) ? ownersRes.owners : []);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarTodo();
  }, []);

  const toggleDoc = async (id) => {
    try {
      await api.patch(`/admin/rag-documents/${id}/toggle`, {});
      await cargarTodo();
    } catch (err) {
      setMensaje(err?.message || tl('No se pudo actualizar el documento RAG.'));
    }
  };

  const iniciarEliminacionDoc = (doc) => {
    setDocEliminar({
      id: doc.id,
      title: doc.title,
      paso: 1,
      confirmadoCheck: false
    });
  };

  const confirmarEliminacionFinal = async () => {
    if (!docEliminar?.id || docEliminar.paso !== 2 || !docEliminar.confirmadoCheck) return;
    setEliminandoDoc(true);
    setMensaje('');
    try {
      await api.delete(`/admin/rag-documents/${encodeURIComponent(docEliminar.id)}`);
      setMensaje(`${tl('Documento RAG')} «${docEliminar.title}» ${tl('eliminado permanentemente.')}`);
      setDocEliminar(null);
      await cargarTodo();
    } catch (err) {
      setMensaje(err?.message || tl('No se pudo eliminar el documento RAG.'));
    } finally {
      setEliminandoDoc(false);
    }
  };

  const crearDoc = async (e) => {
    e.preventDefault();
    setCreandoDoc(true);
    setMensaje('');
    try {
      await api.post('/admin/rag-documents', nuevoDoc);
      setNuevoDoc({ title: '', category: 'terrazas_pet_friendly', tags: '', content: '' });
      setMostrarForm(false);
      setMensaje(tl('Documento RAG guardado en Supabase y disponible para Argos.'));
      await cargarTodo();
    } catch (err) {
      setMensaje(err?.message || tl('Error al crear el documento RAG.'));
    } finally {
      setCreandoDoc(false);
    }
  };

  const actualizarDueno = async (id, status) => {
    try {
      await api.patch(`/admin/place-owners/${id}/status`, { status });
      await cargarTodo();
    } catch (err) {
      setMensaje(err?.message || tl('No se pudo actualizar la solicitud del dueño.'));
    }
  };

  const totalesPorAgente = memoryStats.reduce((acc, row) => {
    const k = row.provider || 'otro';
    acc[k] = (acc[k] || 0) + Number(row.total || 0);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      {mensaje && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs font-semibold text-emerald-400">
          {mensaje}
        </div>
      )}

      {/* 1. Gestor de Base de Conocimiento RAG & Memoria IA */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#55152D] text-white flex items-center justify-center">
              <Brain className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-lg">{t('modulosExt.admRagTitulo')}</h3>
              <p className="text-xs opacity-75">
                {tl('Documentos activos en Supabase')} ({docs.filter((d) => Number(d.is_active) === 1).length}/{docs.length}) {tl('y memoria persistente de agentes')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" icon={RefreshCw} onClick={cargarTodo} disabled={cargando}>
              {tl('Actualizar')}
            </Button>
            <Button variant="primary" icon={Plus} onClick={() => setMostrarForm((v) => !v)}>
              {tl('Nuevo RAG')}
            </Button>
          </div>
        </div>

        {/* Contadores de memoria por agente */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { key: 'gemini', label: 'Argos (Gemini)' },
            { key: 'deepseek', label: 'Copiloto DeepSeek' },
            { key: 'places_agent', label: 'Agente Restaurantes' },
            { key: 'video_agent', label: 'Agente Videos' },
          ].map((ag) => (
            <div key={ag.key} className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 px-3 py-2">
              <span className="block text-[10px] uppercase tracking-wider opacity-70">{tl(ag.label)}</span>
              <span className="font-bold text-base tabular-nums">{totalesPorAgente[ag.key] || 0} msgs</span>
            </div>
          ))}
        </div>

        {mostrarForm && (
          <form onSubmit={crearDoc} className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder={tl('Título del documento RAG (ej. Parques de perros en Heredia)')}
                value={nuevoDoc.title}
                onChange={(e) => setNuevoDoc((p) => ({ ...p, title: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
              <input
                type="text"
                placeholder={tl('Etiquetas separadas por coma (ej. heredia,parques,perros)')}
                value={nuevoDoc.tags}
                onChange={(e) => setNuevoDoc((p) => ({ ...p, tags: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <textarea
              required
              rows={3}
              placeholder={tl('Contenido verificado que Argos usará para responder a los usuarios...')}
              value={nuevoDoc.content}
              onChange={(e) => setNuevoDoc((p) => ({ ...p, content: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setMostrarForm(false)}>{tl('Cancelar')}</Button>
              <Button type="submit" variant="primary" disabled={creandoDoc}>
                {creandoDoc ? tl('Guardando...') : tl('Guardar en Supabase')}
              </Button>
            </div>
          </form>
        )}

        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {docs.map((doc) => {
            const activo = Number(doc.is_active) === 1;
            const enConfirmacion = docEliminar?.id === doc.id;
            return (
              <div
                key={doc.id}
                className="rounded-xl border border-slate-200 dark:border-white/10 px-3.5 py-2.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Database className="w-3.5 h-3.5 text-[#F27B91] shrink-0" />
                      <span className="font-semibold text-xs truncate">{doc.title}</span>
                    </div>
                    <span className="text-[10px] opacity-65">{doc.category} • {doc.id}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleDoc(doc.id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition-colors ${
                        activo
                          ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30 hover:bg-emerald-500/25'
                          : 'bg-slate-500/15 text-slate-400 border-slate-400/30 hover:bg-slate-500/25'
                      }`}
                    >
                      {activo ? tl('Activo') : tl('Inactivo')}
                    </button>
                    <button
                      type="button"
                      onClick={() => iniciarEliminacionDoc(doc)}
                      title={tl('Eliminar documento RAG')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border border-rose-500/35 bg-rose-500/15 text-rose-500 hover:bg-rose-600 hover:text-white cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{tl('Eliminar')}</span>
                    </button>
                  </div>
                </div>

                {enConfirmacion && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs space-y-2.5">
                    <div className="flex items-start gap-2 text-rose-400">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        {docEliminar.paso === 1 ? (
                          <p className="font-semibold">
                            {tl('Verificación 1 de 2: ¿Seguro que deseas eliminar el documento')} «{doc.title}»?
                          </p>
                        ) : (
                          <p className="font-semibold">
                            {tl('Verificación 2 de 2 (Irreversible): El documento se borrará permanentemente de Supabase y dejará de alimentar a Argos.')}
                          </p>
                        )}
                      </div>
                    </div>

                    {docEliminar.paso === 2 && (
                      <label className="flex items-center gap-2 text-[11px] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={docEliminar.confirmadoCheck}
                          onChange={(e) =>
                            setDocEliminar((prev) =>
                              prev ? { ...prev, confirmadoCheck: e.target.checked } : null
                            )
                          }
                          className="w-3.5 h-3.5 rounded accent-rose-600"
                        />
                        <span>{t('modulosExt.admConfirmar2')}</span>
                      </label>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setDocEliminar(null)}
                        disabled={eliminandoDoc}
                        className="px-3 py-1 rounded-lg text-[11px] font-semibold border border-current/20 hover:bg-current/10 cursor-pointer"
                      >
                        {tl('Cancelar')}
                      </button>
                      {docEliminar.paso === 1 ? (
                        <button
                          type="button"
                          onClick={() =>
                            setDocEliminar((prev) => (prev ? { ...prev, paso: 2 } : null))
                          }
                          className="px-3 py-1 rounded-lg text-[11px] font-bold bg-amber-600 hover:bg-amber-700 cursor-pointer"
                          style={{ color: '#FFFFFF' }}
                        >
                          {tl('Sí, continuar (1/2)')}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!docEliminar.confirmadoCheck || eliminandoDoc}
                          onClick={confirmarEliminacionFinal}
                          className="px-3 py-1 rounded-lg text-[11px] font-bold bg-rose-600 hover:bg-rose-700 disabled:opacity-45 cursor-pointer"
                          style={{ color: '#FFFFFF' }}
                        >
                          {eliminandoDoc ? tl('Eliminando...') : tl('Eliminar definitivamente (2/2)')}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {/* 2. Cola de Aprobación de Dueños (place_owners) */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#55152D] text-white flex items-center justify-center">
            <Building2 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-serif font-bold text-lg">{tl('Solicitudes de Propietarios de Locales')}</h3>
            <p className="text-xs opacity-75">{tl('Aprueba o rechaza reclamos verificados de dueños (`place_owners`)')}</p>
          </div>
        </div>

        {owners.length === 0 ? (
          <p className="text-xs opacity-70">{tl('No hay solicitudes de propietarios registradas en este momento.')}</p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {owners.map((ow) => (
              <div
                key={ow.id}
                className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-xs truncate">{ow.place_name || ow.place_id}</p>
                  <p className="text-[11px] opacity-70">
                    {ow.business_email || tl('Sin correo')} • {tl('Estado')}: <strong>{ow.status}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => actualizarDueno(ow.id, 'verified')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 hover:bg-emerald-500/25 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> {tl('Aprobar')}
                  </button>
                  <button
                    type="button"
                    onClick={() => actualizarDueno(ow.id, 'rejected')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30 hover:bg-rose-500/25 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" /> {tl('Rechazar')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

export default AdminGobernanzaIA;
