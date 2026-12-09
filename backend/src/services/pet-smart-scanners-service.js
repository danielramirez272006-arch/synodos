const geminiClient = require('../shared/config/gemini-config');
const deepSeekClient = require('../shared/config/deepseek-config');

const TOXIC_KEYWORDS = [
  'chocolate', 'cacao', 'uva', 'uvas', 'pasa', 'pasas', 'cebolla', 'ajo',
  'xilitol', 'xylitol', 'aguacate', 'alcohol', 'cafe', 'café', 'cafeina', 'macadamia'
];

const LANG_NAMES = {
  es: 'español',
  en: 'English',
  pt: 'Português',
  fr: 'Français',
  de: 'Deutsch',
  it: 'Italiano',
  ja: '日本語 (Japanese)',
  ko: '한국어 (Korean)',
  zh: '中文 (Chinese)',
  ru: 'Русский (Russian)',
};

class PetSmartScannersService {
  _langDirective(lang = 'es') {
    const name = LANG_NAMES[lang] || 'español';
    return `\nIDIOMA OBLIGATORIO DE RESPUESTA: escribe todos los textos descriptivos del JSON en ${name} (mantén las claves JSON exactas en inglés).`;
  }

  /**
   * IA #1 (sin chat): Semáforo "¿Puede comer esto mi mascota?"
   * Acepta foto (base64) y/o texto del alimento/etiqueta + especie (perro | gato).
   */
  async scanFoodSafety({ imageBase64 = '', foodText = '', species = 'perro', lang = 'es' } = {}) {
    const cleanSpecies = /gato|felino/i.test(String(species)) ? 'gato' : 'perro';
    const cleanText = String(foodText || '').trim();
    const hasImage = Boolean(imageBase64 && String(imageBase64).length > 40);

    if (!hasImage && cleanText.length < 2) {
      const err = new Error('Sube una foto del alimento/etiqueta o escribe el nombre del alimento.');
      err.status = 400;
      throw err;
    }

    const systemInstruction = `Eres un verificador veterinario de seguridad alimentaria para mascotas (${cleanSpecies}) en Costa Rica.
Analiza la imagen o el alimento descrito y devuelve EXCLUSIVAMENTE JSON válido:
{
  "verdict": "seguro" | "moderacion" | "toxico",
  "food_detected": "Nombre del alimento o ingrediente detectado",
  "summary": "Explicación clara y directa en 1-2 oraciones",
  "safe_portion": "Porción sugerida o 'Ninguna (evitar)' si es tóxico",
  "risks": ["Riesgo o precaución concreta"],
  "species": "${cleanSpecies}"
}
Si detectas chocolate, uvas, pasas, cebolla, ajo, xilitol, alcohol o cafeína, SIEMPRE marca "verdict": "toxico".${this._langDirective(lang)}`;

    const prompt = hasImage
      ? `Analiza esta foto de alimento o etiqueta de ingredientes para un ${cleanSpecies}.${cleanText ? ` Nota del usuario: "${cleanText}".` : ''}`
      : `¿Puede un ${cleanSpecies} comer "${cleanText}"? Evalúa seguridad, riesgos y porción.`;

    if (hasImage && geminiClient.isConfigured()) {
      const ai = await geminiClient
        .generateMultimodalJson({ prompt, imageBase64, systemInstruction, temperature: 0.15 })
        .catch(() => null);
      if (ai && ai.verdict) {
        return this._normalizeFoodResult(ai, cleanSpecies, 'Google Gemini Vision');
      }
    }

    if (cleanText && deepSeekClient.isConfigured()) {
      const ds = await deepSeekClient
        .generateJson({ prompt, systemInstruction })
        .catch(() => null);
      if (ds && ds.verdict) {
        return this._normalizeFoodResult(ds, cleanSpecies, 'DeepSeek Cloud AI');
      }
    }

    // Respaldo heurístico seguro
    const lower = cleanText.toLowerCase();
    const hitToxic = TOXIC_KEYWORDS.find((k) => lower.includes(k));
    if (hitToxic) {
      return this._normalizeFoodResult(
        {
          verdict: 'toxico',
          food_detected: cleanText || hitToxic,
          summary: `¡Cuidado! "${hitToxic}" es potencialmente tóxico para un ${cleanSpecies}. Evita dárselo y consulta a tu veterinario si ya lo ingirió.`,
          safe_portion: 'Ninguna (evitar por completo)',
          risks: ['Riesgo de intoxicación veterinaria'],
        },
        cleanSpecies,
        'Verificador Clínico Local'
      );
    }

    return this._normalizeFoodResult(
      {
        verdict: 'moderacion',
        food_detected: cleanText || 'Alimento en fotografía',
        summary: `Ofrece solo en porción pequeña, sin sal, sin condimentos, sin cebolla/ajo y sin azúcar. Consulta a tu veterinario si tu ${cleanSpecies} tiene dieta especial.`,
        safe_portion: 'Porción pequeña ocasional (premio)',
        risks: ['Evitar condimentos, grasas altas o huesos cocidos'],
      },
      cleanSpecies,
      'Verificador Clínico Local'
    );
  }

  _normalizeFoodResult(raw, species, provider) {
    const v = String(raw?.verdict || 'moderacion').toLowerCase();
    const verdict = ['seguro', 'moderacion', 'toxico'].includes(v) ? v : 'moderacion';
    return {
      verdict,
      food_detected: String(raw?.food_detected || 'Alimento analizado').trim(),
      summary: String(raw?.summary || '').trim(),
      safe_portion: String(raw?.safe_portion || 'Consultar con veterinario').trim(),
      risks: Array.isArray(raw?.risks) ? raw.risks.slice(0, 4).map(String) : [],
      species,
      provider,
    };
  }

  /**
   * IA #2 (sin chat): Escáner OCR de Carnet de Vacunas / Receta Veterinaria
   */
  async scanVaccineCard({ imageBase64 = '', species = 'perro', lang = 'es' } = {}) {
    if (!imageBase64 || String(imageBase64).length < 40) {
      const err = new Error('Sube una foto nítida del carnet de vacunas o receta veterinaria.');
      err.status = 400;
      throw err;
    }

    const systemInstruction = `Eres un extractor OCR veterinario para Synodos Pet OS.${this._langDirective(lang)}
Lee la fotografía de un carnet de vacunación o receta veterinaria y devuelve EXCLUSIVAMENTE JSON válido:
{
  "vaccine_name": "Nombre de la vacuna o medicamento principal",
  "date_applied": "YYYY-MM-DD o texto visible",
  "next_due_date": "YYYY-MM-DD o 'Consultar en 1 año'",
  "vet_clinic": "Nombre de clínica o veterinario si aparece",
  "notes": "Resumen breve de dosis o indicaciones visibles",
  "confidence": "Alta" | "Media" | "Baja"
}`;

    if (geminiClient.isConfigured()) {
      const ai = await geminiClient
        .generateMultimodalJson({
          prompt: `Extrae los datos de vacunación o receta veterinaria de esta fotografía (especie: ${species}).`,
          imageBase64,
          systemInstruction,
          temperature: 0.1,
        })
        .catch(() => null);
      if (ai && (ai.vaccine_name || ai.notes)) {
        return {
          vaccine_name: String(ai.vaccine_name || 'Vacuna / Control veterinario').trim(),
          date_applied: String(ai.date_applied || new Date().toISOString().slice(0, 10)).trim(),
          next_due_date: String(ai.next_due_date || 'Consultar con veterinario').trim(),
          vet_clinic: String(ai.vet_clinic || 'No especificada').trim(),
          notes: String(ai.notes || 'Datos extraídos automáticamente desde la fotografía.').trim(),
          confidence: String(ai.confidence || 'Media'),
          provider: 'Google Gemini Vision OCR',
        };
      }
    }

    return {
      vaccine_name: 'Control / Vacuna (revisar fecha)',
      date_applied: new Date().toISOString().slice(0, 10),
      next_due_date: 'Confirmar próxima dosis en carnet físico',
      vet_clinic: 'No detectada',
      notes: 'El servicio de visión cloud estuvo saturado; puedes completar o editar los datos manualmente.',
      confidence: 'Baja',
      provider: 'Respaldo Local',
    };
  }

  /**
   * IA #3 (sin chat): Generador Automático de Plan de Salida (1 clic)
   */
  async generateOutingPlan({ zone = 'Barrio Escalante', timeSlot = 'Tarde (3:30 PM)', budgetCrc = '₡15.000', species = 'perro', lang = 'es' } = {}) {
    const cleanZone = String(zone || 'Barrio Escalante').trim();
    const systemInstruction = `Eres el planificador automático de salidas pet-friendly de Synodos Pet OS en Costa Rica.${this._langDirective(lang)}
Devuelve EXCLUSIVAMENTE JSON válido:
{
  "title": "Título atractivo del plan",
  "zone": "${cleanZone}",
  "best_time_window": "Horario seguro recomendado",
  "steps": [
    { "time": "Hora", "activity": "Actividad concreta", "place": "Lugar real en ${cleanZone}", "tip": "Consejo para la mascota" }
  ],
  "estimated_total_crc": "Presupuesto aproximado en colones",
  "packing_checklist": ["Agua potable", "Correa", "Bolsitas"]
}`;
    const prompt = `Genera un itinerario pet-friendly de 3 pasos en ${cleanZone}, Costa Rica para un ${species}. Horario preferido: ${timeSlot}. Presupuesto: ${budgetCrc}. Usa lugares reales de ${cleanZone}.`;

    if (deepSeekClient.isConfigured()) {
      const ds = await deepSeekClient.generateJson({ prompt, systemInstruction }).catch(() => null);
      if (ds && Array.isArray(ds.steps) && ds.steps.length > 0) {
        return { ...ds, provider: 'DeepSeek Cloud AI' };
      }
    }

    return {
      title: `Tarde Pet-Friendly en ${cleanZone}`,
      zone: cleanZone,
      best_time_window: timeSlot,
      steps: [
        { time: 'Inicio', activity: 'Caminata suave en sombra', place: `Parque / boulevard de ${cleanZone}`, tip: 'Verifica la temperatura del asfalto con el dorso de la mano.' },
        { time: '+45 min', activity: 'Café o almuerzo en terraza pet-friendly', place: `Cafetería con terraza en ${cleanZone}`, tip: 'Pide un tazón de agua fresca al llegar.' },
        { time: '+2 h', activity: 'Regreso tranquilo e hidratación', place: cleanZone, tip: 'Limpia las almohadillas al volver a casa.' },
      ],
      estimated_total_crc: budgetCrc,
      packing_checklist: ['Agua potable y tazón plegable', 'Correa de 1.5m', 'Bolsitas biodegradables', 'Premios'],
      provider: 'Planificador Synodos',
    };
  }

  /**
   * IA #4 (sin chat): Emparejador Visual IA de Mascotas Perdidas
   */
  async matchLostPet({ imageBase64 = '', description = '', zone = 'GAM', lang = 'es' } = {}) {
    const hasImage = Boolean(imageBase64 && String(imageBase64).length > 40);
    const cleanDesc = String(description || '').trim();
    if (!hasImage && cleanDesc.length < 3) {
      const err = new Error('Sube una foto de la mascota encontrada o describe sus rasgos.');
      err.status = 400;
      throw err;
    }

    const systemInstruction = `Eres el Emparejador Visual de Mascotas Perdidas de Synodos Pet OS en Costa Rica.${this._langDirective(lang)}
Extrae los rasgos visuales clave para comparar contra alertas activas y devuelve EXCLUSIVAMENTE JSON válido:
{
  "species": "perro | gato | otro",
  "estimated_breed": "Raza o mestizo aproximado",
  "coat_colors": ["Color principal", "Color secundario"],
  "size": "Pequeño | Mediano | Grande",
  "distinctive_marks": "Señas particulares visibles (collar, manchas, orejas)",
  "match_confidence": 82,
  "recommended_action": "Qué hacer ahora en los próximos 15 minutos"
}`;

    if (hasImage && geminiClient.isConfigured()) {
      const ai = await geminiClient
        .generateMultimodalJson({
          prompt: `Analiza esta foto de una mascota encontrada en ${zone}.${cleanDesc ? ` Nota: "${cleanDesc}".` : ''}`,
          imageBase64,
          systemInstruction,
          temperature: 0.15,
        })
        .catch(() => null);
      if (ai && (ai.species || ai.estimated_breed)) {
        return {
          species: String(ai.species || 'perro'),
          estimated_breed: String(ai.estimated_breed || 'Mestizo'),
          coat_colors: Array.isArray(ai.coat_colors) ? ai.coat_colors.slice(0, 3) : ['No especificado'],
          size: String(ai.size || 'Mediano'),
          distinctive_marks: String(ai.distinctive_marks || 'Revisar si porta placa o microchip'),
          match_confidence: Number(ai.match_confidence) || 78,
          recommended_action: String(ai.recommended_action || 'Publica alerta SOS con foto en Synodos y lleva a la veterinaria cercana para leer microchip.'),
          provider: 'Google Gemini Vision Matcher',
        };
      }
    }

    return {
      species: /gato/i.test(cleanDesc) ? 'gato' : 'perro',
      estimated_breed: 'Por confirmar en veterinaria',
      coat_colors: ['Según fotografía / descripción'],
      size: 'Mediano',
      distinctive_marks: cleanDesc || 'Rasgos registrados para comparación en red SOS',
      match_confidence: 70,
      recommended_action: 'Publica la alerta en Mascotas Perdidas de Synodos y consulta en veterinarias del cantón por microchip.',
      provider: 'Emparejador Local Synodos',
    };
  }

  /**
   * IA #5 (sin chat): Escáner OCR de Facturas Veterinarias / Restaurantes
   */
  async scanReceipt({ imageBase64 = '', lang = 'es' } = {}) {
    if (!imageBase64 || String(imageBase64).length < 40) {
      const err = new Error('Sube una foto de la factura o recibo en colones.');
      err.status = 400;
      throw err;
    }

    const systemInstruction = `Eres un extractor OCR de facturas de mascotas (veterinarias, restaurantes pet-friendly y pet shops) en Costa Rica.${this._langDirective(lang)}
Devuelve EXCLUSIVAMENTE JSON válido:
{
  "merchant": "Nombre del comercio o veterinaria",
  "date": "YYYY-MM-DD",
  "total_crc": 12500,
  "category": "Veterinaria | Restaurante Pet-Friendly | Pet Shop | Grooming",
  "items_summary": "Resumen breve de lo facturado"
}`;

    if (geminiClient.isConfigured()) {
      const ai = await geminiClient
        .generateMultimodalJson({
          prompt: 'Extrae comercio, fecha, total en colones y categoría de esta factura.',
          imageBase64,
          systemInstruction,
          temperature: 0.1,
        })
        .catch(() => null);
      if (ai && (ai.merchant || ai.total_crc != null)) {
        return {
          merchant: String(ai.merchant || 'Comercio en Costa Rica').trim(),
          date: String(ai.date || new Date().toISOString().slice(0, 10)).trim(),
          total_crc: Number(ai.total_crc) || 0,
          category: String(ai.category || 'Veterinaria').trim(),
          items_summary: String(ai.items_summary || 'Consumo registrado desde fotografía.').trim(),
          provider: 'Google Gemini Vision OCR',
        };
      }
    }

    return {
      merchant: 'Comercio por confirmar',
      date: new Date().toISOString().slice(0, 10),
      total_crc: 0,
      category: 'Veterinaria',
      items_summary: 'No se pudo leer el monto automáticamente; puedes registrarlo manualmente.',
      provider: 'Respaldo Local',
    };
  }
}

module.exports = new PetSmartScannersService();
