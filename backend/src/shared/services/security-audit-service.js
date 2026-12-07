const crypto = require('node:crypto');
const { execute, query } = require('../config/database');

let tableReady = false;

async function ensureSecurityIncidentsTable() {
  if (tableReady) return;
  await execute(`
    CREATE TABLE IF NOT EXISTS security_incidents (
      id VARCHAR(64) PRIMARY KEY,
      user_id VARCHAR(64) NULL,
      user_name VARCHAR(160) NOT NULL,
      user_email VARCHAR(190) NULL,
      user_role VARCHAR(48) NULL,
      attempt_type VARCHAR(64) NOT NULL,
      severity VARCHAR(24) NOT NULL DEFAULT 'high',
      endpoint VARCHAR(255) NOT NULL,
      ip_address VARCHAR(80) NULL,
      user_agent VARCHAR(255) NULL,
      details TEXT NULL,
      status VARCHAR(24) NOT NULL DEFAULT 'pendiente',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `).catch(() => {});
  tableReady = true;
}

function extractClientIp(req) {
  if (!req) return 'desconocida';
  const fwd = req.headers?.['x-forwarded-for'];
  if (fwd) return String(fwd).split(',')[0].trim().slice(0, 75);
  return String(req.ip || req.socket?.remoteAddress || 'desconocida').slice(0, 75);
}

/**
 * Registra en BD un intento de saltar la seguridad o acceder sin autorización.
 * Siempre intenta resolver el nombre completo y correo real del usuario desde `users`.
 */
async function recordSecurityIncident({
  req = null,
  user = null,
  attemptType = 'UNAUTHORIZED_ACCESS',
  severity = 'high',
  endpoint = null,
  details = ''
} = {}) {
  try {
    await ensureSecurityIncidentsTable();

    const userId = user?.id ? String(user.id) : null;
    let userName = user?.full_name || user?.nombre || user?.name || '';
    let userEmail = user?.email || user?.correo || null;
    let userRole = user?.currentRole || user?.role || (userId ? 'client' : 'anonimo');

    if (userId && (!userName || !userEmail)) {
      const rows = await query('SELECT full_name, email, role FROM users WHERE id = ?', [userId]).catch(() => []);
      const dbUser = rows?.[0];
      if (dbUser) {
        if (!userName) userName = dbUser.full_name || '';
        if (!userEmail) userEmail = dbUser.email || null;
        if (dbUser.role) userRole = dbUser.role;
      }
    }

    if (!userName) {
      userName = userEmail ? userEmail.split('@')[0] : 'Usuario Anónimo (Sin sesión)';
    }

    const id = `sec_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const routePath = endpoint || (req ? `${req.method || 'GET'} ${req.originalUrl || req.url || '/'}` : 'desconocido');
    const ipAddress = extractClientIp(req);
    const userAgent = String(req?.headers?.['user-agent'] || '').slice(0, 240);

    await execute(
      `INSERT INTO security_incidents
        (id, user_id, user_name, user_email, user_role, attempt_type, severity, endpoint, ip_address, user_agent, details, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        userId,
        String(userName).slice(0, 155),
        userEmail ? String(userEmail).slice(0, 185) : null,
        String(userRole).slice(0, 45),
        String(attemptType).slice(0, 60),
        String(severity).slice(0, 20),
        String(routePath).slice(0, 250),
        ipAddress,
        userAgent,
        String(details || '').slice(0, 1000),
        'pendiente'
      ]
    );

    return { id, user_id: userId, user_name: userName, user_email: userEmail, attempt_type: attemptType };
  } catch {
    return null;
  }
}

async function listSecurityIncidents({ limit = 120, status = '' } = {}) {
  await ensureSecurityIncidentsTable();
  const maxRows = Math.min(Math.max(Number(limit) || 120, 1), 300);

  let rows;
  if (status && ['pendiente', 'revisado', 'bloqueado'].includes(status)) {
    rows = await query(
      `SELECT id, user_id, user_name, user_email, user_role, attempt_type, severity, endpoint, ip_address, user_agent, details, status, created_at
       FROM security_incidents
       WHERE status = ?
       ORDER BY created_at DESC
       LIMIT ${maxRows}`,
      [status]
    );
  } else {
    rows = await query(
      `SELECT id, user_id, user_name, user_email, user_role, attempt_type, severity, endpoint, ip_address, user_agent, details, status, created_at
       FROM security_incidents
       ORDER BY created_at DESC
       LIMIT ${maxRows}`
    );
  }

  const incidents = Array.isArray(rows) ? rows : [];

  // Construir ranking de malandros (agrupado por usuario/correo/IP)
  const offenderMap = new Map();
  for (const inc of incidents) {
    const key = inc.user_id || inc.user_email || `${inc.user_name}_${inc.ip_address}`;
    const existing = offenderMap.get(key);
    if (!existing) {
      offenderMap.set(key, {
        key,
        user_id: inc.user_id,
        user_name: inc.user_name,
        user_email: inc.user_email,
        user_role: inc.user_role,
        ip_address: inc.ip_address,
        total_attempts: 1,
        pending_count: inc.status === 'pendiente' ? 1 : 0,
        last_attempt_at: inc.created_at,
        latest_attempt_type: inc.attempt_type,
        latest_endpoint: inc.endpoint,
        latest_status: inc.status
      });
    } else {
      existing.total_attempts += 1;
      if (inc.status === 'pendiente') existing.pending_count += 1;
    }
  }

  const offenders = Array.from(offenderMap.values()).sort((a, b) => b.total_attempts - a.total_attempts);

  return {
    incidents,
    offenders,
    summary: {
      total_incidents: incidents.length,
      unique_offenders: offenders.length,
      pending_incidents: incidents.filter((i) => i.status === 'pendiente').length,
      critical_incidents: incidents.filter((i) => i.severity === 'critical').length
    }
  };
}

async function updateSecurityIncidentStatus(id, status) {
  await ensureSecurityIncidentsTable();
  const valid = ['pendiente', 'revisado', 'bloqueado'];
  if (!valid.includes(status)) {
    throw new Error('Estado de incidente inválido');
  }
  await execute('UPDATE security_incidents SET status = ? WHERE id = ?', [status, String(id)]);
  const rows = await query('SELECT * FROM security_incidents WHERE id = ?', [String(id)]);
  return rows?.[0] || null;
}

module.exports = {
  ensureSecurityIncidentsTable,
  recordSecurityIncident,
  listSecurityIncidents,
  updateSecurityIncidentStatus
};
