const express = require('express');
const router = express.Router();
const agentsController = require('../controllers/agents-controller');
const { requireAuth, requireAdmin } = require('../shared/middlewares/auth-role-guard');
const { aiLimiter } = require('../shared/middlewares/rate-limiter');
const { AGENT_REGISTRY } = require('../services/ai-agents-hub-service');

function limitNonAdminAgentRuns(req, res, next) {
  const roles = AGENT_REGISTRY[req.params.agentName]?.authorized_roles || [];
  const isAdminOnlyAgent = roles.length === 1 && roles[0] === 'admin';
  if (req.user?.currentRole === 'admin' && isAdminOnlyAgent) return next();
  return aiLimiter(req, res, next);
}

router.get('/', (req, res) => agentsController.listAgents(req, res));
router.get('/logs', requireAdmin, (req, res, next) => agentsController.listLogs(req, res, next));
router.post('/:agentName/run', requireAuth, limitNonAdminAgentRuns, (req, res, next) => agentsController.runAgent(req, res, next));

module.exports = router;
