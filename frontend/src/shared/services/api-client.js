const BASE_URL = import.meta.env?.VITE_API_BASE_URL || '/api';

/**
 * Cliente HTTP estandarizado para la plataforma Sinergia Urbana Costa Rica.
 * Gestiona de forma automática:
 * - Inyección de tokens de autenticación Bearer (Supabase / JWT).
 * - Cabecera x-guest-token para usuarios invitados sin cuenta.
 * - Desempaquetado del formato envolvente { ok, data, meta, error }.
 * - Propagación de códigos de error y trazabilidad (request_id).
 */
class ApiClient {
  constructor() {
    // El access token solo vive en memoria. Migra y elimina cualquier token antiguo persistido.
    this.token = null;
    this.guestToken = typeof localStorage !== 'undefined' ? localStorage.getItem('sn_guest_token') : null;
    this.language = typeof localStorage !== 'undefined' ? localStorage.getItem('sn_language') || 'es' : 'es';
    this.refreshPromise = null;
    // El refresh token viaja exclusivamente en cookie HttpOnly (limpiar cualquier remanente previo en localStorage)
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('sn_auth_token');
      localStorage.removeItem('sn_refresh_token');
    }
  }

  async _tryRefreshToken() {
    if (!this.refreshPromise) {
      this.refreshPromise = fetch(`${BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({})
      })
        .then(async (res) => {
          // 204 = visitante sin sesión: no es un error ni expira ninguna sesión.
          if (res.status === 204) return null;
          if (!res.ok) throw new Error('REFRESH_FAILED');
          const json = await res.json();
          const payload = json?.data || json;
          if (payload?.token) {
            this.setToken(payload.token);
            return payload.token;
          }
          throw new Error('REFRESH_FAILED');
        })
        .catch(() => {
          this.setToken(null);
          if (typeof localStorage !== 'undefined') {
            localStorage.removeItem('sn_refresh_token');
          }
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('gotox:auth-expired'));
          }
          return null;
        })
        .finally(() => {
          this.refreshPromise = null;
        });
    }

    return this.refreshPromise;
  }

  setLanguage(lang) {
    this.language = lang;
    if (typeof localStorage !== 'undefined') {
      if (lang) localStorage.setItem('sn_language', lang);
      else localStorage.removeItem('sn_language');
    }
  }

  setToken(token) {
    this.token = token;
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('sn_auth_token');
    }
  }

  restoreSession() {
    return this._tryRefreshToken();
  }

  setGuestToken(token) {
    this.guestToken = token;
    if (typeof localStorage !== 'undefined') {
      if (token) localStorage.setItem('sn_guest_token', token);
      else localStorage.removeItem('sn_guest_token');
    }
  }

  async request(endpoint, { method = 'GET', body = null, headers = {}, silent = false, _retried = false } = {}) {
    if (!this.token && this.refreshPromise && !endpoint.startsWith('/auth/')) {
      await this.refreshPromise.catch(() => null);
    }

    const defaultHeaders = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...headers
    };

    if (this.token && !defaultHeaders['Authorization']) {
      defaultHeaders['Authorization'] = `Bearer ${this.token}`;
    }

    if (this.guestToken && !defaultHeaders['x-guest-token']) {
      defaultHeaders['x-guest-token'] = this.guestToken;
    }

    if (this.language) {
      defaultHeaders['x-language'] = this.language;
    }

    const config = {
      method,
      credentials: 'include',
      headers: defaultHeaders,
      body: body ? JSON.stringify(body) : undefined,
    };

    try {
      let response;
      try {
        response = await fetch(`${BASE_URL}${endpoint}`, config);
      } catch (networkErr) {
        if (!_retried) {
          await new Promise((resolve) => setTimeout(resolve, 700));
          return this.request(endpoint, { method, body, headers, silent, _retried: true });
        }
        const friendlyErr = new Error(
          'No se pudo conectar con el servidor de Synodos. Verifica tu conexión o espera unos segundos mientras despierta el servidor e intenta de nuevo.'
        );
        friendlyErr.code = 'NETWORK_UNREACHABLE';
        friendlyErr.cause = networkErr;
        throw friendlyErr;
      }

      if (
        response.status === 401 &&
        !_retried &&
        !endpoint.startsWith('/auth/login') &&
        !endpoint.startsWith('/auth/register') &&
        !endpoint.startsWith('/auth/refresh')
      ) {
        const newToken = await this._tryRefreshToken();
        if (newToken) {
          return this.request(endpoint, { method, body, headers, silent, _retried: true });
        }
      }

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        const error = new Error(data?.error?.message || `HTTP ${response.status}`);
        error.status = response.status;
        error.code = data?.error?.code || 'UNKNOWN_ERROR';
        error.details = data?.error?.details || null;
        error.requestId = data?.meta?.request_id || null;
        throw error;
      }

      return data?.data !== undefined ? data.data : data;
    } catch (err) {
      if (!silent) {
        console.error(`[API Error] ${method} ${endpoint}:`, err);
      }
      throw err;
    }
  }

  get(endpoint, options) {
    return this.request(endpoint, { method: 'GET', ...options });
  }

  post(endpoint, body, options) {
    return this.request(endpoint, { method: 'POST', body, ...options });
  }

  put(endpoint, body, options) {
    return this.request(endpoint, { method: 'PUT', body, ...options });
  }

  patch(endpoint, body, options) {
    return this.request(endpoint, { method: 'PATCH', body, ...options });
  }

  delete(endpoint, options) {
    return this.request(endpoint, { method: 'DELETE', ...options });
  }
}

export const api = new ApiClient();
export default api;

