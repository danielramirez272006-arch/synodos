const crypto = require('node:crypto');
const { unauthorized, forbidden } = require('../utils/http-response');
const { requireAdmin } = require('./auth-role-guard');

function coincideSecreto(token, esperado) {
  const actualBuffer = Buffer.from(String(token || ''));
  const esperadoBuffer = Buffer.from(String(esperado || ''));
  return actualBuffer.length === esperadoBuffer.length && actualBuffer.length > 0 &&
    crypto.timingSafeEqual(actualBuffer, esperadoBuffer);
}

function requireAdminOrN8nService(allowedServiceRoutes) {
  return (req, res, next) => {
    const authorization = String(req.headers.authorization || req.headers.Authorization || '');
    const match = authorization.match(/^Bearer\s+(.+)$/i);
    const serviceToken = String(process.env.N8N_SERVICE_TOKEN || '').trim();

    if (match && serviceToken.length >= 32 && coincideSecreto(match[1], serviceToken)) {
      const allowed = allowedServiceRoutes.some(({ method, path }) =>
        req.method === method && path.test(req.path)
      );
      if (!allowed) return forbidden(res, 'La credencial de automatización no tiene acceso a esta ruta.');
      req.user = { id: 'n8n_service', role: 'admin', currentRole: 'admin', service: true };
      return next();
    }

    return requireAdmin(req, res, next);
  };
}

module.exports = { requireAdminOrN8nService };
