const express = require('express');
const router = express.Router();
const adminController = require('./admin-controller');
const incidentsController = require('./incidents-controller');
const placeCorrectionReviewController = require('./place-correction-review-controller');
const a11yAdminController = require('../accessibility/a11y-admin-controller');
const { requireAdminOrN8nService } = require('../../shared/middlewares/n8n-service-auth');
const { aiLimiter } = require('../../shared/middlewares/rate-limiter');

// La credencial de n8n solo admite las operaciones concretas usadas por los workflows.
router.use(requireAdminOrN8nService([
  { method: 'GET', path: /^\/pet-automation\/events$/ },
  { method: 'GET', path: /^\/pet-automation\/review-queue$/ },
  { method: 'GET', path: /^\/place-owners$/ },
  { method: 'POST', path: /^\/pet-automation\/confirmations$/ },
  { method: 'POST', path: /^\/pet-automation\/events\/[^/]+\/acknowledge$/ },
  { method: 'POST', path: /^\/agents\/daily-briefing\/run$/ },
  { method: 'GET', path: /^\/corrections$/ },
  { method: 'GET', path: /^\/duplicates$/ },
  { method: 'GET', path: /^\/security-incidents$/ },
]));

// Bandeja persistente de incidencias urbanas
router.get('/incidents', (req, res, next) => incidentsController.list(req, res, next));
router.post('/incidents', (req, res, next) => incidentsController.create(req, res, next));
router.patch('/incidents/:id/status', (req, res, next) => incidentsController.updateStatus(req, res, next));
router.get('/incidents/:id/history', (req, res, next) => incidentsController.history(req, res, next));

// Gestión de usuarios registrados (solo administradores exclusivos)
router.get('/users', (req, res, next) => adminController.listUsers(req, res, next));

// Flota de Ambulancias SOS GAM
router.get('/fleet', (req, res, next) => adminController.listFleet(req, res, next));
router.patch('/fleet/:id/dispatch', (req, res, next) => adminController.dispatchFleetUnit(req, res, next));

// Gestión y reprogramación de eventos
router.patch('/events/:id', (req, res, next) => adminController.patchEvent(req, res, next));

// Catálogo de locales y candado humano
router.get('/places', (req, res, next) => adminController.listPlaces(req, res, next));
router.post('/places', (req, res, next) => adminController.createPlace(req, res, next));
router.put('/places/:id', (req, res, next) => adminController.updatePlace(req, res, next));
router.patch('/places/:id/operational-status', (req, res, next) => adminController.updatePlaceOperationalStatus(req, res, next));
router.patch('/places/:id/telemetry', (req, res, next) => adminController.updatePlaceTelemetry(req, res, next));
router.put('/places/:id/lock', (req, res, next) => adminController.setPlaceLock(req, res, next));
router.get('/duplicates', (req, res, next) => adminController.getDuplicateCandidates(req, res, next));
router.post('/merge-duplicates', (req, res, next) => adminController.mergePlaces(req, res, next));

// Cola de correcciones propuestas por comercios/usuarios
router.get('/corrections', (req, res, next) => placeCorrectionReviewController.listCorrections(req, res, next));
router.post('/corrections/:id/decision', (req, res, next) => placeCorrectionReviewController.decideCorrection(req, res, next));

// Monitoreo de notificaciones y reintentos manuales
router.get('/notifications', (req, res, next) => adminController.getNotificationsStatus(req, res, next));
router.post('/notifications/:id/retry', (req, res, next) => adminController.retryNotification(req, res, next));

// Orquestador de agentes autónomos y ejecución forzada
router.get('/agents/status', (req, res) => adminController.getAgentsStatus(req, res));
router.post('/agents/:jobName/run', (req, res, next) => adminController.runAgentJob(req, res, next));

// Catálogo «Videos para cuidar a tu mascota»
router.use('/pet-videos', require('../vet-hub').petCareVideosAdminRoutes);

// Telemetría del copiloto IA, panorama general y consultas supervisadas con DeepSeek
router.get('/platform-overview', (req, res, next) => adminController.getPlatformOverview(req, res, next));
router.get('/telemetry', (req, res) => adminController.getCopilotTelemetry(req, res));
router.get('/ai/context', (req, res, next) => adminController.getAdminAiContext(req, res, next));
router.post('/ai/query', aiLimiter, (req, res, next) => adminController.runAdminAiQuery(req, res, next));
router.post('/ai/execute-action', aiLimiter, (req, res, next) => adminController.executeAdminAiAction(req, res, next));
router.get('/audit-logs', (req, res, next) => adminController.getAuditLogs(req, res, next));
router.get('/security-incidents', (req, res, next) => adminController.getSecurityIncidents(req, res, next));
router.patch('/security-incidents/:id', (req, res, next) => adminController.updateSecurityIncidentStatus(req, res, next));
router.get('/accessibility/barrier-reports', (req, res, next) => a11yAdminController.listBarrierReports(req, res, next));
router.patch('/accessibility/barrier-reports/:id', (req, res, next) => a11yAdminController.updateBarrierReportStatus(req, res, next));

// Gestión administrativa de usuarios y roles
router.get('/users', (req, res, next) => adminController.listUsers(req, res, next));
router.patch('/users/:id/role', (req, res, next) => adminController.updateUserRole(req, res, next));
router.patch('/users/:id/status', (req, res, next) => adminController.updateUserStatus(req, res, next));

// Verificación pet-friendly de establecimientos y automatización n8n
router.put('/places/:id/pet-policy', (req, res, next) => adminController.upsertPlacePetPolicy(req, res, next));
router.post('/places/:id/pet-confirm', (req, res, next) => adminController.confirmPlacePetPolicy(req, res, next));
router.post('/places/:id/pet-outdated', (req, res, next) => adminController.markPlacePetOutdated(req, res, next));
router.post('/places/:id/pet-resolve-conflict', (req, res, next) => adminController.resolvePlacePetConflict(req, res, next));
router.delete('/places/:id/pet-confirm', (req, res, next) => adminController.withdrawPlacePetConfirmation(req, res, next));
router.get('/pet-automation/events', (req, res, next) => adminController.scanPetAutomationEvents(req, res, next));
router.get('/pet-automation/review-queue', (req, res, next) => adminController.getPetReviewQueue(req, res, next));
router.post('/pet-automation/events/:id/acknowledge', (req, res, next) => adminController.acknowledgePetAutomationEvent(req, res, next));
router.post('/pet-automation/detect-hints', (req, res, next) => adminController.runPetHintDetectionBatch(req, res, next));
router.post('/pet-automation/confirmations', (req, res, next) => adminController.recordPetAutomationConfirmation(req, res, next));

const crypto = require('node:crypto');
const { query, execute } = require('../../shared/config/database');
const { success, created, notFound, badRequest } = require('../../shared/utils/http-response');
const ragService = require('../rag/rag-service');

// Gestor de Base de Conocimiento RAG y Memoria de Agentes IA
router.get('/rag-memory-overview', async (req, res, next) => {
  try {
    await ragService.ensureInitialized();
    const docs = await query(
      `SELECT id, title, category, source_type, is_active, updated_at FROM rag_documents ORDER BY is_active DESC, id ASC`
    );
    const memoryStats = await query(
      `SELECT provider, role, COUNT(*) AS total FROM ai_chat_messages GROUP BY provider, role ORDER BY provider ASC`
    ).catch(() => []);
    return success(res, { docs: docs || [], memory_stats: memoryStats || [] });
  } catch (err) {
    next(err);
  }
});

router.post('/rag-documents', async (req, res, next) => {
  try {
    await ragService.ensureInitialized();
    const title = String(req.body?.title || '').trim();
    const category = String(req.body?.category || 'general').trim();
    const tags = String(req.body?.tags || '').trim();
    const content = String(req.body?.content || '').trim();
    if (title.length < 3 || content.length < 20) {
      return badRequest(res, 'Ingresa un título y contenido de al menos 20 caracteres.');
    }
    const id = `rag_admin_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
    const hash = crypto.createHash('sha256').update(content).digest('hex');
    await execute(
      `INSERT INTO rag_documents (id, title, category, source_type, source_ref, tags, content, content_hash, is_active) VALUES (?, ?, ?, 'admin_upload', 'admin_panel', ?, ?, ?, 1)`,
      [id, title, category, tags, content, hash]
    );
    ragService.invalidateCache();
    return created(res, { id, title, category, is_active: 1 });
  } catch (err) {
    next(err);
  }
});

router.patch('/rag-documents/:id/toggle', async (req, res, next) => {
  try {
    await ragService.ensureInitialized();
    const rows = await query(`SELECT is_active FROM rag_documents WHERE id = ? LIMIT 1`, [req.params.id]);
    if (!rows?.length) return notFound(res, 'Documento RAG no encontrado.');
    const nextState = Number(rows[0].is_active) === 1 ? 0 : 1;
    await execute(`UPDATE rag_documents SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [nextState, req.params.id]);
    ragService.invalidateCache();
    return success(res, { id: req.params.id, is_active: nextState });
  } catch (err) {
    next(err);
  }
});

router.delete('/rag-documents/:id', async (req, res, next) => {
  try {
    await ragService.ensureInitialized();
    const rows = await query(`SELECT id, title FROM rag_documents WHERE id = ? LIMIT 1`, [req.params.id]);
    if (!rows?.length) return notFound(res, 'Documento RAG no encontrado.');
    await execute(`DELETE FROM rag_documents WHERE id = ?`, [req.params.id]);
    ragService.invalidateCache();
    return success(res, { deleted: true, id: req.params.id, title: rows[0].title });
  } catch (err) {
    next(err);
  }
});

// Cola de aprobación de dueños de locales (place_owners)
router.get('/place-owners', async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT po.id, po.place_id, po.user_id, po.status, po.business_email, po.business_phone, po.verification_method, po.created_at, p.name AS place_name
       FROM place_owners po
       LEFT JOIN places p ON p.id = po.place_id
       ORDER BY po.created_at DESC LIMIT 50`
    ).catch(() => []);
    return success(res, { owners: rows || [] });
  } catch (err) {
    next(err);
  }
});

router.patch('/place-owners/:id/status', async (req, res, next) => {
  try {
    const status = String(req.body?.status || '').trim();
    if (!['verified', 'rejected', 'pending'].includes(status)) {
      return badRequest(res, 'Estado inválido (usa verified, rejected o pending).');
    }
    await execute(`UPDATE place_owners SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [status, req.params.id]);
    return success(res, { id: req.params.id, status });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
