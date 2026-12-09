const express = require('express');
const router = express.Router();
const petVisionController = require('../controllers/pet-vision-controller');
const { authenticateOptional } = require('../shared/middlewares/auth-role-guard');
const { aiLimiter } = require('../shared/middlewares/rate-limiter');

// GET /api/pets/analyze-photo/focus-areas — Catálogo de 10 áreas clínicas soportadas
router.get('/analyze-photo/focus-areas', (req, res) =>
  petVisionController.getFocusAreas(req, res)
);

// POST /api/pets/analyze-photo — Análisis multimodal (1 a 3 fotos) + derivación veterinaria GAM
router.post('/analyze-photo', authenticateOptional, aiLimiter, (req, res, next) =>
  petVisionController.analyzePhoto(req, res, next)
);

// POST /api/pets/analyze-photo/follow-up — Seguimiento evolutivo comparando contra previous_analysis_id
router.post('/analyze-photo/follow-up', authenticateOptional, aiLimiter, (req, res, next) =>
  petVisionController.compareFollowUp(req, res, next)
);

// GET /api/pets/analyze-photo/history — Historial reciente en ai_interaction_logs
router.get('/analyze-photo/history', authenticateOptional, (req, res, next) =>
  petVisionController.listHistory(req, res, next)
);

// GET /api/pets/analyze-photo/:analysisId — Consultar detalle de un reporte generado
router.get('/analyze-photo/:analysisId', authenticateOptional, (req, res) =>
  petVisionController.getAnalysisById(req, res)
);

const petSmartScanners = require('../services/pet-smart-scanners-service');
const { success, badRequest } = require('../shared/utils/http-response');

function resolveLang(req) {
  const raw = String(req.body?.lang || req.headers?.['accept-language'] || 'es').trim().toLowerCase();
  const code = raw.split(/[-,;]/)[0].trim();
  return ['es', 'en', 'pt', 'fr', 'de', 'it', 'ja', 'ko', 'zh', 'ru'].includes(code) ? code : 'es';
}

// POST /api/pets/scan-food — IA sin chat: Semáforo "¿Puede comer esto mi mascota?"
router.post('/scan-food', authenticateOptional, aiLimiter, async (req, res, next) => {
  try {
    const result = await petSmartScanners.scanFoodSafety({
      imageBase64: req.body?.image_base64 || '',
      foodText: req.body?.food_text || '',
      species: req.body?.species || 'perro',
      lang: resolveLang(req),
    });
    return success(res, result);
  } catch (err) {
    if (err.status === 400) return badRequest(res, err.message);
    next(err);
  }
});

// POST /api/pets/scan-vaccine — IA sin chat: Escáner OCR de Carnet de Vacunas / Receta
router.post('/scan-vaccine', authenticateOptional, aiLimiter, async (req, res, next) => {
  try {
    const result = await petSmartScanners.scanVaccineCard({
      imageBase64: req.body?.image_base64 || '',
      species: req.body?.species || 'perro',
      lang: resolveLang(req),
    });
    return success(res, result);
  } catch (err) {
    if (err.status === 400) return badRequest(res, err.message);
    next(err);
  }
});

// POST /api/pets/generate-plan — IA sin chat: Generador Automático de Plan de Salida
router.post('/generate-plan', authenticateOptional, aiLimiter, async (req, res, next) => {
  try {
    const result = await petSmartScanners.generateOutingPlan({
      zone: req.body?.zone || 'Barrio Escalante',
      timeSlot: req.body?.time_slot || 'Tarde (3:30 PM)',
      budgetCrc: req.body?.budget_crc || '₡15.000',
      species: req.body?.species || 'perro',
      lang: resolveLang(req),
    });
    return success(res, result);
  } catch (err) {
    if (err.status === 400) return badRequest(res, err.message);
    next(err);
  }
});

// POST /api/pets/match-lost-pet — IA sin chat: Emparejador Visual de Mascotas Perdidas
router.post('/match-lost-pet', authenticateOptional, aiLimiter, async (req, res, next) => {
  try {
    const result = await petSmartScanners.matchLostPet({
      imageBase64: req.body?.image_base64 || '',
      description: req.body?.description || '',
      zone: req.body?.zone || 'GAM',
      lang: resolveLang(req),
    });
    return success(res, result);
  } catch (err) {
    if (err.status === 400) return badRequest(res, err.message);
    next(err);
  }
});

// POST /api/pets/scan-receipt — IA sin chat: Escáner OCR de Facturas Veterinarias / Restaurantes
router.post('/scan-receipt', authenticateOptional, aiLimiter, async (req, res, next) => {
  try {
    const result = await petSmartScanners.scanReceipt({
      imageBase64: req.body?.image_base64 || '',
      lang: resolveLang(req),
    });
    return success(res, result);
  } catch (err) {
    if (err.status === 400) return badRequest(res, err.message);
    next(err);
  }
});

module.exports = router;
