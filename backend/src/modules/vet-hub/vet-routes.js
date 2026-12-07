const express = require('express');
const router = express.Router();
const vetController = require('./vet-controller');
const { aiLimiter } = require('../../shared/middlewares/rate-limiter');

router.get('/sos-24h', (req, res, next) => vetController.getSosClinics(req, res, next));
router.post('/triage', aiLimiter, (req, res, next) => vetController.triage(req, res, next));
router.post('/barcode-scan', aiLimiter, (req, res, next) => vetController.scanBarcode(req, res, next));
router.get('/senasa', (req, res) => vetController.getSenasa(req, res));

module.exports = router;

