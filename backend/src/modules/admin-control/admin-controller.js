const adminService = require('./admin-service');
const adminAiCopilotService = require('./admin-ai-copilot-service');
const petVerificationService = require('./pet-verification-service');
const petPolicyHintDetector = require('./pet-policy-hint-detector');
const placesRepository = require('../places/places-repository');
const notificationService = require('../notifications/notification-service');
const deepSeekClient = require('../../shared/config/deepseek-config');
const { scheduler } = require('../../autonomous-agents');
const { success, created, notFound, badRequest } = require('../../shared/utils/http-response');
const securityAuditService = require('../../shared/services/security-audit-service');
const hashChainService = require('../../shared/audit/hash-chain-service');

class AdminController {
  async listPlaces(req, res, next) {
    try {
      const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 200, 1), 500);
      const places = await placesRepository.findAll({ limit });
      return success(res, Array.isArray(places) ? places : []);
    } catch (err) {
      next(err);
    }
  }

  async updatePlaceOperationalStatus(req, res, next) {
    try {
      const allowedStatuses = ['optimal', 'capacity_alert', 'noise_alert', 'moderate'];
      const status = req.body?.status;
      if (!allowedStatuses.includes(status)) {
        return badRequest(res, `status debe ser uno de: ${allowedStatuses.join(', ')}`);
      }

      const place = await placesRepository.findById(req.params.id);
      if (!place) return notFound(res, 'Lugar no encontrado');

      const operationalStatus = {
        status,
        updated_at: new Date().toISOString(),
        updated_by: req.user?.id || null,
      };
      const updated = await placesRepository.update(place.id, {
        attributes_metadata: {
          ...(place.attributes_metadata || {}),
          operational_status: operationalStatus,
        },
      });
      if (!updated) return notFound(res, 'Lugar no encontrado');
      const audit = await hashChainService.recordBlock({
        recordId: place.id,
        entityType: 'place_operational_status',
        action: 'update',
        actorId: req.user?.id || null,
        data: { previous: place.attributes_metadata?.operational_status?.status || null, next: status },
      });

      return success(res, {
        ...updated,
        operational_status: operationalStatus,
        audit_recorded: audit.verified === true,
      });
    } catch (err) {
      next(err);
    }
  }

  async updatePlaceTelemetry(req, res, next) {
    try {
      const aforoActual = Number.parseInt(req.body?.aforo_actual, 10);
      const aforoMaximo = Number.parseInt(req.body?.aforo_maximo, 10);
      const ruidoDb = Number(req.body?.ruido_db);
      const sensorLabel = String(req.body?.sensor_label || 'Estación Local').trim().slice(0, 80);

      if (!Number.isInteger(aforoActual) || aforoActual < 0 || aforoActual > 500) {
        return badRequest(res, 'aforo_actual debe ser un entero entre 0 y 500.');
      }
      if (!Number.isInteger(aforoMaximo) || aforoMaximo < 1 || aforoMaximo > 500) {
        return badRequest(res, 'aforo_maximo debe ser un entero entre 1 y 500.');
      }
      if (!Number.isFinite(ruidoDb) || ruidoDb < 0 || ruidoDb > 140) {
        return badRequest(res, 'ruido_db debe ser un número entre 0 y 140 dB.');
      }

      const place = await placesRepository.findById(req.params.id);
      if (!place) return notFound(res, 'Lugar no encontrado');

      const telemetry = {
        aforo_actual: aforoActual,
        aforo_maximo: aforoMaximo,
        ruido_db: Math.round(ruidoDb * 10) / 10,
        sensor_label: sensorLabel || 'Estación Local',
        updated_at: new Date().toISOString(),
        updated_by: req.user?.id || null,
      };

      const updated = await placesRepository.update(place.id, {
        attributes_metadata: {
          ...(place.attributes_metadata || {}),
          telemetry,
        },
      });
      if (!updated) return notFound(res, 'Lugar no encontrado');

      const audit = await hashChainService.recordBlock({
        recordId: place.id,
        entityType: 'place_telemetry',
        action: 'update',
        actorId: req.user?.id || null,
        data: { previous: place.attributes_metadata?.telemetry || null, next: telemetry },
      });

      return success(res, {
        ...updated,
        telemetry,
        audit_recorded: audit.verified === true,
      });
    } catch (err) {
      next(err);
    }
  }

  async patchEvent(req, res, next) {
    try {
      const { status, start_time, end_time } = req.body || {};
      const allowedStatuses = ['published', 'rescheduled', 'cancelled'];
      if (!allowedStatuses.includes(status)) {
        return badRequest(res, `status debe ser uno de: ${allowedStatuses.join(', ')}`);
      }

      let normalizedStart = null;
      let normalizedEnd = null;
      if (status === 'rescheduled') {
        const start = new Date(start_time);
        const end = new Date(end_time);
        if (!start_time || !end_time || !Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
          return badRequest(res, 'Para reprogramar indica fechas válidas y una hora de fin posterior al inicio.');
        }
        normalizedStart = start.toISOString();
        normalizedEnd = end.toISOString();
      }

      const result = await adminService.updateEventStatus(req.params.id, status, normalizedStart, normalizedEnd);
      return success(res, result);
    } catch (err) {
      if (err.message === 'EVENT_NOT_FOUND') return notFound(res, 'Evento no encontrado');
      next(err);
    }
  }

  async createPlace(req, res, next) {
    try {
      const place = await placesRepository.create(req.body);
      return created(res, place);
    } catch (err) {
      next(err);
    }
  }

  async updatePlace(req, res, next) {
    try {
      const updated = await placesRepository.update(req.params.id, req.body);
      if (!updated) return notFound(res, 'Lugar no encontrado');
      return success(res, updated);
    } catch (err) {
      next(err);
    }
  }

  async setPlaceLock(req, res, next) {
    try {
      const { verified_by_admin } = req.body;
      const updated = await adminService.setPlaceVerificationLock(req.params.id, Boolean(verified_by_admin));
      return success(res, updated);
    } catch (err) {
      next(err);
    }
  }

  async getDuplicateCandidates(req, res, next) {
    try {
      const dupes = await adminService.findDuplicatePlaces();
      return success(res, dupes);
    } catch (err) {
      next(err);
    }
  }

  async mergePlaces(req, res, next) {
    try {
      const { primary_id, duplicate_id } = req.body || {};
      if (!primary_id || !duplicate_id) return badRequest(res, 'primary_id y duplicate_id son requeridos');

      const result = await adminService.mergePlaces(primary_id, duplicate_id);
      return success(res, result);
    } catch (err) {
      if (err.message === 'PLACE_MERGE_INVALID') return badRequest(res, 'Selecciona dos locales distintos para fusionar.');
      if (err.message === 'PLACE_NOT_FOUND') return notFound(res, 'Uno de los locales no existe.');
      next(err);
    }
  }

  async getNotificationsStatus(req, res, next) {
    try {
      const status = await notificationService.getQueueStatus();
      return success(res, status);
    } catch (err) {
      next(err);
    }
  }

  async retryNotification(req, res, next) {
    try {
      const result = await notificationService.retryFailedNotification(req.params.id);
      return success(res, result);
    } catch (err) {
      next(err);
    }
  }

  async getCopilotTelemetry(req, res) {
    return success(res, {
      ai_metrics: deepSeekClient.getMetrics(),
      agent_scheduler: scheduler.getStatus(),
    });
  }

  async getAdminAiContext(req, res, next) {
    try {
      const snapshot = await adminAiCopilotService.buildOperationalSnapshot();
      return success(res, {
        provider: 'DeepSeek Cloud (Admin)',
        is_key_configured: deepSeekClient.isConfigured(),
        allowed_actions: adminAiCopilotService.getAllowedActionsCatalog(),
        operational_snapshot: snapshot,
      });
    } catch (err) {
      next(err);
    }
  }

  async runAdminAiQuery(req, res, next) {
    try {
      const { prompt, model, include_context } = req.body || {};
      const data = await adminAiCopilotService.runAdminQuery({
        prompt,
        model: model || null,
        includeContext: include_context !== false,
        actorUserId: req.user?.id || null,
        req,
      });
      return success(res, data);
    } catch (err) {
      if (err.status === 400) return badRequest(res, err.message);
      next(err);
    }
  }

  async executeAdminAiAction(req, res, next) {
    try {
      const { action_type, params, confirmed } = req.body || {};
      const data = await adminAiCopilotService.executeApprovedAction({
        actionType: action_type,
        params: params || {},
        confirmed: confirmed === true,
        actorUserId: req.user?.id || null,
        req,
      });
      return success(res, data);
    } catch (err) {
      if (err.status === 400) return badRequest(res, err.message);
      if (err.status === 404) return notFound(res, err.message);
      next(err);
    }
  }

  async getAgentsStatus(req, res) {
    return success(res, scheduler.getStatus());
  }

  async runAgentJob(req, res, next) {
    try {
      const { jobName } = req.params;
      const result = await scheduler.runJob(jobName);
      return success(res, result);
    } catch (err) {
      if (err.message.includes('Tarea de agente no encontrada')) {
        return notFound(res, err.message);
      }
      next(err);
    }
  }

  async getAuditLogs(req, res, next) {
    try {
      const logs = await adminService.getAuditLogs();
      return success(res, logs);
    } catch (err) {
      next(err);
    }
  }

  async getSecurityIncidents(req, res, next) {
    try {
      const { limit, status } = req.query || {};
      const data = await securityAuditService.listSecurityIncidents({ limit, status });
      return success(res, data);
    } catch (err) {
      next(err);
    }
  }

  async updateSecurityIncidentStatus(req, res, next) {
    try {
      const { status } = req.body || {};
      if (!status) return badRequest(res, 'El campo status es requerido');
      const updated = await securityAuditService.updateSecurityIncidentStatus(req.params.id, status);
      if (!updated) return notFound(res, 'Incidente de seguridad no encontrado');
      return success(res, { incident: updated });
    } catch (err) {
      if (err.message === 'Estado de incidente inválido') {
        return badRequest(res, err.message);
      }
      next(err);
    }
  }

  async listUsers(req, res, next) {
    try {
      const { role, search } = req.query || {};
      const users = await adminService.listUsers({ role, search });
      return success(res, { users, total: users.length });
    } catch (err) {
      next(err);
    }
  }

  async updateUserRole(req, res, next) {
    try {
      const { role } = req.body || {};
      if (!role) return badRequest(res, 'El campo role es requerido');

      const updated = await adminService.updateUserRole(req.params.id, role, req.user?.id || null, req);
      return success(res, { user: updated });
    } catch (err) {
      if (err.message === 'INVALID_ROLE') {
        return badRequest(res, 'Rol inválido. Roles permitidos: admin, organizer, merchant, business_owner, client');
      }
      if (err.message === 'CANNOT_DEMOTE_SELF') {
        return badRequest(res, 'No puedes quitarte el rol admin a tu propia sesión');
      }
      if (err.message === 'USER_NOT_FOUND') {
        return notFound(res, 'Usuario no encontrado');
      }
      next(err);
    }
  }

  async updateUserStatus(req, res, next) {
    try {
      const { suspended } = req.body || {};
      if (typeof suspended !== 'boolean') {
        return badRequest(res, 'El campo suspended (boolean) es requerido');
      }
      const updated = await adminService.updateUserStatus(
        req.params.id,
        suspended,
        req.user?.id || null,
        req
      );
      return success(res, { user: updated });
    } catch (err) {
      if (err.message === 'CANNOT_SUSPEND_SELF') {
        return badRequest(res, 'No puedes suspender tu propia cuenta administrativa');
      }
      if (err.message === 'USER_NOT_FOUND') {
        return notFound(res, 'Usuario no encontrado');
      }
      next(err);
    }
  }

  async upsertPlacePetPolicy(req, res, next) {
    try {
      const result = await petVerificationService.upsertPetPolicy(
        req.params.id,
        req.body,
        req.user?.id || 'usr_admin_1',
        req
      );
      return success(res, result);
    } catch (err) {
      if (err.status === 404) return notFound(res, err.message);
      if (err.status === 400) return badRequest(res, err.message);
      next(err);
    }
  }

  async confirmPlacePetPolicy(req, res, next) {
    try {
      const result = await petVerificationService.confirmVerification(
        req.params.id,
        req.body,
        req.user?.id || 'usr_admin_1',
        req
      );
      return success(res, result);
    } catch (err) {
      if (err.status === 404) return notFound(res, err.message);
      if (err.status === 400) return badRequest(res, err.message);
      next(err);
    }
  }

  async markPlacePetOutdated(req, res, next) {
    try {
      const result = await petVerificationService.markOutdated(
        req.params.id,
        req.body,
        req.user?.id || 'usr_admin_1',
        req
      );
      return success(res, result);
    } catch (err) {
      if (err.status === 404) return notFound(res, err.message);
      next(err);
    }
  }

  async resolvePlacePetConflict(req, res, next) {
    try {
      const result = await petVerificationService.resolveConflict(
        req.params.id,
        req.body,
        req.user?.id || 'usr_admin_1',
        req
      );
      return success(res, result);
    } catch (err) {
      if (err.status === 404) return notFound(res, err.message);
      if (err.status === 400) return badRequest(res, err.message);
      next(err);
    }
  }

  async withdrawPlacePetConfirmation(req, res, next) {
    try {
      const result = await petVerificationService.withdrawConfirmation(
        req.params.id,
        req.body,
        req.user?.id || 'usr_admin_1',
        req
      );
      return success(res, result);
    } catch (err) {
      if (err.status === 404) return notFound(res, err.message);
      next(err);
    }
  }

  async scanPetAutomationEvents(req, res, next) {
    try {
      const result = await petVerificationService.scanAndEmitAutomationEvents({
        expiringWithinDays: req.query.expiring_within_days,
      });
      return success(res, result);
    } catch (err) {
      next(err);
    }
  }

  async runPetHintDetectionBatch(req, res, next) {
    try {
      const body = req.body || {};
      const result = await petPolicyHintDetector.runBatchDetection({
        placeIds: Array.isArray(body.place_ids) ? body.place_ids : null,
        limit: body.limit !== undefined ? Math.max(1, Math.min(50, Number(body.limit) || 20)) : 20,
        expiringWithinDays: body.expiring_within_days !== undefined ? Number(body.expiring_within_days) : 14,
        timeoutMs: body.timeout_ms !== undefined ? Math.max(1000, Math.min(15000, Number(body.timeout_ms) || 6000)) : 6000,
        maxRetries: body.max_retries !== undefined ? Math.max(0, Math.min(2, Number(body.max_retries) || 1)) : 2,
        actorUserId: req.user?.id || 'n8n_workflow',
      });
      return success(res, result);
    } catch (err) {
      next(err);
    }
  }

  async recordPetAutomationConfirmation(req, res, next) {
    try {
      const result = await petVerificationService.recordConfirmationFromWorkflow(
        req.body,
        req.user?.id || 'n8n_workflow',
        req
      );
      return success(res, result);
    } catch (err) {
      if (err.status === 404) return notFound(res, err.message);
      if (err.status === 400) return badRequest(res, err.message);
      next(err);
    }
  }

  async getPetReviewQueue(req, res, next) {
    try {
      const result = await petVerificationService.getReviewQueue({
        limit: req.query.limit,
        eventType: req.query.event_type || null,
      });
      return success(res, result);
    } catch (err) {
      next(err);
    }
  }

  async acknowledgePetAutomationEvent(req, res, next) {
    try {
      const result = await petVerificationService.acknowledgeAutomationEvent(
        req.params.id,
        req.user?.id || 'usr_admin_1',
        req
      );
      return success(res, result);
    } catch (err) {
      if (err.status === 404) return notFound(res, err.message);
      next(err);
    }
  }

  async listFleet(req, res, next) {
    try {
      const units = await adminService.listFleetUnits();
      return success(res, { units, connected: true });
    } catch (err) {
      next(err);
    }
  }

  async dispatchFleetUnit(req, res, next) {
    try {
      const { action, destination } = req.body || {};
      const unit = await adminService.dispatchFleetUnit(req.params.id, {
        action: action || 'toggle',
        destination: destination || null,
        actorUserId: req.user?.id || null,
        req
      });
      return success(res, { unit });
    } catch (err) {
      if (err.message === 'FLEET_UNIT_NOT_FOUND') {
        return notFound(res, 'Unidad de flota no encontrada');
      }
      next(err);
    }
  }

  async getPlatformOverview(req, res, next) {
    try {
      const overview = await adminService.getPlatformOverview();
      return success(res, overview);
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new AdminController();
