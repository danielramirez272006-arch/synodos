const { query, execute } = require('../../shared/config/database');
const placesRepository = require('../places/places-repository');
const { success, notFound, badRequest } = require('../../shared/utils/http-response');

class PlaceCorrectionReviewController {
  async listCorrections(req, res, next) {
    try {
      const requestedStatus = String(req.query?.status || 'pending').trim();
      const validStatuses = ['pending', 'approved', 'rejected'];
      if (!validStatuses.includes(requestedStatus)) {
        return badRequest(res, 'status debe ser pending, approved o rejected.');
      }
      const limit = Math.min(Math.max(Number(req.query?.limit) || 100, 1), 300);
      const rows = await query(`
        SELECT c.*, p.name AS place_name 
        FROM place_corrections c
        LEFT JOIN places p ON c.place_id = p.id
        WHERE c.status = ?
        ORDER BY c.created_at DESC LIMIT ${limit}
      `, [requestedStatus]);
      return success(res, rows);
    } catch (err) {
      next(err);
    }
  }

  async decideCorrection(req, res, next) {
    try {
      const { decision } = req.body; // 'approved' o 'rejected'
      if (!['approved', 'rejected'].includes(decision)) {
        return badRequest(res, "decision debe ser 'approved' o 'rejected'");
      }

      const rows = await query('SELECT * FROM place_corrections WHERE id = ?', [req.params.id]);
      if (!rows || rows.length === 0) return notFound(res, 'Solicitud de corrección no encontrada');
      const correction = rows[0];

      const reviewerId = req.user ? req.user.id : 'usr_admin_1';

      if (decision === 'approved') {
        let proposed = correction.proposed_data;
        try { if (typeof proposed === 'string') proposed = JSON.parse(proposed); } catch { proposed = null; }
        if (!proposed || typeof proposed !== 'object' || Array.isArray(proposed)) {
          return badRequest(res, 'La propuesta no contiene cambios estructurados que se puedan aplicar.');
        }

        const updates = {};
        if (Object.prototype.hasOwnProperty.call(proposed, 'schedule_info')) {
          const schedule = String(proposed.schedule_info || '').trim();
          if (!schedule || schedule.length > 200) {
            return badRequest(res, 'schedule_info debe tener entre 1 y 200 caracteres.');
          }
          updates.schedule_info = schedule;
        }

        const proposedAccessStatus = proposed.attributes_metadata?.pet_policy?.access_status;
        if (proposedAccessStatus !== undefined) {
          if (!['allowed', 'not_allowed', 'unknown'].includes(proposedAccessStatus)) {
            return badRequest(res, 'pet_policy.access_status debe ser allowed, not_allowed o unknown.');
          }
          const currentPlace = await placesRepository.findById(correction.place_id);
          if (!currentPlace) return notFound(res, 'El local de esta corrección ya no existe.');
          const currentMetadata = currentPlace.attributes_metadata && typeof currentPlace.attributes_metadata === 'object'
            ? currentPlace.attributes_metadata
            : {};
          updates.attributes_metadata = {
            ...currentMetadata,
            pet_policy: {
              ...(currentMetadata.pet_policy && typeof currentMetadata.pet_policy === 'object' ? currentMetadata.pet_policy : {}),
              access_status: proposedAccessStatus,
            },
          };
        }

        if (Object.keys(updates).length === 0) {
          return badRequest(res, 'La propuesta no contiene un horario o estado Pet-Friendly válido para aplicar.');
        }
        const updatedPlace = await placesRepository.update(correction.place_id, updates);
        if (!updatedPlace) return notFound(res, 'El local de esta corrección ya no existe.');
      }

      await execute(
        'UPDATE place_corrections SET status = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP WHERE id = ?',
        [decision, reviewerId, req.params.id]
      );

      return success(res, { ok: true, status: decision });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new PlaceCorrectionReviewController();

