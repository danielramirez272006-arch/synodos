const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env-config');
const { execute, query, getDialect } = require('../config/database');
const { unauthorized, forbidden } = require('../utils/http-response');
const { recordSecurityIncident } = require('../services/security-audit-service');

// Registro en memoria + respaldo persistente en BD (revoked_tokens) para sobrevivir reinicios del servidor
const revokedTokenIds = new Set();
const revokedUsersCutoffMs = new Map();
let lastTokenIssuedMs = 0;
let revokedTableReady = false;
let revokedTablePromise = null;

async function ensureRevokedTokensTable() {
  if (revokedTableReady) return;
  if (!revokedTablePromise) {
    revokedTablePromise = (async () => {
      await execute(`
        CREATE TABLE IF NOT EXISTS revoked_tokens (
          jti VARCHAR(128) PRIMARY KEY,
          expires_at TIMESTAMP NULL,
          revoked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await execute(`
        CREATE TABLE IF NOT EXISTS revoked_user_access (
          user_id VARCHAR(64) PRIMARY KEY,
          revoked_before_ms BIGINT NOT NULL,
          revoked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      revokedTableReady = true;
    })().catch((err) => {
      revokedTablePromise = null;
      throw err;
    });
  }
  await revokedTablePromise;
}

async function hydrateRevokedTokensFromDb() {
  try {
    await ensureRevokedTokensTable();
    const nowSql = new Date().toISOString().replace('T', ' ').slice(0, 19);
    await execute('DELETE FROM revoked_tokens WHERE expires_at IS NOT NULL AND expires_at < ?', [nowSql]);
    const rows = await query('SELECT jti FROM revoked_tokens');
    for (const row of rows || []) {
      if (row?.jti) revokedTokenIds.add(String(row.jti));
    }
    const userRows = await query('SELECT user_id, revoked_before_ms FROM revoked_user_access');
    for (const row of userRows || []) {
      if (row?.user_id) revokedUsersCutoffMs.set(String(row.user_id), Number(row.revoked_before_ms));
    }
    return { hydrated: (rows || []).length, revoked_users: (userRows || []).length };
  } catch (err) {
    if (env.isProd) throw err;
    return { hydrated: 0 };
  }
}

function nextMonotonicMs() {
  const now = Date.now();
  lastTokenIssuedMs = now > lastTokenIssuedMs ? now : lastTokenIssuedMs + 1;
  return lastTokenIssuedMs;
}

function getRevocationData(rawTokenOrJti) {
  if (!rawTokenOrJti) return false;
  const clean = String(rawTokenOrJti).replace(/^Bearer\s+/i, '').trim();
  if (!clean) return false;

  let jtiKey = clean.length <= 120 ? clean : crypto.createHash('sha256').update(clean).digest('hex');
  let expiresAtSql = null;
  let tokenId = null;

  try {
    const decoded = jwt.decode(clean);
    if (decoded?.jti) {
      tokenId = String(decoded.jti);
      jtiKey = tokenId;
    }
    if (decoded?.exp) {
      expiresAtSql = new Date(Number(decoded.exp) * 1000).toISOString().replace('T', ' ').slice(0, 19);
    }
  } catch {}

  return { clean, jtiKey, tokenId, expiresAtSql };
}

async function revokeAccessToken(rawTokenOrJti) {
  const data = getRevocationData(rawTokenOrJti);
  if (!data) return false;
  revokedTokenIds.add(data.clean);
  if (data.tokenId) revokedTokenIds.add(data.tokenId);
  try {
    await ensureRevokedTokensTable();
    const sql = getDialect() === 'mysql'
      ? 'INSERT IGNORE INTO revoked_tokens (jti, expires_at) VALUES (?, ?)'
      : 'INSERT INTO revoked_tokens (jti, expires_at) VALUES (?, ?) ON CONFLICT (jti) DO NOTHING';
    await execute(sql, [data.jtiKey, data.expiresAtSql]);
  } catch (err) {
    if (env.isProd) throw err;
    console.warn('[Auth] No se pudo persistir la revocación del token:', err.message);
  }
  return true;
}

async function isAccessTokenRevoked(rawTokenOrJti) {
  const data = getRevocationData(rawTokenOrJti);
  if (!data) return false;
  if (revokedTokenIds.has(data.clean) || (data.tokenId && revokedTokenIds.has(data.tokenId))) return true;
  try {
    await ensureRevokedTokensTable();
    const rows = await query('SELECT jti FROM revoked_tokens WHERE jti = ?', [data.jtiKey]);
    if (!rows?.length) return false;
    revokedTokenIds.add(data.clean);
    if (data.tokenId) revokedTokenIds.add(data.tokenId);
    return true;
  } catch (err) {
    if (env.isProd) throw err;
    return false;
  }
}

async function isUserAccessTokenRevoked(userId, issuedAtMs) {
  if (!userId) return false;
  await ensureRevokedTokensTable();
  const localCutoff = revokedUsersCutoffMs.get(String(userId)) || 0;
  const rows = await query('SELECT revoked_before_ms FROM revoked_user_access WHERE user_id = ?', [userId]);
  const databaseCutoff = Number(rows?.[0]?.revoked_before_ms) || 0;
  const cutoff = Math.max(localCutoff, databaseCutoff);
  if (databaseCutoff > localCutoff) revokedUsersCutoffMs.set(String(userId), databaseCutoff);
  return cutoff > 0 && Number(issuedAtMs || 0) <= cutoff;
}

async function revokeAllUserAccessTokens(userId) {
  if (!userId) return false;
  const cutoff = Math.max(nextMonotonicMs(), Date.now() + 1);
  await ensureRevokedTokensTable();
  const dialect = getDialect();
  if (dialect === 'mysql') {
    await execute(
      `INSERT INTO revoked_user_access (user_id, revoked_before_ms) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE revoked_before_ms = GREATEST(revoked_before_ms, VALUES(revoked_before_ms))`,
      [String(userId), cutoff]
    );
  } else {
    const merge = dialect === 'postgres'
      ? 'GREATEST(revoked_user_access.revoked_before_ms, excluded.revoked_before_ms)'
      : 'MAX(revoked_user_access.revoked_before_ms, excluded.revoked_before_ms)';
    await execute(
      `INSERT INTO revoked_user_access (user_id, revoked_before_ms) VALUES (?, ?)
       ON CONFLICT (user_id) DO UPDATE SET revoked_before_ms = ${merge}`,
      [String(userId), cutoff]
    );
  }
  revokedUsersCutoffMs.set(String(userId), cutoff);
  return true;
}

function getRevocationStats() {
  return {
    revoked_tokens_count: revokedTokenIds.size,
    revoked_users_cutoff_count: revokedUsersCutoffMs.size,
    persistent_backing_table: 'revoked_tokens'
  };
}

const PERMISSIONS = {
  PLANS_CREATE: 'plans:create',
  PLANS_VOTE: 'plans:vote',
  PLANS_CONFIRM: 'plans:confirm',
  EVENTS_PUBLISH: 'events:publish',
  EVENTS_CANCEL: 'events:cancel',
  PLACES_VERIFY: 'places:verify',
  ADMIN_TELEMETRY: 'admin:telemetry',
  ADMIN_AGENTS: 'admin:agents',
};

const ROLE_PERMISSIONS = {
  admin: Object.values(PERMISSIONS),
  merchant: [PERMISSIONS.PLANS_CREATE, PERMISSIONS.PLANS_VOTE],
  business_owner: [PERMISSIONS.PLANS_CREATE, PERMISSIONS.PLANS_VOTE],
  organizer: [PERMISSIONS.PLANS_CREATE, PERMISSIONS.PLANS_VOTE, PERMISSIONS.PLANS_CONFIRM],
  client: [PERMISSIONS.PLANS_CREATE, PERMISSIONS.PLANS_VOTE],
  guest: [PERMISSIONS.PLANS_VOTE]
};

function getPermissionsForRole(role = 'client') {
  return [...(ROLE_PERMISSIONS[role] || ROLE_PERMISSIONS.client || [])];
}

function verifyToken(token) {
  try {
    const clean = String(token || '').replace(/^Bearer\s+/i, '').trim();
    if (!clean || revokedTokenIds.has(clean)) {
      return null;
    }
    const decoded = jwt.verify(clean, env.jwtSecret);
    if (decoded?.jti && revokedTokenIds.has(decoded.jti)) {
      return null;
    }
    if (decoded?.id && revokedUsersCutoffMs.has(String(decoded.id))) {
      const cutoffMs = revokedUsersCutoffMs.get(String(decoded.id));
      const tokenIssuedMs = Number(decoded.issued_at_ms) || (Number(decoded.iat) * 1000) || 0;
      if (tokenIssuedMs <= cutoffMs) {
        return null;
      }
    }
    return decoded;
  } catch (err) {
    return null;
  }
}

function authenticateOptional(req, res, next) {
  const authHeader = req.headers.authorization || req.headers.Authorization;
  const guestHeader = req.headers['x-guest-token'] || req.headers['X-Guest-Token'];

  req.user = null;
  req.guestToken = null;

  if (guestHeader) {
    req.guestToken = String(guestHeader).trim();
  }

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    const decoded = verifyToken(token);
    if (decoded && !decoded.is_refresh) {
      req.user = decoded;
    }
  }

  next();
}

function requireAuth(req, res, next) {
  authenticateOptional(req, res, async () => {
    if (!req.user) {
      const authHeader = req.headers.authorization || req.headers.Authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        let decodedUnsafe = null;
        try {
          decodedUnsafe = jwt.decode(authHeader.substring(7));
        } catch {}
        recordSecurityIncident({
          req,
          user: decodedUnsafe,
          attemptType: 'INVALID_OR_TAMPERED_TOKEN',
          severity: 'high',
          details: 'Intento de acceso con token JWT inválido, manipulado o expirado.'
        }).catch(() => {});
      }
      return unauthorized(res, 'Se requiere inicio de sesión para realizar esta acción');
    }
    try {
      const rows = await query('SELECT role, password_hash FROM users WHERE id = ?', [req.user.id]);
      const user = rows?.[0];
      if (!user || user.password_hash === 'ACCOUNT_DELETED_REVOKED') {
        recordSecurityIncident({
          req,
          user: req.user,
          attemptType: 'DELETED_OR_INACTIVE_ACCOUNT',
          severity: 'high',
          details: 'Intento de acceso usando sesión de una cuenta eliminada o inactiva.'
        }).catch(() => {});
        return unauthorized(res, 'La cuenta ya no está activa');
      }
      const tokenIssuedMs = Number(req.user.issued_at_ms) || (Number(req.user.iat) * 1000) || 0;
      if (await isAccessTokenRevoked(req.headers.authorization || req.headers.Authorization) ||
          await isUserAccessTokenRevoked(req.user.id, tokenIssuedMs)) {
        recordSecurityIncident({
          req,
          user: req.user,
          attemptType: 'REVOKED_TOKEN_USE',
          severity: 'high',
          details: 'Intento de reutilizar un token JWT previamente revocado.'
        }).catch(() => {});
        return unauthorized(res, 'La sesión fue revocada. Inicia sesión nuevamente.');
      }
      req.user.currentRole = user.role;
      next();
    } catch (err) {
      next(err);
    }
  });
}

function requireRole(allowedRoles = []) {
  return (req, res, next) => {
    requireAuth(req, res, async () => {
      try {
        const currentRole = req.user.currentRole;
        if (!currentRole || currentRole !== req.user.role || !allowedRoles.includes(currentRole)) {
          const isAdminTarget = allowedRoles.includes('admin');
          recordSecurityIncident({
            req,
            user: req.user,
            attemptType: isAdminTarget ? 'ADMIN_BYPASS' : 'ROLE_BYPASS',
            severity: isAdminTarget ? 'critical' : 'high',
            details: `Intentó saltar restricción de rol (${allowedRoles.join(', ')}) teniendo rol actual "${currentRole || 'ninguno'}" (token "${req.user.role || 'ninguno'}").`
          }).catch(() => {});
          return forbidden(res, `Acceso restringido. Se requiere rol vigente: ${allowedRoles.join(', ')}`);
        }
        next();
      } catch (err) {
        next(err);
      }
    });
  };
}

function requirePermission(requiredPermission) {
  return (req, res, next) => {
    requireAuth(req, res, () => {
      const userRole = req.user.currentRole || 'client';
      const userPermissions = ROLE_PERMISSIONS[userRole] || [];
      if (userRole !== req.user.role || !userPermissions.includes(requiredPermission)) {
        recordSecurityIncident({
          req,
          user: req.user,
          attemptType: 'PERMISSION_ESCALATION',
          severity: 'high',
          details: `Intentó ejecutar acción que requiere permiso [${requiredPermission}] con rol "${userRole}".`
        }).catch(() => {});
        return forbidden(res, `Permiso insuficiente: Se requiere [${requiredPermission}] para ejecutar esta operación.`);
      }
      next();
    });
  };
}

module.exports = {
  PERMISSIONS,
  ROLE_PERMISSIONS,
  getPermissionsForRole,
  verifyToken,
  authenticateOptional,
  requireAuth,
  requireRole,
  requirePermission,
  requireAdmin: requireRole(['admin']),
  revokeAccessToken,
  isAccessTokenRevoked,
  revokeAllUserAccessTokens,
  isUserAccessTokenRevoked,
  hydrateRevokedTokensFromDb,
  getRevocationStats,
  generateToken: (payload, expiresIn = '1h') => {
    const issuedAtMs = nextMonotonicMs();
    const jti = payload?.jti || `jti_${issuedAtMs}_${crypto.randomBytes(4).toString('hex')}`;
    return jwt.sign({ ...payload, jti, issued_at_ms: issuedAtMs }, env.jwtSecret, { expiresIn });
  },
  generateRefreshToken: (payload, expiresIn = '30d') => {
    const issuedAtMs = nextMonotonicMs();
    const jti = payload?.jti || `rt_${issuedAtMs}_${crypto.randomBytes(4).toString('hex')}`;
    return jwt.sign({ ...payload, jti, issued_at_ms: issuedAtMs, is_refresh: true }, env.jwtSecret, { expiresIn });
  },
};
