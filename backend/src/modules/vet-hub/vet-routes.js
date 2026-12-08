const express = require('express');
const router = express.Router();
const vetController = require('./vet-controller');
const { aiLimiter } = require('../../shared/middlewares/rate-limiter');
const { authenticateOptional } = require('../../shared/middlewares/auth-role-guard');

router.get('/sos-24h', (req, res, next) => vetController.getSosClinics(req, res, next));
router.post('/triage', authenticateOptional, aiLimiter, (req, res, next) => vetController.triage(req, res, next));
router.post('/barcode-scan', authenticateOptional, aiLimiter, (req, res, next) => vetController.scanBarcode(req, res, next));
router.get('/senasa', (req, res) => vetController.getSenasa(req, res));

module.exports = router;

