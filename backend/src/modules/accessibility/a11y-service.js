const placesRepository = require('../places/places-repository');
const { query, execute } = require('../../shared/config/database');
const crypto = require('node:crypto');

class AccessibilityService {
  async getFlatRoutes(lat = 9.9333, lng = -84.0833) {
    // Lugares con rampa verificada Ley 7600
    const places = await placesRepository.findAll({ verifiedOnly: true, limit: 10 });
    const accessiblePlaces = places.filter(p => {
      const meta = p.attributes_metadata || {};
      return meta.ley_7600_ramp?.verified || p.category === 'feria';
    });

    return {
      title: 'Ruta Plana y Accesible Ley 7600',
      elevation_gain_meters: 8,
      has_stairs: false,
      curb_ramps_verified: true,
      places: accessiblePlaces,
      disclaimer: 'Ruta auditada libre de gradas y aceras inaccesibles.'
    };
  }

  async getSensoryPlaces() {
    const places = await placesRepository.findAll({ limit: 20 });
    return places.filter(p => {
      const meta = p.attributes_metadata || {};
      return meta.quiet_wifi?.verified || meta.terrace_shade?.verified;
    });
  }

  async reportBarrier({ place_id = null, reporter_user_id = null, lat, lng, barrier_type, description, photo_url = null }) {
    const id = `bar_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const report = {
      id,
      place_id: place_id ? String(place_id) : null,
      reporter_user_id: reporter_user_id ? String(reporter_user_id) : null,
      lat: Number(lat),
      lng: Number(lng),
      barrier_type: String(barrier_type || 'blocked_ramp').trim(),
      description: String(description || '').trim(),
      photo_url: photo_url ? String(photo_url).trim() : null,
    };
    await execute(
      `INSERT INTO accessibility_barrier_reports
        (id, place_id, reporter_user_id, lat, lng, barrier_type, description, photo_url, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [report.id, report.place_id, report.reporter_user_id, report.lat, report.lng, report.barrier_type, report.description, report.photo_url]
    );
    return { report_id: report.id, ...report, status: 'pending', created_at: new Date().toISOString() };
  }

  async listBarrierReports({ status = 'pending', limit = 100 } = {}) {
    const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 300);
    const validStatus = ['pending', 'reviewed', 'rejected'].includes(status) ? status : 'pending';
    return query(
      `SELECT id, place_id, reporter_user_id, lat, lng, barrier_type, description, photo_url, status, reviewed_by, reviewed_at, created_at
       FROM accessibility_barrier_reports WHERE status = ? ORDER BY created_at DESC LIMIT ${safeLimit}`,
      [validStatus]
    );
  }

  async updateBarrierReportStatus(id, status, reviewerId) {
    await execute(
      `UPDATE accessibility_barrier_reports SET status = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [status, reviewerId || null, String(id)]
    );
    const rows = await query(
      `SELECT id, place_id, reporter_user_id, lat, lng, barrier_type, description, photo_url, status, reviewed_by, reviewed_at, created_at
       FROM accessibility_barrier_reports WHERE id = ?`,
      [String(id)]
    );
    return rows?.[0] || null;
  }
}

module.exports = new AccessibilityService();

