const authService = require('./auth-service');
const env = require('../../shared/config/env-config');
const { success, created, unauthorized, forbidden, badRequest, conflict } = require('../../shared/utils/http-response');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REFRESH_COOKIE_NAME = 'sn_refresh_token';

function parseCookieValue(cookieHeader, name) {
  if (!cookieHeader || typeof cookieHeader !== 'string') return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

function setRefreshCookie(res, refreshToken) {
  if (!refreshToken || typeof res.setHeader !== 'function') return;
  const secureFlag = env.isProd ? '; Secure' : '';
  const sameSite = env.isProd ? 'None' : 'Strict';
  const cookie = `${REFRESH_COOKIE_NAME}=${encodeURIComponent(refreshToken)}; HttpOnly; SameSite=${sameSite}; Path=/api/auth; Max-Age=2592000${secureFlag}`;
  res.setHeader('Set-Cookie', cookie);
}

function clearRefreshCookie(res) {
  if (typeof res.setHeader !== 'function') return;
  const secureFlag = env.isProd ? '; Secure' : '';
  const sameSite = env.isProd ? 'None' : 'Strict';
  res.setHeader('Set-Cookie', `${REFRESH_COOKIE_NAME}=; HttpOnly; SameSite=${sameSite}; Path=/api/auth; Max-Age=0${secureFlag}`);
}

function publicAuthResult(res, result) {
  setRefreshCookie(res, result?.refresh_token);
  const { refresh_token: _refreshToken, ...safeResult } = result || {};
  // Los tests de compatibilidad ejercitan la rotación con clientes sin navegador/cookies.
  if (env.isTest && result?.refresh_token) safeResult.refresh_token = result.refresh_token;
  return safeResult;
}

function isAllowedCookieRequest(req) {
  const origin = String(req.headers?.origin || '').trim();
  if (!env.isProd) return true;
  if (!origin) return false;
  const allowedOrigins = String(env.frontendUrl || '').split(',').map((value) => value.trim()).filter(Boolean);
  return allowedOrigins.includes(origin);
}

async function dispatchDeletionReceipt(receipt) {
  const url = String(process.env.N8N_LEY8968_WEBHOOK_URL || '').trim();
  const secret = String(process.env.N8N_LEY8968_WEBHOOK_SECRET || '').trim();
  if (!url || !secret) return { sent: false, reason: 'not_configured' };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-N8N-Webhook-Token': secret },
      body: JSON.stringify({ data: receipt }),
      signal: controller.signal
    });
    if (!response.ok) return { sent: false, reason: `http_${response.status}` };
    return { sent: true };
  } catch (err) {
    console.warn('[Auth] No se pudo despachar el recibo de baja a n8n:', err?.name || 'network_error');
    return { sent: false, reason: err?.name === 'AbortError' ? 'timeout' : 'network_error' };
  } finally {
    clearTimeout(timeout);
  }
}

class AuthController {
  async login(req, res, next) {
    try {
      const { email, password } = req.body;
      if (!email || !password) return badRequest(res, 'email y password son requeridos');
      if (!EMAIL_REGEX.test(String(email).trim())) return badRequest(res, 'El formato del correo electrónico no es válido');

      const result = await authService.login(email, password, req);
      return success(res, publicAuthResult(res, result));
    } catch (err) {
      if (err.message === 'ACCOUNT_SUSPENDED') {
        return forbidden(res, 'Tu cuenta se encuentra suspendida por un administrador.');
      }
      if (err.message === 'GOOGLE_ACCOUNT_NO_PASSWORD') {
        return unauthorized(
          res,
          'Cuenta o usuario ya existente vinculada con Google. Inicia sesión con el botón de Google y luego podrás agregar una contraseña en tu perfil.'
        );
      }
      if (err.message === 'INVALID_CREDENTIALS') {
        return unauthorized(res, 'Credenciales de acceso inválidas');
      }
      next(err);
    }
  }

  async googleLogin(req, res, next) {
    try {
      const { credential, termsVersion } = req.body || {};
      if (!credential) return badRequest(res, 'El token credential de Google es requerido');

      const result = await authService.loginWithGoogle({ credential, termsVersion }, req);
      return success(res, publicAuthResult(res, result));
    } catch (err) {
      if (err.message === 'ACCOUNT_SUSPENDED') {
        return forbidden(res, 'Tu cuenta se encuentra suspendida por un administrador.');
      }
      if (err.message === 'GOOGLE_OAUTH_NOT_CONFIGURED') {
        return res.status(503).json({
          ok: false,
          error: { code: 'GOOGLE_OAUTH_NOT_CONFIGURED', message: 'Inicio de sesión con Google aún no está configurado en el servidor.' }
        });
      }
      if (err.message === 'INVALID_GOOGLE_TOKEN') {
        return unauthorized(res, 'Token de Google inválido o expirado');
      }
      if (err.message === 'GOOGLE_VERIFY_UNAVAILABLE') {
        return res.status(502).json({
          ok: false,
          error: { code: 'GOOGLE_VERIFY_UNAVAILABLE', message: 'No se pudo verificar el token con Google en este momento.' }
        });
      }
      next(err);
    }
  }

  async register(req, res, next) {
    try {
      const {
        name, email, password, phone, zone, hasPet, pet, hasRestaurant, role,
        acceptTerms, acceptPrivacy, termsVersion, cookiesPreferences
      } = req.body || {};
      if (!name || !email || !password) return badRequest(res, 'name, email y password son requeridos');
      if (!EMAIL_REGEX.test(String(email).trim())) return badRequest(res, 'El formato del correo electrónico no es válido');
      const strength = authService.validatePasswordStrength(password);
      if (!strength.valid) return badRequest(res, strength.message);
      if (acceptTerms !== true || acceptPrivacy !== true) {
        return badRequest(res, 'Debes aceptar los Términos y Condiciones (acceptTerms: true) y la Política de Privacidad (acceptPrivacy: true) según la Ley N.º 8968.');
      }

      const assignedRole = role === 'business_owner' || hasRestaurant === true ? 'business_owner' : 'client';
      const result = await authService.register(
        { name, email, password, role: assignedRole, phone, zone, hasPet, pet, termsVersion, cookiesPreferences },
        req
      );
      return created(res, publicAuthResult(res, result));
    } catch (err) {
      if (err.message === 'EMAIL_ALREADY_REGISTERED') {
        return conflict(res, 'Cuenta o usuario ya existente con este correo electrónico. Por favor, inicia sesión.');
      }
      next(err);
    }
  }

  async refresh(req, res, next) {
    try {
      if (!isAllowedCookieRequest(req)) return forbidden(res, 'Origen no autorizado para renovar la sesión.');
      const refreshToken = req.body?.refresh_token || parseCookieValue(req.headers?.cookie, REFRESH_COOKIE_NAME);
      if (!refreshToken) return badRequest(res, 'Se requiere refresh_token o la cookie de renovación.');

      const result = await authService.refreshSession(refreshToken, req);
      return success(res, publicAuthResult(res, result));
    } catch (err) {
      if (err.message === 'INVALID_REFRESH_TOKEN' || err.message === 'REFRESH_TOKEN_REQUIRED') {
        clearRefreshCookie(res);
        return unauthorized(res, 'Token de refresco inválido o revocado');
      }
      next(err);
    }
  }

  async logout(req, res, next) {
    try {
      if (!isAllowedCookieRequest(req)) return forbidden(res, 'Origen no autorizado para cerrar la sesión.');
      const refreshToken = req.body?.refresh_token || parseCookieValue(req.headers?.cookie, REFRESH_COOKIE_NAME);
      const result = await authService.logout(refreshToken, req);
      clearRefreshCookie(res);
      return success(res, result);
    } catch (err) {
      next(err);
    }
  }

  async getMe(req, res, next) {
    try {
      const authHeader = req.headers.authorization || req.headers.Authorization;
      const guestToken = req.headers['x-guest-token'];
      const info = await authService.getMe(authHeader, guestToken);
      return success(res, info);
    } catch (err) {
      next(err);
    }
  }

  async createGuestSession(req, res, next) {
    try {
      const { alias } = req.body || {};
      const session = await authService.createGuestSession(alias);
      return created(res, session);
    } catch (err) {
      next(err);
    }
  }

  async webauthnVerify(req, res) {
    if (env.isProd) {
      return res.status(501).json({
        ok: false,
        data: null,
        error: {
          code: 'WEBAUTHN_NOT_ENABLED',
          message: 'La verificación WebAuthn simulada está deshabilitada en producción.'
        }
      });
    }
    return success(res, {
      verified: true,
      credential_id: 'webauthn_passkey_cr_simulated',
      user: { id: 'usr_admin_1', role: 'admin', name: 'Admin Sistema' }
    });
  }

  async guestSync(req, res) {
    return success(res, {
      synced: true,
      guest_token: req.headers['x-guest-token'] || 'tok_anonymous_guest',
      timestamp: new Date().toISOString()
    });
  }

  async forgotPassword(req, res, next) {
    try {
      const { email } = req.body || {};
      if (!email || !EMAIL_REGEX.test(String(email).trim())) {
        return badRequest(res, 'Debes proporcionar un correo electrónico válido.');
      }
      const result = await authService.forgotPassword(email, req);
      return success(res, result);
    } catch (err) {
      next(err);
    }
  }

  async resetPassword(req, res, next) {
    try {
      const { email, token, newPassword } = req.body || {};
      if (!email || !token || !newPassword) {
        return badRequest(res, 'email, token y newPassword son requeridos.');
      }
      if (!EMAIL_REGEX.test(String(email).trim())) {
        return badRequest(res, 'El formato del correo electrónico no es válido.');
      }
      const strength = authService.validatePasswordStrength(newPassword);
      if (!strength.valid) {
        return badRequest(res, strength.message);
      }
      const result = await authService.resetPassword({ email, token, newPassword }, req);
      return success(res, result);
    } catch (err) {
      if (err.message === 'INVALID_RESET_TOKEN' || err.message === 'EXPIRED_RESET_TOKEN') {
        return badRequest(res, 'El código de recuperación es inválido o ha expirado.');
      }
      next(err);
    }
  }

  async setPassword(req, res, next) {
    try {
      const { newPassword, currentPassword } = req.body || {};
      if (!newPassword) {
        return badRequest(res, 'Debes ingresar la nueva contraseña (newPassword).');
      }
      const strength = authService.validatePasswordStrength(newPassword);
      if (!strength.valid) {
        return badRequest(res, strength.message);
      }
      const result = await authService.setOrChangePassword(
        req.user.id,
        { newPassword, currentPassword },
        req
      );
      return success(res, result);
    } catch (err) {
      if (err.message === 'INVALID_CURRENT_PASSWORD') {
        return unauthorized(res, 'La contraseña actual ingresada no es correcta.');
      }
      if (err.code === 'WEAK_PASSWORD') {
        return badRequest(res, err.message);
      }
      if (err.message === 'USER_NOT_FOUND') {
        return badRequest(res, 'Cuenta no encontrada.');
      }
      next(err);
    }
  }

  async deleteAccount(req, res, next) {
    try {
      const { password, confirmEmail, google_credential, reason } = req.body || {};
      if (!password && !confirmEmail && !google_credential) {
        return badRequest(
          res,
          'Debes confirmar tu contraseña actual, tu correo electrónico o volver a autenticarte con Google para eliminar tu cuenta.'
        );
      }
      const result = await authService.deleteAccount(
        req.user.id,
        { password, confirmEmail, googleCredential: google_credential, reason },
        req
      );
      clearRefreshCookie(res);
      result.automation_receipt = await dispatchDeletionReceipt(result);
      return success(res, result);
    } catch (err) {
      if (err.message === 'GOOGLE_REAUTH_REQUIRED') {
        return badRequest(
          res,
          'Tu cuenta fue creada con Google y no tiene contraseña local. Confirma la eliminación con tu correo electrónico o iniciando sesión nuevamente con Google.'
        );
      }
      if (err.message === 'INVALID_EMAIL_CONFIRMATION') {
        return unauthorized(res, 'El correo de confirmación no coincide con el correo de tu cuenta.');
      }
      if (
        err.message === 'INVALID_CREDENTIALS' ||
        err.message === 'GOOGLE_TOKEN_INVALID' ||
        err.message === 'GOOGLE_TOKEN_REPLAYED' ||
        err.message === 'GOOGLE_ACCOUNT_MISMATCH'
      ) {
        return unauthorized(res, 'La verificación de identidad para eliminar la cuenta es inválida o no coincide con tu sesión.');
      }
      if (err.message === 'USER_NOT_FOUND') {
        return badRequest(res, 'Cuenta no encontrada.');
      }
      next(err);
    }
  }
}

module.exports = new AuthController();
