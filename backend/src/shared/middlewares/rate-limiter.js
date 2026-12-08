const { formatError } = require('../utils/http-response');
const crypto = require('node:crypto');
const database = require('../config/database');
let lastSharedBucketCleanup = 0;

/**
 * IP del cliente. Solo se confía en X-Forwarded-For cuando el despliegue está detrás de un
 * proxy de confianza (TRUST_PROXY=true); de lo contrario un atacante podría falsificar el
 * encabezado para evadir los límites de intentos.
 */
function clientIp(req) {
  return req.ip || req.socket?.remoteAddress || '127.0.0.1';
}

class RateLimiterRegistry {
  constructor() {
    this.buckets = new Map();
  }

  createLimiter({ 
    name = 'default',
    maxRequests = 120, 
    windowMs = 60 * 1000,
    message = 'Demasiadas solicitudes. Límite de tasa excedido.',
    skipInTest = true,
    keyFn = null,
    sharedPostgres = false
  } = {}) {
    const applyLocalLimit = (req, res, next, identity, now = Date.now()) => {
      const key = `${name}:${identity}`;
      if (this.buckets.size > 1000) {
        for (const [k, v] of this.buckets.entries()) {
          if (now > v.resetTime) this.buckets.delete(k);
        }
      }

      let record = this.buckets.get(key);
      if (!record || now > record.resetTime) {
        record = { count: 1, resetTime: now + windowMs };
        this.buckets.set(key, record);
      } else {
        record.count++;
      }
      return respondWithLimit(req, res, next, record.count, record.resetTime, now);
    };

    const respondWithLimit = (req, res, next, count, resetTime, now) => {
      const remaining = Math.max(0, maxRequests - count);
      const retryAfterSeconds = Math.ceil((resetTime - now) / 1000);
      res.setHeader('X-RateLimit-Limit', maxRequests);
      res.setHeader('X-RateLimit-Remaining', remaining);
      res.setHeader('X-RateLimit-Reset', Math.ceil(resetTime / 1000));
      if (count > maxRequests) {
        res.setHeader('Retry-After', retryAfterSeconds);
        return res.status(429).json(formatError('RATE_LIMIT_EXCEEDED', message, {
          retry_after_seconds: retryAfterSeconds,
          limit: maxRequests
        }));
      }
      return next();
    };

    return (req, res, next) => {
      if (skipInTest && process.env.NODE_ENV === 'test' && !req.headers['x-test-rate-limit']) {
        return next();
      }

      const identity = keyFn ? String(keyFn(req) || clientIp(req)) : clientIp(req);
      const now = Date.now();
      if (!sharedPostgres || database.getDatabaseSecurityStats().dialect !== 'postgres') {
        return applyLocalLimit(req, res, next, identity, now);
      }

      const rateLimitSecret = process.env.JWT_SECRET || 'synodos-ai-rate-limit-development';
      const bucketKey = `${name}:${crypto.createHmac('sha256', rateLimitSecret).update(identity).digest('hex')}`;
      const nextReset = now + windowMs;
      database.query(
        `INSERT INTO rate_limit_buckets (bucket_key, request_count, reset_at, updated_at)
         VALUES (?, 1, ?, CURRENT_TIMESTAMP)
         ON CONFLICT (bucket_key) DO UPDATE SET
           request_count = CASE WHEN rate_limit_buckets.reset_at <= ? THEN 1 ELSE rate_limit_buckets.request_count + 1 END,
           reset_at = CASE WHEN rate_limit_buckets.reset_at <= ? THEN ? ELSE rate_limit_buckets.reset_at END,
           updated_at = CURRENT_TIMESTAMP
         RETURNING request_count, reset_at`,
        [bucketKey, nextReset, now, now, nextReset]
      ).then((rows) => {
        const record = rows?.[0];
        if (!record) return applyLocalLimit(req, res, next, identity, now);
        if (now - lastSharedBucketCleanup > 5 * 60 * 1000) {
          lastSharedBucketCleanup = now;
          database.query('DELETE FROM rate_limit_buckets WHERE reset_at < ?', [now - 60 * 1000]).catch(() => {});
        }
        return respondWithLimit(req, res, next, Number(record.request_count), Number(record.reset_at), now);
      }).catch(() => applyLocalLimit(req, res, next, identity, now));
    };
  }

  reset() {
    this.buckets.clear();
  }
}

const registry = new RateLimiterRegistry();

// Limiters específicos preconfigurados para producción empresarial
const globalLimiter = registry.createLimiter({
  name: 'global',
  maxRequests: 180,
  windowMs: 60 * 1000
});

const authLimiter = registry.createLimiter({
  name: 'auth',
  maxRequests: 10,
  windowMs: 15 * 60 * 1000,
  sharedPostgres: true,
  message: 'Demasiados intentos de autenticación. Intente nuevamente en 15 minutos.'
});

const aiIpLimiter = registry.createLimiter({
  name: 'ai-ip',
  maxRequests: 120,
  windowMs: 60 * 1000,
  message: 'Límite de solicitudes de IA por red alcanzado. Intenta nuevamente en un minuto.',
  sharedPostgres: true
});

const aiUserLimiter = registry.createLimiter({
  name: 'ai-user',
  maxRequests: 30,
  windowMs: 60 * 1000,
  message: 'Límite de consultas de IA por cuenta alcanzado. Intenta nuevamente en un minuto.',
  keyFn: (req) => req.user?.id ? `user:${req.user.id}` : `ip:${clientIp(req)}`,
  sharedPostgres: true
});

// Protege la red contra ráfagas y aplica una cuota independiente por cuenta autenticada.
// Para visitantes sin sesión, la cuota individual también se calcula por IP.
const aiLimiter = (req, res, next) => aiIpLimiter(req, res, (err) => {
  if (err) return next(err);
  return aiUserLimiter(req, res, next);
});

// Límite por cuenta (correo) para frenar fuerza bruta aunque cambie la IP
const loginEmailLimiter = registry.createLimiter({
  name: 'login-email',
  maxRequests: 5,
  windowMs: 15 * 60 * 1000,
  sharedPostgres: true,
  message: 'Demasiados intentos para esta cuenta. Intenta nuevamente en 15 minutos.',
  keyFn: (req) => String(req.body?.email || '').trim().toLowerCase()
});

// Límite por cuenta en recuperación de contraseña para evitar abuso/spam y proteger la cuota de Brevo
const forgotPasswordEmailLimiter = registry.createLimiter({
  name: 'forgot-password-email',
  maxRequests: 3,
  windowMs: 15 * 60 * 1000,
  sharedPostgres: true,
  message: 'Ya enviamos varias solicitudes de recuperación para este correo. Intenta nuevamente en 15 minutos.',
  keyFn: (req) => String(req.body?.email || '').trim().toLowerCase()
});

const publicIncidentLimiter = registry.createLimiter({
  name: 'public-incident-report',
  maxRequests: 5,
  windowMs: 10 * 60 * 1000,
  sharedPostgres: true,
  message: 'Ya enviaste varios reportes. Intenta nuevamente en unos minutos.'
});

const voteLimiter = registry.createLimiter({
  name: 'voting',
  maxRequests: 60,
  windowMs: 60 * 1000,
  message: 'Límite de votación excedido. Evite envíos repetidos concurrentes.'
});

// Función legacy para compatibilidad
function rateLimiter(maxRequests = 120, windowMs = 60 * 1000) {
  return registry.createLimiter({ maxRequests, windowMs });
}

rateLimiter.registry = registry;
rateLimiter.globalLimiter = globalLimiter;
rateLimiter.authLimiter = authLimiter;
rateLimiter.aiLimiter = aiLimiter;
rateLimiter.loginEmailLimiter = loginEmailLimiter;
rateLimiter.forgotPasswordEmailLimiter = forgotPasswordEmailLimiter;
rateLimiter.publicIncidentLimiter = publicIncidentLimiter;
rateLimiter.voteLimiter = voteLimiter;

module.exports = rateLimiter;
