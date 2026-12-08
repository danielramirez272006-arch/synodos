const crypto = require('node:crypto');
const { query, execute } = require('../config/database');
const env = require('../config/env-config');

const QR_SECRET = String(process.env.QR_SECRET_KEY || env.jwtSecret || '').trim();
if (QR_SECRET.length < 32) {
  throw new Error('QR_SECRET_KEY o JWT_SECRET debe tener al menos 32 caracteres.');
}

class CryptoQrService {
  /**
   * Genera la firma criptográfica HMAC-SHA256 para el payload
   */
  signPayload(payload) {
    const raw = JSON.stringify(payload);
    return crypto.createHmac('sha256', QR_SECRET).update(raw).digest('base64url');
  }

  /**
   * Genera un token QR firmado con metadatos y tiempo de vida
   */
  async generateQr({ type = 'event_checkin', refId, ttlSeconds = 86400, metadata = {} }) {
    const normalizedType = String(type || '').trim().slice(0, 64);
    const normalizedRefId = String(refId || '').trim();
    const ttl = Number(ttlSeconds);
    if (!normalizedRefId || normalizedRefId.length > 128 || !normalizedType) {
      const error = new Error('type y ref_id son obligatorios y deben respetar el máximo de longitud.');
      error.code = 'INVALID_QR_PARAMETERS';
      throw error;
    }
    if (!Number.isInteger(ttl) || ttl < 60 || ttl > 30 * 24 * 60 * 60) {
      const error = new Error('ttl_seconds debe estar entre 60 y 2592000.');
      error.code = 'INVALID_QR_TTL';
      throw error;
    }
    if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata) ||
        Buffer.byteLength(JSON.stringify(metadata)) > 2048) {
      const error = new Error('metadata debe ser un objeto de hasta 2048 bytes.');
      error.code = 'INVALID_QR_METADATA';
      throw error;
    }

    const qrId = `qr_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const now = Math.floor(Date.now() / 1000);
    const expiresAt = now + ttl;

    const payload = {
      qr_id: qrId,
      type: normalizedType,
      ref_id: normalizedRefId,
      issued_at: now,
      expires_at: expiresAt,
      metadata
    };

    const signature = this.signPayload(payload);
    const payloadEncoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const token = `${payloadEncoded}.${signature}`;

    const publicApiUrl = String(
      process.env.PUBLIC_API_URL || `${process.env.RENDER_EXTERNAL_URL || `http://localhost:${env.port}`}/api`
    ).replace(/\/+$/, '');
    const verificationUrl = `${publicApiUrl}/security/qr/inspect/${encodeURIComponent(token)}`;

    return {
      qr_id: qrId,
      type: normalizedType,
      ref_id: normalizedRefId,
      token,
      issued_at: new Date(now * 1000).toISOString(),
      expires_at: expiresAt ? new Date(expiresAt * 1000).toISOString() : null,
      verification_url: verificationUrl,
      qr_content: verificationUrl
    };
  }

  /**
   * Inspecciona y valida la autenticidad y vigencia de un token QR sin canjearlo
   */
  inspectQr(token) {
    if (!token || typeof token !== 'string' || !token.includes('.')) {
      return { valid: false, error: 'Formato de token QR inválido' };
    }

    const [payloadEncoded, signature] = token.split('.');

    try {
      const payloadJson = Buffer.from(payloadEncoded, 'base64url').toString('utf8');
      const payload = JSON.parse(payloadJson);

      const expectedSignature = this.signPayload(payload);
      const signatureBuffer = Buffer.from(String(signature || ''));
      const expectedBuffer = Buffer.from(expectedSignature);
      if (signatureBuffer.length !== expectedBuffer.length ||
          !crypto.timingSafeEqual(signatureBuffer, expectedBuffer)) {
        return { valid: false, error: 'Firma criptográfica inválida o QR adulterado' };
      }

      const now = Math.floor(Date.now() / 1000);
      if (payload.expires_at && now > payload.expires_at) {
        return { valid: false, expired: true, error: 'El código QR ha expirado' };
      }

      return {
        valid: true,
        payload,
        expires_in_seconds: payload.expires_at ? Math.max(0, payload.expires_at - now) : null
      };
    } catch (err) {
      return { valid: false, error: `Error decodificando QR: ${err.message}` };
    }
  }

  /**
   * Canjea un código QR de un solo uso (idempotente)
   */
  async redeemQr(token, redeemedBy = 'system') {
    const inspection = this.inspectQr(token);
    if (!inspection.valid) {
      return inspection;
    }

    const { qr_id, type, ref_id, metadata } = inspection.payload;

    // Verificar si ya fue canjeado en la base de datos
    const existing = await query('SELECT * FROM qr_redemptions WHERE qr_id = ?', [qr_id]);
    if (existing && existing.length > 0) {
      const prev = existing[0];
      return {
        valid: false,
        already_redeemed: true,
        error: 'Este código QR ya fue canjeado previamente',
        redeemed_at: prev.redeemed_at,
        redeemed_by: prev.redeemed_by
      };
    }

    const id = `red_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    await execute(
      `INSERT INTO qr_redemptions (id, qr_id, qr_type, redeemed_by, redeemed_at, metadata_json)
       VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, ?)`,
      [id, qr_id, type, redeemedBy, JSON.stringify(metadata || {})]
    );

    return {
      valid: true,
      redeemed: true,
      qr_id,
      type,
      ref_id,
      metadata,
      redeemed_at: new Date().toISOString(),
      redeemed_by: redeemedBy
    };
  }

}

module.exports = new CryptoQrService();

