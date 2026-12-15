const { query, execute, transaction, getDialect } = require('../../shared/config/database');
const { revokeAllUserAccessTokens } = require('../../shared/middlewares/auth-role-guard');
const placesRepository = require('../places/places-repository');
const eventsService = require('../events/events-service');
const auditService = require('../../shared/audit/audit-service');
const { stringSimilarityFuzzy } = require('../../shared/utils/geo-math');

const VALID_USER_ROLES = ['admin', 'organizer', 'merchant', 'business_owner', 'client'];

class AdminService {
  async updateEventStatus(eventId, status, startTime = null, endTime = null) {
    const updated = await eventsService.updateEventStatus(eventId, status, startTime, endTime);
    if (!updated) throw new Error('EVENT_NOT_FOUND');

    // Invocar de forma desacoplada al agente de operaciones de planes
    const planOperationsAgent = require('../../autonomous-agents/plan-operations-agent/affected-plans-job');
    const affectedCount = await planOperationsAgent.processEventChange(eventId, status);

    return {
      event: updated,
      affected_plans_count: affectedCount,
    };
  }

  async setPlaceVerificationLock(placeId, verified) {
    return await placesRepository.update(placeId, { verified_by_admin: verified });
  }

  async findDuplicatePlaces(threshold = 0.75) {
    const places = await placesRepository.findAll({ limit: 200 });
    const duplicates = [];

    for (let i = 0; i < places.length; i++) {
      for (let j = i + 1; j < places.length; j++) {
        const p1 = places[i];
        const p2 = places[j];

        const similarity = stringSimilarityFuzzy(p1.name, p2.name);
        if (similarity >= threshold) {
          duplicates.push({
            similarity,
            primary: p1,
            duplicate: p2,
          });
        }
      }
    }
    return duplicates;
  }

  async mergePlaces(primaryId, duplicateId) {
    if (!primaryId || !duplicateId || String(primaryId) === String(duplicateId)) {
      const err = new Error('PLACE_MERGE_INVALID');
      err.status = 400;
      throw err;
    }
    const primary = await placesRepository.findById(primaryId);
    const duplicate = await placesRepository.findById(duplicateId);
    if (!primary || !duplicate) throw new Error('PLACE_NOT_FOUND');

    const mergedMetadata = { ...(duplicate.attributes_metadata || {}) };
    for (const [key, value] of Object.entries(primary.attributes_metadata || {})) {
      const duplicateValue = mergedMetadata[key];
      mergedMetadata[key] = value && duplicateValue && typeof value === 'object' && typeof duplicateValue === 'object'
        && !Array.isArray(value) && !Array.isArray(duplicateValue)
        ? { ...duplicateValue, ...value }
        : value;
    }

    await transaction(async (tx) => {
      await tx.execute('UPDATE places SET attributes_metadata = ? WHERE id = ?', [JSON.stringify(mergedMetadata), primaryId]);
      // Reasignar referencias antes de eliminar el duplicado evita que las
      // reglas ON DELETE CASCADE borren contenido relacionado.
      for (const table of [
        'plan_stops',
        'events',
        'place_corrections',
        'place_pet_evidence',
        'place_external_links',
        'automation_events',
        'accessibility_barrier_reports',
      ]) {
        await tx.execute(`UPDATE ${table} SET place_id = ? WHERE place_id = ?`, [primaryId, duplicateId]);
      }

      // En PostgreSQL, una persona puede estar asociada a ambos locales, pero
      // place_owners impone UNIQUE(place_id, user_id). Consolidar esos registros.
      if (getDialect() === 'postgres') {
        await tx.execute(
          `UPDATE place_owners AS p SET
             status = CASE WHEN p.status = 'verified' OR d.status = 'verified' THEN 'verified' ELSE p.status END,
             business_email = COALESCE(p.business_email, d.business_email),
             business_phone = COALESCE(p.business_phone, d.business_phone),
             evidence_notes = COALESCE(p.evidence_notes, d.evidence_notes),
             verified_by = COALESCE(p.verified_by, d.verified_by),
             verified_at = COALESCE(p.verified_at, d.verified_at),
             updated_at = CURRENT_TIMESTAMP
           FROM place_owners AS d
           WHERE p.place_id = ? AND d.place_id = ? AND p.user_id = d.user_id`,
          [primaryId, duplicateId]
        );
        await tx.execute(
          `DELETE FROM place_owners AS d WHERE d.place_id = ? AND EXISTS (
             SELECT 1 FROM place_owners AS p WHERE p.place_id = ? AND p.user_id = d.user_id
           )`,
          [duplicateId, primaryId]
        );
        await tx.execute('UPDATE place_owners SET place_id = ? WHERE place_id = ?', [primaryId, duplicateId]);
      }

      // Retener ambas fichas fotográficas si el mismo contenido ya existe en
      // el local principal; NULL evita chocar con el índice único place/hash.
      const collidingPhotos = await tx.query(
        `SELECT d.id FROM place_photos AS d
         JOIN place_photos AS p ON p.content_hash = d.content_hash
         WHERE d.place_id = ? AND p.place_id = ? AND d.content_hash IS NOT NULL`,
        [duplicateId, primaryId]
      );
      for (const photo of collidingPhotos || []) {
        await tx.execute('UPDATE place_photos SET content_hash = NULL WHERE id = ?', [photo.id]);
      }
      await tx.execute('UPDATE place_photos SET place_id = ? WHERE place_id = ?', [primaryId, duplicateId]);
      await tx.execute('DELETE FROM places WHERE id = ?', [duplicateId]);
    });
    placesRepository.invalidateCache();

    return { ok: true, merged_into: primaryId, removed: duplicateId };
  }

  async getAuditLogs() {
    const [historyRows, chainRows] = await Promise.all([
      query('SELECT * FROM plan_history ORDER BY created_at DESC LIMIT 50'),
      query(`SELECT id, record_id, sequence_number, entity_type, action, actor_id, data_hash, previous_hash, block_hash, created_at
             FROM audit_chain_ledger ORDER BY sequence_number DESC LIMIT 50`).catch(() => []),
    ]);
    const history = (historyRows || []).map(h => {
      let snap = {};
      if (h.snapshot && typeof h.snapshot === 'object') snap = h.snapshot;
      else if (typeof h.snapshot === 'string') { try { snap = JSON.parse(h.snapshot); } catch {} }
      return { ...h, snapshot: snap };
    });
    const chain = (chainRows || []).map((block) => ({
      id: block.id,
      created_at: block.created_at,
      actor_id: block.actor_id,
      change_type: `${block.entity_type}:${block.action}`,
      plan_id: block.record_id,
      revision: block.sequence_number,
      snapshot: {
        data_hash: block.data_hash,
        previous_hash: block.previous_hash,
        block_hash: block.block_hash,
      },
    }));
    return [...history, ...chain]
      .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
      .slice(0, 100);
  }

  async listUsers({ role, search } = {}) {
    const clauses = [
      "LOWER(email) NOT LIKE 'deleted_%@anonymized.%'",
      "LOWER(COALESCE(name, '')) NOT LIKE 'usuario eliminado%'"
    ];
    const params = [];

    if (role && VALID_USER_ROLES.includes(String(role).trim())) {
      clauses.push('role = ?');
      params.push(String(role).trim());
    }

    if (search && String(search).trim()) {
      const pattern = `%${String(search).trim().toLowerCase()}%`;
      clauses.push('(LOWER(name) LIKE ? OR LOWER(email) LIKE ?)');
      params.push(pattern, pattern);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = await query(
      `SELECT u.id, u.name, u.email, u.role, u.gps_trust_score, u.created_at, u.updated_at, v.preferences_json
       FROM users u
       LEFT JOIN user_vaults v ON v.user_id = u.id
       ${where.replace(/\brole\b/g, 'u.role').replace(/\bname\b/g, 'u.name').replace(/\bemail\b/g, 'u.email')}
       ORDER BY u.created_at DESC`,
      params
    );
    return (rows || []).map((u) => {
      let prefs = {};
      if (u.preferences_json) {
        try {
          prefs = typeof u.preferences_json === 'string' ? JSON.parse(u.preferences_json) : (u.preferences_json || {});
        } catch {}
      }
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        gps_trust_score: u.gps_trust_score,
        suspended: Boolean(prefs.suspended),
        created_at: u.created_at,
        updated_at: u.updated_at,
      };
    });
  }

  async updateUserRole(targetUserId, newRole, actorUserId = null, req = null) {
    const cleanRole = String(newRole || '').trim();
    if (!VALID_USER_ROLES.includes(cleanRole)) {
      throw new Error('INVALID_ROLE');
    }

    const rows = await query('SELECT id, name, email, role, gps_trust_score FROM users WHERE id = ?', [targetUserId]);
    if (!rows || rows.length === 0) {
      throw new Error('USER_NOT_FOUND');
    }

    const existing = rows[0];
    if (actorUserId && actorUserId === targetUserId && cleanRole !== 'admin') {
      throw new Error('CANNOT_DEMOTE_SELF');
    }

    await transaction(async (tx) => {
      await tx.execute(
        'UPDATE users SET role = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [cleanRole, targetUserId]
      );
      await tx.execute(
        'UPDATE refresh_tokens SET revoked = TRUE WHERE user_id = ?',
        [targetUserId]
      );
    });
    await revokeAllUserAccessTokens(targetUserId);

    await auditService.record({
      userId: actorUserId,
      action: 'USER_ROLE_UPDATED',
      resource: 'users',
      resourceId: targetUserId,
      details: { previous_role: existing.role, new_role: cleanRole },
      req,
    });

    const updated = await query(
      'SELECT id, name, email, role, gps_trust_score, created_at, updated_at FROM users WHERE id = ?',
      [targetUserId]
    );
    return updated[0];
  }

  async updateUserStatus(targetUserId, suspended, actorUserId = null, req = null) {
    const rows = await query('SELECT id, name, email, role FROM users WHERE id = ?', [targetUserId]);
    if (!rows || rows.length === 0) {
      throw new Error('USER_NOT_FOUND');
    }
    if (actorUserId && actorUserId === targetUserId && suspended) {
      throw new Error('CANNOT_SUSPEND_SELF');
    }

    const vaultRows = await query('SELECT preferences_json FROM user_vaults WHERE user_id = ?', [targetUserId]).catch(() => []);
    let prefs = {};
    if (vaultRows?.[0]?.preferences_json) {
      try {
        prefs = typeof vaultRows[0].preferences_json === 'string'
          ? JSON.parse(vaultRows[0].preferences_json)
          : (vaultRows[0].preferences_json || {});
      } catch {}
    }

    const isSuspended = Boolean(suspended);
    prefs.suspended = isSuspended;
    if (isSuspended) {
      prefs.suspended_at = new Date().toISOString();
    } else {
      delete prefs.suspended_at;
    }

    if (vaultRows && vaultRows.length > 0) {
      await execute(
        'UPDATE user_vaults SET preferences_json = ? WHERE user_id = ?',
        [JSON.stringify(prefs), targetUserId]
      );
    } else {
      await execute(
        `INSERT INTO user_vaults (user_id, preferences_json) VALUES (?, ?)`,
        [targetUserId, JSON.stringify(prefs)]
      );
    }

    if (isSuspended) {
      await execute('UPDATE refresh_tokens SET revoked = TRUE WHERE user_id = ?', [targetUserId]).catch(() => {});
      await revokeAllUserAccessTokens(targetUserId);
    }

    await auditService.record({
      userId: actorUserId,
      action: isSuspended ? 'USER_SUSPENDED' : 'USER_REACTIVATED',
      resource: 'users',
      resourceId: targetUserId,
      details: { suspended: isSuspended, email: rows[0].email },
      req,
    });

    return {
      ...rows[0],
      suspended: isSuspended,
    };
  }

  async ensureFleetTable() {
    await execute(`
      CREATE TABLE IF NOT EXISTS sos_fleet_units (
        id VARCHAR(64) PRIMARY KEY,
        nombre VARCHAR(120) NOT NULL,
        tipo VARCHAR(140) NOT NULL,
        estado VARCHAR(60) NOT NULL DEFAULT 'Disponible',
        base VARCHAR(140) NOT NULL,
        tiempo_respuesta_est VARCHAR(40) NOT NULL,
        bateria INTEGER NOT NULL DEFAULT 100,
        equipamiento_json TEXT NOT NULL DEFAULT '[]',
        veterinario VARCHAR(120) NOT NULL,
        destino_actual VARCHAR(180) DEFAULT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    const countRows = await query('SELECT COUNT(*) AS total FROM sos_fleet_units');
    const total = Number(countRows?.[0]?.total || 0);
    if (total === 0) {
      const defaults = [
        [
          'SOS-UNIDAD-01',
          'Ambulancia Canina Alpha-1',
          'Unidad Médica de Triage Crítico',
          'Disponible',
          'Subestación Rohrmoser / Sabana',
          '4 - 7 min',
          94,
          JSON.stringify(['Kit shock térmico', 'Monitor EKG portátil', 'Camilla de vacío canina', 'Fármacos de urgencia']),
          'Dra. Carolina Segura'
        ],
        [
          'SOS-UNIDAD-02',
          'Móvil Vet Express-2',
          'Intervención Rápida y Estabilización',
          'En Patrullaje Preventivo',
          'Estación Barrio Escalante',
          '3 - 5 min',
          78,
          JSON.stringify(['Suero salino frío', 'Termómetro timpánico', 'Punto de rehidratación móvil']),
          'Dr. Marco Vindas'
        ],
        [
          'SOS-UNIDAD-03',
          'Patrulla Bienestar-3',
          'Monitoreo Acústico y Confort Urbano',
          'Disponible',
          'Parque La Sabana Central',
          '6 - 10 min',
          88,
          JSON.stringify(['Medidor sonométrico Clase 1', 'Pistola láser de temperatura de calzada', 'Microchip escáner universal']),
          'Dra. Valeria Mora'
        ]
      ];
      for (const row of defaults) {
        await execute(
          `INSERT INTO sos_fleet_units (id, nombre, tipo, estado, base, tiempo_respuesta_est, bateria, equipamiento_json, veterinario)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          row
        );
      }
    }
  }

  async listFleetUnits() {
    await this.ensureFleetTable();
    const rows = await query('SELECT * FROM sos_fleet_units ORDER BY id ASC');
    return (rows || []).map((r) => {
      let equip = [];
      try {
        equip = typeof r.equipamiento_json === 'string' ? JSON.parse(r.equipamiento_json) : (r.equipamiento_json || []);
      } catch {}
      return {
        id: r.id,
        nombre: r.nombre,
        tipo: r.tipo,
        estado: r.estado,
        base: r.base,
        tiempoRespuestaEst: r.tiempo_respuesta_est,
        bateria: Number(r.bateria ?? 100),
        equipamiento: Array.isArray(equip) ? equip : [],
        veterinario: r.veterinario,
        destinoActual: r.destino_actual || null,
        updatedAt: r.updated_at || null
      };
    });
  }

  async dispatchFleetUnit(unitId, { action = 'dispatch', destination = null, actorUserId = null, req = null } = {}) {
    await this.ensureFleetTable();
    const rows = await query('SELECT * FROM sos_fleet_units WHERE id = ?', [String(unitId)]);
    if (!rows || rows.length === 0) {
      throw new Error('FLEET_UNIT_NOT_FOUND');
    }
    const unit = rows[0];
    const isRelease = action === 'release' || (action === 'toggle' && unit.estado === 'Despachada');
    const nextEstado = isRelease ? 'Disponible' : 'Despachada';
    const nextDestino = isRelease ? null : (String(destination || '').trim() || 'Emergencia GAM');

    await execute(
      'UPDATE sos_fleet_units SET estado = ?, destino_actual = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [nextEstado, nextDestino, unit.id]
    );

    await auditService.record({
      userId: actorUserId,
      action: isRelease ? 'FLEET_UNIT_RELEASED' : 'FLEET_UNIT_DISPATCHED',
      resource: 'sos_fleet_units',
      resourceId: unit.id,
      details: { estado: nextEstado, destino: nextDestino },
      req,
    });

    const list = await this.listFleetUnits();
    return list.find((u) => u.id === unit.id);
  }

  async getPlatformOverview() {
    const safeCount = async (sql, params = []) => {
      try {
        const rows = await query(sql, params);
        const first = Array.isArray(rows) ? rows[0] : null;
        return first ? Number(Object.values(first)[0]) || 0 : 0;
      } catch {
        return 0;
      }
    };

    const verifiedSql = getDialect() === 'postgres'
      ? 'SELECT COUNT(*) AS total FROM places WHERE verified_by_admin IS TRUE'
      : 'SELECT COUNT(*) AS total FROM places WHERE verified_by_admin = 1';

    const activeUsersWhere = "LOWER(email) NOT LIKE 'deleted_%@anonymized.%' AND LOWER(COALESCE(name, '')) NOT LIKE 'usuario eliminado%'";

    const [
      placesTotal,
      placesVerified,
      usersTotal,
      petsTotal,
      plansTotal,
      eventsTotal,
      eventsPublished,
      photosTotal,
      photosApproved,
      incidentsTotal,
      incidentsOpen,
      videosTotal,
      correctionsPending,
      ragActive,
      fleetRows,
      roleRows,
    ] = await Promise.all([
      safeCount('SELECT COUNT(*) AS total FROM places'),
      safeCount(verifiedSql),
      safeCount(`SELECT COUNT(*) AS total FROM users WHERE ${activeUsersWhere}`),
      safeCount('SELECT COUNT(*) AS total FROM user_pets'),
      safeCount('SELECT COUNT(*) AS total FROM plans'),
      safeCount('SELECT COUNT(*) AS total FROM events'),
      safeCount("SELECT COUNT(*) AS total FROM events WHERE status = 'published'"),
      safeCount('SELECT COUNT(*) AS total FROM place_photos'),
      safeCount("SELECT COUNT(*) AS total FROM place_photos WHERE approval_status = 'approved'"),
      safeCount('SELECT COUNT(*) AS total FROM urban_incidents'),
      safeCount("SELECT COUNT(*) AS total FROM urban_incidents WHERE status != 'resolved'"),
      safeCount('SELECT COUNT(*) AS total FROM pet_videos'),
      safeCount("SELECT COUNT(*) AS total FROM place_corrections WHERE status = 'pending'"),
      safeCount('SELECT COUNT(*) AS total FROM rag_documents WHERE is_active = 1'),
      query('SELECT estado FROM sos_fleet_units').catch(() => []),
      query(`SELECT role, COUNT(*) AS total FROM users WHERE ${activeUsersWhere} GROUP BY role`).catch(() => []),
    ]);

    const usersByRole = {};
    for (const row of roleRows || []) {
      if (row?.role) usersByRole[row.role] = Number(row.total) || 0;
    }

    const fleetList = Array.isArray(fleetRows) ? fleetRows : [];
    const fleetAvailable = fleetList.filter((u) => u.estado !== 'Despachada').length;

    return {
      captured_at: new Date().toISOString(),
      places: { total: placesTotal, verified: placesVerified },
      users: { total: usersTotal, by_role: usersByRole },
      pets: { total: petsTotal },
      plans: { total: plansTotal },
      events: { total: eventsTotal, published: eventsPublished },
      photos: { total: photosTotal, approved: photosApproved },
      incidents: { total: incidentsTotal, open: incidentsOpen },
      videos: { total: videosTotal },
      corrections: { pending: correctionsPending },
      rag: { active_docs: ragActive },
      fleet: { total: fleetList.length, available: fleetAvailable },
    };
  }
}

module.exports = new AdminService();

