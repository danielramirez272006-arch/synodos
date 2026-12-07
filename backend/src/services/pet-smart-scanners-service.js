const geminiClient = require('../shared/config/gemini-config');
const deepSeekClient = require('../shared/config/deepseek-config');

const TOXIC_KEYWORDS = [
  'chocolate', 'cacao', 'uva', 'uvas', 'pasa', 'pasas', 'cebolla', 'ajo',
  'xilitol', 'xylitol', 'aguacate', 'alcohol', 'cafe', 'café', 'cafeina', 'macadamia'
];

class PetSmartScannersService {
  /**
   * IA #1 (sin chat): Semáforo "¿Puede comer esto mi mascota?"
   * Acepta foto (base64) y/o texto del alimento/etiqueta + especie (perro | gato).
   */
  async scanFoodSafety({ imageBase64 = '', foodText = '', species = 'perro' } = {}) {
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
Si detectas chocolate, uvas, pasas, cebolla, ajo, xilitol, alcohol o cafeína, SIEMPRE marca "verdict": "toxico".`;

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
  async scanVaccineCard({ imageBase64 = '', species = 'perro' } = {}) {
    if (!imageBase64 || String(imageBase64).length < 40) {
      const err = new Error('Sube una foto nítida del carnet de vacunas o receta veterinaria.');
      err.status = 400;
      throw err;
    }

    const systemInstruction = `Eres un extractor OCR veterinario para Synodos Pet OS.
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
}

module.exports = new PetSmartScannersService();
