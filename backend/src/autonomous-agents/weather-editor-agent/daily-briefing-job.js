const openMeteoClient = require('../../shared/clients/open-meteo-api');
const deepSeekClient = require('../../shared/config/deepseek-config');

class DailyBriefingJob {
  async generateBriefing(lat = 9.9333, lng = -84.0833) {
    const weather = await openMeteoClient.getForecast(lat, lng);
    const rain = weather.current?.precipitation || 0;
    const temp = weather.current?.temperature_2m || 24;

    let summary = `Buenos días. Clima en el Valle Central: ${temp}°C, probabilidad de lluvia ${rain > 0.5 ? 'alta en la tarde' : 'baja'}.`;
    let vetAdvice = temp > 28
      ? 'Cuidado con el asfalto caliente para las almohadillas caninas antes de las 3:00 PM.'
      : 'Buen día para paseo matutino.';
    let provider = 'local_heuristic';

    if (deepSeekClient.isConfigured()) {
      const aiBriefing = await deepSeekClient.generateJson({
        prompt: `Temperatura actual en el GAM Costa Rica: ${temp}°C, precipitación: ${rain} mm. Genera un boletín breve en JSON con { "summary": string, "vet_advice": string }.`,
        systemInstruction: 'Eres el editor climático de Synodos Pet OS en Costa Rica. Redacta recomendaciones claras de seguridad térmica podal y paseo.'
      }).catch(() => null);

      if (aiBriefing && typeof aiBriefing === 'object') {
        if (typeof aiBriefing.summary === 'string' && aiBriefing.summary.trim()) summary = aiBriefing.summary.trim().slice(0, 320);
        if (typeof aiBriefing.vet_advice === 'string' && aiBriefing.vet_advice.trim()) vetAdvice = aiBriefing.vet_advice.trim().slice(0, 320);
        provider = 'deepseek';
      }
    }

    return {
      date: new Date().toISOString().slice(0, 10),
      summary,
      vet_advice: vetAdvice,
      provider,
      status: 'published'
    };
  }
}

module.exports = new DailyBriefingJob();
