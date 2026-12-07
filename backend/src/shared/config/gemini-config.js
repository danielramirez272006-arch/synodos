const crypto = require('node:crypto');
const env = require('./env-config');
const metricsCollector = require('../telemetry/metrics-collector');
const { execute } = require('./database');

class GeminiSafeClient {
  constructor() {
    this.apiKey = env.gemini?.apiKey || process.env.GEMINI_API_KEY || '';
    this.model = env.gemini?.model || process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
    this.dailyLimit = env.gemini?.freeTierDailyQuota || 1500;
    this.baseUrl = 'https://generativelanguage.googleapis.com/v1beta';
    this.currentDate = new Date().toISOString().slice(0, 10);
    this.requestCountToday = 0;
    this.providerName = 'Google Gemini';
    this.timeoutMs = parseInt(process.env.GEMINI_TIMEOUT_MS || '20000', 10);
    this.visionTimeoutMs = parseInt(process.env.GEMINI_VISION_TIMEOUT_MS || '28000', 10);
    this.chatSessions = new Map(); // session_id -> array of { role: 'user' | 'model', content: string }
    this.lastChatCleanup = new Map();
  }

  _safeParseJson(rawText) {
    const text = String(rawText || '').trim();
    if (!text) throw new Error('Respuesta vacía recibida de Gemini API');

    const unfenced = text
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    try {
      return JSON.parse(unfenced);
    } catch (_) {
      const start = unfenced.indexOf('{');
      const end = unfenced.lastIndexOf('}');
      if (start !== -1 && end > start) {
        const sliced = unfenced.slice(start, end + 1);
        try {
          return JSON.parse(sliced);
        } catch (__) {
          const repaired = sliced.replace(/,\s*([}\]])/g, '$1');
          return JSON.parse(repaired);
        }
      }
      throw new Error('JSON inválido recibido de Gemini API');
    }
  }

  isConfigured() {
    return Boolean(this.apiKey && this.apiKey.trim().length > 0);
  }

  checkQuota() {
    const today = new Date().toISOString().slice(0, 10);
    if (this.currentDate !== today) {
      this.currentDate = today;
      this.requestCountToday = 0;
    }
    return this.requestCountToday < this.dailyLimit;
  }

  async _requestGenerateContent(model, bodyPayload, timeoutMs = this.timeoutMs) {
    let lastError;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const response = await fetch(
          `${this.baseUrl}/models/${model}:generateContent?key=${this.apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(bodyPayload),
            signal: AbortSignal.timeout(timeoutMs),
          }
        );

        if (response.ok) return await response.json();

        const errorText = await response.text().catch(() => '');
        const error = new Error(`Gemini API responded with ${response.status}: ${errorText.slice(0, 500)}`);
        error.status = response.status;
        lastError = error;
        const retryable = response.status === 429 || response.status >= 500;
        if (!retryable || attempt === 1) throw error;

        const retryAfterMs = Math.min(3000, Math.max(0, Number(response.headers.get('retry-after')) * 1000));
        const delayMs = retryAfterMs || (350 * (2 ** attempt) + Math.floor(Math.random() * 250));
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      } catch (err) {
        lastError = err;
        const retryable = !Number.isInteger(err.status) || err.status === 429 || err.status >= 500;
        if (!retryable || attempt === 1) throw err;
        await new Promise((resolve) => setTimeout(resolve, 350 * (2 ** attempt) + Math.floor(Math.random() * 250)));
      }
    }
    throw lastError || new Error('Gemini request failed');
  }

  async generateJson({ prompt, systemInstruction, model = null, temperature = null }) {
    if (!this.checkQuota()) {
      console.warn('[Gemini Client] Cuota diaria de Gemini alcanzada. Usando motor heurístico local de respaldo.');
      metricsCollector.recordGeminiCall(true);
      return this.fallbackHeuristic(prompt);
    }

    if (!this.isConfigured()) {
      metricsCollector.recordGeminiCall(true);
      return this.fallbackHeuristic(prompt);
    }

    try {
      this.requestCountToday++;
      metricsCollector.recordGeminiCall(false);

      const activeModel = model || this.model;

      const bodyPayload = {
        contents: [
          {
            role: 'user',
            parts: [{ text: prompt }]
          }
        ],
        generationConfig: {
          temperature: temperature ?? 0.2,
          maxOutputTokens: 1800,
          responseMimeType: 'application/json'
        }
      };

      if (systemInstruction) {
        bodyPayload.systemInstruction = {
          parts: [{ text: systemInstruction }]
        };
      }

      const candidateModels = [activeModel, 'gemini-3.5-flash-lite']
        .filter((candidate, index, list) => list.indexOf(candidate) === index);
      let lastError;
      for (const candidateModel of candidateModels) {
        try {
          const json = await this._requestGenerateContent(candidateModel, bodyPayload, this.timeoutMs);
          const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (!rawText) throw new Error('Gemini returned an empty response');
          return this._safeParseJson(rawText);
        } catch (err) {
          lastError = err;
          const canFailover = !Number.isInteger(err.status) || err.status === 404 || err.status === 429 || err.status >= 500;
          if (!canFailover) throw err;
        }
      }
      throw lastError || new Error('Gemini request failed');
    } catch (err) {
      console.warn(`[Gemini Client] Fallo en la llamada a Gemini (${err.message}). Activando motor heurístico local de respaldo.`);
      metricsCollector.recordGeminiCall(true);
      return this.fallbackHeuristic(prompt);
    }
  }

  async generateChat({ sessionId = 'default', userId = null, message, systemInstruction = null, model = null }) {
    if (userId) await this._cleanupExpiredChat(userId, sessionId);
    const accountMemory = userId ? await this._loadUserMemory(userId) : null;
    let history = this.chatSessions.get(sessionId);
    if (!history) {
      history = await this._loadChatHistory(sessionId, userId);
      this.chatSessions.set(sessionId, history);
    }

    if (history.length > 20) {
      history.splice(0, history.length - 20);
    }

    history.push({ role: 'user', content: message });
    await this._persistChatMessage(sessionId, userId, 'user', message);

    if (!this.checkQuota() || !this.isConfigured()) {
      metricsCollector.recordGeminiCall(true);
      const reply = this.fallbackChatResponse(message, history);
      history.push({ role: 'model', content: reply.response });
      await this._persistChatMessage(sessionId, userId, 'model', reply.response);
      return {
        session_id: sessionId,
        model: model || this.model,
        provider: 'Google Gemini (Resilient Local Mode)',
        response: reply.response,
        suggested_actions: reply.suggested_actions,
        history_length: history.length
      };
    }

    try {
      this.requestCountToday++;
      metricsCollector.recordGeminiCall(false);

      let activeModel = model || this.model;

      const contents = history.map(item => ({
        role: item.role === 'assistant' || item.role === 'model' ? 'model' : 'user',
        parts: [{ text: item.content }]
      }));

      const bodyPayload = {
        contents,
        generationConfig: {
          temperature: 0.3
        }
      };

      if (systemInstruction) {
        bodyPayload.systemInstruction = {
          parts: [{ text: accountMemory?.summary
            ? `${systemInstruction}\n\nMEMORIA DEL USUARIO (contexto previo, úsalo solo cuando sea relevante):\n${accountMemory.summary}`
            : systemInstruction }]
        };
      } else {
        bodyPayload.systemInstruction = {
          parts: [{
            text: 'Eres el copiloto conversacional experto de Sinergia Urbana Costa Rica, potenciado por Google Gemini. Conoces los cantones, cultura tica, opciones de café de especialidad, ferias del agricultor, Ley 7600, SINPE Móvil y transporte público.' +
              (accountMemory?.summary ? `\n\nMEMORIA DEL USUARIO (contexto previo, úsalo solo cuando sea relevante):\n${accountMemory.summary}` : '')
          }]
        };
      }

      const candidateModels = [activeModel, 'gemini-3.5-flash-lite']
        .filter((candidate, index, list) => list.indexOf(candidate) === index);
      let data = null;
      let lastError;
      for (const candidateModel of candidateModels) {
        try {
          data = await this._requestGenerateContent(candidateModel, bodyPayload, this.timeoutMs);
          activeModel = candidateModel;
          break;
        } catch (err) {
          lastError = err;
          const canFailover = !Number.isInteger(err.status) || err.status === 404 || err.status === 429 || err.status >= 500;
          if (!canFailover) throw err;
        }
      }
      if (!data) throw lastError || new Error('Gemini chat request failed');
      const assistantMessage = data?.candidates?.[0]?.content?.parts?.[0]?.text || 'No se obtuvo respuesta.';

      history.push({ role: 'model', content: assistantMessage });
      await this._persistChatMessage(sessionId, userId, 'model', assistantMessage);
      if (userId) await this._maybeUpdateUserMemory(userId, accountMemory);

      return {
        session_id: sessionId,
        model: activeModel,
        provider: 'Google Gemini Cloud',
        response: assistantMessage,
        history_length: history.length
      };
    } catch (err) {
      console.warn(`[Gemini Chat] Fallo en la llamada a Gemini (${err.message}). Activando respaldo local.`);
      metricsCollector.recordGeminiCall(true);
      const fallback = this.fallbackChatResponse(message, history);
      history.push({ role: 'model', content: fallback.response });
      await this._persistChatMessage(sessionId, userId, 'model', fallback.response);
      return {
        session_id: sessionId,
        model: model || this.model,
        provider: 'Google Gemini (Resilient Local Mode)',
        response: fallback.response,
        suggested_actions: fallback.suggested_actions,
        history_length: history.length
      };
    }
  }

  async _loadChatHistory(sessionId, userId) {
    try {
      const rows = await execute(
        `SELECT role, content FROM ai_chat_messages WHERE provider = 'gemini' AND session_id = ? AND (user_id = ? OR (user_id IS NULL AND ? IS NULL)) ORDER BY created_at DESC, id DESC LIMIT 20`,
        [String(sessionId || 'default'), userId ? String(userId) : null, userId ? String(userId) : null]
      );
      return (rows || []).reverse().map((row) => ({
        role: row.role === 'model' || row.role === 'assistant' ? 'model' : 'user',
        content: String(row.content || '')
      }));
    } catch (_) {
      // Keep chat available if an older database has not applied migration 011 yet.
      return [];
    }
  }

  async _persistChatMessage(sessionId, userId, role, content) {
    const id = `msg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    try {
      await execute(
        `INSERT INTO ai_chat_messages (id, session_id, user_id, provider, role, content) VALUES (?, ?, ?, 'gemini', ?, ?)`,
        [id, String(sessionId || 'default'), userId ? String(userId) : null, role, String(content || '').slice(0, 2000)]
      );
    } catch (_) {
      // A persistence failure should not take down the conversational fallback.
    }
  }

  _memoryRowId(userId) {
    return `mem_${crypto.createHash('sha256').update(String(userId)).digest('hex').slice(0, 32)}`;
  }

  async _cleanupExpiredChat(userId, sessionId) {
    const now = Date.now();
    const lastRun = this.lastChatCleanup.get(String(userId)) || 0;
    if (now - lastRun < 24 * 60 * 60 * 1000) return;
    if (this.lastChatCleanup.size > 10000) this.lastChatCleanup.clear();
    try {
      const cutoff = new Date(now - 365 * 24 * 60 * 60 * 1000).toISOString();
      await execute(
        `DELETE FROM ai_chat_messages WHERE user_id = ? AND provider IN ('gemini', 'memory') AND created_at < ?`,
        [String(userId), cutoff]
      );
      this.chatSessions.delete(sessionId);
      this.lastChatCleanup.set(String(userId), now);
    } catch (_) {
      // Keep chat available on databases that have not applied the history migration.
    }
  }

  clearUserChat(userId) {
    this.chatSessions.delete(`user:${String(userId)}`);
    this.lastChatCleanup.delete(String(userId));
  }

  async getUserMemory(userId) {
    const rows = await execute(
      `SELECT content, created_at FROM ai_chat_messages WHERE id = ? AND user_id = ? AND provider = 'memory' AND role = 'summary' LIMIT 1`,
      [this._memoryRowId(userId), String(userId)]
    );
    let parsed = {};
    try { parsed = JSON.parse(rows?.[0]?.content || '{}'); } catch (_) {}
    const countRows = await execute(
      `SELECT COUNT(*) AS total FROM ai_chat_messages WHERE user_id = ? AND provider IN ('gemini', 'deepseek')`,
      [String(userId)]
    );
    const questionRows = await execute(
      `SELECT content, created_at FROM ai_chat_messages WHERE user_id = ? AND provider IN ('gemini', 'deepseek') AND role = 'user' ORDER BY created_at DESC, id DESC LIMIT 10`,
      [String(userId)]
    ).catch(() => []);
    const recentQuestions = (questionRows || []).map((r) => ({
      question: String(r.content || '').slice(0, 300),
      created_at: r.created_at || null
    }));
    return {
      summary: String(parsed.summary || ''),
      recent_questions: recentQuestions,
      updated_at: rows?.[0]?.created_at || null,
      messages_saved: Number(countRows?.[0]?.total) || 0
    };
  }

  async clearUserMemory(userId) {
    await execute(
      `DELETE FROM ai_chat_messages WHERE user_id = ? AND provider IN ('gemini', 'memory')`,
      [String(userId)]
    );
    this.clearUserChat(userId);
    return { cleared: true };
  }

  async purgeExpiredChatHistories(retentionDays = 365) {
    const cutoff = new Date(Date.now() - Math.max(1, Number(retentionDays) || 365) * 24 * 60 * 60 * 1000)
      .toISOString();
    const expired = await execute(
      `SELECT COUNT(*) AS total FROM ai_chat_messages WHERE provider IN ('gemini', 'memory') AND created_at < ?`,
      [cutoff]
    );
    await execute(
      `DELETE FROM ai_chat_messages WHERE provider IN ('gemini', 'memory') AND created_at < ?`,
      [cutoff]
    );
    this.chatSessions.clear();
    this.lastChatCleanup.clear();
    return {
      ok: true,
      cutoff,
      deleted_rows: Number(expired?.[0]?.total) || 0,
      purged_at: new Date().toISOString()
    };
  }

  async _loadUserMemory(userId) {
    try {
      const rows = await execute(
        `SELECT content FROM ai_chat_messages WHERE id = ? AND user_id = ? AND provider = 'memory' AND role = 'summary' LIMIT 1`,
        [this._memoryRowId(userId), String(userId)]
      );
      const parsed = JSON.parse(rows?.[0]?.content || '{}');
      const baseSummary = String(parsed.summary || '').slice(0, 5000);
      const questionRows = await execute(
        `SELECT content FROM ai_chat_messages WHERE user_id = ? AND provider IN ('gemini', 'deepseek') AND role = 'user' ORDER BY created_at DESC, id DESC LIMIT 6`,
        [String(userId)]
      ).catch(() => []);
      const recentQuestions = (questionRows || [])
        .reverse()
        .map((r) => String(r.content || '').trim().slice(0, 180))
        .filter(Boolean);
      const questionsBlock = recentQuestions.length
        ? `Preguntas recientes del usuario:\n- ${recentQuestions.join('\n- ')}`
        : '';
      const combinedSummary = [baseSummary, questionsBlock].filter(Boolean).join('\n\n').slice(0, 6000);
      return {
        summary: combinedSummary,
        userMessageCount: Math.max(0, Number(parsed.userMessageCount) || 0)
      };
    } catch (_) {
      return { summary: '', userMessageCount: 0 };
    }
  }

  async _maybeUpdateUserMemory(userId, memory = { summary: '', userMessageCount: 0 }) {
    try {
      if (!this.isConfigured() || !this.checkQuota()) return;
      const counts = await execute(
        `SELECT COUNT(*) AS total FROM ai_chat_messages WHERE user_id = ? AND provider IN ('gemini', 'deepseek') AND role = 'user'`,
        [String(userId)]
      );
      const userMessageCount = Number(counts?.[0]?.total) || 0;
      if (userMessageCount < memory.userMessageCount + 3) return;

      const rows = await execute(
        `SELECT role, content FROM ai_chat_messages WHERE user_id = ? AND provider = 'gemini' ORDER BY created_at DESC, id DESC LIMIT 40`,
        [String(userId)]
      );
      const transcript = (rows || []).reverse().map((row) =>
        `${row.role === 'model' ? 'Argos' : 'Usuario'}: ${String(row.content || '').slice(0, 1800)}`
      ).join('\n').slice(-24000);
      const bodyPayload = {
        systemInstruction: {
          parts: [{ text: 'Resume la memoria conversacional para futuras respuestas. Conserva preferencias estables, datos relevantes de sus mascotas y asuntos pendientes. No incluyas contraseñas, claves, correos, teléfonos, direcciones exactas ni datos financieros. Devuelve solo un resumen breve en español, máximo 1200 caracteres; si no hay datos duraderos, devuelve una cadena vacía.' }]
        },
        contents: [{ role: 'user', parts: [{ text: `Memoria anterior:\n${memory.summary || '(ninguna)'}\n\nConversación reciente:\n${transcript}` }] }],
        generationConfig: { temperature: 0.1, maxOutputTokens: 320 }
      };
      this.requestCountToday++;
      metricsCollector.recordGeminiCall(false);
      const result = await this._requestGenerateContent(this.model, bodyPayload, this.timeoutMs);
      const summary = String(result?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim().slice(0, 1200);
      if (!summary) return;

      const rowId = this._memoryRowId(userId);
      const content = JSON.stringify({ summary, userMessageCount });
      const existing = await execute(
        `SELECT id FROM ai_chat_messages WHERE id = ? AND user_id = ? LIMIT 1`,
        [rowId, String(userId)]
      );
      if (existing?.length) {
        await execute(
          `UPDATE ai_chat_messages SET content = ?, created_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?`,
          [content, rowId, String(userId)]
        );
      } else {
        await execute(
          `INSERT INTO ai_chat_messages (id, session_id, user_id, provider, role, content) VALUES (?, ?, ?, 'memory', 'summary', ?)`,
          [rowId, `user:${userId}`, String(userId), content]
        );
      }
    } catch (_) {
      // Memory refresh is best effort; it must not interrupt the chat response.
    }
  }

  fallbackChatResponse(prompt = '', history = []) {
    const text = String(prompt).toLowerCase();

    if (text.includes('hola') || text.includes('buenas') || text.includes('saludos')) {
      return {
        response: '¡Pura vida! Soy tu copiloto urbano de Costa Rica potenciado por Google Gemini. ¿Qué plan o salida te gustaría coordinar hoy? Puedo ayudarte a buscar cafeterías con terraza, ferias del agricultor o calcular la división de cuenta con SINPE Móvil.',
        suggested_actions: ['Buscar café de especialidad', 'Crear plan para el fin de semana', 'Consultar ferias activas']
      };
    }

    if (text.includes('itinerario') || text.includes('ruta') || text.includes('días')) {
      return {
        response: 'Te preparé una propuesta de itinerario cultural y gastronómico para el Valle Central: Día 1 con desayuno en feria del agricultor y tarde de café; Día 2 con recorrido histórico y mirador al atardecer.',
        suggested_actions: ['Ajustar presupuesto', 'Ver paradas en el mapa', 'Compartir con amigos']
      };
    }

    return {
      response: `Entendido. Tomando en cuenta tu solicitud ("${prompt}"), te sugiero revisar las paradas y comercios verificados con rampa Ley 7600 y pago vía SINPE Móvil en nuestro mapa en vivo.`,
      suggested_actions: ['Abrir mapa en vivo', 'Ver locales cercanos']
    };
  }

  async generateIntentOrDraft(params) {
    return this.generateJson(params);
  }

  /**
   * Extrae { mimeType, base64Data } desde un Data URL (data:image/jpeg;base64,...) o Base64 puro.
   */
  parseBase64Image(imageInput, defaultMimeType = 'image/jpeg') {
    const raw = String(imageInput || '').trim();
    if (!raw) {
      return { mimeType: defaultMimeType, base64Data: '' };
    }
    const dataUrlMatch = raw.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/);
    if (dataUrlMatch) {
      return {
        mimeType: dataUrlMatch[1].toLowerCase(),
        base64Data: dataUrlMatch[2].replace(/\s+/g, '')
      };
    }
    return {
      mimeType: defaultMimeType,
      base64Data: raw.replace(/\s+/g, '')
    };
  }

  /**
   * Analiza una o varias imágenes multimodales (Base64) junto con instrucciones en texto usando Google Gemini Vision
   * y devuelve un objeto JSON estructurado. Si no hay cuota o API key, retorna null para que el servicio
   * active su motor heurístico especializado.
   */
  async generateMultimodalJson({
    prompt,
    imageBase64,
    images = null,
    mimeType = 'image/jpeg',
    systemInstruction = null,
    responseSchema = null,
    model = null,
    temperature = 0.2
  }) {
    const rawList = Array.isArray(images) && images.length > 0
      ? images.slice(0, 3)
      : [{ imageBase64, mimeType }];

    const parsedImages = rawList
      .map((item) => {
        if (typeof item === 'string') {
          return this.parseBase64Image(item, mimeType);
        }
        return this.parseBase64Image(item?.base64Data || item?.imageBase64 || '', item?.mimeType || mimeType);
      })
      .filter((img) => Boolean(img.base64Data));

    if (parsedImages.length === 0) {
      throw new Error('IMAGE_BASE64_EMPTY');
    }

    if (!this.checkQuota() || !this.isConfigured()) {
      metricsCollector.recordGeminiCall(true);
      return null;
    }

    const candidateModels = [
      model || this.model,
      'gemini-3.5-flash-lite',
      'gemini-2.5-flash',
      'gemini-2.5-flash-lite',
      'gemini-3-flash-preview',
    ].filter((m, idx, arr) => Boolean(m) && arr.indexOf(m) === idx);

    const parts = [
      { text: prompt },
      ...parsedImages.map((img) => ({
        inline_data: {
          mime_type: img.mimeType,
          data: img.base64Data
        }
      }))
    ];

    const generationConfig = {
      temperature: temperature ?? 0.2,
      responseMimeType: 'application/json'
    };
    if (responseSchema && typeof responseSchema === 'object') {
      generationConfig.responseSchema = responseSchema;
    }

    const bodyPayload = {
      contents: [
        {
          role: 'user',
          parts
        }
      ],
      generationConfig
    };

    if (systemInstruction) {
      bodyPayload.systemInstruction = {
        parts: [{ text: systemInstruction }]
      };
    }

    this.requestCountToday++;
    metricsCollector.recordGeminiCall(false);

    let lastError = null;
    for (const candidateModel of candidateModels) {
      try {
        const json = await this._requestGenerateContent(candidateModel, bodyPayload, this.visionTimeoutMs);
        const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) {
          throw new Error('Respuesta vacía recibida de Gemini Vision API');
        }

        const parsedJson = this._safeParseJson(rawText);
        return {
          ...parsedJson,
          _provider_meta: {
            provider: 'Google Gemini Vision Cloud',
            model: candidateModel,
            fallback: false
          }
        };
      } catch (err) {
        lastError = err;
      }
    }

    console.warn(`[Gemini Vision Client] Fallo en llamada multimodal (${lastError?.message}). Activando motor heurístico local.`);
    metricsCollector.recordGeminiCall(true);
    return null;
  }

  fallbackHeuristic(prompt = '') {
    const text = String(prompt).toLowerCase();

    if (text.includes('café') || text.includes('comer') || text.includes('antojo') || text.includes('restaurante')) {
      return {
        provider: 'Google Gemini (Local Fallback)',
        intent: 'SEARCH_FOOD',
        category: 'cafe',
        suggested_filters: { pet_friendly: true, specialty_coffee: true },
        target_route: '/food-radar',
        clarifying_question: '¿Prefieres cafetería con terraza o espacio silencioso para trabajar?',
        estimated_budget_crc: 6000,
        voice_response_text: 'Localicé opciones de cafeterías con terraza pet-friendly y café de especialidad tico.'
      };
    }

    if (text.includes('veterinaria') || text.includes('perro') || text.includes('gato') || text.includes('emergencia') || text.includes('mascota')) {
      return {
        provider: 'Google Gemini (Local Fallback)',
        intent: 'FIND_VET',
        category: 'veterinaria',
        suggested_filters: { emergency_24h: true },
        target_route: '/vet-hub',
        clarifying_question: '¿Se trata de una urgencia 24/7 o de consulta preventiva?',
        estimated_budget_crc: 15000,
        voice_response_text: 'Localicé veterinarias y clínicas de urgencia 24/7 en tu cuadrante.'
      };
    }

    if (text.includes('feria') || text.includes('plan') || text.includes('salir') || text.includes('amigos')) {
      return {
        provider: 'Google Gemini (Local Fallback)',
        intent: 'CREATE_PLAN',
        category: 'plan',
        suggested_filters: { ley_7600: true },
        target_route: '/group-match',
        clarifying_question: '¿Para cuántos amigos o familiares organizamos la salida?',
        estimated_budget_crc: 10000,
        voice_response_text: 'He preparado un borrador de salida combinando la feria del agricultor y parada de café.'
      };
    }

    return {
      provider: 'Google Gemini (Local Fallback)',
      intent: 'EXPLORE_MAP',
      category: 'general',
      suggested_filters: {},
      target_route: '/live-map',
      clarifying_question: '¿Buscas un comercio específico o quieres ver el mapa en vivo?',
      estimated_budget_crc: 0,
      voice_response_text: 'Mostrando comercios, eventos y alertas viales en tiempo real en el mapa.'
    };
  }

  getMetrics() {
    return {
      provider: this.providerName,
      activeModel: this.model,
      baseUrl: this.baseUrl,
      isKeyConfigured: this.isConfigured(),
      requestsExecuted: this.requestCountToday,
      activeChatSessions: this.chatSessions.size,
      quotaDailyLimit: this.dailyLimit,
      remainingToday: Math.max(0, this.dailyLimit - this.requestCountToday)
    };
  }
}

module.exports = new GeminiSafeClient();
