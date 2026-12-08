const express = require('express');
const router = express.Router();
const placeCorrectionService = require('./place-correction-service');
const { created, badRequest } = require('../../shared/utils/http-response');
const { requireAuth } = require('../../shared/middlewares/auth-role-guard');

router.post('/place-corrections', requireAuth, async (req, res, next) => {
  try {
    const { place_id, proposed_data, evidence_url } = req.body;
    if (!place_id || !proposed_data) {
      return badRequest(res, 'place_id y proposed_data son requeridos');
    }
    if (String(place_id).length > 64 || !proposed_data || typeof proposed_data !== 'object' || Array.isArray(proposed_data)) {
      return badRequest(res, 'place_id o proposed_data no tienen un formato válido.');
    }

    const keys = Object.keys(proposed_data);
    const hasSchedule = keys.length === 1 && keys[0] === 'schedule_info';
    const petPolicy = proposed_data.attributes_metadata?.pet_policy;
    const hasPetPolicy = keys.length === 1
      && keys[0] === 'attributes_metadata'
      && proposed_data.attributes_metadata
      && Object.keys(proposed_data.attributes_metadata).length === 1
      && petPolicy
      && Object.keys(petPolicy).length === 1
      && ['allowed', 'not_allowed', 'unknown'].includes(petPolicy.access_status);
    if (!hasSchedule && !hasPetPolicy) {
      return badRequest(res, 'Envía un horario propuesto o un estado Pet-Friendly válido.');
    }
    if (hasSchedule && (typeof proposed_data.schedule_info !== 'string' || !proposed_data.schedule_info.trim() || proposed_data.schedule_info.length > 200)) {
      return badRequest(res, 'schedule_info debe tener entre 1 y 200 caracteres.');
    }

    const result = await placeCorrectionService.submitCorrection({
      place_id,
      proposed_data,
      evidence_url,
      submitted_by: req.user?.id || 'anonymous_merchant'
    });
    return created(res, result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;

