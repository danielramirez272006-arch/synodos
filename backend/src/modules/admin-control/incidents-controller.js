const crypto = require('node:crypto');
const { query, transaction } = require('../../shared/config/database');
const { success, created, notFound, badRequest } = require('../../shared/utils/http-response');

const STATUSES = new Set(['pending', 'investigating', 'resolved']);
const SEVERITIES = new Set(['low', 'medium', 'high', 'critical']);
const PUBLIC_TYPES = new Set(['daño vial', 'ruido', 'seguridad', 'accesibilidad', 'riesgo para mascotas', 'otro']);

function cleanText(value, maxLength) {
  return String(value || '').trim().slice(0, maxLength);
}

function newId(prefix) {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
}

class IncidentsController {
  async list(req, res, next) {
    try {
      const { status, severity, zone, q } = req.query || {};
      if (status && !STATUSES.has(String(status))) return badRequest(res, 'status no es válido.');
      if (severity && !SEVERITIES.has(String(severity))) return badRequest(res, 'severity no es válida.');

      const clauses = [];
      const params = [];
      if (status) { clauses.push('status = ?'); params.push(String(status)); }
      if (severity) { clauses.push('severity = ?'); params.push(String(severity)); }
      if (zone) { clauses.push('LOWER(zone) = LOWER(?)'); params.push(cleanText(zone, 120)); }
      if (q) {
        clauses.push('(LOWER(type) LIKE ? OR LOWER(place_name) LIKE ? OR LOWER(zone) LIKE ? OR LOWER(description) LIKE ?)');
        const pattern = `%${cleanText(q, 100).toLowerCase()}%`;
        params.push(pattern, pattern, pattern, pattern);
      }

      const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
      const limit = Math.min(Math.max(Number(req.query?.limit) || 100, 1), 200);
      const offset = Math.max(Number(req.query?.offset) || 0, 0);
      const [incidents, countRows] = await Promise.all([
        query(`SELECT * FROM urban_incidents ${where} ORDER BY updated_at DESC LIMIT ? OFFSET ?`, [...params, limit, offset]),
        query(`SELECT COUNT(*) AS total FROM urban_incidents ${where}`, params),
      ]);
      return success(res, incidents, { total: Number(countRows?.[0]?.total) || 0, limit, offset });
    } catch (err) {
      next(err);
    }
  }

  async create(req, res, next) {
    try {
      const body = req.body || {};
      const type = cleanText(body.type, 100);
      const placeName = cleanText(body.place_name, 180);
      const zone = cleanText(body.zone, 120);
      const description = cleanText(body.description, 3000);
      const origin = req.incidentOrigin === 'public' ? 'public' : 'admin';
      const severity = origin === 'public' ? 'medium' : cleanText(body.severity || 'medium', 16);
      if (!type || !placeName || !zone || !description) {
        return badRequest(res, 'type, place_name, zone y description son obligatorios.');
      }
      if (origin === 'public' && !PUBLIC_TYPES.has(type.toLocaleLowerCase())) {
        return badRequest(res, 'Selecciona un tipo de incidencia válido.');
      }
      if (!SEVERITIES.has(severity)) return badRequest(res, 'severity debe ser low, medium, high o critical.');

      const id = newId('inc');
      const actorId = req.user?.id || null;
      await transaction(async (tx) => {
        await tx.execute(
          `INSERT INTO urban_incidents (id, type, place_name, zone, severity, status, description, origin, created_by, updated_by)
           VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)`,
          [id, type, placeName, zone, severity, description, origin, actorId, actorId]
        );
        await tx.execute(
          `INSERT INTO urban_incident_activity (id, incident_id, actor_user_id, action, new_status, note)
           VALUES (?, ?, ?, 'created', 'pending', ?)`,
          [newId('iact'), id, actorId, origin === 'public' ? 'Reporte recibido desde el formulario público.' : 'Incidencia registrada desde el panel administrativo.']
        );
      });
      const rows = await query('SELECT * FROM urban_incidents WHERE id = ?', [id]);
      return created(res, rows[0]);
    } catch (err) {
      next(err);
    }
  }

  async createPublic(req, res, next) {
    if (cleanText(req.body?.website, 200)) {
      return created(res, { accepted: true });
    }
    req.incidentOrigin = 'public';
    req.body = { ...(req.body || {}), severity: 'medium' };
    return this.create(req, res, next);
  }

  async updateStatus(req, res, next) {
    try {
      const status = cleanText(req.body?.status, 20);
      const note = cleanText(req.body?.note, 1000) || null;
      if (!STATUSES.has(status)) return badRequest(res, 'status debe ser pending, investigating o resolved.');
      const rows = await query('SELECT id, status FROM urban_incidents WHERE id = ?', [req.params.id]);
      if (!rows?.length) return notFound(res, 'Incidencia no encontrada.');
      const incident = rows[0];
      const actorId = req.user?.id || null;

      await transaction(async (tx) => {
        await tx.execute(
          'UPDATE urban_incidents SET status = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [status, actorId, incident.id]
        );
        if (status !== incident.status || note) {
          await tx.execute(
            `INSERT INTO urban_incident_activity (id, incident_id, actor_user_id, action, previous_status, new_status, note)
             VALUES (?, ?, ?, 'status_changed', ?, ?, ?)`,
            [newId('iact'), incident.id, actorId, incident.status, status, note]
          );
        }
      });
      const updated = await query('SELECT * FROM urban_incidents WHERE id = ?', [incident.id]);
      return success(res, updated[0]);
    } catch (err) {
      next(err);
    }
  }

  async history(req, res, next) {
    try {
      const exists = await query('SELECT id FROM urban_incidents WHERE id = ?', [req.params.id]);
      if (!exists?.length) return notFound(res, 'Incidencia no encontrada.');
      const rows = await query(
        `SELECT a.*, u.name AS actor_name FROM urban_incident_activity a
         LEFT JOIN users u ON u.id = a.actor_user_id
         WHERE a.incident_id = ? ORDER BY a.created_at DESC LIMIT 100`,
        [req.params.id]
      );
      return success(res, rows);
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new IncidentsController();
