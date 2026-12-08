const express = require('express');
const router = express.Router();
const controller = require('./pet-care-videos-controller');
const { aiLimiter } = require('../../../shared/middlewares/rate-limiter');
const { authenticateOptional, requireAuth } = require('../../../shared/middlewares/auth-role-guard');

// Rutas Públicas del Catálogo «Videos para cuidar a tu mascota»
router.get('/', (req, res, next) => controller.listApprovedVideos(req, res, next));
router.get('/live', (req, res, next) => controller.listLiveVideos(req, res, next));

// Buscador Inteligente de Videos con IA Gemini (Cliente)
router.get('/search', authenticateOptional, aiLimiter, (req, res, next) => controller.smartSearch(req, res, next));
router.post('/search', authenticateOptional, aiLimiter, (req, res, next) => controller.smartSearch(req, res, next));
router.post('/smart-search', authenticateOptional, aiLimiter, (req, res, next) => controller.smartSearch(req, res, next));

// Detalle, Preguntas y Reportes
router.get('/:id', (req, res, next) => controller.getVideoDetail(req, res, next));
router.post('/:id/questions', authenticateOptional, aiLimiter, (req, res, next) => controller.askQuestion(req, res, next));
router.post('/:id/report-broken', requireAuth, (req, res, next) => controller.reportBrokenLink(req, res, next));

module.exports = router;
